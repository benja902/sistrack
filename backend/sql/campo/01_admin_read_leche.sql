-- Contrato de lectura entre campo (SITRAP) y administración (Sitrack): leche.
--
-- Estas vistas viven en el esquema admin_read de la base compartida y las mantiene CAMPO.
-- Administración solo las lee con un usuario de PostgreSQL de solo lectura. Si campo cambia una
-- tabla, actualiza la vista y avisa antes de renombrar o quitar una columna.
--
-- Nombres de tablas según la rama main de https://github.com/leonardopablo/SITRAP.
-- No expone contraseñas, sesiones, dispositivos, suscripciones push ni auditoría con datos personales.

create schema if not exists admin_read;

create or replace view admin_read.v_usuarios as
select u.id, u.name
from accounts_user u;

create or replace view admin_read.v_centros as
select l.id, l.code, l.name, l.kind, l.active
from catalog_location l;

create or replace view admin_read.v_productos as
select p.id, p.code, p.name, p.unit_id as unit_code, u.name as unit_name, p.active
from catalog_product p
join catalog_unit u on u.code = p.unit_id;

-- Una fila por producción de leche confirmada o anulada, con los datos de su versión vigente.
-- Los borradores no se exponen: no son hechos operativos.
-- Regla del contrato: las columnas nuevas se agregan siempre AL FINAL de la vista.
create or replace view admin_read.v_produccion_leche as
select
    p.id,
    lot.code                       as lot_code,
    p.center_id,
    c.code                         as center_code,
    c.name                         as center_name,
    p.product_id,
    pr.code                        as product_code,
    pr.name                        as product_name,
    pr.unit_id                     as unit,
    m.date                         as production_date,
    turn.name                      as turn_name,
    p.responsible_id,
    resp.name                      as responsible_name,
    v.quantity                     as total_liters,
    v.number                       as version_number,
    v.published_at,
    p.state,
    (m.voided_at is not null)      as voided,
    v.author_id,
    author.name                    as author_name
from production_production p
join production_productionversion v on v.id = p.current_version_id
join milk_milking m                 on m.production_id = p.id
join catalog_location c             on c.id = p.center_id
join catalog_product pr             on pr.id = p.product_id
join catalog_turn turn              on turn.id = m.turn_id
join accounts_user resp             on resp.id = p.responsible_id
join accounts_user author           on author.id = v.author_id
left join traceability_lot lot      on lot.production_id = p.id
where p.type = 'MILK'
  and p.state in ('CONFIRMADA', 'ANULADA');

-- Litros por vaca de la versión vigente de cada producción.
create or replace view admin_read.v_produccion_leche_detalle as
select
    p.id            as production_id,
    a.id            as animal_id,
    a.code          as animal_code,
    a.name          as animal_name,
    d.liters
from production_production p
join milk_milkingdetail d on d.version_id = p.current_version_id
join catalog_animal a     on a.id = d.animal_id
where p.type = 'MILK'
  and p.state in ('CONFIRMADA', 'ANULADA');

-- Una fila por línea de entrega publicada (lote, presentación y cantidad enviada).
create or replace view admin_read.v_entregas_lineas as
select
    t.id              as transfer_id,
    t.code            as transfer_code,
    line.id           as line_id,
    lot.id            as lot_id,
    lot.code          as lot_code,
    lot.production_id as production_id,
    pres.name         as presentation_name,
    line.units,
    line.quantity
from traceability_transfer t
join traceability_transferversion v   on v.id = t.current_version_id
join traceability_transferline line   on line.version_id = v.id
join traceability_lot lot             on lot.id = line.lot_id
join catalog_presentation pres        on pres.id = line.presentation_id
where t.state <> 'BORRADOR';

