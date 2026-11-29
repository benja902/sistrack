import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.modules.catalog.models import Center, Product
from app.modules.identity.models import User
from app.modules.traceability.models import TraceabilityEvent

from .models import InventoryBalance, InventoryMovement
from .schemas import (
    InventoryBalanceDetailResponse,
    InventoryBalanceRead,
    InventoryMovementCreate,
)

CUYES_SKU = "CUYES"
INVENTORY_EVENT_TYPE = "inventory_movement_registered"
INVENTORY_REFERENCE_TYPE = "inventory_movement"
MOVEMENT_LABELS = {
    "SALE": "Salida por venta",
    "MORTALITY": "Mortalidad",
    "PRODUCTION": "Entrada por producción",
}


class InventoryValidationError(ValueError):
    pass


def list_inventory_balances(
    session: Session,
    center_code: str | None = None,
) -> list[InventoryBalance]:
    statement = (
        select(InventoryBalance)
        .join(InventoryBalance.center)
        .options(joinedload(InventoryBalance.center))
        .order_by(Center.name, InventoryBalance.category)
    )
    if center_code:
        statement = statement.where(func.upper(Center.code) == center_code.upper())
    return list(session.scalars(statement).all())


def get_inventory_balance(session: Session, balance_id: uuid.UUID) -> InventoryBalance | None:
    return session.scalar(
        select(InventoryBalance)
        .options(selectinload(InventoryBalance.center))
        .where(InventoryBalance.id == balance_id)
    )


def get_inventory_balance_detail(
    session: Session,
    balance_id: uuid.UUID,
) -> InventoryBalanceDetailResponse | None:
    balance = get_inventory_balance(session, balance_id)
    if balance is None:
        return None
    movements = list(
        session.scalars(
            select(InventoryMovement)
            .options(
                selectinload(InventoryMovement.center),
                selectinload(InventoryMovement.registered_by_user),
            )
            .where(
                InventoryMovement.center_id == balance.center_id,
                InventoryMovement.category == balance.category,
            )
            .order_by(InventoryMovement.occurred_at.desc(), InventoryMovement.created_at.desc())
        ).all()
    )
    return InventoryBalanceDetailResponse.model_validate(
        {**InventoryBalanceRead.model_validate(balance).model_dump(), "movements": movements}
    )


def list_inventory_movements(
    session: Session,
    center_code: str | None = None,
) -> list[InventoryMovement]:
    statement = (
        select(InventoryMovement)
        .join(InventoryMovement.center)
        .options(
            joinedload(InventoryMovement.center),
            joinedload(InventoryMovement.registered_by_user),
        )
        .order_by(InventoryMovement.occurred_at.desc(), InventoryMovement.created_at.desc())
    )
    if center_code:
        statement = statement.where(func.upper(Center.code) == center_code.upper())
    return list(session.scalars(statement).all())


def get_inventory_movement(
    session: Session,
    movement_id: uuid.UUID,
) -> InventoryMovement | None:
    return session.scalar(
        select(InventoryMovement)
        .options(
            selectinload(InventoryMovement.center),
            selectinload(InventoryMovement.registered_by_user),
        )
        .where(InventoryMovement.id == movement_id)
    )


