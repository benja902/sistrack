# Estado del proyecto

Última actualización: 2026-11-29. Decisiones vigentes: [decisions.md](decisions.md).

## Etapa actual

**Integración de administración con el sistema de campo (SITRAP)**. Administración se mantiene como portal propio y
pasa a **leer** los datos de campo (D-29). El trabajo de IA profunda continúa en otra sesión y no se detalla aquí.

**Hallazgo del 2026-11-29:** la rama `main` de campo (28 de noviembre, 110 commits) ya incluye cuyes completo
(inventario por poza con Kardex y ventas), los roles GALPONERO y DIRECTOR, el panel de Dirección y la trazabilidad
visual de lotes. Antes se había revisado la rama `agente-backend` (2 de octubre), que está desactualizada.
El detalle está en el documento compartido "SITRAP + Sitrack: acuerdo de integración".

## Verificación (2026-11-27)

| Comprobación | Resultado |
| --- | --- |
| Backend, pytest | 120 pasaron, 5 omitidas |
| Frontend, vitest | 56 pasaron en 8 archivos |
| Frontend, tsc | Sin errores |

Los 54 archivos que estaban pendientes se commitearon el 2026-11-28 (`fab1eac`, `ec68fb0` y `a714b61`). Desde
entonces el árbol de trabajo está limpio y las pruebas pasan: 131 del backend y 68 del frontend.

## Módulos

| Módulo | Backend | Frontend | Estado |
| --- | --- | --- | --- |
| Producción | Leche y cuyes (cuyes: GET/POST, entrada automática a inventario) | Lista con selector Leche/Cuyes y detalle de leche | Pasa a leer de campo (D-28). El registro propio de cuyes queda sin uso |
| Inventario | Existencias y movimientos (`SALE`, `MORTALITY`, `PRODUCTION`) | Existencias y movimientos, con entradas | Pasa a leer el Kardex de campo; falta decidir la clasificación (P-10) |
| Solicitudes | Completo | Lista, nueva y detalle | Pasa a leer las ventas de campo (D-28) |
| Logística | Despachos y recepciones | Despachos y recepciones | Cambia con la integración (D-09, D-10) |
| Incidencias | Lista, detalle y cierre | Lista y detalle | Propia de administración (D-31); se abrirá desde la recepción de campo (D-07) |
| Trazabilidad | Eventos y referencias | Mapa con búsqueda | Falta dirección explícita (D-26) |
| IA | 3 operaciones con Gemini | Panel | En otra sesión |
| Inicio | — | Datos mock | Pendiente (D-25) |
| Reportes | No existe | Pantalla vacía | Después de la integración con campo (D-21) |
| Configuración | No existe | Pantalla vacía | Se oculta del menú (D-20) |

## Incoherencias corregidas el 2026-11-28

- Producción con cuyes: `functional-scenarios.md` decía solo leche; ahora dice leche y cuyes.
- Conductor: ya no se dice que no es usuario; tiene cuenta (D-10).
- Roles: unificados con campo (D-11).
- `decisions.md` y `status.md` creados; antes no había registro de decisiones ni de estado.

## Incoherencias abiertas

- El registro propio de producción de cuyes y el movimiento `PRODUCTION` (commits `49fc7cd` y `388d031`) quedan
  sin uso por D-28; falta decidir cuándo retirarlos junto con la migración `20261128_0010`.
- La clasificación de cuyes de administración (7 categorías) no coincide con la de campo (P-10).
- Los documentos antiguos de este repositorio aún describen cuyes como parte de administración.
- Lote 1 a 1 con despacho en el código actual; la decisión es 1 a N (D-09).
- `architecture.md` lista carpetas de backend y frontend que no coinciden con las reales.
- `project-context.md` describe la IA como futura, pero ya está implementada.
- La trazabilidad de leche hoy se genera con eventos propios; deberá leer la línea de tiempo de campo.

## Siguientes pasos (en orden)

1. **Hecho el 2026-11-28:** commit de los 54 archivos en tres commits lógicos (backend, sistema UI y páginas, marca).
2. Confirmar las propuestas abiertas: clasificación de cuyes (P-10), incidencias desde el conteo mensual (P-11) y
   contenido de Reportes (P-09, solo antes de construirlo).
3. **Hecho el 2026-11-28 (commits `283f8c2` y `e47241c`):** sesión de 12 horas (D-23) con renovación silenciosa,
   401 global con aviso, login sin la llamada a `/auth/me` y esqueleto de carga. Detalle original de la tarea:
   renovación silenciosa, manejo global del 401, eliminar la llamada redundante a `/auth/me` en el login
   y reemplazar "Verificando sesión..." por un esqueleto con la marca.
4. **Hecho el 2026-11-28 (commit `49fc7cd` y el siguiente de frontend):** movimiento `PRODUCTION` en Inventario y Producción de cuyes con entrada automática. **La migración `20261128_0010` aún no se aplicó a ninguna base de datos** y no se ejecutó la prueba contra PostgreSQL real (`RUN_DATABASE_TESTS=1`).
5. **En curso, rama `integracion-campo` (2026-11-29):** adaptador de producción de leche listo y probado contra el
   esquema real de campo (ver [integracion-campo.md](integracion-campo.md)); vistas de entregas y conformidades
   escritas. Falta: adaptador de Logística, incidencias, trazabilidad y cuyes. Integración con campo (D-29): que campo cree el esquema `admin_read` y el usuario de solo lectura; un adaptador
   por módulo en el backend (primero leche, que es lo más parecido); incidencias desde la diferencia; trazabilidad
   con las conformidades y correcciones de campo; adaptar Inventario y Solicitudes a los datos de cuyes de campo.
6. **Hecho el 2026-11-28:** menú reorganizado (grupo Operación) y Configuración oculta (D-19, D-20).
   Reportes sigue en el menú con una pantalla explicativa hasta que se construya (D-21).
7. Reportes reutilizando métricas y PDF de campo (D-21); después Inicio con datos reales.
