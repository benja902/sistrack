# Decisiones funcionales

Última actualización: 2026-11-29 (revisión tras leer la rama `main` de campo y confirmar la clasificación de cuyes).

Este documento es la fuente de verdad para las decisiones funcionales del proyecto. Si otro documento
(`project-context.md`, `modules.md`, `functional-scenarios.md`) contradice lo escrito aquí, **prevalece este**.

El sistema se compone de dos partes que se están uniendo:

- **Campo (SITRAP):** sistema de operación diaria de leche y cuyes (etapas 1 y 2 de cuyes publicadas en `main`).
  Backend Django + PostgreSQL, PWA offline. Repositorio: https://github.com/leonardopablo/SITRAP
- **Administración (Sitrack, este repositorio):** portal de supervisión, incidencias por diferencia, trazabilidad
  e IA, que **lee** los datos de campo. Backend FastAPI + PostgreSQL.

Acuerdo completo entre ambas partes: documento compartido "SITRAP + Sitrack: acuerdo de integración".

---

## 1. Decididas

### Alcance
- **D-01** Productos del alcance actual: **leche y cuyes**. Maíz y otros productos quedan como **ampliación
  futura**: se agregan al catálogo con su propio detalle de producción, sin cambiar la estructura.
- **D-02** El portal de administración es de **consulta, supervisión y control**. No se agregan botones de
  creación o edición solo porque exista un POST en el backend (regla ya vigente en `functional-scenarios.md`).

### Modelo producto, producción e inventario
- **D-03** **Producción** es el documento de origen (qué, cuánto, dónde, cuándo, quién produjo y quién registró).
  **Inventario** es un libro de movimientos; el saldo se deriva y nunca se edita a mano.
- **D-04** Cada producción genera una **entrada** en Inventario y un evento de trazabilidad. Cada despacho, venta,
  mortalidad o merma genera una **salida**. Para cuyes, campo lo cumple con su Kardex (nacimiento = entrada).
- **D-05** *(reemplazada por D-28)* Producción registra cuyes además de leche. La decisión se tomó cuando cuyes
  no estaba en campo; hoy lo registra campo y administración solo lo lee.
- **D-06** No se refactoriza `milk_productions`. Cada producto sigue con su propio detalle; todos cumplen el
  mismo contrato (producto, centro, fecha, responsable, usuario registrador, cantidad, unidad, entrada de
  inventario, evento de trazabilidad).

### Recepción, diferencias e incidencias
- **D-07** La **recepción puede registrar una cantidad recibida distinta** de la despachada. La diferencia la
  calcula el sistema (`recibido − despachado`). Si es distinta de cero, se abre automáticamente una **incidencia**
  en administración. Aunque en la práctica casi no ocurren diferencias, el sistema debe poder validarlas si ocurren.
- **D-08** Incidencias: estados **Abierta → Cerrada** únicamente. Cerrar no modifica la diferencia histórica.
  No se asigna culpa automática a ningún actor.
- **D-09** Una producción puede dividirse en **varios despachos** (lote 1 a N). Lo no despachado es
  `producido − asignado a entregas`.

### Actores, roles y cuentas
- **D-10** El **conductor tiene cuenta** (rol TRANSPORTE) y su conformidad de recogida es parte del flujo, como en
  campo. Se **reemplaza** la regla anterior "el conductor no es usuario del sistema". En administración se conserva
  el concepto de custodia física solo para mostrarlo en trazabilidad.
- **D-11** Roles: se adoptan los de campo: **PRODUCCION, TRANSPORTE, RECEPCION, ADMIN, GALPONERO y DIRECTOR**
  (los dos últimos se añadieron en `main`; DIRECTOR es de consulta global). El antiguo `ADMINISTRADOR` pasa a
  llamarse `ADMIN`. "Personal de despacho" se absorbe en PRODUCCION (prepara la entrega)
  y TRANSPORTE (recoge).
- **D-12** Cuentas: administración tendrá **solo la cuenta del administrador**. Las cuentas de los demás roles las
  crea el ADMIN en el sistema de campo, como se hace hoy.
- **D-13** Por ahora el trabajo de administración se concentra en el rol ADMIN, que ve todos los módulos.

