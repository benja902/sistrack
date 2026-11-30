-- Contrato de lectura entre campo (SITRAP) y administración (Sitrack): conteos físicos de cuyes.
--
-- Requiere haber ejecutado antes 01_admin_read_leche.sql (crea el esquema admin_read).
-- Estas vistas las mantiene CAMPO. Administración solo las lee con un usuario de solo lectura.
-- Regla del contrato: las columnas nuevas se agregan siempre AL FINAL de la vista.
--
-- Una fila por detalle de conteo (poza, lote, categoría y calidad). Estados de campo:
-- PENDIENTE (espera la revisión del ADMIN), APLICADO y RECHAZADO. opening = true marca el
-- conteo de apertura del inventario, que no es una diferencia sino el saldo inicial.
-- difference = observado - esperado (negativo si faltan animales).
create or replace view admin_read.v_cuyes_conteos as
select
    d.id,
    pc.id                  as count_id,
    pc.date                as count_date,
    pc.registered_at,
    pc.state,
    pc.opening,
    pc.reason,
    c.id                   as center_id,
    c.code                 as center_code,
    c.name                 as center_name,
    s.code                 as shed_code,
    p.id                   as pen_id,
    p.code                 as pen_code,
    p.purpose              as pen_purpose,
    lot.id                 as lot_id,
    lot.provenance         as lot_provenance,
    d.category,
    d.quality,
    d.expected,
    d.observed,
    d.observed - d.expected as difference,
    author.name            as author_name,
    reviewer.name          as reviewed_by_name,
    pc.reviewed_at
from cuyes_countdetail d
join cuyes_physicalcount pc on pc.id = d.count_id
join cuyes_pen p            on p.id = pc.pen_id
join cuyes_shed s           on s.id = p.shed_id
join catalog_location c     on c.id = s.center_id
join cuyes_occupation o     on o.id = d.occupation_id
join cuyes_cuylot lot       on lot.id = o.lot_id
join accounts_user author   on author.id = pc.author_id
left join accounts_user reviewer on reviewer.id = pc.reviewed_by_id;
