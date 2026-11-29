# Arquitectura del Sistema


# 1. Arquitectura general

El sistema tendrá una arquitectura cliente-servidor separada en capas:

Usuario

↓

Frontend Web / PWA

↓

Backend API

↓

Base de datos


La solución estará preparada para futuras integraciones con inteligencia artificial.


# 2. Frontend

## Tecnología principal

React + TypeScript + Vite


## Librerías principales

- React Router
- Tailwind CSS
- shadcn/ui
- Lucide Icons
- React Query
- Recharts


## Responsabilidades

El frontend será responsable de:

- Portal administrativo.
- Interfaces operativas.
- Consulta de trazabilidad.
- Dashboard.
- Reportes.
- Asistente inteligente.


## Organización real (actualizada el 2026-11-29)

frontend/src/

├── app/            (router)
├── components/     (layout/ y ui/: sistema de componentes)
├── features/       (auth, ai, dashboard, production, inventory, requests, logistics, incidents, traceability)
├── pages/
├── services/       (cliente HTTP)
├── hooks/ · types/ · utils/ · styles/ · test/

La lista siguiente es la organización originalmente prevista y se conserva como referencia:

├── components/
├── layouts/
├── pages/
├── features/
├── services/
├── hooks/
├── types/
└── utils/


# 3. Backend

## Tecnología principal

Python + FastAPI


## Librerías

- Pydantic
- SQLAlchemy
- Alembic
- JWT Authentication
- Uvicorn


## Responsabilidades

El backend manejará:

- Autenticación.
- Usuarios y roles.
- Reglas del negocio.
- Procesamiento de trazabilidad.
- Conciliaciones.
- Incidencias.
- Reportes.
- Servicios IA.


## Organización real (actualizada el 2026-11-29)

backend/

├── app/api/v1/routes/      (rutas HTTP)
├── app/modules/            (ai, authentication, catalog, identity, incidents, inventory, logistics, production, requests, traceability)
├── app/integration/campo/  (adaptadores de solo lectura sobre las vistas admin_read del sistema de campo)
├── app/core · app/db       (configuración, seguridad, sesión de base de datos)
├── alembic/                (migraciones)
├── sql/campo/              (vistas del contrato con campo y datos de referencia)
└── tests/

La lista siguiente es la organización originalmente prevista y se conserva como referencia:

├── auth/
├── users/
├── production/
├── inventory/
├── logistics/
├── traceability/
├── incidents/
├── reports/
└── ai/


# 4. Base de datos

## Tecnología

PostgreSQL


## Plataforma recomendada

Supabase PostgreSQL


## ORM

SQLAlchemy


## Migraciones

Alembic


# 5. Modelo general de datos

Entidades principales:

- Usuario
- Rol
- Centro
- Producto
- Producción
- Lote
- Inventario
- Movimiento
- Solicitud
- Despacho
- Recepción
- Incidencia
- Evento de trazabilidad

## Identidad del lote inicial de leche

En el alcance actual no existe una tabla genérica de lotes. Una producción de
leche genera exactamente un lote inicial:

- `milk_productions.id` es la identidad interna persistente del lote.
- `milk_productions.lot_code` es su identificador legible de negocio.
- La futura Logística relacionará el despacho de leche mediante
  `milk_production_id`.

Esta decisión evita introducir una abstracción de lotes antes de que exista un
caso funcional que la requiera.


# 6. Eventos de trazabilidad

La trazabilidad se construirá mediante eventos.

Ejemplo:

Producción registrada

↓

Despacho generado

↓

Traslado en custodia

↓

Recepción registrada

↓

Incidencia generada


Cada evento debe almacenar:

- Fecha.
- Usuario registrador.
- Actor relacionado.
- Centro.
- Referencia.
- Descripción.


# 7. Inteligencia artificial

La IA estará integrada mediante el backend.


Arquitectura:

Usuario

↓

Frontend

↓

Backend FastAPI

↓

Servicio IA

↓

Function Calling

↓

Consultas controladas

↓

Base de datos


Nunca:

Frontend
→
IA
→
Base de datos


# 8. Futuras capacidades IA

La arquitectura debe permitir:

## RAG

Tecnologías futuras:

- LangChain.
- LlamaIndex.
- pgvector.
- Embeddings.


## OCR

Para:

- Boletas.
- Documentos.
- Formatos físicos.


## Machine Learning

Para:

- Predicción de producción.
- Detección de anomalías.
- Análisis histórico.


# 9. Despliegue

## Frontend

Vercel


## Backend

Railway o Render


## Base de datos

Supabase PostgreSQL


Arquitectura desplegada:

Usuario

↓

Vercel

↓

React

↓

FastAPI

↓

Supabase PostgreSQL
