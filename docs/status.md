# Estado del proyecto

Última actualización: 2026-11-29. Decisiones: [decisions.md](decisions.md). Integración con campo:
[integracion-campo.md](integracion-campo.md). Guía para retomar el trabajo: `CLAUDE.md` en la raíz.

## En una frase

Administración (este repositorio) es un portal propio de supervisión, incidencias por diferencia, trazabilidad e IA que
**lee** los datos que registra el sistema de campo (SITRAP, de otro desarrollador) desde una base compartida en
Supabase. Hoy lee **leche** (producción, despachos y recepciones) e **inventario, ventas y conteos de cuyes**; faltan las acciones de
ADMIN, trazabilidad e incidencias.

## Dónde está el código

| Qué | Dónde |
| --- | --- |
| Rama de trabajo | `integracion-campo` (la integración y todo lo posterior al 2026-11-29) |
| Punto de retorno | etiqueta `estado-pre-integracion` (commit `14e49a8`), también en GitHub |
| `main` local | 12 commits por delante de GitHub; **no se ha subido** a propósito (Vercel podría desplegarlo) |
| Sistema de campo | https://github.com/leonardopablo/SITRAP, rama `main` (no `agente-backend`, que está desactualizada) |

## Verificación (2026-11-29)

| Comprobación | Resultado |
| --- | --- |
| Backend, pytest | 201 pasaron y 5 omitidas con la copia local de campo y su servidor Django (`CAMPO_TEST_DATABASE_URL`, `CAMPO_API_TEST_*`); sin ellos se omiten las pruebas de integración |
| Backend, ruff | 1 error que ya existía (línea larga en `tests/test_traceability.py`) |
| Frontend, vitest | 81 pasaron |
| Frontend, tsc y eslint | Sin errores |

La migración `20261128_0010` (cuyes propios de administración) **no se ha aplicado a ninguna base de datos**.

## Módulos

| Módulo | Estado |
| --- | --- |
| Producción de leche | Lee de campo (adaptador `app/integration/campo/milk.py`) con `DATA_SOURCE=campo` |
| Logística (despachos y recepciones de leche) | Lee de campo (`.../logistics.py`) |
| **Inventario de cuyes** | Lee de campo (`.../cuyes_inventory.py`, vistas `02_admin_read_cuyes_inventario.sql`): existencias por poza y lote y Kardex, solo consulta |
| **Ventas de cuyes** (pantalla Solicitudes) | Lee de campo (`.../cuyes_sales.py`, vistas `03_admin_read_cuyes_ventas.sql`): órdenes, reserva, pago, despacho y entrega. **Nueva venta, asignar conductor y cancelar** se hacen por la API de campo (`api_client.py`); faltan pago y PIN |
| **Conteos físicos de cuyes** (pestaña de Inventario) | Lee de campo (`.../cuyes_counts.py`, vistas `04_admin_read_cuyes_conteos.sql`), solo consulta |
| Producción y Logística de **cuyes** | Flujo local congelado (D-33) |
| Incidencias | Propia de administración. Falta abrirlas desde la diferencia de recepción: depende de D-18 (campo) |
| Trazabilidad | Pendiente: reconstruir con conformidades y correcciones de campo y las tres vistas (D-26) |
| IA | 3 operaciones con Gemini. El trabajo de IA profunda continúa en otra sesión |
| Inicio | Datos mock; pasa a datos reales después de Reportes (D-25) |
| Reportes | Pantalla explicativa; se construye después de la integración (D-21) |
| Configuración | Oculta del menú (D-20) |
| Sesión y login | 12 horas con renovación silenciosa, 401 global con aviso y esqueleto de carga (D-23) |
| Menú | Inicio, Operación (Producción, Inventario, Solicitudes, Logística), Incidencias, Trazabilidad, Reportes (D-19) |

## Qué se hizo y dónde

