# Estado del proyecto

Última actualización: 2026-11-28. Decisiones vigentes: [decisions.md](decisions.md).

## Etapa actual

**Integración de administración con el sistema de campo (SITRAP)** y cierre de la fase MVP de administración.
El trabajo de IA profunda continúa en otra sesión y no se detalla aquí.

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
| Producción | Leche y cuyes (cuyes: GET/POST, entrada automática a inventario) | Lista con selector Leche/Cuyes y detalle de leche | Completo en administración (D-05); cuyes sin detalle propio |
| Inventario | Existencias y movimientos (`SALE`, `MORTALITY`, `PRODUCTION`) | Existencias y movimientos, con entradas | Completo (D-04) |
| Solicitudes | Completo | Lista, nueva y detalle | Completo |
| Logística | Despachos y recepciones | Despachos y recepciones | Cambia con la integración (D-09, D-10) |
| Incidencias | Lista, detalle y cierre | Lista y detalle | Pasa a abrirse desde la recepción de campo (D-07) |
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

- Lote 1 a 1 con despacho en el código actual; la decisión es 1 a N (D-09).
- `architecture.md` lista carpetas de backend y frontend que no coinciden con las reales.
- `project-context.md` describe la IA como futura, pero ya está implementada.
- La trazabilidad de leche hoy se genera con eventos propios; deberá leer la línea de tiempo de campo.

## Siguientes pasos (en orden)

1. **Hecho el 2026-11-28:** commit de los 54 archivos en tres commits lógicos (backend, sistema UI y páginas, marca).
2. Confirmar el contenido de Reportes (P-09) antes de construirlo. Todo lo demás ya está decidido (D-01 a D-27); la trazabilidad de cuyes (D-27) es provisional hasta recibir la actualización de campo.
3. **Hecho el 2026-11-28 (commits `283f8c2` y `e47241c`):** sesión de 12 horas (D-23) con renovación silenciosa,
   401 global con aviso, login sin la llamada a `/auth/me` y esqueleto de carga. Detalle original de la tarea:
   renovación silenciosa, manejo global del 401, eliminar la llamada redundante a `/auth/me` en el login
   y reemplazar "Verificando sesión..." por un esqueleto con la marca.
4. **Hecho el 2026-11-28 (commit `49fc7cd` y el siguiente de frontend):** movimiento `PRODUCTION` en Inventario y Producción de cuyes con entrada automática. **La migración `20261128_0010` aún no se aplicó a ninguna base de datos** y no se ejecutó la prueba contra PostgreSQL real (`RUN_DATABASE_TESTS=1`).
5. Integración con campo: vistas de solo lectura, lectura de producción, despachos y recepciones, incidencias
   desde la diferencia, trazabilidad desde su línea de tiempo.
6. **Hecho el 2026-11-28:** menú reorganizado (grupo Operación) y Configuración oculta (D-19, D-20).
   Reportes sigue en el menú con una pantalla explicativa hasta que se construya (D-21).
7. Reportes reutilizando métricas y PDF de campo (D-21); después Inicio con datos reales.
