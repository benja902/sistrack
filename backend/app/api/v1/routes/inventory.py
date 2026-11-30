from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_roles
from app.core.config import Settings, get_settings
from app.db.session import get_session
from app.integration.campo import cuyes_counts as campo_counts
from app.integration.campo import cuyes_inventory as campo_cuyes
from app.integration.campo.cuyes_counts import CuyCountRead
from app.integration.campo.cuyes_inventory import CuyBalanceRead, CuyKardexRead
from app.integration.campo.db import get_campo_session_if_enabled
from app.modules.identity.models import User
from app.modules.inventory.schemas import (
    InventoryBalanceDetailResponse,
    InventoryBalanceRead,
    InventoryMovementCreate,
    InventoryMovementRead,
)
from app.modules.inventory.service import (
    InventoryValidationError,
    create_inventory_movement,
    get_inventory_balance_detail,
    get_inventory_movement,
    list_inventory_balances,
    list_inventory_movements,
)

router = APIRouter(prefix="/inventory")
require_admin_user = require_roles("ADMINISTRADOR")


class InventorySourceRead(BaseModel):
    data_source: Literal["local", "campo"]


@router.get("/source", response_model=InventorySourceRead)
def get_inventory_source(
    _current_user: Annotated[User, Depends(require_admin_user)],
    settings: Settings = Depends(get_settings),
) -> InventorySourceRead:
    """Tells the screens whether inventory comes from field (read-only) or from the local flow."""
    return InventorySourceRead(data_source=settings.data_source)


def _require_campo(campo_session: Session | None) -> Session:
    if campo_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El inventario de campo solo está disponible con DATA_SOURCE=campo.",
        )
    return campo_session


@router.get("/cuyes/saldos", response_model=list[CuyBalanceRead])
def list_campo_balances(
    _current_user: Annotated[User, Depends(require_admin_user)],
    center_code: str | None = Query(default=None, max_length=50),
    campo_session: Session | None = Depends(get_campo_session_if_enabled),
) -> list[CuyBalanceRead]:
    return campo_cuyes.list_cuy_balances(_require_campo(campo_session), center_code)


@router.get("/cuyes/conteos", response_model=list[CuyCountRead])
def list_campo_counts(
    _current_user: Annotated[User, Depends(require_admin_user)],
    center_code: str | None = Query(default=None, max_length=50),
    only_differences: bool = Query(default=False),
    campo_session: Session | None = Depends(get_campo_session_if_enabled),
) -> list[CuyCountRead]:
    return campo_counts.list_cuy_counts(
        _require_campo(campo_session), center_code, only_differences
    )


@router.get("/cuyes/kardex", response_model=list[CuyKardexRead])
def list_campo_kardex(
    _current_user: Annotated[User, Depends(require_admin_user)],
    center_code: str | None = Query(default=None, max_length=50),
    limit: int = Query(default=500, ge=1, le=2000),
    campo_session: Session | None = Depends(get_campo_session_if_enabled),
) -> list[CuyKardexRead]:
    return campo_cuyes.list_cuy_kardex(_require_campo(campo_session), center_code, limit)


@router.get("/existences", response_model=list[InventoryBalanceRead])
def list_existences(
    _current_user: Annotated[User, Depends(require_admin_user)],
    center_code: str | None = Query(default=None, max_length=50),
    session: Session = Depends(get_session),
) -> list[InventoryBalanceRead]:
    return list_inventory_balances(session, center_code)  # type: ignore[return-value]


@router.get("/existences/{balance_id}", response_model=InventoryBalanceDetailResponse)
def get_existence(
    balance_id: UUID,
    _current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> InventoryBalanceDetailResponse:
    balance = get_inventory_balance_detail(session, balance_id)
    if balance is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Existencia no encontrada.",
        )
    return balance


@router.get("/movements", response_model=list[InventoryMovementRead])
def list_movements(
    _current_user: Annotated[User, Depends(require_admin_user)],
    center_code: str | None = Query(default=None, max_length=50),
    session: Session = Depends(get_session),
) -> list[InventoryMovementRead]:
    return list_inventory_movements(session, center_code)  # type: ignore[return-value]


@router.get("/movements/{movement_id}", response_model=InventoryMovementRead)
def get_movement(
    movement_id: UUID,
    _current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> InventoryMovementRead:
    movement = get_inventory_movement(session, movement_id)
    if movement is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Movimiento no encontrado.",
        )
    return movement  # type: ignore[return-value]


@router.post(
    "/movements",
    response_model=InventoryMovementRead,
    status_code=status.HTTP_201_CREATED,
)
def create_movement(
    payload: InventoryMovementCreate,
    current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
) -> InventoryMovementRead:
    if settings.data_source == "campo":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Con datos de campo el inventario es de consulta: "
                "los movimientos se registran en campo."
            ),
        )
    try:
        return create_inventory_movement(session, payload, current_user.id)  # type: ignore[return-value]
    except InventoryValidationError as error:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(error),
        ) from error
