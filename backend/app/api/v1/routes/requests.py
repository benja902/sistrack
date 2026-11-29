from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies.auth import require_roles
from app.db.session import get_session
from app.integration.campo import cuyes_sales as campo_sales
from app.integration.campo.cuyes_sales import CuySaleDetailRead, CuySaleRead
from app.integration.campo.db import get_campo_session_if_enabled, reject_writes_with_campo
from app.modules.identity.models import User
from app.modules.requests.schemas import (
    GuineaPigRequestCreate,
    GuineaPigRequestRead,
    PaymentRegistration,
)
from app.modules.requests.service import (
    RequestValidationError,
    authorize_request,
    confirm_request_availability,
    create_guinea_pig_request,
    get_guinea_pig_request,
    list_guinea_pig_requests,
    register_request_payment,
)

router = APIRouter(prefix="/requests/guinea-pigs")
campo_router = APIRouter(prefix="/requests/cuyes/ventas")
local_writes_only = [Depends(reject_writes_with_campo)]
require_admin_user = require_roles("ADMINISTRADOR")


def _unprocessable(error: RequestValidationError) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(error))


@router.get("", response_model=list[GuineaPigRequestRead])
def list_requests(
    _current_user: Annotated[User, Depends(require_admin_user)],
    center_code: str | None = Query(default=None, max_length=50),
    request_status: Literal["REQUESTED", "AVAILABILITY_CONFIRMED", "PAID", "AUTHORIZED"]
    | None = None,
    session: Session = Depends(get_session),
) -> list[GuineaPigRequestRead]:
    return list_guinea_pig_requests(session, center_code, request_status)  # type: ignore[return-value]


@router.get("/{request_id}", response_model=GuineaPigRequestRead)
def get_request(
    request_id: UUID,
    _current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> GuineaPigRequestRead:
    request = get_guinea_pig_request(session, request_id)
    if request is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Solicitud no encontrada.",
        )
    return request  # type: ignore[return-value]


@router.post(
    "",
    response_model=GuineaPigRequestRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=local_writes_only,
)
def create_request(
    payload: GuineaPigRequestCreate,
    current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> GuineaPigRequestRead:
    try:
        return create_guinea_pig_request(session, payload, current_user.id)  # type: ignore[return-value]
    except RequestValidationError as error:
        session.rollback()
        raise _unprocessable(error) from error


@router.post(
    "/{request_id}/confirm-availability",
    response_model=GuineaPigRequestRead,
    dependencies=local_writes_only,
)
def confirm_availability(
    request_id: UUID,
    current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> GuineaPigRequestRead:
    try:
        return confirm_request_availability(session, request_id, current_user.id)  # type: ignore[return-value]
    except RequestValidationError as error:
        session.rollback()
        raise _unprocessable(error) from error


@router.post(
    "/{request_id}/register-payment",
    response_model=GuineaPigRequestRead,
    dependencies=local_writes_only,
)
def register_payment(
    request_id: UUID,
    payload: PaymentRegistration,
    current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> GuineaPigRequestRead:
    try:
        return register_request_payment(
            session, request_id, payload.receipt_reference, current_user.id
        )  # type: ignore[return-value]
    except RequestValidationError as error:
        session.rollback()
        raise _unprocessable(error) from error


@router.post(
    "/{request_id}/authorize",
    response_model=GuineaPigRequestRead,
    dependencies=local_writes_only,
)
def authorize(
    request_id: UUID,
    current_user: Annotated[User, Depends(require_admin_user)],
    session: Session = Depends(get_session),
) -> GuineaPigRequestRead:
    try:
        return authorize_request(session, request_id, current_user.id)  # type: ignore[return-value]
    except RequestValidationError as error:
        session.rollback()
        raise _unprocessable(error) from error


def _require_campo(campo_session: Session | None) -> Session:
    if campo_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Las ventas de campo solo están disponibles con DATA_SOURCE=campo.",
        )
    return campo_session


@campo_router.get("", response_model=list[CuySaleRead])
def list_campo_sales(
    _current_user: Annotated[User, Depends(require_admin_user)],
    center_code: str | None = Query(default=None, max_length=50),
    campo_session: Session | None = Depends(get_campo_session_if_enabled),
) -> list[CuySaleRead]:
    return campo_sales.list_cuy_sales(_require_campo(campo_session), center_code)


@campo_router.get("/{sale_id}", response_model=CuySaleDetailRead)
def get_campo_sale(
    sale_id: UUID,
    _current_user: Annotated[User, Depends(require_admin_user)],
    campo_session: Session | None = Depends(get_campo_session_if_enabled),
) -> CuySaleDetailRead:
    sale = campo_sales.get_cuy_sale(_require_campo(campo_session), sale_id)
    if sale is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Venta no encontrada.")
    return sale