def _apply_inventory_movement(
    session: Session,
    *,
    center_id: uuid.UUID,
    category: str,
    movement_type: str,
    quantity: int,
    reference_type: str | None,
    reference_id: uuid.UUID | None,
    description: str,
    occurred_at: datetime,
    registered_by_user_id: uuid.UUID,
    movement_id: uuid.UUID | None = None,
) -> InventoryMovement:
    """Apply one movement and its traceability event without committing.

    The caller owns the transaction so that a movement can be written together with
    the record that originates it (for example a production).
    """
    user = session.scalar(
        select(User).where(User.id == registered_by_user_id, User.is_active.is_(True))
    )
    if user is None:
        raise InventoryValidationError("El usuario registrador no existe o está inactivo.")

    balance = session.scalar(
        select(InventoryBalance)
        .options(selectinload(InventoryBalance.center))
        .join(InventoryBalance.center)
        .where(
            InventoryBalance.center_id == center_id,
            InventoryBalance.category == category,
            Center.is_active.is_(True),
        )
        .with_for_update()
    )
    if balance is None:
        raise InventoryValidationError(
            "No existe una existencia activa para el centro y la categoría indicados."
        )

    product = session.scalar(
        select(Product).where(Product.sku == CUYES_SKU, Product.is_active.is_(True))
    )
    if product is None:
        raise InventoryValidationError("El producto Cuyes no existe o está inactivo.")

    physical_before = balance.physical_quantity
    physical_after = physical_before + quantity
    if physical_after < balance.reserved_quantity:
        raise InventoryValidationError(
            "La cantidad del movimiento excede la existencia física disponible."
        )

    balance.physical_quantity = physical_after
    movement = InventoryMovement(
        id=movement_id or uuid.uuid4(),
        balance_id=balance.id,
        center_id=balance.center_id,
        category=balance.category,
        movement_type=movement_type,
        quantity=quantity,
        physical_quantity_before=physical_before,
        physical_quantity_after=physical_after,
        reference_type=reference_type,
        reference_id=reference_id,
        description=description,
        registered_by_user_id=user.id,
        occurred_at=occurred_at,
        center=balance.center,
        registered_by_user=user,
    )
    session.add(movement)
    session.flush()

    movement_label = MOVEMENT_LABELS[movement_type]
    event = TraceabilityEvent(
        id=uuid.uuid4(),
        event_type=INVENTORY_EVENT_TYPE,
        occurred_at=occurred_at.astimezone(UTC),
        recorded_by_user_id=user.id,
        center_id=balance.center_id,
        product_id=product.id,
        reference_type=INVENTORY_REFERENCE_TYPE,
        reference_id=movement.id,
        description=(
            f"{movement_label} registrada para {balance.category}: "
            f"{abs(quantity)} ejemplares."
        ),
        event_metadata={
            "category": balance.category,
            "movement_type": movement_type,
            "quantity": quantity,
            "physical_quantity_before": physical_before,
            "physical_quantity_after": physical_after,
            "source_reference_type": reference_type,
            "source_reference_id": str(reference_id) if reference_id is not None else None,
        },
    )
    session.add(event)
    return movement


def create_inventory_movement(
    session: Session,
    payload: InventoryMovementCreate,
    registered_by_user_id: uuid.UUID,
    *,
    movement_id: uuid.UUID | None = None,
) -> InventoryMovement:
    movement = _apply_inventory_movement(
        session,
        center_id=payload.center_id,
        category=payload.category,
        movement_type=payload.movement_type,
        quantity=payload.quantity,
        reference_type=payload.reference_type,
        reference_id=payload.reference_id,
        description=payload.description,
        occurred_at=payload.occurred_at,
        registered_by_user_id=registered_by_user_id,
        movement_id=movement_id,
    )
    session.commit()
    session.refresh(movement)
    return movement


def register_production_entry(
    session: Session,
    *,
    center_id: uuid.UUID,
    category: str,
    quantity: int,
    reference_type: str,
    reference_id: uuid.UUID,
    description: str,
    occurred_at: datetime,
    registered_by_user_id: uuid.UUID,
    movement_id: uuid.UUID | None = None,
) -> InventoryMovement:
    """Add produced guinea pigs to the physical stock (decision D-04).

    It flushes but does not commit: the production that originates the entry commits both.
    """
    if quantity <= 0:
        raise InventoryValidationError("La entrada por producción debe ser mayor que cero.")
    return _apply_inventory_movement(
        session,
        center_id=center_id,
        category=category,
        movement_type="PRODUCTION",
        quantity=quantity,
        reference_type=reference_type,
        reference_id=reference_id,
        description=description,
        occurred_at=occurred_at,
        registered_by_user_id=registered_by_user_id,
        movement_id=movement_id,
    )
