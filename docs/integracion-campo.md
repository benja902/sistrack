# Integración con campo: cómo funciona

Decisiones: [decisions.md](decisions.md) (D-14 a D-16, D-28 a D-31). Acuerdo con campo: documento compartido
"SITRAP + Sitrack: acuerdo de integración".

## Idea

Administración mantiene su backend, su frontend y su base. Para los datos que registra campo (leche y, más adelante,
cuyes) su backend **lee** unas vistas SQL de solo lectura en la base compartida de Supabase y las entrega a las
pantallas con la misma forma que ya usaban.

```
Pantalla  →  backend de administración  →  vista admin_read.v_*  →  tablas de campo
                  (adaptador)               (contrato, solo lectura)
```

- Las vistas viven en el esquema `admin_read` y las mantiene **campo**. Su definición está en
  `backend/sql/campo/01_admin_read_leche.sql`.
- Administración se conecta con el usuario `sitrack_admin_ro`, que solo puede hacer `SELECT` sobre ese esquema.
  Además, cada transacción se abre con `SET TRANSACTION READ ONLY`.
- Regla del contrato: las columnas nuevas se agregan siempre **al final** de una vista; campo avisa antes de
  renombrar o quitar una.

## Configuración

| Variable | Valor | Efecto |
| --- | --- | --- |
| `DATA_SOURCE` | `local` (por defecto) | Producción de leche se lee de las tablas propias de administración |
| `DATA_SOURCE` | `campo` | Se lee de las vistas de campo; exige `CAMPO_DATABASE_URL` |
| `CAMPO_DATABASE_URL` | `postgresql+psycopg://sitrack_admin_ro:...@host/db` | Conexión de solo lectura a la base de campo |

Con `DATA_SOURCE=campo` y sin `CAMPO_DATABASE_URL`, la API responde 503 con un mensaje claro. El interruptor permite
pasar de una fuente a otra sin cambiar código.

## Estado

| Módulo | Estado |
| --- | --- |
| Producción de leche (lista y detalle) | **Hecho**: adaptador `app/integration/campo/milk.py` |
| Despachos y recepciones de leche (lista y detalle) | **Hecho**: adaptador `app/integration/campo/logistics.py` |
| Incidencias desde la diferencia | Pendiente: `v_entregas.difference` ya calcula recibido menos enviado y el adaptador la entrega como `reception.difference`; falta el cambio en la recepción de campo (D-18) y crear la incidencia |
| Trazabilidad | Pendiente |
| Cuyes, paso 1: Inventario (saldos y Kardex) | **Hecho**: vistas `02_admin_read_cuyes_inventario.sql`, adaptador `cuyes_inventory.py`, pantallas de solo consulta |
| Cuyes, paso 2: Ventas (órdenes, reserva, pago, despacho, entrega) | **Hecho**: vistas `03_admin_read_cuyes_ventas.sql`, adaptador `cuyes_sales.py`, pantallas de solo consulta |
| Cuyes, paso 3: conteos físicos (esperado, observado, diferencia, estado) | **Hecho**: vistas `04_admin_read_cuyes_conteos.sql`, adaptador `cuyes_counts.py`, pestaña Conteos de solo consulta. Abrir incidencias desde las diferencias sigue pendiente (P-11) |
| Cuyes, acciones de ADMIN (crear venta, pago, PIN, conductor, revisar conteos) | Pendiente: por la API de campo (P-12) |
| Nota | Clasificación decidida (D-32: la de campo); flujo local congelado (D-33). Ver el plan más abajo |

## Plan para cuyes (decisiones D-32 y D-33)

Cuyes en campo (ver `CUYES_ETAPA1.md` y `CUYES_ETAPA2.md` en el repositorio de campo) tiene: galpones, pozas, lotes,
ocupaciones, saldos por categoría y calidad, Kardex, conteos físicos y ventas con reserva, pago, preparación, despacho y
entrega. Tablas principales: `cuyes_shed`, `cuyes_pen`, `cuyes_cuylot`, `cuyes_occupation`, `cuyes_balance`,
`cuyes_movement`, `cuyes_ledgerline`, `cuyes_physicalcount`, `cuyes_countdetail`, `cuyes_saleorder`, `cuyes_saleline`,
`cuyes_salereservation`, `cuyes_salepayment`, `cuyes_saledispatch`, `cuyes_saledelivery`.

Orden de trabajo, cada paso con vistas en `admin_read`, adaptador, pantalla de solo consulta y pruebas:

1. **Inventario (hecho):** `v_cuyes_saldos` (centro, galpón, poza, propósito, lote, categoría, calidad, cantidad) y
   `v_cuyes_kardex` (fecha, tipo, poza, lote, categoría, calidad, variación, motivo, autor).
