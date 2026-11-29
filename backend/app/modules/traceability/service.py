import uuid

from sqlalchemy import String, cast, func, literal, or_, select, union_all
from sqlalchemy.orm import Session, joinedload, selectinload

from app.modules.catalog.models import Center, Product
from app.modules.incidents.models import Incident
from app.modules.inventory.models import InventoryBalance, InventoryMovement
from app.modules.logistics.models import Dispatch, Reception
from app.modules.production.models import MilkProduction
from app.modules.requests.models import GuineaPigRequest

from .models import TraceabilityEvent


def list_traceability_references(
    session: Session,
    center_code: str | None = None,
    search: str | None = None,
    limit: int = 20,
) -> list[dict]:
    """Find real references in one bounded query for the traceability picker."""
    sources = (
        (
            "production",
            MilkProduction.lot_code,
            MilkProduction.created_at,
            select(MilkProduction).join(Center, MilkProduction.center_id == Center.id)
            .join(Product, MilkProduction.product_id == Product.id),
        ),
        (
            "request",
            GuineaPigRequest.request_code,
            GuineaPigRequest.created_at,
            select(GuineaPigRequest)
            .join(InventoryBalance, GuineaPigRequest.inventory_balance_id == InventoryBalance.id)
            .join(Center, InventoryBalance.center_id == Center.id)
            .join(Product, GuineaPigRequest.product_id == Product.id),
        ),
        (
            "dispatch",
            Dispatch.dispatch_code,
            Dispatch.created_at,
            select(Dispatch).join(Center, Dispatch.center_id == Center.id)
            .join(Product, Dispatch.product_id == Product.id),
        ),
        (
            "incident",
            Incident.incident_code,
            Incident.created_at,
            select(Incident).join(Reception, Incident.reception_id == Reception.id)
            .join(Dispatch, Reception.dispatch_id == Dispatch.id)
            .join(Center, Dispatch.center_id == Center.id)
            .join(Product, Dispatch.product_id == Product.id),
        ),
    )
    pattern = f"%{search.strip().upper()}%" if search and search.strip() else None
    branches = []
    for kind, code, created_at, base in sources:
        statement = base.with_only_columns(
            literal(kind).label("kind"),
            code.label("code"),
            Product.name.label("product_name"),
            Center.name.label("center_name"),
            created_at.label("created_at"),
        )
        if center_code:
            statement = statement.where(func.upper(Center.code) == center_code.upper())
        if pattern:
            statement = statement.where(
                or_(func.upper(code).like(pattern), func.upper(Product.name).like(pattern))
            )
        branches.append(statement)
    references = union_all(*branches).subquery()
    statement = select(references).order_by(references.c.created_at.desc()).limit(limit)
    return [dict(row) for row in session.execute(statement).mappings()]


def _related_reference_ids(session: Session, search: str) -> set[uuid.UUID]:
    references: set[uuid.UUID] = set()
    normalized_search = search.upper()
    production_id, request_id, dispatch_id, incident_id = session.execute(
        select(
            select(MilkProduction.id)
            .where(func.upper(MilkProduction.lot_code) == normalized_search)
            .scalar_subquery(),
            select(GuineaPigRequest.id)
            .where(func.upper(GuineaPigRequest.request_code) == normalized_search)
            .scalar_subquery(),
            select(Dispatch.id)
            .where(func.upper(Dispatch.dispatch_code) == normalized_search)
            .scalar_subquery(),
            select(Incident.id)
            .where(func.upper(Incident.incident_code) == normalized_search)
            .scalar_subquery(),
        )
    ).one()
    dispatch_options = (joinedload(Dispatch.reception).joinedload(Reception.incident),)
    dispatch = (
        session.get(Dispatch, dispatch_id, options=dispatch_options)
        if dispatch_id is not None
        else None
    )

    if production_id is not None:
        references.add(production_id)
        dispatch = session.scalar(
            select(Dispatch)
            .options(*dispatch_options)
            .where(Dispatch.milk_production_id == production_id)
        )
    if request_id is not None:
        references.add(request_id)
        dispatch = session.scalar(
            select(Dispatch)
            .options(*dispatch_options)
            .where(Dispatch.guinea_pig_request_id == request_id)
        )
    if incident_id is not None:
        references.add(incident_id)
        reception = session.scalar(
            select(Reception)
            .options(joinedload(Reception.dispatch).joinedload(Dispatch.reception).joinedload(Reception.incident))
            .join(Incident)
            .where(Incident.id == incident_id)
        )
        if reception is not None:
            references.add(reception.id)
            dispatch = reception.dispatch
    if dispatch is not None:
        references.add(dispatch.id)
        if dispatch.milk_production_id is not None:
            references.add(dispatch.milk_production_id)
        if dispatch.guinea_pig_request_id is not None:
            references.add(dispatch.guinea_pig_request_id)
        reception = dispatch.reception
        if reception is not None:
            references.add(reception.id)
            linked_incident = reception.incident
            if linked_incident is not None:
                references.add(linked_incident.id)
        references.update(
            session.scalars(
                select(InventoryMovement.id).where(
                    InventoryMovement.reference_type == "dispatch",
                    InventoryMovement.reference_id == dispatch.id,
                )
            ).all()
        )
    return references


