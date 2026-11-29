# Escenarios funcionales y flujo transversal del sistema

## 1. Propósito de este documento

Este documento explica cómo se relacionan funcionalmente los módulos del sistema y de dónde provienen los datos que se muestran en cada pantalla.

**Vigencia:** las decisiones registradas en `docs/decisions.md` prevalecen sobre este documento. Actualizado el 2026-11-29: el conductor tiene cuenta (rol TRANSPORTE); los roles son PRODUCCION, TRANSPORTE, RECEPCION, ADMIN, GALPONERO y DIRECTOR; un lote puede dividirse en varios despachos; y **leche y cuyes los registra el sistema de campo**, mientras administración los consulta (D-28).

**Sobre los escenarios de cuyes (secciones 6, 7 y 8 y casos C y D):** describen el flujo que administración construyó antes de conocer el sistema de campo (inventario por 7 categorías; solicitud, disponibilidad, pago y autorización). Ese flujo local queda **congelado**. La referencia vigente para cuyes es la del sistema de campo: inventario por galpón, poza y lote con Kardex; ventas con reserva, pago, preparación, PIN y las modalidades DIRECTO (recojo con PIN) y PUNTO (traslado con conductor a un punto de venta). Su descripción está en `CUYES_ETAPA1.md` y `CUYES_ETAPA2.md` del repositorio de campo, y la clasificación de cuyes que se usará es la suya (D-32).

Debe utilizarse junto con:

- docs/project-context.md
- docs/architecture.md
- docs/modules.md

Las referencias visuales de Stitch definen cómo se ve cada pantalla.
Este documento define qué significa la información mostrada y cómo fluye entre módulos.

No se deben inventar procesos fuera de estos escenarios sin validación previa.


# 2. Principio general

El sistema busca mejorar la trazabilidad de productos de los centros de producción Kotosh y Canchán.

Los dos productos iniciales son:

- leche
- cuyes

No todos los productos siguen el mismo flujo.

La leche nace principalmente desde Producción.

Los cuyes nacen funcionalmente desde Inventario.

Los módulos no son sistemas separados.
Comparten información y representan distintas etapas del mismo proceso.

Flujo general conceptual:

Producción / Inventario
        ↓
Solicitudes
        ↓
Logística
        ↓
Recepción
        ↓
Incidencias
        ↓
Trazabilidad
        ↓
Reportes
        ↓
Inicio / Dashboard


# 3. Actores y responsabilidad

## Personal de producción

Vilma y Juan participan en el proceso de ordeño de leche en Kotosh.

Actualmente la producción se registra en un cuaderno con fecha y litros obtenidos por vaca.

En el sistema, el personal autorizado podrá registrar digitalmente esta producción.

## Responsable del centro

Puede participar en la preparación y entrega física de productos.

En Kotosh, Arnold es uno de los responsables identificados.

## Veterinaria / responsable de inventario

Jheni realiza el control de cuyes de Kotosh y Canchán.

El inventario se organiza por centro y categorías productivas.

## Personal de punto de venta

Recibe productos enviados desde los centros.

Puede registrar la recepción y observaciones asociadas.

Actualmente María ha sido identificada dentro del proceso de punto de venta.

## Administrador de ventas

Supervisa solicitudes, ventas e incidencias.

Actualmente es quien debe revisar y cerrar incidencias cuando exista una diferencia.

## Conductor

El conductor participa físicamente en el traslado.

IMPORTANTE (actualizado 2026-11-28, decisión D-10):

El conductor tiene cuenta en el sistema (rol TRANSPORTE) y confirma la recogida con ella.

Debe distinguirse entre:

- evento ocurrido;
- actor que tenía la custodia física;
- usuario que registró el evento en el sistema.

Ejemplo:

Evento:
Entrega al conductor

Custodia física:
Conductor

Registrado en el sistema por:
Personal autorizado de Kotosh

La conformidad de recogida del conductor queda registrada con su autor y fecha. La custodia física se muestra en trazabilidad como dato del evento, no como atribución de culpa.


# 4. Centro seleccionado

El portal administrativo tiene un selector global de centro.

Valores principales:

- Todos los centros
- Kotosh
- Canchán

El selector afecta el contenido mostrado, pero NO modifica la estructura del menú lateral.

La navegación siempre permanece disponible.

Un centro puede no tener información para determinado módulo.

En ese caso debe mostrarse un estado vacío apropiado y no inventarse registros.


# 5. Producción

## Alcance actual

Producción administra **leche y cuyes** (decisión D-05, 2026-11-28). Maíz y otros productos quedan como ampliación futura.

