# Guía para campo (SITRAP): publicar la base en Supabase y conectar administración

Para: el desarrollador de SITRAP. De: el equipo de administración (Sitrack).
Fecha: 2026-11-29. Rama revisada: `main` de https://github.com/leonardopablo/SITRAP.

## 1. Qué se pide y por qué

Administración (Sitrack) es un portal aparte que **necesita ver los datos de campo** (leche y cuyes) y, para cuyes,
**hacer las acciones que el rol ADMIN ya hace en SITRAP** (crear una venta, registrar el pago, generar el PIN, asignar
conductor, cancelar).

Se acordó que cada sistema conserva su propia aplicación, y que **comparten la base de datos PostgreSQL**:

```
Campo (Django, tu backend)  ──escribe──►  PostgreSQL en Supabase  ◄──lee (solo vistas)──  Administración
Administración  ──── acciones de ADMIN, por la API de campo ───────►  Campo (Django)
```

Dos canales distintos, y es importante no confundirlos:

| Canal | Para qué | Cómo |
| --- | --- | --- |
| **Lectura** | Ver producción, despachos, inventario y ventas | Usuario PostgreSQL de **solo lectura** sobre vistas del esquema `admin_read` |
| **Acciones de ADMIN** | Crear venta, pagar, PIN, conductor, cancelar | **API de campo** con una cuenta ADMIN. Administración nunca escribe en tus tablas |

## 2. ¿Es posible y qué tan difícil es?

**Sí, es posible y la dificultad es baja a media.** Lo que revisé en tu código:

| Punto | Qué encontré | Consecuencia |
| --- | --- | --- |
| Base de datos | `config/settings.py` exige PostgreSQL y lee `DATABASE_URL` | Supabase **es** PostgreSQL: solo cambia esa variable |
| Migraciones | Usan `RunSQL` con funciones y *triggers* de PostgreSQL (historial inmutable) | Funcionan en Supabase; no hay extensiones especiales |
| Bloqueos | `pg_advisory_xact_lock` en cuentas y cuyes | Funciona; ver el cuidado con el *pooler* en el paso 3 |
| Sesiones | Django guarda las sesiones en la base (`django.contrib.sessions`) | Quedan en Supabase sin cambios |
| Comprobantes de pago | Se guardan en un **directorio privado del servidor** (`CUY_SALES_PRIVATE_ROOT`), no en la base | **No van a Supabase**: necesitan disco persistente en el servidor de Django |

**Lo que Supabase NO reemplaza:** tu backend Django, su *worker* de notificaciones y el comando `expire_cuy_sales`. Supabase
solo aloja la **base de datos**. Tu aplicación debe seguir corriendo en otro servidor (el plan B40 de tu repositorio
menciona Azure; sirve cualquier servidor con HTTPS). Por eso el trabajo real es: mover la base y apuntar tu backend a ella.

Esfuerzo estimado: crear el proyecto y migrar, unas pocas horas; el resto (HTTPS, servidor, copias de seguridad) depende de
dónde alojes Django y es independiente de Supabase.

## 3. Procedimiento paso a paso

### Paso 1. Crear el proyecto en Supabase
1. Crea un proyecto en https://supabase.com (región cercana a donde correrá tu backend).
2. Guarda la contraseña de la base en un gestor de secretos. **No la subas a Git.**

### Paso 2. Elegir la conexión correcta para Django
Supabase ofrece tres tipos de conexión. Para **tu backend Django** usa la **conexión directa** (puerto 5432) o el *session
pooler* (puerto 5432 del pooler). **No uses el *transaction pooler* (puerto 6543) para Django**: tu configuración usa
`CONN_MAX_AGE = 60` y cursores del servidor, que no son compatibles con ese modo. Si debes usarlo, añade
`DISABLE_SERVER_SIDE_CURSORS = True` y `CONN_MAX_AGE = 0`.

```
DATABASE_URL=postgres://postgres:<CLAVE>@db.<ref>.supabase.co:5432/postgres?sslmode=require
```

(Administración usará su propia conexión de solo lectura, más abajo; no comparten usuario.)

### Paso 3. Seguridad de Supabase (importante)
Supabase publica por defecto una API REST (PostgREST) sobre el esquema `public`, donde Django crea **todas** tus tablas.
Si queda activa, cualquiera con la clave pública podría intentar leerlas. Haz **una** de estas dos cosas:

- En el panel: **Project Settings → API → desactivar la Data API** (recomendado; Django no la usa).
- O ejecutar en el editor SQL:

```sql
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
```

### Paso 4. Publicar las tablas de campo
Hay dos caminos. **Recomendamos el A.**

