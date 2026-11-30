"""Adds reference physical counts to a LOCAL copy of the field schema (never run it against real data).

Run seed_reference_cuyes.py first. Creates one count waiting for admin review (with a difference of -3)
and one rejected count, besides the applied count that seed_reference_cuyes.py already creates.

Usage (from any folder, with the field project's virtualenv and its DATABASE_URL/SECRET_KEY/DEBUG env vars):
    python seed_reference_conteos.py <path to the SITRAP repository>
"""
import os
import sys
from datetime import date, datetime, timezone

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "repo")
sys.path.insert(0, REPO)
os.chdir(REPO)
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

from apps.accounts.models import User  # noqa: E402
from apps.cuyes.models import CountDetail, Occupation, PhysicalCount  # noqa: E402

author = User.objects.get(username="demo_galponero")
reviewer = User.objects.filter(username="demo_conductor").first() or author

maternity = Occupation.objects.get(pen__code="K-G1-P1")
recria = Occupation.objects.get(pen__code="K-G1-P2")

pending = PhysicalCount.objects.create(
    pen=maternity.pen, date=date(2026, 10, 1), author=author, state="PENDIENTE",
    reason="Conteo mensual de octubre",
)
CountDetail.objects.create(count=pending, occupation=maternity, category="HEMBRA", quality="A", expected=40, observed=37)
CountDetail.objects.create(count=pending, occupation=maternity, category="LACTANTE", quality="SIN_CLASIFICAR", expected=26, observed=26)

rejected = PhysicalCount.objects.create(
    pen=recria.pen, date=date(2026, 10, 1), author=author, state="RECHAZADO", reviewed_by=reviewer,
    reviewed_at=datetime(2026, 10, 2, 14, 0, tzinfo=timezone.utc), reason="Conteo repetido: error de digitación",
)
CountDetail.objects.create(count=rejected, occupation=recria, category="HEMBRA", quality="B", expected=18, observed=8)

print("counts:", PhysicalCount.objects.count(), "details:", CountDetail.objects.count())
