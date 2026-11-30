# Por qué las acciones de ADMIN pasan por la API de campo (y no por la base de datos)

Documento explicativo, 2026-11-29. Resume la conversación sobre cómo se comunica administración con campo, qué opciones
había y cuál se recomienda. Decisión relacionada: **P-12** en [decisions.md](decisions.md). Guía para el desarrollador de
campo: [guia-campo-despliegue-supabase.md](guia-campo-despliegue-supabase.md).

## 1. Dos tipos de comunicación

Administración necesita dos cosas distintas de campo:

| Necesidad | Ejemplo | Cómo se hace |
| --- | --- | --- |
| **Leer** | Ver producción, despachos, inventario, ventas | Consultar la base de datos (Supabase) con un usuario de **solo lectura**, sobre vistas SQL |
| **Hacer acciones de ADMIN** | Crear una venta, registrar el pago, generar el PIN, asignar conductor, cancelar | Pedirle a la **API de campo** (su programa Django) que la ejecute |

```
Navegador ──(token JWT)──► Backend de administración ──(lectura SQL, solo lectura)──► Base de datos de campo
                                      └────────────(cookie de sesión, HTTP)────────► API de campo (Django)
```

Leer es sencillo y seguro porque no cambia nada. Escribir es distinto, y por eso no se hace tocando las tablas.

## 2. ¿Por qué no basta con crear o actualizar una fila en la tabla?

La pregunta natural es: *«si campo ya tiene tablas para la venta, el pago y el PIN, ¿por qué no escribimos ahí
directamente, como un CRUD?»*

**Porque las reglas del negocio viven en el programa Django de campo, no en la base de datos.** La base solo guarda lo que
le digan, sin comprobar nada. Lo que hace correcta una venta lo hace el código.

### Ejemplo 1: crear una venta (`SALE_CREATE`)

Cuando campo recibe «crear venta», su código hace todo esto:

1. Comprueba que quien lo pide sea ADMIN.
2. Verifica que el centro tenga cuyes habilitados.
3. Verifica que la modalidad (directo o punto de venta) y el punto coincidan.
4. Genera el código de la orden.
5. Crea cada línea y **calcula precios y total**.
6. Guarda una **revisión** en el historial de la orden.
7. **Avisa a los galponeros** del centro.
8. Registra la operación para que **no se duplique** si se reenvía.

Un `INSERT` directo haría, como mucho, el paso 4. Quedaría una orden sin precios, sin historial, sin aviso al galponero,
y que el programa de campo no sabría tratar.

### Ejemplo 2: registrar el pago (`SALE_PAY`)

Campo comprueba que el monto y la moneda sean **exactamente** los de la orden, que el comprobante exista y no se haya
usado antes y que haya una reserva vigente. Después cambia la reserva a «pagada», la orden a «pagado» y avisa. Un `UPDATE`
directo cambiaría una columna y dejaría lo demás inconsistente (dinero registrado sin reserva pagada, por ejemplo).

### Ejemplo 3: el PIN

El código genera un número aleatorio de 8 dígitos, lo muestra **una sola vez** y en la base guarda únicamente una
**huella cifrada** (`pin_hash`), nunca el número. También cuenta los intentos fallidos. Un `INSERT` directo no puede
fabricar esa huella sin copiar su algoritmo, y si se copiara mal, el PIN no funcionaría al entregar al cliente.

### Dos razones más

- **La base lo impide.** Las tablas de historial (Kardex y órdenes) tienen *triggers* que bloquean modificar o borrar filas.
  Es una protección de campo para que nadie altere el historial.
- **Nuestro usuario es de solo lectura**, a propósito (D-15 y D-16). Darle escritura permitiría romper datos reales de
  campo sin querer.

### Comparación

La base de datos es la **bodega**. El programa Django es el **mesero**: toma el pedido, comprueba que haya stock, lo anota
en la comanda, avisa a la cocina y cobra. Escribir directo en la base es **entrar a la bodega y mover cosas a mano sin
avisar a nadie**: puede funcionar, pero la cocina, la caja y el inventario dejan de coincidir.

```
Leer     → mirar la bodega (la base)              ✔ seguro, no cambia nada
Escribir → pedírselo al mesero (la API de Django) ✔ él aplica las reglas y avisa
```

## 3. Las opciones que había

| Opción | Qué es | Esfuerzo | Riesgo | Veredicto |
| --- | --- | --- | --- | --- |
| **A. Llamar a la API de campo** | El backend de administración le pide a Django que ejecute la acción | Bajo: un cliente HTTP de unos cientos de líneas | Bajo | **Recomendada** |
| **B. Reutilizar su código como librería** | El backend de administración importa las reglas de campo | Medio | Medio: mezcla Django con FastAPI y ata los repositorios | No recomendada |
| **C. Recrear su «mesero» en nuestro backend** | Reescribir las reglas de venta, Kardex, PIN y avisos en FastAPI | **Alto**: varios miles de líneas | Alto | Solo si campo desapareciera |
| **D. Unir los dos sistemas en uno** | Un solo backend para todo | Muy alto, y se pierde lo hecho | Alto | Fuera de plazo |

