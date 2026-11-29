# Contexto del Proyecto

## Nombre del proyecto

Sistema de información para mejorar la trazabilidad en productos de los centros de producción de Kotosh y Canchán, 2026.


> **Actualización 2026-11-29:** el proyecto está formado por dos sistemas: **campo (SITRAP)**, donde se registra la
> operación de leche y cuyes, y **administración (este repositorio)**, que supervisa, abre incidencias por
> diferencia, ofrece IA y trazabilidad, y **lee** los datos de campo. Ver `docs/decisions.md` e
> `docs/integracion-campo.md`. Lo que sigue describe el objetivo general del proyecto.

# 1. Descripción general

El proyecto consiste en desarrollar un sistema de información web que permita registrar, gestionar y consultar la trazabilidad de productos generados en los centros de producción de Kotosh y Canchán.

El sistema busca mejorar el control de la cadena operativa mediante el seguimiento de:

Producción
→ Inventario
→ Solicitudes
→ Despacho
→ Traslado
→ Recepción
→ Incidencias
→ Trazabilidad


# 2. Objetivo del sistema

Permitir que los responsables puedan conocer:

- Qué producto fue producido.
- En qué centro fue generado.
- Cuánto producto fue registrado.
- Cuándo fue despachado.
- Quién tuvo la custodia física durante el traslado.
- Cuánto fue recibido.
- Si existieron diferencias.
- Qué ocurrió posteriormente.


# 3. Alcance inicial

Productos considerados:

## Leche

Unidad de medida:
Litros (L)

Flujo principal:

Producción de leche
→ Lote
→ Despacho
→ Transporte
→ Recepción en punto de venta
→ Incidencia (si existe)


## Cuyes

Unidad de medida:
Ejemplares

Flujo principal:

Inventario de cuyes
→ Solicitud
→ Autorización
→ Despacho
→ Movimiento de inventario
→ Entrega


# 4. Centros de producción

Centros iniciales:

- Kotosh
- Canchán


El sistema debe permitir trabajar con ambos centros.


# 5. Usuarios del sistema

> Actualizado el 2026-11-28 (ver `docs/decisions.md`, D-10 a D-13): los roles del sistema son
> **PRODUCCION, TRANSPORTE, RECEPCION y ADMIN**. "Personal de despacho" se absorbe en PRODUCCION y
> TRANSPORTE; "Personal de punto de venta" corresponde a RECEPCION; "Administrador / Supervisor" corresponde a ADMIN.
> Administración gestiona solo la cuenta ADMIN; las demás cuentas se crean en el sistema de campo.

## Administrador / Supervisor

Responsabilidades:

- Gestión general del sistema.
- Consulta de trazabilidad.
- Revisión de incidencias.
- Reportes.
- Administración.


## Personal de producción

Responsabilidades:

- Registrar producción.
- Registrar datos del producto generado.


## Personal de despacho

Responsabilidades:

- Registrar salidas.
- Generar despachos.


## Personal de punto de venta

Responsabilidades:

- Registrar recepción.
- Registrar observaciones cuando corresponda.


# 6. Conductor

## Conductor

El conductor participa físicamente en el proceso logístico.

Actualizado el 2026-11-28 (decisión D-10): el conductor **tiene cuenta** con el rol TRANSPORTE y confirma la
recogida desde el sistema de campo.

El conductor:

- Transporta físicamente el producto.
- Tiene custodia durante el traslado.
- Confirma la recogida con su cuenta.
- Puede comunicar incidencias verbalmente.

El sistema registra:

- Que existió un traslado.
- Quién confirmó la recogida y, por tanto, quién tuvo la custodia física.


# 7. Principios del sistema

## Trazabilidad histórica

Los registros no deben modificarse eliminando evidencia.

Los eventos deben mantenerse como historial.


## Separación de responsabilidades

Debe diferenciarse:

Actor físico:
Persona que participa en la operación.

Usuario del sistema:
Persona que registra información.


## Simplicidad

El sistema debe ser sencillo para usuarios operativos.

Evitar procesos administrativos innecesarios.


# 8. Inteligencia artificial

> Actualizado el 2026-11-28: el módulo de IA inicial ya está implementado (ver `AI_MODULE.md`). Lo que sigue
> describe los principios y los casos previstos, no una funcionalidad pendiente.

La arquitectura debe permitir incorporar inteligencia artificial.

Casos previstos:

- Consulta inteligente de trazabilidad.
- Resumen automático de eventos.
- Consulta de incidencias.
- Análisis de diferencias.

La IA debe consumir información mediante el backend y nunca acceder directamente a la base de datos.