# Estado del proyecto

Última actualización: 2026-11-29. Decisiones: [decisions.md](decisions.md). Integración con campo:
[integracion-campo.md](integracion-campo.md). Guía para retomar el trabajo: `CLAUDE.md` en la raíz.

## En una frase

Administración (este repositorio) es un portal propio de supervisión, incidencias por diferencia, trazabilidad e IA que
**lee** los datos que registra el sistema de campo (SITRAP, de otro desarrollador) desde una base compartida en
Supabase. Hoy lee **leche** (producción, despachos y recepciones) y falta **cuyes**, trazabilidad e incidencias.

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
| Backend, pytest | 144 pasaron, 7 omitidas (las omitidas necesitan una base de campo de referencia) |
| Backend, ruff | 1 error que ya existía (línea larga en `tests/test_traceability.py`) |
| Frontend, vitest | 68 pasaron |
| Frontend, tsc y eslint | Sin errores |

La migración `20261128_0010` (cuyes propios de administración) **no se ha aplicado a ninguna base de datos**.

## Módulos

| Módulo | Estado |
| --- | --- |
| Producción de leche | Lee de campo (adaptador `app/integration/campo/milk.py`) con `DATA_SOURCE=campo` |
| Logística (despachos y recepciones de leche) | Lee de campo (`.../logistics.py`) |
| Producción, Inventario, Solicitudes y Logística de **cuyes** | Flujo local congelado (D-33). Falta leer de campo, en este orden: Inventario, Ventas, conteos |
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

## Siguientes pasos (en orden)

1. **Cuyes, paso 1: Inventario.** Escribir las vistas `v_cuyes_saldos` y `v_cuyes_kardex` contra el esquema real de
   campo (sembrando datos de prueba con sus comandos o su ORM), el adaptador, y adaptar la pantalla de Inventario a la
   clasificación de campo (D-32). Pantalla de solo consulta.
2. **Cuyes, paso 2: Ventas.** Vistas y adaptador de órdenes (estados, reserva, pago sin comprobantes, preparación,
   despacho, entrega; modalidades DIRECTO y PUNTO). La pantalla de Solicitudes pasa a consulta.
3. **Cuyes, paso 3: conteos físicos** con sus diferencias, y decidir si abren incidencias (P-11).
4. **Trazabilidad** con los datos de campo y las tres vistas (D-26, D-30).
5. **Incidencias desde la diferencia** de recepción, cuando campo permita una cantidad recibida distinta (D-18).
6. **Reportes** reutilizando las métricas y PDF de campo (D-21), y después **Inicio** con datos reales (D-25).
7. Retirar el código de cuyes propio sin uso y la migración `20261128_0010`, cuando se decida (D-28).

## Lo que depende de tu compañero (campo)

- Crear el esquema `admin_read` con las vistas de `backend/sql/campo/` y el usuario de solo lectura en Supabase.
- Permitir que la recepción de leche registre una cantidad recibida distinta (D-18).
- Publicar la base en Supabase. Hasta entonces todo se prueba contra una copia local de su esquema.
- Confirmar que los centros se llaman `Kotosh` y `Canchán` (códigos `KOTOSH` y `CANCHAN`) en la base compartida.

## Decisiones abiertas

- **P-09:** contenido de Reportes (solo hace falta antes de construirlo).
- **P-11:** si las diferencias del conteo físico mensual de cuyes abren incidencias.

## Incoherencias abiertas

- El flujo local de cuyes (7 categorías, solicitud, disponibilidad, pago, autorización) no coincide con el de campo. Se
  deja congelado (D-33); los escenarios de cuyes de `functional-scenarios.md` lo describen y tienen una nota de vigencia.
- Con `DATA_SOURCE=campo`, los botones que escriben en Logística (confirmar salida, registrar recepción) siguen
  visibles aunque ya no tendrían efecto. Se resuelve al adaptar las pantallas de cuyes y revisar Logística.
- `README.md` y los documentos antiguos describen la arquitectura de una sola pieza; la nota de cada uno apunta a
  `decisions.md` como fuente vigente.
