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
| Cuyes | Pendiente: vistas por escribir y clasificación por decidir (P-10) |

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

3. Aplicar las vistas: `psql -d sitrap_ref -v ON_ERROR_STOP=1 -f backend/sql/campo/01_admin_read_leche.sql`
4. Ejecutar la prueba de integración:

   ```powershell
   $env:CAMPO_TEST_DATABASE_URL='postgresql+psycopg://postgres@127.0.0.1:55440/sitrap_ref'
   cd backend; .venv\Scripts\python.exe -m pytest tests/test_campo_milk.py -q
   ```

Sin `CAMPO_TEST_DATABASE_URL`, esa prueba se omite y el resto (con una sesión simulada) corre siempre.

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

- Los nombres de centros deben ser `Kotosh` y `Canchán` (confirmado el 2026-11-29) y sus códigos `KOTOSH` y `CANCHAN`,
  que es lo que usa el filtro. La documentación de campo advierte de variantes como `Cotosh`: si aparece alguna en la
  base compartida, hay que unificarla en campo.
- La base de campo todavía no está desplegada en Supabase; hasta entonces solo se prueba contra la copia local.
- El adaptador no escribe nunca: las producciones se registran en campo.