Cada producción genera una entrada en Inventario y un evento de trazabilidad (decisiones D-03 y D-04). Para cuyes, Producción registra categoría, cantidad, centro y responsable; esta parte está pendiente de implementar.

La producción de leche se está considerando actualmente para Kotosh.

Cuando el centro seleccionado sea Kotosh:

se muestran los registros de producción de leche.

Cuando el centro seleccionado sea Canchán:

el módulo Producción debe mostrar un estado vacío indicando que actualmente no existen registros gestionados desde este módulo.

NO crear producciones ficticias de leche para Canchán.

Mientras este alcance permanezca vigente, el backend debe rechazar nuevas
producciones de leche cuyo centro no sea Kotosh. Canchán continúa siendo un
centro válido para los demás módulos.

La producción no tiene actualmente un flujo de estados abierto/cerrado. Una
producción persistida puede presentarse como "Registrada", sin almacenar una
columna de estado para ello.

## Origen del dato

Actualmente:

ordeño
→ registro por vaca en cuaderno
→ consolidación diaria

En el sistema:

registro digital
→ detalle por vaca
→ total calculado
→ lote
→ evento de trazabilidad

El total debe calcularse a partir de los detalles registrados.

`production_date` representa la fecha productiva. Puede ser anterior a la fecha
de registro, pero no futura. Como no se conoce la hora del ordeño, el evento
`production_registered` utiliza la fecha y hora real en que el backend registra
el evento y no una medianoche derivada de `production_date`.

El responsable de producción es un actor operativo asociado al proceso. El
usuario registrador es quien realizó el registro digital. Ambos conceptos deben
permanecer diferenciados aunque, en algún caso, correspondan a la misma persona.

Una referencia de vaca no puede repetirse dentro de una misma producción. La
misma vaca sí puede figurar en distintas producciones del mismo día.

El lote debe generarse en backend.

En el alcance actual, `milk_productions.id` es la identidad interna del lote
inicial y `lot_code` es su código legible. No se utiliza todavía una tabla
genérica de lotes.

Ejemplo conceptual:

Kotosh
15/09/2026

Vaca 01: 7.5 L
Vaca 02: 8.0 L
Vaca 03: 6.5 L

Total: 22.0 L

Lote:
LEC-KOT-20260915-001

El registro genera un evento de trazabilidad de tipo equivalente a:

production_registered


# 6. Inventario de cuyes

Inventario representa la existencia física actual de cuyes.

Debe manejar conceptualmente:

Existencia física
Reservado
Disponible

Regla:

Disponible = Existencia física - Reservado

Una reserva NO reduce existencia física.

Una salida física SÍ reduce existencia física.

Las solicitudes, pagos, boletas o autorizaciones no reducen por sí solas la existencia física.

La existencia debe derivarse de movimientos y no de editar directamente un total.

Movimientos actualmente confirmados para el prototipo:

- Salida por venta
- Mortalidad

No asumir otros movimientos como proceso real sin validación.

Categorías actualmente consideradas:

- Adultos / reproductores H
- Adultos / reproductores M
- Lactantes
- Destete H
- Destete M
- Juvenil H
- Juvenil M

La trazabilidad actual de cuyes es por grupo, categoría y operación.

No se debe inventar identificación individual permanente para cada animal.


# 7. Solicitudes

Solicitudes representa el proceso comercial previo a la salida física de cuyes.

Estados conceptuales actuales:

Solicitado
→ Disponibilidad confirmada
→ Pagado
→ Autorizado

La boleta se maneja como información relacionada y puede tener estado:

- Pendiente
- Registrada

Regla fundamental:

Solicitud
≠ Reserva
≠ Pago
≠ Autorización
≠ Salida física

Una solicitud autorizada todavía puede estar físicamente en el centro.

Por tanto:

Autorizado NO reduce inventario.

La reducción ocurre cuando se confirma la salida física.

Cuando corresponde, una solicitud puede generar una reserva de inventario.

La reserva reduce Disponible pero no Existencia física.


# 8. Logística

Logística representa movimiento físico y custodia del producto.

Tiene dos perspectivas dentro del mismo módulo:

- Despachos
- Recepciones

No son procesos desconectados.

Una recepción corresponde a un despacho previo.

## Despacho

Estados conceptuales:

- Pendiente de salida
- En transporte
- Completado

Modalidades:

- Retiro directo
- Conductor

## Retiro directo de cuyes

Solicitud autorizada
→ producto todavía en centro
→ cliente llega
→ se verifica autorización
→ se confirma salida física
→ se reduce inventario
→ se libera reserva
→ se registra movimiento Salida por venta

## Traslado mediante conductor

