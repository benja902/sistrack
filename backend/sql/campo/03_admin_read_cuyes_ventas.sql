-- Contrato de lectura entre campo (SITRAP) y administración (Sitrack): ventas de cuyes.
--
-- Requiere haber ejecutado antes 01_admin_read_leche.sql (crea el esquema admin_read).
-- Estas vistas las mantiene CAMPO. Administración solo las lee con un usuario de solo lectura.
-- Regla del contrato: las columnas nuevas se agregan siempre AL FINAL de la vista.
--
-- NO se exponen: PIN y sus contadores, pin_hash, comprobantes de pago (cuyes_paymentevidence),
-- referencia del pago, contacto y referencia del cliente, ni el payload de sincronización.

-- Una fila por orden de venta, con el estado de su reserva, pago y entrega.
create or replace view admin_read.v_cuyes_ventas as
select
    o.id,
    o.code,
    o.state,
    o.mode,
    c.id                   as center_id,
    c.code                 as center_code,
    c.name                 as center_name,
    pt.id                  as point_id,
    pt.name                as point_name,
    o.client_name,
    o.manager_id,
    manager.name           as manager_name,
    o.driver_id,
    driver.name            as driver_name,
    o.currency,
    o.total,
    o.approved_total,
    o.financial_hold,
    o.shortage,
    o.created_at,
    o.updated_at,
    (select coalesce(sum(l.animal_count), 0) from cuyes_saleline l where l.order_id = o.id)
                           as animal_count,
    r.state                as reservation_state,
    r.expires_at           as reservation_expires_at,
    pay.amount             as paid_amount,
    pay.method             as payment_method,
    pay.validated_at       as paid_at,
    disp.departed_at       as dispatched_at,
    (select min(d.registered_at) from cuyes_saledelivery d
      where d.order_id = o.id and d.stage = 'RECOGIDA_ORIGEN')  as picked_up_at,
    (select min(d.registered_at) from cuyes_saledelivery d
      where d.order_id = o.id and d.stage = 'LLEGADA_PUNTO')    as arrived_at,
    (select min(d.registered_at) from cuyes_saledelivery d
      where d.order_id = o.id and d.stage = 'ENTREGA_CLIENTE')  as delivered_at,
    o.version
from cuyes_saleorder o
join catalog_location c   on c.id = o.center_id
join accounts_user manager on manager.id = o.manager_id
left join catalog_location pt on pt.id = o.point_id
left join accounts_user driver on driver.id = o.driver_id
left join lateral (
    select r.state, r.expires_at
    from cuyes_salereservation r
    where r.order_id = o.id
    order by r.created_at desc
    limit 1
) r on true
left join cuyes_salepayment pay on pay.order_id = o.id
left join cuyes_saledispatch disp on disp.order_id = o.id;

-- Una fila por línea de la orden. Una línea puede ser por unidad, por peso o un módulo de crianza.
create or replace view admin_read.v_cuyes_ventas_lineas as
select
    l.id,
    l.order_id,
    l.kind,
    l.units,
    l.animal_count,
    l.category,
    l.quality,
    m.name                 as module_name,
    l.billing_unit,
    l.weight_kg,
    l.unit_price,
    l.total
from cuyes_saleline l
left join cuyes_breedingmodule m on m.id = l.module_id;

-- Opciones para crear una venta desde administración. Solo centros activos con cuyes habilitados
-- (la misma condición que campo exige al crear la orden) y puntos de venta activos.
create or replace view admin_read.v_cuyes_centros_habilitados as
select c.id, c.code, c.name
from catalog_location c
join catalog_centerproduct cp on cp.center_id = c.id and cp.enabled
join catalog_product p        on p.id = cp.product_id
where c.kind = 'CENTRO' and c.active
  and p.code = 'CUYES' and p.active and p.unit_id = 'UN';

create or replace view admin_read.v_cuyes_puntos_venta as
select c.id, c.code, c.name
from catalog_location c
where c.kind = 'PUNTO_VENTA' and c.active;

-- Conductores que campo acepta para un centro: cuentas activas con el rol TRANSPORTE vigente en él
-- (la misma condición que exige la acción de asignar conductor).
create or replace view admin_read.v_cuyes_conductores as
select u.id, u.name, c.id as center_id, c.code as center_code
from accounts_roleassignment a
join accounts_user u    on u.id = a.user_id and u.is_active
join catalog_location c on c.id = a.location_id and c.active
where a.role_id = 'TRANSPORTE' and a.scope = 'UBICACION'
  and a.starts_at <= now() and (a.ends_at is null or a.ends_at > now());