### Integración
- **D-14** Base de datos compartida: **Supabase (PostgreSQL)**.
- **D-15** Administración **lee** los datos de campo y **nunca escribe** en sus tablas. Lo que campo no tiene
  (incidencias e IA) vive en un esquema propio de administración, referenciando
  UUID de campo sin claves foráneas entre esquemas.
- **D-16** Forma de lectura: usuario PostgreSQL de **solo lectura sobre vistas SQL estables** mantenidas por campo.
- **D-17** *(resuelta el 2026-11-29)* Cuyes ya está publicado en la rama `main` de campo (etapas 1 y 2): inventario
  por poza con Kardex y ventas con reserva, pago y PIN. Administración deja de registrarlo y lo lee (D-28).
- **D-18** Cambio funcional que se pide a campo: aceptar cantidad recibida distinta en la recepción (D-07).

### Menú del portal de administración (confirmado el 2026-11-28)
- **D-19** El menú se **agrupa**: **Inicio**, **Operación** (Producción, Inventario, Solicitudes y Logística, esta
  última con las pestañas Despachos y Recepciones), **Incidencias**, **Trazabilidad** y **Reportes**.
- **D-20** **Configuración se oculta** del menú hasta que existan más roles en administración.
- **D-21** **Reportes se construye después de la integración con campo**, porque reutiliza sus métricas y PDF.
  Excepción: si durante la integración resulta más conveniente hacerlo antes, se adelanta y se registra aquí.
- **D-22** Redundancias que se evitan: Reportes no vuelve a listar movimientos ni despachos; Inicio no muestra
  cifras que pertenezcan a Reportes; ninguna entrada del menú abre una pantalla vacía.

### Sesión, inventario de leche, Inicio y trazabilidad (confirmado el 2026-11-28)
- **D-23** **Sesión de 12 horas**, igual que campo, con **renovación silenciosa** mientras se usa y **sin cierre por
  inactividad**. Al vencer, se vuelve a login y se regresa a la misma página. Pendiente de implementar.
- **D-24** **Leche en Inventario** como saldo derivado por lote: `producido − asignado a entregas`. No es existencia
  física verificada.
- **D-25** **Inicio** pasa de datos mock a datos reales, después de Reportes, mostrando solo lo que requiere
  atención (incidencias abiertas, despachos en tránsito, recepciones pendientes).
- **D-26** **Trazabilidad** muestra tres vistas en pantalla: **hacia atrás** (de dónde vino), **hacia adelante**
  (a dónde fue) e **interna** (lo que ocurre dentro del centro antes de salir).
- **D-27** *(reemplazada por D-30)* Trazabilidad de cuyes por categoría, sin lotes. Campo sí tiene lotes de cuyes.

### Revisión tras leer la rama `main` de campo (2026-11-29)
- **D-28** **Cuyes lo registra campo.** Nacimiento, mortalidad, destete, traslados, conteos y ventas se registran en
  el sistema de campo; administración los **lee**. Se deja de usar el registro propio de producción de cuyes y la
  entrada `PRODUCTION` de Inventario (commits `49fc7cd` y `388d031`), que quedan sin uso hasta retirarlos.
- **D-29** **Administración se mantiene** como portal propio (menús, diseño, sesión, incidencias, IA). Su backend
  FastAPI lee las vistas `admin_read` de campo mediante **un adaptador por módulo**, que entrega a las pantallas la
  misma forma de datos que hoy usan. El frontend nunca habla directamente con Supabase.
- **D-30** **Trazabilidad de cuyes:** usa los lotes, ocupaciones y el Kardex de campo; cada retiro se rastrea hasta
  sus pozas y lotes de origen.
- **D-31** Lo que sigue siendo propio de administración: **incidencias por diferencia**, **IA** y la cuenta ADMIN.
  Campo no tiene diferencia en la recepción de leche ni de cuyes; solo diferencias de conteo físico mensual en cuyes.
- **D-32** **Clasificación de cuyes: se adopta la de campo** (confirmada por el usuario el 2026-11-29). Las pantallas de
  administración muestran categoría MACHO, HEMBRA o LACTANTE, calidad A, B, C o SIN_CLASIFICAR, y el propósito de la poza
  (Maternidad, Recría Machos, Recría Hembras, Acabado o Enfermería). Las 7 categorías anteriores de administración
  (Adultos H/M, Lactantes, Destete H/M, Juvenil H/M) quedan fuera de uso. Cierra la propuesta P-10.