Origen prepara producto
→ personal autorizado registra entrega
→ conductor recibe custodia física
→ transporte
→ punto de venta registra recepción

El conductor confirma la recogida con su cuenta (rol TRANSPORTE).

Durante el traslado, la custodia física corresponde al conductor que confirmó la recogida.

## Recepción

La recepción compara:

cantidad despachada
vs.
cantidad recibida

Estados:

- Pendiente
- Conforme
- Con diferencia

Mientras esté pendiente no debe mostrarse diferencia igual a cero.

Debe mostrarse:

—

Cuando se registra recepción:

diferencia = cantidad recibida - cantidad despachada

Ejemplo:

Despachado: 20.0 L
Recibido: 19.5 L

Diferencia: -0.5 L


# 9. Incidencias

La incidencia actualmente validada para el MVP es una diferencia cuantitativa detectada durante recepción.

El punto de venta NO crea manualmente:

- diferencia
- estado
- incidencia

El punto de venta registra:

- cantidad recibida
- observación opcional

El sistema calcula la diferencia.

Si:

diferencia != 0

entonces se crea automáticamente una incidencia.

Estados actuales:

Abierta
→ Cerrada

No utilizar un estado intermedio "En revisión" para el MVP.

Una incidencia abierta representa una diferencia pendiente de atención.

El administrador de ventas revisa la información disponible y registra el resultado del cierre.

Cerrar una incidencia NO modifica el registro histórico original.

Ejemplo:

Despachado:
20.0 L

Recibido:
19.5 L

Diferencia histórica:
-0.5 L

La incidencia puede cerrarse, pero el -0.5 L permanece como parte de la trazabilidad histórica.

No asignar automáticamente culpa al conductor ni a otro actor.

Una observación como:

"El conductor informa derrame durante el traslado"

representa solamente una declaración registrada, no una causa comprobada.


# 10. Trazabilidad

Trazabilidad es una vista de consulta.

No crea ni modifica procesos operativos.

Reconstruye información generada por otros módulos.

Puede buscarse mediante referencias como:

- lote
- solicitud
- despacho
- incidencia

Ejemplo de trazabilidad de leche:

Producción registrada
→ lote generado
→ despacho
→ entrega física al conductor
→ transporte
→ recepción en punto de venta
→ incidencia, si existe

Cada evento debe poder distinguir:

- qué ocurrió;
- dónde ocurrió;
- producto;
- referencia relacionada;
- actor de custodia cuando corresponda;
- usuario que registró el evento;
- fecha y hora.

Para cuyes la trazabilidad inicial es grupal/operativa, no individual por animal.


# 11. Reportes

Reportes consume información de los módulos operativos.

No debe duplicar procesos ni convertirse en otro módulo transaccional.

Debe utilizar información ya existente para presentar agregaciones como:

- producción por periodo;
- movimientos;
- solicitudes;
- despachos;
- incidencias;
- información por centro.

Se implementará cuando exista suficiente información real en los módulos operativos.


# 12. Inicio / Dashboard

Inicio es una vista resumen.

No es la fuente original de los datos.

Debe consumir información generada por los demás módulos.

Por eso puede existir inicialmente como mock visual, pero su versión funcional definitiva debe construirse después de que existan los principales módulos operativos.

Dependencias conceptuales:

Producción
        ↘
Inventario
        ↘
Solicitudes
        → Dashboard
Logística
        ↗
Incidencias
        ↗

El selector de centro permitirá posteriormente visualizar:

- Todos los centros
- Kotosh
- Canchán

Los indicadores deben calcularse desde datos reales y no almacenarse manualmente en el frontend.


# 13. Escenarios canónicos para desarrollo y pruebas

Estos escenarios deben utilizarse para mantener coherencia entre módulos.

## CASO A — Leche sin incidencia

1. Se registra producción de leche en Kotosh.
2. Se registran litros por vaca.
3. El backend calcula el total.
4. Se genera lote.
5. Se crea evento de producción.
6. Posteriormente se genera un despacho.
7. Personal de Kotosh registra entrega al conductor.
8. El conductor posee custodia física durante traslado.
9. Punto de venta recibe la misma cantidad.
10. Recepción queda Conforme.
11. No se crea incidencia.
12. Trazabilidad muestra toda la secuencia.

Ejemplo conceptual:

Producción:
20 L

Despacho:
20 L

Recepción:
20 L

Resultado:
Conforme


## CASO B — Leche con diferencia en recepción