| Trabajo | Commits |
| --- | --- |
| 54 archivos pendientes: rendimiento del backend, sistema de componentes UI, identidad SITRAP | `fab1eac`, `ec68fb0`, `a714b61` |
| Sesión de 12 horas, renovación, 401 global y esqueleto | `283f8c2`, `e47241c` |
| Menú agrupado y Configuración oculta | `6c48a94` |
| Documentos versionados (`docs/` dejó de estar en `.gitignore`) | `66cbc80` |
| Producción de cuyes propia con entrada a inventario (**sin uso** desde D-28) | `49fc7cd`, `388d031` |
| Decisiones tras leer la rama `main` de campo | `14e49a8` |
| Adaptador de producción de leche y vistas `admin_read` | `3b62b59` |
| Adaptador de despachos y recepciones | `eb9012f` |
| Inventario de cuyes desde campo (vistas, adaptador, pantallas de consulta, siembra de prueba) | `59f7716` |
| Ventas de cuyes desde campo (vistas, adaptador, pantallas de consulta, siembra de prueba) | `24318a5` |
| Conteos físicos de cuyes desde campo, y verificación del esquema real contra GitHub | `be737b9` |
| Cliente de la API de campo y acción de ADMIN «crear venta», probada contra su Django real | `88acb4e` |
| Acciones de ADMIN «asignar conductor» y «cancelar venta» | ver el último commit de la rama |

## Siguientes pasos (en orden)

1. **Más acciones de ADMIN por la API de campo** (P-12; **crear venta, asignar conductor y cancelar ya están hechas**):
   revisar conteos, registrar pago (necesita subir el comprobante) y generar el PIN, en ese orden. Se construyen y prueban contra la
   copia local con el mismo cliente; en producción la API de campo debe estar alcanzable.
2. **Trazabilidad** con los datos de campo y las tres vistas (D-26, D-30).
3. **Incidencias desde la diferencia** de recepción, cuando campo permita una cantidad recibida distinta (D-18).
4. **Reportes** reutilizando las métricas y PDF de campo (D-21), y después **Inicio** con datos reales (D-25).
5. Retirar el código de cuyes propio sin uso y la migración `20261128_0010`, cuando se decida (D-28).

## Lo que depende de tu compañero (campo)

- Crear la cuenta de servicio y dejar su API alcanzable (ver la guía, sección 4).
- Seguir `guia-campo-despliegue-supabase.md` (publicar la base, ejecutar los 4 SQL y responder los puntos de entorno que le quedan; el esquema ya está verificado).

- Crear el esquema `admin_read` con las vistas de `backend/sql/campo/` (`01_...leche.sql` y después
  `02_...cuyes_inventario.sql`, `03_...cuyes_ventas.sql` y `04_...cuyes_conteos.sql`) y el usuario de solo lectura en Supabase. Antes debe publicar sus tablas.
- Opcional: un volcado solo del esquema de su base local (`pg_dump --schema-only`) para confirmar que coincide con GitHub.
- Permitir que la recepción de leche registre una cantidad recibida distinta (D-18).
- Publicar la base en Supabase. Hasta entonces todo se prueba contra una copia local de su esquema.
- Confirmar que los centros se llaman `Kotosh` y `Canchán` y qué **códigos** tienen en la base compartida (`KOTOSH` y
  `CANCHAN` en nuestras pruebas; su comando de demostración usa `0001` y `0002`).

## Decisiones abiertas

- **P-09:** contenido de Reportes (solo hace falta antes de construirlo).
- **P-11:** si las diferencias del conteo físico mensual de cuyes abren incidencias.

## Incoherencias abiertas

- **Solicitudes de cuyes: el ADMIN opera en campo; ya están crear venta, asignar conductor y cancelar** (faltan pago, PIN
  y revisar conteos). Se corrige con una etapa de acciones de ADMIN por la API de campo (P-12), que depende de las respuestas de
  campo en `guia-campo-despliegue-supabase.md`. Hasta entonces la pantalla de ventas es solo lectura.

- El flujo local de cuyes (7 categorías, solicitud, disponibilidad, pago, autorización) no coincide con el de campo. Se
  deja congelado (D-33); los escenarios de cuyes de `functional-scenarios.md` lo describen y tienen una nota de vigencia.
- Con `DATA_SOURCE=campo`, Inventario y Solicitudes de cuyes ya son de consulta (el servidor rechaza escrituras locales con 409). Los
  botones que escriben en Logística (confirmar salida, registrar recepción) siguen
  visibles aunque ya no tendrían efecto. Se resuelve al adaptar las pantallas de cuyes y revisar Logística.
- `README.md` y los documentos antiguos describen la arquitectura de una sola pieza; la nota de cada uno apunta a
  `decisions.md` como fuente vigente.