2. **Ventas (hecho):** `v_cuyes_ventas` (orden, estado, modalidad DIRECTO o PUNTO, centro, moneda, total, reserva, estado de pago,
   fechas) y su detalle. Sin comprobantes, PIN ni hashes.
3. **Conteos físicos (hecho):** `v_cuyes_conteos` (poza, fecha, estado, categoría, calidad, esperado, observado, diferencia).

Estados de una venta en campo: SOLICITADO, AJUSTE_PENDIENTE, RESERVADO, PAGADO, EN_PREPARACION, EN_RUTA, EN_PUNTO,
ENTREGADO, RECHAZADO, CANCELADO y VENCIDO. Para probar sin esperar a Supabase se siembra el esquema local con sus
comandos o su ORM, igual que se hizo con leche (`sql/campo/seed_reference_transfers.py`).

## Probar contra el esquema real de campo (sin tocar sus datos)

Se monta una copia local del esquema aplicando las **migraciones de campo** a una PostgreSQL desechable.

1. Clonar `https://github.com/leonardopablo/SITRAP` (rama `main`) en una carpeta aparte y crear su entorno virtual con
   sus `requirements.in`.
2. Crear una base local y aplicar sus migraciones y datos de demostración:

   ```powershell
   $env:DEBUG='True'; $env:SECRET_KEY='solo-para-pruebas-locales-0123456789abcdef'
   $env:DATABASE_URL='postgres://postgres@127.0.0.1:55440/sitrap_ref'; $env:ALLOWED_HOSTS='localhost'
   python manage.py migrate
   python manage.py seed_milk_demo --confirm-demo --date 2026-10-01
   python <este-repo>/backend/sql/campo/seed_reference_transfers.py <ruta-al-repo-de-campo>
   ```

   El script crea cuatro entregas de referencia: recibida conforme, recibida con diferencia (-0,5 L), en camino y
   pendiente de recogida.

   Para cuyes, sembrar además, en este orden: `python <este-repo>/backend/sql/campo/seed_reference_cuyes.py <ruta-al-repo-de-campo>`
   `seed_reference_ventas.py` (cuatro órdenes: solicitada, reservada, pagada y entregada) y
   `seed_reference_conteos.py` (un conteo pendiente con diferencia y uno rechazado)
   (dos centros, pozas, lotes, saldos y un Kardex coherentes; no usar `seed_direction_demo`, que solo corre en un clon
   aislado).

3. Aplicar las vistas, en este orden (la segunda necesita el esquema que crea la primera):

   ```powershell
   psql -d sitrap_ref -v ON_ERROR_STOP=1 -f backend/sql/campo/01_admin_read_leche.sql
   psql -d sitrap_ref -v ON_ERROR_STOP=1 -f backend/sql/campo/02_admin_read_cuyes_inventario.sql
   psql -d sitrap_ref -v ON_ERROR_STOP=1 -f backend/sql/campo/03_admin_read_cuyes_ventas.sql
   psql -d sitrap_ref -v ON_ERROR_STOP=1 -f backend/sql/campo/04_admin_read_cuyes_conteos.sql
   ```

4. Ejecutar la prueba de integración:

   ```powershell
   $env:CAMPO_TEST_DATABASE_URL='postgresql+psycopg://postgres@127.0.0.1:55440/sitrap_ref'
   cd backend; .venv\Scripts\python.exe -m pytest tests/test_campo_milk.py -q
   ```

Sin `CAMPO_TEST_DATABASE_URL`, esa prueba se omite y el resto (con una sesión simulada) corre siempre. Las pruebas de
integración están en `tests/test_campo_milk.py`, `tests/test_campo_logistics.py` y
`tests/test_campo_cuyes_inventory.py` , `tests/test_campo_cuyes_sales.py` y `tests/test_campo_cuyes_counts.py`.

**Montar PostgreSQL local para esto (Windows):** hay PostgreSQL 17 instalado en Program Files (carpeta PostgreSQL/17/bin). Un
clúster desechable se crea con `initdb -D <carpeta> -U postgres -A trust`, se arranca con
`pg_ctl -D <carpeta> -o "-p 55440" -l pg.log start` (en segundo plano) y se crea la base con
`psql -h 127.0.0.1 -p 55440 -U postgres -c "create database sitrap_ref"`. Ese clúster es de pruebas: nunca contiene
datos reales y se puede borrar y recrear.

## Inventario de cuyes con `DATA_SOURCE=campo`

- Endpoints nuevos: `GET /inventory/source` (indica `local` o `campo`), `GET /inventory/cuyes/saldos` y
  `GET /inventory/cuyes/kardex`. Con `DATA_SOURCE=local` los dos últimos responden 404.