**A. Esquema vacío con las migraciones (recomendado)**, desde tu proyecto, apuntando `DATABASE_URL` a Supabase:

```
python manage.py migrate
python manage.py bootstrap_admin --username <usuario> --name "<Nombre>"
```

Esto crea tablas, *triggers* y el primer ADMIN, sin copiar datos de prueba. Haz la migración **una sola vez**, desde un
único proceso (tu documento B40 ya lo pide así).

**B. Restaurar tu base local completa** (solo si quieres conservar los datos actuales):

```
pg_dump --no-owner --no-privileges -Fc -d <tu_base_local> -f campo.dump
pg_restore --no-owner --no-privileges -d "<DATABASE_URL de Supabase>" campo.dump
```

Después de B, ejecuta igualmente `python manage.py migrate` para confirmar que no falta nada.

### Paso 5. Crear las vistas de lectura (los SQL)
En el editor SQL de Supabase, o con `psql`, ejecuta **en este orden** (cada uno necesita el anterior):

| Orden | Archivo (carpeta `backend/sql/campo/` del repositorio de administración) | Qué crea |
| --- | --- | --- |
| 1 | `01_admin_read_leche.sql` | Esquema `admin_read`, vistas de leche y el rol `sitrack_admin_ro` |
| 2 | `02_admin_read_cuyes_inventario.sql` | Saldos y Kardex de cuyes |
| 3 | `03_admin_read_cuyes_ventas.sql` | Órdenes de venta y sus líneas |

```
psql "<DATABASE_URL de Supabase>" -v ON_ERROR_STOP=1 -f 01_admin_read_leche.sql
psql "<DATABASE_URL de Supabase>" -v ON_ERROR_STOP=1 -f 02_admin_read_cuyes_inventario.sql
psql "<DATABASE_URL de Supabase>" -v ON_ERROR_STOP=1 -f 03_admin_read_cuyes_ventas.sql
```

`ON_ERROR_STOP=1` hace que se detenga en el primer error. Los archivos se pueden volver a ejecutar sin daño
(`create or replace`). Las vistas **no exponen** contraseñas, PIN, hashes, comprobantes, contacto del cliente ni payloads de
sincronización.

### Paso 6. Dar permiso de solo lectura al usuario de administración
El archivo 1 crea el rol `sitrack_admin_ro` sin contraseña. Define una contraseña y confirma los permisos
(esto también cubre las vistas creadas por los archivos 2 y 3):

```sql
alter role sitrack_admin_ro with password '<CLAVE-LARGA-Y-ALEATORIA>';
grant usage on schema admin_read to sitrack_admin_ro;
grant select on all tables in schema admin_read to sitrack_admin_ro;
```

Compártenos esa clave **por un canal privado** (no por correo ni chat de grupo). El usuario **no** recibe acceso a `public`:
solo ve las vistas, que están definidas por quien las creó.

### Paso 7. Comprobar que quedó bien
Ejecuta esto conectado como `sitrack_admin_ro` y comparte el resultado:

```sql
select count(*) from admin_read.v_centros;            -- deben salir Kotosh y Canchán
select code, name from admin_read.v_centros;           -- nos importan los CÓDIGOS (ver pregunta 1)
select count(*) from admin_read.v_cuyes_saldos;
select count(*) from admin_read.v_cuyes_ventas;
select * from public.accounts_user limit 1;            -- debe FALLAR con "permission denied"
```

La última consulta **debe fallar**: confirma que administración no puede tocar tus tablas.

## 4. Acciones de ADMIN: cómo las hará administración

Esto lo confirmamos leyendo `docs/CUYES_ETAPA2.md` y `apps/cuyes/sales_views.py`. El flujo de una venta de cuyes es:

| Paso | Rol | Acción |
| --- | --- | --- |
| 1 | ADMIN | Crea la orden (`SALE_CREATE`) |
| 2 | GALPONERO | Confirma, rechaza o propone otras cantidades |
| 3 | ADMIN | Acepta o rechaza la propuesta; registra el pago con comprobante (`SALE_PAY`) |
| 4 | ADMIN | Genera el PIN (`orders/{id}/pin`) |
| 5 | ADMIN | Asigna conductor (`SALE_DRIVER`) si va a un punto de venta |
| 6 | GALPONERO | Selecciona los animales y entrega (con el PIN) |
| — | ADMIN | Cancela, corrige el peso, trata diferencias económicas |

Administración **no escribirá en tablas**. Llamará a **tu API** (`/api/v1/cuyes/sales/commands`, `.../pin`,
`.../vouchers`) con una cuenta ADMIN, para que **tus reglas, validaciones, auditoría y avisos al galponero se apliquen
igual que hoy**.

