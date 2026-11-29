"""Adds reference cuyes sales to a LOCAL copy of the field schema (never run it against real data).

Run seed_reference_cuyes.py first (it creates the centers and the users this script reuses).
Creates four orders in different states: solicitada, reservada sin pagar, pagada y entregada.

Usage (from any folder, with the field project's virtualenv and its DATABASE_URL/SECRET_KEY/DEBUG env vars):
    python seed_reference_ventas.py <path to the SITRAP repository>
"""
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "repo")
sys.path.insert(0, REPO)
os.chdir(REPO)
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

from apps.accounts.models import User  # noqa: E402
from apps.catalog.models import Location  # noqa: E402
from apps.cuyes.models import (  # noqa: E402
    Movement,
    PaymentEvidence,
    ReservationDetail,
    SaleDelivery,
    SaleDispatch,
    SaleLine,
    SaleOrder,
    SalePayment,
    SalePreparation,
    SaleReservation,
)
from apps.sync.models import Device, SyncOperation  # noqa: E402

NOW = datetime(2026, 10, 2, 15, 0, tzinfo=timezone.utc)
kotosh = Location.objects.get(code="KOTOSH")
point, _ = Location.objects.get_or_create(
    code="DEMO_PUNTO_CUY", defaults={"name": "Punto de venta Huánuco", "kind": "PUNTO_VENTA"}
)
manager = User.objects.get(username="demo_galponero")
driver, _ = User.objects.get_or_create(username="demo_conductor", defaults={"name": "Carlos Conductor"})
driver.set_unusable_password()
driver.save()
device, _ = Device.objects.get_or_create(user=manager, name="demo-cuyes-device")


def operation(kind, entity):
    event = uuid.uuid4()
    return SyncOperation.objects.create(
        event_id=event, user=manager, device=device, type=kind, entity_id=entity,
        payload_hash="0" * 64, payload={}, occurred_at=NOW, state="APLICADA",
    )


def order(code, state, mode, client, lines, **extra):
    total = sum(Decimal(unit_price) * units for _, _, units, unit_price in lines)
    sale = SaleOrder.objects.create(
        code=code, center=kotosh, client_name=client, mode=mode,
        point=point if mode == "PUNTO" else None, manager=manager,
        driver=driver if mode == "PUNTO" else None, state=state, total=total,
        reason="Venta de demostración", **extra,
    )
    for category, quality, units, unit_price in lines:
        SaleLine.objects.create(
            order=sale, kind="UNIDAD", units=units, animal_count=units, category=category,
            quality=quality, billing_unit="UN", unit_price=Decimal(unit_price),
            total=Decimal(unit_price) * units,
        )
    return sale


def reserve(sale, state, lines):
    reservation = SaleReservation.objects.create(
        order=sale, center=kotosh, state=state, expires_at=NOW + timedelta(days=2),
    )
    for category, quality, units, _ in lines:
        ReservationDetail.objects.create(
            reservation=reservation, category=category, quality=quality, quantity=units,
        )


def pay(sale):
    evidence = PaymentEvidence.objects.create(
        uploader=manager, storage_name=f"demo/{sale.code}.png", digest="0" * 64,
        content_type="image/png", size=1,
    )
    SalePayment.objects.create(
        order=sale, amount=sale.total, currency="PEN", method="Yape", reference=f"OP-{sale.code}",
        evidence=evidence, validated_by=manager, operation=operation("CUY_SALE_PAY", sale.id),
    )


lines1 = [("MACHO", "A", 10, "35.00")]
order("VTA-DEMO-001", "SOLICITADO", "DIRECTO", "Cliente Uno", lines1)

lines2 = [("HEMBRA", "A", 6, "40.00"), ("MACHO", "B", 4, "30.00")]
sale2 = order("VTA-DEMO-002", "RESERVADO", "PUNTO", "Cliente Dos", lines2)
reserve(sale2, "IMPAGA", lines2)

lines3 = [("HEMBRA", "B", 8, "38.00")]
sale3 = order("VTA-DEMO-003", "PAGADO", "PUNTO", "Cliente Tres", lines3)
reserve(sale3, "PAGADA", lines3)
pay(sale3)

lines4 = [("MACHO", "A", 12, "35.00")]
sale4 = order("VTA-DEMO-004", "ENTREGADO", "DIRECTO", "Cliente Cuatro", lines4)
reserve(sale4, "CONSUMIDA", lines4)
pay(sale4)
preparation = SalePreparation.objects.create(order=sale4, author=manager)
dispatch_id = uuid.uuid4()
movement = Movement.objects.create(
    id=dispatch_id, operation=operation("CUY_DISPATCH", dispatch_id), kind="DISPATCH", actor=manager,
    date=NOW.date(), reason="Salida por venta VTA-DEMO-004", metadata={},
)
SaleDispatch.objects.create(order=sale4, movement=movement, actor=manager, preparation=preparation)
SaleDelivery.objects.create(
    order=sale4, stage="ENTREGA_CLIENTE", registered_by=manager,
    physical_responsible="Cliente Cuatro", reference="PIN verificado",
)

print("orders:", SaleOrder.objects.count(), "lines:", SaleLine.objects.count())
