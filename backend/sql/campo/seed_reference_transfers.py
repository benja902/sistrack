"""Adds reference transfers to a LOCAL copy of the field schema (never run it against real data).

Usage (from any folder, with the field project's virtualenv and its DATABASE_URL/SECRET_KEY/DEBUG env vars):
    python seed_reference_transfers.py <path to the SITRAP repository>
"""
import os
import sys
import uuid
from datetime import datetime, timezone
from decimal import Decimal

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "repo")
sys.path.insert(0, REPO)
os.chdir(REPO)
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

from apps.accounts.models import Role, User  # noqa: E402
from apps.catalog.models import Location, Presentation, Product  # noqa: E402
from apps.sync.models import Device, SyncOperation  # noqa: E402
from apps.traceability.models import (  # noqa: E402
    Conformity,
    ConformityDetail,
    Lot,
    Transfer,
    TransferLine,
    TransferVersion,
)

now = datetime(2026, 10, 1, 12, 0, tzinfo=timezone.utc)
center = Location.objects.get(code="DEMO_LECHE")
product = Product.objects.get(code="DEMO_LECHE")
lot = Lot.objects.get()
producer = User.objects.get(username="demo_leche")


def user(username, name):
    obj, _ = User.objects.get_or_create(username=username, defaults={"name": name})
    obj.set_unusable_password()
    obj.save()
    return obj


driver = user("demo_lolo", "Lolo")
receiver = user("demo_maria", "María")
point, _ = Location.objects.get_or_create(
    code="DEMO_PUNTO", defaults={"name": "Punto de venta demo", "kind": "PUNTO_VENTA"}
)
presentation, _ = Presentation.objects.get_or_create(
    product=product, name="Bolsa 1 L", defaults={"content_base": Decimal("1")}
)
device, _ = Device.objects.get_or_create(user=producer, name="demo-device")


def operation(owner, kind, entity):
    return SyncOperation.objects.create(
        event_id=uuid.uuid4(), user=owner, device=device, type=kind, entity_id=entity,
        payload_hash="0" * 64, payload={}, occurred_at=now, state="APLICADA",
    )


def make_transfer(code, quantity, received=None, state="RECIBIDO", picked_up=True):
    """received=None means no reception yet; picked_up=False means the driver has not collected it."""
    transfer = Transfer.objects.create(code=code, creator=producer, state=state)
    version = TransferVersion.objects.create(
        transfer=transfer, number=1, origin=center, destination=point, emitter=producer,
        driver=driver, receiver=receiver, state="BORRADOR",
    )
    line = TransferLine.objects.create(
        version=version, lot=lot, presentation=presentation, units=quantity,
        content_base_snapshot=Decimal("1"), quantity=quantity,
    )
    version.state, version.published_at = "PUBLICADA", now
    version.save()
    transfer.current_version = version
    transfer.save()
    stages = []
    if picked_up:
        stages.append(("RECOGIDA", driver, quantity))
    if received is not None:
        stages.append(("RECEPCION", receiver, received))
    for stage, who, quantity_seen in stages:
        conformity = Conformity.objects.create(
            version=version, stage=stage, user=who, occurred_at=now,
            operation=operation(who, f"TRANSFER_{stage}", transfer.id),
        )
        ConformityDetail.objects.create(
            conformity=conformity, line=line, accepted_quantity=quantity_seen,
        )
    return transfer


make_transfer("ENT-DEMO-001", Decimal("3.000"), Decimal("3.000"))
make_transfer("ENT-DEMO-002", Decimal("2.000"), Decimal("1.500"))
make_transfer("ENT-DEMO-003", Decimal("1.000"), None, state="EN_CAMINO")
make_transfer("ENT-DEMO-004", Decimal("0.500"), None, state="PENDIENTE_RECOGIDA", picked_up=False)
print("transfers:", Transfer.objects.count())