Lo que vimos que hay que resolver (por eso las preguntas de abajo):
- La API usa **sesión de Django con cookie y CSRF** (`SessionAuth`), no tokens. Administración tendría que iniciar sesión
  (`POST /api/v1/auth/login`) y enviar el encabezado CSRF en cada escritura.
- Cada comando exige `event_id` (UUID, para no duplicar), `device_id` (un dispositivo **registrado** de esa cuenta),
  `occurred_at` y, a veces, `expected_version`.
- El inicio de sesión tiene límite de intentos (`LOGIN_USER_LIMIT`, 5 por 5 minutos).
- Con CSRF sobre HTTPS, Django exige que el origen de la petición esté en `CSRF_TRUSTED_ORIGINS`.

## 5. Preguntas que necesitamos que respondas

Contesta cada una, aunque sea con una línea.

**Sobre los datos**
1. En la base real, ¿qué **códigos** tienen los dos centros? Tu comando de demostración usa `0001` y `0002`; nosotros
   probamos con `KOTOSH` y `CANCHAN`. Nuestro filtro por centro compara ese código. Por favor, pásanos el resultado de
   `select code, name, kind from catalog_location;`.
2. ¿El esquema de tu base local coincide con el de GitHub (`main`)? Si tienes migraciones sin subir, avísanos. Si puedes,
   envíanos `pg_dump --schema-only --no-owner -d <tu_base> -f esquema_campo.sql` (solo estructura, sin datos).
3. ¿Hay algún dato personal real en la base que vayas a subir? (clientes, teléfonos). Si lo hay, usa el camino A del paso 4.

**Sobre el despliegue**
4. ¿Dónde correrá tu backend Django (Azure, Railway, Render, un VPS) y cuál será su URL pública con HTTPS?
5. ¿Dónde se guardará el directorio privado de comprobantes (`CUY_SALES_PRIVATE_ROOT`) y tiene respaldo?
6. ¿Quién ejecutará `expire_cuy_sales` y el *worker* de notificaciones, y cada cuánto?

**Sobre las acciones de ADMIN (lo más importante)**
7. ¿Prefieres que administración use **una cuenta de servicio ADMIN dedicada** (por ejemplo `admin_sitrack`) o la cuenta
   personal del administrador? Recomendamos la dedicada, con contraseña larga, y que cada acción quede registrada con el
   motivo.
8. ¿Puedes **registrar un dispositivo** (`apps.sync.models.Device`) para esa cuenta y darnos su `device_id`? ¿Hay una ruta
   pública para hacerlo (`/api/v1/devices`) o debe crearse por consola?
9. ¿Se puede **exentar de la limitación de intentos** a esa cuenta, o prefieres que mantengamos la sesión abierta y la
   renovemos? (La sesión dura `SESSION_COOKIE_AGE`, 12 horas por defecto.)
10. ¿Qué valor tendrá `CSRF_TRUSTED_ORIGINS`? Necesitaremos añadir el dominio del backend de administración.
11. ¿La cuenta ADMIN puede ejecutar **todos** los comandos `SALE_*` que lista tu documento, o hay alguno que el rol
    ADMIN no pueda hacer desde la API? ¿Hay alguna acción de ADMIN que **solo** exista en tu interfaz web?
12. ¿Te parece bien que administración envíe `workspace=ADMIN` en cada petición, como describe tu documento?

**Sobre un cambio pendiente (ya conocido)**
13. En la recepción de **leche**, ¿puedes permitir registrar una **cantidad recibida distinta** de la despachada?
    Administración abrirá una incidencia a partir de esa diferencia (decisión D-07/D-18).

## 6. Qué nos devuelves

1. Las respuestas a las preguntas 1 a 13.
2. El resultado de las consultas del paso 7.
3. La **URL de conexión de solo lectura** (host, puerto y base; la clave por canal privado).
4. La URL pública de tu API.

Con eso administración configura `DATA_SOURCE=campo`, `CAMPO_DATABASE_URL` y la conexión a tu API, y probamos de punta a
punta.

## 7. Lista de verificación rápida

- [ ] Proyecto Supabase creado y clave guardada fuera de Git
- [ ] Data API desactivada o permisos de `anon` y `authenticated` revocados
- [ ] `DATABASE_URL` de tu backend apunta a la conexión **directa** o *session pooler*
- [ ] `python manage.py migrate` ejecutado una sola vez
- [ ] Primer ADMIN creado con `bootstrap_admin`
- [ ] Ejecutados `01`, `02` y `03` en ese orden
- [ ] `sitrack_admin_ro` con contraseña y permisos de solo lectura
- [ ] La consulta a `public.accounts_user` como `sitrack_admin_ro` **falla**
- [ ] Respuestas a las 13 preguntas enviadas