- Devuelven la clasificación de campo (D-32): categoría MACHO, HEMBRA o LACTANTE, calidad A, B, C o SIN_CLASIFICAR y
  propósito de la poza. No se convierten a las 7 categorías antiguas.
- `v_cuyes_saldos` entrega una fila por cubeta (poza, lote, categoría, calidad); el adaptador omite las que están en cero.
  `v_cuyes_kardex` entrega una fila por línea del libro con `balance_after` (saldo de la cubeta tras ese movimiento).
- `POST /inventory/movements` responde 409 con `DATA_SOURCE=campo`: el inventario es de consulta.
- Frontend: `/inventario` y `/inventario/movimientos` consultan primero `/inventory/source` y muestran la pantalla de
  campo o la local. Las pantallas de detalle siguen siendo las locales y solo se alcanzan desde el flujo local.

## Conteos físicos de cuyes con `DATA_SOURCE=campo`

- Endpoint nuevo: `GET /inventory/cuyes/conteos?center_code=&only_differences=` (404 con `DATA_SOURCE=local`).
- `v_cuyes_conteos` entrega una fila por detalle de conteo: esperado, observado, `difference = observado - esperado`
  (negativa si faltan animales), estado (PENDIENTE, APLICADO o RECHAZADO) y quién lo revisó. El adaptador oculta los conteos
  de apertura, que son el saldo inicial y no una diferencia.
- Frontend: pestaña **Conteos** en Inventario, visible solo con datos de campo. Avisa de las líneas pendientes con diferencia.
- Revisar un conteo (aprobar o rechazar) es una acción de ADMIN de campo (`CUY_REVIEW`): se hará por la API de campo en la
  etapa de acciones de ADMIN, no desde esta pantalla.

## Esquema real de campo verificado (2026-11-30)

Se comparó el volcado de esquema de la base local de campo (`sitrap_schema.sql`, PostgreSQL 18) con la copia que se
construye con las migraciones de GitHub `main`: **75 tablas, mismas columnas, tipos y disparadores**. Las vistas escritas
contra la copia sirven contra la base real. La base real tiene datos (unas 2 600 filas).

## Ventas de cuyes con `DATA_SOURCE=campo`

- Endpoints nuevos: `GET /requests/cuyes/ventas` y `GET /requests/cuyes/ventas/{id}` (404 con `DATA_SOURCE=local`).
- `v_cuyes_ventas` entrega una fila por orden con estado, modalidad (DIRECTO o PUNTO), reserva, pago y las fechas de salida,
  llegada al punto y entrega. `v_cuyes_ventas_lineas` entrega las líneas (unidad, peso o módulo).
- **No se exponen** PIN ni sus contadores, hashes, comprobantes de pago, la referencia del pago ni el contacto o la
  referencia del cliente.
- Los cuatro `POST` de `/requests/guinea-pigs` responden 409 con `DATA_SOURCE=campo`.
- Frontend: `/solicitudes` y `/solicitudes/:id` muestran las ventas de campo; `/solicitudes/nueva` redirige a la lista.
  Una venta de campo no abre incidencias ni mueve existencias desde administración.

## Cómo se traduce una entrega de campo

| Campo (`traslado`) | Administración (`DispatchRead`) |
| --- | --- |
| PENDIENTE_RECOGIDA | `PENDING`, sin salida |
| EN_CAMINO | `IN_TRANSIT`, con la recogida del conductor como salida |
| RECIBIDO | `COMPLETED`, con su recepción |
| CANCELADO y BORRADOR | No se muestran |

Toda entrega de campo tiene conductor, así que la modalidad es siempre `DRIVER`. Sin recepción, `reception` es `null`:
nunca se muestra una diferencia de cero. Con recepción, `status` es `CONFORMING` si la diferencia es cero y
`WITH_DIFFERENCE` si no.

## Riesgos conocidos

- Los códigos de centro `KOTOSH` y `CANCHAN` se sembraron así en la copia local. En el comando de demostración de campo los
  centros aparecen con códigos `0001` y `0002`: hay que confirmar cuáles usa la base real, porque el filtro por centro
  compara el código.
- Los nombres de centros deben ser `Kotosh` y `Canchán` (confirmado el 2026-11-29) y sus códigos `KOTOSH` y `CANCHAN`,
  que es lo que usa el filtro. La documentación de campo advierte de variantes como `Cotosh`: si aparece alguna en la
  base compartida, hay que unificarla en campo.
- La base de campo todavía no está desplegada en Supabase; hasta entonces solo se prueba contra la copia local.
- El adaptador no escribe nunca: las producciones se registran en campo.
