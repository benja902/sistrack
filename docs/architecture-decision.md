# Decisión de arquitectura base

`docs/architecture.md` es la fuente canónica de arquitectura del proyecto. Para la Fase 1, el frontend usa React, TypeScript y Vite; cualquier referencia previa a Next.js queda reemplazada por esta decisión.

El repositorio se organiza como monorepo con `frontend/`, `backend/` y `docs/`. La comunicación entre interfaz, API y PostgreSQL se realiza mediante configuraciones de entorno. La integración futura de IA se hará exclusivamente a través de servicios controlados por FastAPI.
