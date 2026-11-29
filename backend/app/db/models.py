"""Import all models so Alembic can discover metadata and relationships."""

from app.modules.ai.models import AiLog
from app.modules.catalog.models import Center, Product
from app.modules.identity.models import OperationalActor, Role, User
from app.modules.incidents.models import Incident
from app.modules.inventory.models import InventoryBalance, InventoryMovement
from app.modules.logistics.models import Dispatch, Reception
from app.modules.production.models import GuineaPigProduction, MilkProduction, MilkProductionDetail
from app.modules.requests.models import GuineaPigRequest, InventoryReservation
from app.modules.traceability.models import TraceabilityEvent

__all__ = [
    "AiLog",
    "Center",
    "Dispatch",
    "GuineaPigProduction",
    "InventoryBalance",
    "Incident",
    "InventoryMovement",
    "InventoryReservation",
    "MilkProduction",
    "MilkProductionDetail",
    "OperationalActor",
    "Product",
    "Reception",
    "GuineaPigRequest",
    "Role",
    "TraceabilityEvent",
    "User",
]
