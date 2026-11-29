# Sitrack: guía para retomar el trabajo

Proyecto de tesis: sistema de información para mejorar la trazabilidad de productos (leche y cuyes) de los centros de
producción Kotosh y Canchán. Idioma de trabajo: **español**. Hablar con claridad y sin jerga innecesaria: el usuario
no es técnico en todos los temas.

## Leer primero, en este orden

1. `docs/status.md`: estado, siguientes pasos y qué depende de otra persona.
2. `docs/decisions.md`: decisiones funcionales vigentes. **Es la fuente de verdad**: si otro documento la contradice,
   prevalece esta.
3. `docs/integracion-campo.md`: cómo administración lee el sistema de campo, y cómo probarlo.

## Qué es este repositorio

Es la **parte de administración**. Existe otro sistema, **campo (SITRAP)**, de otro desarrollador
(https://github.com/leonardopablo/SITRAP, rama `main`; la rama `agente-backend` está desactualizada). Campo registra la
operación de leche y cuyes. Administración **lee** esos datos de una base compartida en Supabase, mediante vistas SQL de
solo lectura (esquema `admin_read`), y es dueña de: **incidencias por diferencia, IA, trazabilidad, Reportes e Inicio**.
Administración **nunca escribe** en las tablas de campo.

- Backend: FastAPI + SQLAlchemy + Alembic, PostgreSQL. Carpeta `backend/` (adaptadores en `backend/app/integration/campo/`,
  vistas del contrato en `backend/sql/campo/`).
- Frontend: React + TypeScript + Vite + Tailwind. Carpeta `frontend/`.
- Despliegue: Vercel (frontend y API) con Supabase.

## Ramas y etiquetas

- Trabajar en **`integracion-campo`**. No trabajar en `main`.
- Etiqueta `estado-pre-integracion`: punto de retorno anterior a la integración (ya está en GitHub).
- **No subir `main`** a GitHub sin que el usuario lo pida: Vercel podría desplegarlo.
- Pedir confirmación antes de cualquier `push`, despliegue o migración sobre una base real.

## Comandos

```powershell
# Backend (desde backend/)
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m ruff check app tests     # hay 1 error previo en tests/test_traceability.py

# Frontend (desde frontend/)
npx tsc --noEmit -p .
npx eslint src
npx vitest run
```

Pruebas contra el esquema real de campo (opcionales): ver `docs/integracion-campo.md`. Requieren una PostgreSQL local con
las migraciones de campo y la variable `CAMPO_TEST_DATABASE_URL`.

## Reglas que no se deben romper

- Con `DATA_SOURCE=campo` los datos vienen de campo y las pantallas son de **consulta** (D-02, D-28, D-29). No agregar
  formularios ni botones que escriban sobre datos de campo.
- El flujo local de cuyes (7 categorías, solicitud, disponibilidad, pago, autorización) está **congelado** (D-33). La
  clasificación vigente de cuyes es la de campo (D-32). No agregarle funciones.
- Las vistas `admin_read` son un contrato: las columnas nuevas se agregan **al final**; no se renombran ni se quitan.
- Los centros son `Kotosh` y `Canchán` (códigos `KOTOSH` y `CANCHAN`).
- Sin recepción no hay diferencia: se muestra vacía, nunca cero.
- La migración `20261128_0010` (cuyes propios) **no está aplicada** en ninguna base; no aplicarla sin decidirlo con el usuario.
- No leer ni mostrar valores de `.env` ni claves. No versionar secretos.

## Trampas conocidas

- En el entorno Windows de esta herramienta, las barras invertidas `\\` dentro de scripts pueden colapsarse y producir
  caracteres de control en los documentos (`\17`, `\b`). Escribir rutas con `/` en documentos y revisar el resultado.
- Los avisos "LF will be replaced by CRLF" de git son normales aquí.
- La IA profunda (Gemini, contexto, auditoría) se trabaja en **otro chat**; ver `AI_MODULE.md`. No reorganizar esa parte.

## Al terminar una tarea

Actualizar `docs/status.md` (y `docs/decisions.md` si hubo una decisión), commitear en `integracion-campo` con mensaje
descriptivo en español, y seguir las instrucciones de atribución que indique la sesión.