def list_traceability_events(
    session: Session,
    center_code: str | None = None,
    search: str | None = None,
    limit: int = 200,
    *,
    references: set[tuple[str, uuid.UUID]] | None = None,
) -> list[TraceabilityEvent]:
    statement = (
        select(TraceabilityEvent)
        .options(
            joinedload(TraceabilityEvent.recorded_by_user),
            joinedload(TraceabilityEvent.operational_actor),
            joinedload(TraceabilityEvent.center),
            joinedload(TraceabilityEvent.product),
        )
        .order_by(TraceabilityEvent.occurred_at.desc(), TraceabilityEvent.recorded_at.desc())
        .limit(limit)
    )
    if center_code:
        statement = statement.where(
            TraceabilityEvent.center.has(func.upper(Center.code) == center_code.upper())
        )
    if references is not None:
        if not references:
            return []
        references = set(references)
        dispatch_ids = {ref for kind, ref in references if kind == "dispatch"}
        if dispatch_ids:
            references.update(
                ("inventory_movement", movement_id)
                for movement_id in session.scalars(
                    select(InventoryMovement.id).where(
                        InventoryMovement.reference_type == "dispatch",
                        InventoryMovement.reference_id.in_(dispatch_ids),
                    )
                ).all()
            )
        statement = statement.where(
            or_(
                *[
                    (TraceabilityEvent.reference_type == kind)
                    & (TraceabilityEvent.reference_id == ref)
                    for kind, ref in references
                ]
            )
        )
    normalized_search = search.strip() if search else None
    if normalized_search:
        pattern = f"%{normalized_search}%"
        related_ids = _related_reference_ids(session, normalized_search)
        conditions = [
            TraceabilityEvent.event_type.ilike(pattern),
            TraceabilityEvent.description.ilike(pattern),
            cast(TraceabilityEvent.reference_id, String).ilike(pattern),
            cast(TraceabilityEvent.event_metadata, String).ilike(pattern),
        ]
        if related_ids:
            conditions.append(TraceabilityEvent.reference_id.in_(related_ids))
        statement = statement.where(or_(*conditions))
    return list(session.scalars(statement).all())


def get_traceability_event(session: Session, event_id: uuid.UUID) -> TraceabilityEvent | None:
    return session.scalar(
        select(TraceabilityEvent)
        .options(selectinload(TraceabilityEvent.center), selectinload(TraceabilityEvent.product))
        .where(TraceabilityEvent.id == event_id)
    )


def get_traceability_dispatch_id(session: Session, event: TraceabilityEvent) -> uuid.UUID | None:
    """Resolve existing reception/request/movement references without fuzzy searches."""
    if event.reference_type == "reception":
        reception = session.get(Reception, event.reference_id)
        return reception.dispatch_id if reception else None
    if event.reference_type == "guinea_pig_request":
        return session.scalar(
            select(Dispatch.id).where(Dispatch.guinea_pig_request_id == event.reference_id)
        )
    if event.reference_type == "inventory_movement":
        movement = session.get(InventoryMovement, event.reference_id)
        if movement and movement.reference_type == "dispatch":
            return movement.reference_id
    return None
