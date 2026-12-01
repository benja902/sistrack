"""Prepares a LOCAL copy of the field schema so administration can call field's API (never run it on real data).

Creates the CUYES product enabled in the KOTOSH center and a dedicated ADMIN service account.
The password comes from the environment so it is never written in the repository.

Usage (field project's virtualenv and its DATABASE_URL/SECRET_KEY/DEBUG env vars):
    ADMIN_SERVICE_PASSWORD=... python seed_reference_admin_api.py <path to the SITRAP repository>
"""
import os
import sys
from datetime import datetime, timedelta, timezone

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "repo")
sys.path.insert(0, REPO)
os.chdir(REPO)
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

from apps.accounts.models import RoleAssignment, User  # noqa: E402
from apps.catalog.models import CenterProduct, Location, Product, Unit  # noqa: E402

password = os.environ.get("ADMIN_SERVICE_PASSWORD")
if not password:
    raise SystemExit("Defina ADMIN_SERVICE_PASSWORD (12 caracteres o más).")

unit, _ = Unit.objects.get_or_create(code="UN", defaults={"name": "Unidad"})
product, _ = Product.objects.get_or_create(code="CUYES", defaults={"unit": unit, "name": "Cuyes"})
for code in ("KOTOSH", "CANCHAN"):
    center = Location.objects.get(code=code)
    CenterProduct.objects.update_or_create(center=center, product=product, defaults={"enabled": True})

user, _ = User.objects.get_or_create(username="admin_sitrack", defaults={"name": "Administración Sitrack"})
user.set_password(password)
user.password_change_required = False
user.save()
RoleAssignment.objects.get_or_create(
    user=user, role_id="ADMIN", scope="GLOBAL",
    defaults={"starts_at": datetime.now(timezone.utc) - timedelta(days=1)},
)
# Conductor con rol TRANSPORTE vigente en Kotosh (el usuario lo crea seed_reference_ventas.py).
driver = User.objects.filter(username="demo_conductor").first()
if driver:
    RoleAssignment.objects.get_or_create(
        user=driver, role_id="TRANSPORTE", scope="UBICACION", location=Location.objects.get(code="KOTOSH"),
        defaults={"starts_at": datetime.now(timezone.utc) - timedelta(days=1)},
    )
print("service account:", user.username, "| centers with cuyes:", CenterProduct.objects.filter(
    product=product, enabled=True).count())