-- Una fila por entrega, con lo enviado, lo recogido y lo recibido.
-- Incluye también las canceladas (state = 'CANCELADO'); administración decide si las muestra.
-- Regla del contrato: las columnas nuevas se agregan siempre AL FINAL de la vista.
-- received_quantity es la cantidad aceptada en la etapa RECEPCION; difference = recibido - enviado.
-- Mientras no exista recepción, received_quantity y difference son NULL (nunca cero).
create or replace view admin_read.v_entregas as
select
    t.id                        as id,
    t.code                      as code,
    t.state,
    t.lock_version,
    v.number                    as version_number,
    v.published_at,
    v.origin_id,
    origin.code                 as origin_code,
    origin.name                 as origin_name,
    v.destination_id,
    dest.code                   as destination_code,
    dest.name                   as destination_name,
    v.emitter_id,
    emitter.name                as emitter_name,
    v.driver_id,
    driver.name                 as driver_name,
    v.receiver_id,
    receiver.name               as receiver_name,
    sent.quantity               as sent_quantity,
    sent.lot_codes,
    pick.occurred_at            as picked_up_at,
    pick.user_id                as picked_up_by_id,
    pick.quantity               as picked_up_quantity,
    rec.occurred_at             as received_at,
    rec.user_id                 as received_by_id,
    rec.quantity                as received_quantity,
    case when rec.quantity is null then null else rec.quantity - sent.quantity end as difference,
    first_line.product_id,
    first_line.product_code,
    first_line.product_name,
    first_line.unit,
    first_line.production_id,
    pick_user.name              as picked_up_by_name,
    rec_user.name               as received_by_name,
    rec.conformity_id           as received_conformity_id,
    rec.registered_at           as received_registered_at
from traceability_transfer t
join traceability_transferversion v on v.id = t.current_version_id
join catalog_location origin        on origin.id = v.origin_id
join catalog_location dest          on dest.id = v.destination_id
join accounts_user emitter          on emitter.id = v.emitter_id
join accounts_user driver           on driver.id = v.driver_id
join accounts_user receiver         on receiver.id = v.receiver_id
join lateral (
    select sum(line.quantity) as quantity, string_agg(lot.code, ', ' order by lot.code) as lot_codes
    from traceability_transferline line
    join traceability_lot lot on lot.id = line.lot_id
    where line.version_id = v.id
) sent on true
left join lateral (
    select c.occurred_at, c.user_id, sum(d.accepted_quantity) as quantity
    from traceability_conformity c
    join traceability_transferversion cv on cv.id = c.version_id
    join traceability_conformitydetail d on d.conformity_id = c.id
    where cv.transfer_id = t.id and c.stage = 'RECOGIDA'
    group by c.id
    limit 1
) pick on true
left join lateral (
    select c.id as conformity_id, c.occurred_at, c.registered_at, c.user_id,
           sum(d.accepted_quantity) as quantity
    from traceability_conformity c
    join traceability_transferversion cv on cv.id = c.version_id
    join traceability_conformitydetail d on d.conformity_id = c.id
    where cv.transfer_id = t.id and c.stage = 'RECEPCION'
    group by c.id
    limit 1
) rec on true
left join accounts_user pick_user on pick_user.id = pick.user_id
left join accounts_user rec_user  on rec_user.id = rec.user_id
left join lateral (
    select p.id as production_id, pr.id as product_id, pr.code as product_code,
           pr.name as product_name, pr.unit_id as unit
    from traceability_transferline line
    join traceability_lot lot       on lot.id = line.lot_id
    join production_production p    on p.id = lot.production_id
    join catalog_product pr         on pr.id = p.product_id
    where line.version_id = v.id
    order by lot.code
    limit 1
) first_line on true
where t.state <> 'BORRADOR';

-- Una fila por conformidad física (recogida o recepción) con su autor y sus horas.
create or replace view admin_read.v_conformidades as
select
    c.id,
    cv.transfer_id,
    t.code             as transfer_code,
    c.stage,
    c.user_id,
    usr.name           as user_name,
    c.occurred_at,
    c.registered_at,
    sum(d.accepted_quantity) as accepted_quantity,
    (cv.id = t.current_version_id) as on_current_version
from traceability_conformity c
join traceability_transferversion cv  on cv.id = c.version_id
join traceability_transfer t          on t.id = cv.transfer_id
join accounts_user usr                on usr.id = c.user_id
join traceability_conformitydetail d  on d.conformity_id = c.id
where c.stage in ('RECOGIDA', 'RECEPCION')
group by c.id, cv.transfer_id, t.code, usr.name, cv.id, t.current_version_id;

-- Usuario de solo lectura para administración. La contraseña se define fuera de este archivo
-- (por ejemplo: alter role sitrack_admin_ro password '...';) y nunca se versiona.
do $$
begin
    if not exists (select 1 from pg_roles where rolname = 'sitrack_admin_ro') then
        create role sitrack_admin_ro login;
    end if;
end
$$;

grant usage on schema admin_read to sitrack_admin_ro;
grant select on all tables in schema admin_read to sitrack_admin_ro;
alter default privileges in schema admin_read grant select on tables to sitrack_admin_ro;