### Cuánto habría que recrear en la opción C

Medido en el repositorio de campo (`apps/`):

| Parte | Tamaño aproximado |
| --- | --- |
| Reglas de la venta (crear, reservar, pagar, preparar, despachar, entregar, cancelar) | 580 líneas |
| Inventario y Kardex de cuyes, de los que depende cada venta | 650 líneas |
| PIN y comprobantes privados | 170 líneas |
| Control de stock y faltantes | 115 líneas |
| Operaciones sin duplicado, dispositivos, auditoría y avisos | 700 líneas |
| Modelos y validaciones | 500 líneas |

Y habría que **mantenerlas iguales a las de campo** cada vez que él las cambie.

### Por qué la opción C es peor de lo que parece

1. **Dos copias de las reglas que se separan.** Si él mejora una regla, la nuestra queda vieja. Es el mismo problema del
   flujo local de cuyes, que quedó incoherente con campo y por eso está congelado (D-33).
2. **Seguiría sin ser la misma base.** Si nuestro «mesero» escribe en Supabase sin pasar por el de campo, se salta sus
   *triggers*, su historial y sus avisos.
3. **Riesgo con dinero y con el PIN.** Un error en el pago o la entrega afecta ventas reales.
4. **Se defiende peor.** Preguntarían por qué se reescribió lo que ya hacía otro módulo del mismo sistema.

## 4. Por qué se recomienda la opción A

- **Menos código y menos riesgo:** administración no duplica reglas, las pide.
- **Hereda las mejoras de campo** sin tocar nada.
- **Mantiene la integridad de los datos:** quien escribe es el sistema dueño de la información. Es un buen argumento de
  diseño para la tesis.
- **Deja a administración con lo que es suyo:** incidencias por diferencia, trazabilidad, IA y reportes.

### Cómo funciona la opción A en detalle

La API de campo usa **sesión de Django con cookie y protección CSRF**, no tokens. Eso solo ocurre entre los dos
servidores; el navegador del administrador sigue usando el token de administración como hoy.

1. El backend de administración inicia sesión **una vez** en campo con una cuenta ADMIN dedicada (por ejemplo
   `admin_sitrack`), conserva la cookie (dura 12 horas) y la renueva al vencer.
2. Registra **un dispositivo** llamado «Administración Sitrack». Campo diseñó su sistema para celulares que a veces no
   tienen internet: cada acción lleva el dispositivo y un número único (`event_id`) para que, si se reenvía, no se duplique.
   Para nosotros es un trámite de dos llamadas.
3. Cada acción es un comando (`SALE_CREATE`, `SALE_PAY`, `SALE_DRIVER`, `SALE_CANCEL`...) con ese dispositivo y un
   `event_id` nuevo. El PIN y los comprobantes tienen su propia ruta.
4. Después, la pantalla lee el estado actualizado por las vistas.

Lo que **no** hace administración: confirmar la disponibilidad ni entregar con el PIN. Eso es del GALPONERO, en su sistema.

## 5. Cuándo se reconsideraría la opción C

Solo si el desarrollador de campo no puede o no quiere mantener su API alcanzable y la tesis exige que administración
funcione sola. En ese caso se haría lo **mínimo**: por ejemplo, registrar solo la solicitud de venta y dejar que campo
siga el resto del flujo. No se reescribiría toda la venta.

## 6. Qué implica en el tiempo

| Fase | Situación | Qué se necesita |
| --- | --- | --- |
| **1. Ahora** | Cada uno trabaja en local. Administración avanza contra una copia local del esquema de campo | Nada de campo |
| **2. Base compartida** | Campo cambia su `DATABASE_URL` a Supabase, sigue ejecutando Django en su equipo. Administración **lee** directamente de Supabase, aunque su equipo esté apagado | Que publique la base y ejecute los 3 SQL |
| **3. Acciones de ADMIN** | Pasan por su Django, que debe estar **encendido y alcanzable desde internet** | Un servicio de despliegue, o un túnel temporal para las demostraciones. Mientras tanto se prueban en la copia local |

### Cuidados en la base compartida

- **Un solo programa debe escribir** en la base compartida. Recomendación: que campo mantenga su base local para
  desarrollar y use la de Supabase como «base de integración» para mostrar y probar juntos.
- **Si campo cambia sus tablas**, debe ejecutar `migrate` también en Supabase y volver a ejecutar los 3 SQL
  (se pueden repetir sin daño). Si se olvida, nuestras vistas pueden fallar.
- **Las claves son secretas** y van en archivos de configuración, nunca en GitHub.

## 7. Resumen

- **Leer:** consulta directa a las vistas de Supabase. Seguro, sencillo y ya hecho para leche y cuyes.
- **Escribir:** pedírselo a la API de campo, porque ahí viven las reglas, el historial y los avisos. Escribir en las tablas
  directamente rompería la integridad de los datos.
- **No se recrea el programa de campo** porque costaría miles de líneas y mantendría dos copias de las reglas.
- **Pendiente:** la etapa de acciones de ADMIN, que depende de que la API de campo esté alcanzable para probarla de punta a
  punta (se puede avanzar antes contra la copia local).