1. Se registra producción en Kotosh.
2. Se genera lote.
3. Se despachan 20.0 L.
4. Producto queda bajo custodia física del conductor durante traslado.
5. Punto de venta registra 19.5 L recibidos.
6. Backend calcula diferencia -0.5 L.
7. Recepción queda Con diferencia.
8. Sistema crea automáticamente una incidencia.
9. Administrador revisa la incidencia.
10. Administrador registra resultado y la cierra.
11. La diferencia original permanece en trazabilidad.

Este caso es importante para demostrar el objetivo principal de la tesis.


## CASO C — Venta de cuyes con retiro directo

1. Existe inventario de cuyes en Kotosh o Canchán.
2. Cliente solicita una cantidad.
3. Se confirma disponibilidad.
4. Se reserva la cantidad correspondiente.
5. Disponible disminuye.
6. Existencia física no cambia.
7. Cliente paga.
8. Se registra boleta.
9. Solicitud queda Autorizada.
10. Cliente acude al centro.
11. Se verifica autorización.
12. Se confirma salida física.
13. Existencia física disminuye.
14. Reserva se libera.
15. Se registra movimiento Salida por venta.
16. Trazabilidad refleja solicitud, autorización y salida.


## CASO D — Venta de cuyes trasladados por conductor

1. Existe inventario.
2. Se registra solicitud.
3. Se confirma disponibilidad.
4. Se reserva cantidad.
5. Se paga y registra boleta.
6. Solicitud queda Autorizada.
7. Centro prepara los cuyes.
8. Se registra despacho.
9. Se confirma salida física.
10. Inventario disminuye.
11. Personal del centro entrega físicamente los cuyes al conductor.
12. Custodia física pasa al conductor.
13. El conductor transporta al punto de venta.
14. Punto de venta registra recepción.
15. Si cantidades coinciden, recepción queda Conforme.
16. Si existe diferencia, se genera incidencia automáticamente.


# 14. Propiedad de los datos

Cada dato debe tener un módulo fuente.

Producción es fuente de:
- producción de leche
- detalle por vaca
- cantidad total producida
- lote inicial

Inventario es fuente de:
- existencia física de cuyes
- cantidad reservada
- cantidad disponible
- movimientos de inventario

Solicitudes es fuente de:
- solicitud
- disponibilidad comercial
- pago
- boleta
- autorización
- reserva asociada

Logística es fuente de:
- despacho
- salida física
- custodia durante traslado
- recepción
- cantidades despachadas y recibidas

Incidencias es fuente de:
- discrepancia detectada
- estado de incidencia
- resultado/cierre

Trazabilidad:
NO es fuente de los procesos.
Reconstruye los eventos generados por los módulos anteriores.

Reportes:
NO es fuente de datos operativos.
Agrega información existente.

Dashboard:
NO es fuente de datos operativos.
Resume información existente.


# 15. Regla para desarrollo de nuevas pantallas

Antes de implementar funcionalmente una pantalla:

1. identificar qué entidad representa;
2. identificar qué módulo es dueño de esos datos;
3. identificar de qué proceso anterior recibe información;
4. identificar qué información genera para procesos posteriores;
5. identificar qué evento de trazabilidad debe producir;
6. comprobar que la pantalla Stitch corresponde con estas reglas.

Las referencias:

code.html
design.md

definen el diseño aprobado.

Este documento define el comportamiento funcional.

Si existe contradicción entre un mock visual y estas reglas de dominio, no inventar comportamiento.

Reportar la contradicción antes de modificar el flujo.

# Superficies de aplicación y origen de los datos

El sistema tendrá distintas interfaces según el actor y el proceso.

## Portal administrativo

Es principalmente una interfaz de consulta, supervisión y gestión administrativa.

Incluye:

- Inicio
- Producción
- Inventario
- Solicitudes
- Logística
- Incidencias
- Trazabilidad
- Reportes
- Configuración

La presencia de un módulo en el portal administrativo no implica que el dato se origine necesariamente desde ese portal.

## Interfaz de campo

Los registros operativos realizados en el centro de producción, como el registro del ordeño y producción de leche, podrán originarse desde una interfaz/PWA de campo.

Por tanto:

PWA de campo
→ FastAPI
→ PostgreSQL
→ Portal administrativo consulta el resultado

La pantalla administrativa de Producción puede ser de consulta aunque exista un endpoint POST para la futura aplicación de campo.

## Punto de venta

Las operaciones correspondientes a recepción y actividades propias del punto de venta podrán originarse desde su interfaz específica.

## Principio

Antes de implementar una acción en una pantalla debe identificarse:

- quién ejecuta realmente la operación;
- desde qué interfaz debe realizarla;
- qué módulo es dueño del dato;
- qué otras interfaces solamente lo consultan.

No agregar botones de creación o edición al Portal Administrativo únicamente porque exista una operación POST en backend.
