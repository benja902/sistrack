-- Contrato de lectura entre campo (SITRAP) y administración (Sitrack): inventario de cuyes.
--
-- Requiere haber ejecutado antes 01_admin_read_leche.sql (crea el esquema admin_read y v_centros).
-- Estas vistas las mantiene CAMPO. Administración solo las lee con un usuario de solo lectura.
-- Regla del contrato: las columnas nuevas se agregan siempre AL FINAL de la vista; campo avisa antes
-- de renombrar o quitar una.
--
-- Nombres de tablas según la rama main de https://github.com/leonardopablo/SITRAP (app cuyes).
-- No expone PIN, comprobantes, hashes, payload de sincronización ni metadatos internos.

-- Saldo vigente por centro, galpón, poza, lote, categoría y calidad. Una fila por cubeta (cuyes_balance).
-- Incluye cubetas en cero para que administración pueda distinguir "sin existencias" de "nunca hubo".
create or replace view admin_read.v_cuyes_saldos as
select
    b.id,
    c.id                  as center_id,
    c.code                as center_code,
    c.name                as center_name,
    s.id                  as shed_id,
    s.code                as shed_code,
    s.name                as shed_name,
    p.id                  as pen_id,
    p.code                as pen_code,
    p.purpose             as pen_purpose,
    lot.id                as lot_id,
    lot.provenance        as lot_provenance,
    o.id                  as occupation_id,
    o.started_on          as occupation_started_on,
    o.closed_on           as occupation_closed_on,
    b.category,
    b.quality,
    b.quantity
from cuyes_balance b
join cuyes_occupation o on o.id = b.occupation_id
join cuyes_pen p        on p.id = o.pen_id
join cuyes_shed s       on s.id = p.shed_id
join catalog_location c on c.id = s.center_id
join cuyes_cuylot lot   on lot.id = o.lot_id;

-- Kardex: una fila por línea del libro (cuyes_ledgerline), de la más reciente a la más antigua se ordena
-- en el adaptador. balance_after es el saldo de esa cubeta (ocupación, categoría y calidad) justo después
-- de la línea, en orden de fecha del hecho y luego de registro. compensates_movement_id marca los
-- movimientos que corrigen a otro.
create or replace view admin_read.v_cuyes_kardex as
select
    l.id,
    m.id                  as movement_id,
    m.date                as movement_date,
    m.registered_at,
    m.kind                as movement_kind,
    m.reason,
    m.actor_id,
    actor.name            as actor_name,
    c.id                  as center_id,
    c.code                as center_code,
    c.name                as center_name,
    s.id                  as shed_id,
    s.code                as shed_code,
    p.id                  as pen_id,
    p.code                as pen_code,
    p.purpose             as pen_purpose,
    lot.id                as lot_id,
    lot.provenance        as lot_provenance,
    l.occupation_id,
    l.category,
    l.quality,
    l.delta,
    sum(l.delta) over (
        partition by l.occupation_id, l.category, l.quality
        order by m.date, m.registered_at, l.id
    )                     as balance_after,
    m.compensates_id      as compensates_movement_id
from cuyes_ledgerline l
join cuyes_movement m   on m.id = l.movement_id
join accounts_user actor on actor.id = m.actor_id
join cuyes_occupation o on o.id = l.occupation_id
join cuyes_pen p        on p.id = o.pen_id
join cuyes_shed s       on s.id = p.shed_id
join catalog_location c on c.id = s.center_id
join cuyes_cuylot lot   on lot.id = o.lot_id;
