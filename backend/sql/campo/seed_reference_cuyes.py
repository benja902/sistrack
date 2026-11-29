"""Adds reference cuyes inventory to a LOCAL copy of the field schema (never run it against real data).

Creates two centers (KOTOSH, CANCHAN), sheds, pens, lots, occupations, balances and a small Kardex
(apertura, nacimiento, destete, traslado, muerte). Balances and ledger lines are kept consistent, so
the sum of each bucket's movements equals its balance.

Usage (from any folder, with the field project's virtualenv and its DATABASE_URL/SECRET_KEY/DEBUG env vars):
    python seed_reference_cuyes.py <path to the SITRAP repository>
"""
import os
import sys
import uuid
from datetime import date, datetime, timezone

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "repo")
sys.path.insert(0, REPO)
os.chdir(REPO)
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

from apps.accounts.models import User  # noqa: E402
from apps.catalog.models import Location  # noqa: E402
from apps.cuyes.models import (  # noqa: E402
    Balance,
    CuyLot,
    CountDetail,
    LedgerLine,
    Movement,
    Occupation,
    Pen,
    PhysicalCount,
    Shed,
)
from apps.sync.models import Device, SyncOperation  # noqa: E402

NOW = datetime(2026, 10, 1, 12, 0, tzinfo=timezone.utc)


def user(username, name):
    obj, _ = User.objects.get_or_create(username=username, defaults={"name": name})
    obj.set_unusable_password()
    obj.save()
    return obj


galponero = user("demo_galponero", "Gladys Galponera")
device, _ = Device.objects.get_or_create(user=galponero, name="demo-cuyes-device")


def center(code, name):
    obj, _ = Location.objects.get_or_create(code=code, defaults={"name": name, "kind": "CENTRO"})
    return obj


kotosh, canchan = center("KOTOSH", "Kotosh"), center("CANCHAN", "Canchán")


def shed(c, code, name):
    return Shed.objects.get_or_create(center=c, code=code, defaults={"name": name})[0]


def pen(s, code, purpose, capacity=200):
    return Pen.objects.get_or_create(code=code, defaults={"shed": s, "purpose": purpose, "capacity": capacity})[0]


k_shed, c_shed = shed(kotosh, "G1", "Galpón 1"), shed(canchan, "G1", "Galpón 1")
k_mat = pen(k_shed, "K-G1-P1", "MATERNIDAD")
k_rec = pen(k_shed, "K-G1-P2", "RECRIA_HEMBRAS")
k_aca = pen(k_shed, "K-G1-P3", "ACABADO")
c_mat = pen(c_shed, "C-G1-P1", "MATERNIDAD")


def lot(provenance, opened_on):
    return CuyLot.objects.create(provenance=provenance, opened_on=opened_on)


def occupation(l, p, started_on):
    return Occupation.objects.create(lot=l, pen=p, started_on=started_on)


def snapshot(occ):
    return {
        "center_id": str(occ.pen.shed.center_id), "center": occ.pen.shed.center.name,
        "pen_id": str(occ.pen_id), "shed_id": str(occ.pen.shed_id), "shed": occ.pen.shed.code,
        "pen": occ.pen.code, "lot_id": str(occ.lot_id), "provenance": occ.lot.provenance,
    }


def movement(kind, day, reason, lines):
    """lines: list of (occupation, category, quality, delta). Keeps balances equal to the ledger."""
    event = uuid.uuid4()
    operation = SyncOperation.objects.create(
        event_id=event, user=galponero, device=device, type=f"CUY_{kind}", entity_id=event,
        payload_hash="0" * 64, payload={}, occurred_at=NOW, state="APLICADA",
    )
    mov = Movement.objects.create(
        id=event, operation=operation, kind=kind, actor=galponero, date=day, reason=reason, metadata={},
    )
    for occ, category, quality, delta in lines:
        balance, _ = Balance.objects.get_or_create(occupation=occ, category=category, quality=quality)
        balance.quantity += delta
        balance.save(update_fields=["quantity"])
        LedgerLine.objects.create(
            movement=mov, occupation=occ, category=category, quality=quality, delta=delta, snapshot=snapshot(occ),
        )
    return mov


# Kotosh: maternidad con reproductores y lactantes, recría de hembras y un lote de acabado.
lot_a = lot("Planta de reproductores 2026", date(2026, 8, 1))
occ_a = occupation(lot_a, k_mat, date(2026, 8, 1))
movement("OPEN", date(2026, 8, 1), "Apertura de inventario", [
    (occ_a, "HEMBRA", "A", 40), (occ_a, "MACHO", "A", 8),
])
movement("BIRTH", date(2026, 9, 5), "Nacimientos de la semana", [(occ_a, "LACTANTE", "SIN_CLASIFICAR", 60)])
movement("DEATH", date(2026, 9, 8), "Mortalidad de lactantes", [(occ_a, "LACTANTE", "SIN_CLASIFICAR", -4)])

lot_b = lot("Destete septiembre", date(2026, 9, 20))
occ_b = occupation(lot_b, k_rec, date(2026, 9, 20))
movement("WEAN", date(2026, 9, 20), "Destete de lactantes", [
    (occ_a, "LACTANTE", "SIN_CLASIFICAR", -30),
    (occ_b, "HEMBRA", "B", 18), (occ_b, "HEMBRA", "C", 6),
])

lot_c = lot("Lote de acabado", date(2026, 9, 1))
occ_c = occupation(lot_c, k_aca, date(2026, 9, 1))
movement("OPEN", date(2026, 9, 1), "Apertura de inventario", [
    (occ_c, "MACHO", "A", 35), (occ_c, "MACHO", "B", 15), (occ_c, "HEMBRA", "A", 20),
])
movement("DEATH", date(2026, 9, 25), "Mortalidad en acabado", [(occ_c, "MACHO", "B", -2)])

# Canchán: una maternidad con apertura y un nacimiento.
lot_d = lot("Reproductores Canchán", date(2026, 8, 15))
occ_d = occupation(lot_d, c_mat, date(2026, 8, 15))
movement("OPEN", date(2026, 8, 15), "Apertura de inventario", [
    (occ_d, "HEMBRA", "A", 25), (occ_d, "MACHO", "A", 5),
])
movement("BIRTH", date(2026, 9, 28), "Nacimientos", [(occ_d, "LACTANTE", "SIN_CLASIFICAR", 22)])

# Conteo físico de acabado en Kotosh: MACHO B esperado 13, observado 11 (diferencia -2); MACHO A sin diferencia.
count = PhysicalCount.objects.create(pen=k_aca, date=date(2026, 9, 30), author=galponero, state="APLICADO")
CountDetail.objects.create(count=count, occupation=occ_c, category="MACHO", quality="B", expected=13, observed=11)
CountDetail.objects.create(count=count, occupation=occ_c, category="MACHO", quality="A", expected=35, observed=35)

print("balances:", Balance.objects.count(), "movements:", Movement.objects.count(),
      "ledger lines:", LedgerLine.objects.count())
