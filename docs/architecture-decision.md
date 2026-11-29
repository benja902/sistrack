# Decisión de arquitectura base

`docs/architecture.md` es la fuente canónica de arquitectura del proyecto. Para la Fase 1, el frontend usa React, TypeScript y Vite; cualquier referencia previa a Next.js queda reemplazada por esta decisión.

El repositorio se organiza como monorepo con `frontend/`, `backend/` y `docs/`. La comunicación entre interfaz, API y PostgreSQL se realiza mediante configuraciones de entorno. La integración futura de IA se hará exclusivamente a través de servicios controlados por FastAPI.

## Decisiones posteriores

- **Integración con el sistema de campo (2026-11-29).** Administración y campo son dos sistemas con backends distintos
  (FastAPI y Django) sobre una misma base PostgreSQL en Supabase. Administración **lee** los datos de campo mediante
  vistas SQL de solo lectura (esquema `admin_read`) y nunca escribe en ellos. Detalle en
  `docs/integracion-campo.md` y decisiones D-14 a D-16 y D-28 a D-31 en `docs/decisions.md`.
- **Sesión (2026-11-28).** Token de 12 horas con renovación silenciosa y sin cierre por inactividad (D-23).
