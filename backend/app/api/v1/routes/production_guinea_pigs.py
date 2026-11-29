from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_roles
from app.db.session import get_session
from app.modules.identity.models import User
from app.modules.production.schemas import GuineaPigProductionCreate, GuineaPigProductionRead
from app.modules.production.service import (
    ProductionValidationError,
    create_guinea_pig_production,
    get_guinea_pig_production,
    list_guinea_pig_productions,
)

router = APIRouter(prefix="/production/guinea-pigs")
require_admin_user = require_roles("ADMINISTRADOR")


@router.get("", response_model=list[GuineaPigProductionRead])
def list_productions(
    _current_user: Annotated[User, Depends(require_admin_user)],
    center_code: str | None = Query(default=None, max_length=50),
    session: Session = Depends(get_session),
) -> list[GuineaPigProductionRead]:
    return list_guinea_pig_productions(session, center_code)  # type: ignore[return-value]


@router.get("/{production_id}", response_model=GuineaPigProductionRead)
def get_production(
    production_id: UUID,
    _current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> GuineaPigProductionRead:
    production = get_guinea_pig_production(session, production_id)
    if production is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Producción no encontrada.",
        )
    return production  # type: ignore[return-value]


@router.post("", response_model=GuineaPigProductionRead, status_code=status.HTTP_201_CREATED)
def create_production(
    payload: GuineaPigProductionCreate,
    current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> GuineaPigProductionRead:
    try:
        return create_guinea_pig_production(session, payload, current_user.id)  # type: ignore[return-value]
    except ProductionValidationError as error:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(error),
        ) from error