- **D-33** **El flujo local de cuyes queda congelado.** Inventario, Solicitudes y Logística de cuyes en administración
  siguen funcionando con `DATA_SOURCE=local` como respaldo y para demostraciones, pero no reciben funciones nuevas.
  Se adapta la lectura de campo en este orden: 1) Inventario (saldos por galpón, poza, lote, categoría y calidad, y
  Kardex), 2) Ventas (órdenes, reserva, pago sin comprobantes, preparación, despacho y entrega, en las modalidades
  DIRECTO y PUNTO), 3) conteos físicos con sus diferencias. Al adaptar esas pantallas pasan a ser de solo consulta y
  dejan de ofrecer botones que escriben.


---

## 2. Propuestas pendientes de confirmar

Estas tienen una recomendación, pero aún no están confirmadas. Las anteriores propuestas P-01, P-02, P-06, P-07
y P-08 pasaron a decisiones D-23 a D-27 (D-27 ya fue reemplazada por D-30) y P-10 pasó a D-32. Reportes se construye después de la integración, así que P-09 puede
confirmarse más adelante sin bloquear nada.

| # | Tema | Recomendación |
| --- | --- | --- |
| P-12 | Acciones de ADMIN sobre ventas de cuyes | El rol ADMIN **opera** en campo (crea la orden, registra el pago, genera el PIN, asigna conductor, cancela; ver `CUYES_ETAPA2.md`). Administración lo hace llamando a la **API de campo** con una cuenta ADMIN, nunca escribiendo en sus tablas. Corrige el alcance de D-02 y D-33 para Solicitudes de cuyes: no es solo consulta. Avance 2026-11-30: cliente y las acciones «crear venta», «asignar conductor» y «cancelar» hechas y probadas contra una copia local de su Django. Pendiente de confirmar con campo la cuenta de servicio y que su API esté alcanzable (guía en `guia-campo-despliegue-supabase.md`) |
| P-11 | Incidencias de cuyes | *(El usuario pidió seguir las recomendaciones el 2026-11-30; se confirma al construir las incidencias.)* Decidir si las diferencias del **conteo físico mensual** de cuyes (esperado vs observado) también abren una incidencia, ya que en cuyes la recepción no admite diferencia. |
| P-09 | Contenido de Reportes (D-21) | 1) Producción por periodo y centro (leche en litros, cuyes por categoría). 2) Despachos y recepciones: enviado vs recibido, conformes, con diferencia y pendientes en camino. 3) Incidencias: abiertas y cerradas, tiempo de cierre y diferencia acumulada por centro y producto. 4) Inventario de cuyes: existencia, reservado y disponible por categoría y centro, con los movimientos del periodo. Filtros por centro, producto y fechas. Exportación a CSV, y PDF donde campo ya lo ofrece (leche). Sin gráficos complejos. |

---

## 3. Reglas de dominio que se mantienen

Siguen vigentes las de `functional-scenarios.md` salvo las contradichas arriba:

- Registros históricos no se borran; los eventos son evidencia.
- Disponible = Existencia física − Reservado. Una reserva no reduce la existencia; una salida física sí.
- Solicitud ≠ reserva ≠ pago ≠ autorización ≠ salida física. Autorizado no reduce inventario.
- Cuyes: movimientos y saldos son los del Kardex de campo (apertura, nacimiento, mortalidad, destete, traslado,
  salida por venta, reclasificación y conteo); sin identificación individual por animal.
- La trazabilidad es solo de consulta; Reportes e Inicio no son fuente de datos.
- Producción de leche: solo Kotosh por ahora; Canchán es válido para los demás módulos.

---

## 4. Pendiente de definir con campo

- Crear el esquema `admin_read` y el usuario de solo lectura en Supabase (D-16).
- Nombres oficiales de roles y mapeo exacto de cuentas existentes al migrar a la base compartida.
- Si la recepción de campo usará una vista o una columna nueva para marcar diferencia (D-07, D-18).
