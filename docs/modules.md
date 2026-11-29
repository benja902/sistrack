# Módulos del Sistema

> Decisiones vigentes en `docs/decisions.md`; estado en `docs/status.md`. Alcance: leche y cuyes (maíz es
> ampliación futura).
>
> **Actualización 2026-11-29:** Producción, Inventario, Solicitudes y Logística pasan a ser pantallas de **consulta**
> sobre los datos que registra el sistema de campo (D-28 y D-29). Lo propio de administración es Incidencias
> (por diferencia), la IA, Trazabilidad (con los datos de campo) y, después, Reportes e Inicio. El menú está
> agrupado (D-19): Inicio, Operación, Incidencias, Trazabilidad y Reportes; Configuración está oculta (D-20).


# 1. Inicio

## Objetivo

Mostrar una visión general del estado del sistema.


Información:

- Producción reciente.
- Inventario.
- Despachos.
- Recepciones.
- Incidencias.


Es un dashboard administrativo.


---


# 2. Producción

## Objetivo

Registrar la generación de productos.


## Leche

Registra:

- Fecha.
- Centro.
- Responsable.
- Litros producidos.
- Producto.


Genera información para:

- Lotes.
- Trazabilidad.


## Cuyes

Registra:

- Categoría.
- Cantidad.
- Centro.
- Responsable.


---


# 3. Inventario

## Objetivo

Controlar existencias disponibles.


Permite:

- Consultar existencias.
- Registrar movimientos.
- Controlar entradas y salidas.


Productos:

- Cuyes.
- Otros productos futuros.


---


# 4. Solicitudes

## Objetivo

Gestionar pedidos internos o externos.


Permite:

- Crear solicitudes.
- Revisar solicitudes.
- Autorizar solicitudes.


Ejemplo:

Cliente solicita cuyes para una fecha determinada.


---


# 5. Logística

Este módulo contiene:


## Despachos

Representa la salida del producto desde un centro.


Registra:

- Producto.
- Cantidad.
- Origen.
- Destino.
- Responsable.


## Recepciones

Representa la confirmación del producto recibido.


Registra:

- Cantidad recibida.
- Fecha.
- Punto de venta.
- Observaciones.


Puede generar diferencia contra el despacho.


---


# 6. Incidencias

## Objetivo

Registrar eventos donde existe una diferencia o problema.


Caso principal:

Cantidad despachada != cantidad recibida


Ejemplo:

Despachado:

20 L


Recibido:

19.5 L


Resultado:

Diferencia:

-0.5 L


Estados:

- Abierta.
- Cerrada.


El administrador documenta la atención.


---


# 7. Trazabilidad

## Objetivo

Reconstruir la historia completa del producto.


Permite consultar:

- Lote.
- Solicitud.
- Despacho.
- Incidencia.


Flujo leche:

Producción

↓

Lote

↓

Despacho

↓

Custodia física

↓

Recepción

↓

Incidencia


El módulo es de consulta, no modifica información.


---


# 8. Reportes

## Objetivo

Mostrar información resumida para toma de decisiones.


Incluye:

- Producción.
- Movimientos.
- Despachos.
- Recepciones.
- Incidencias.
- Indicadores generales.


Debe evitar convertirse en un sistema BI complejo.


---


# 9. Configuración

Gestiona:

- Usuarios.
- Roles.
- Centros.
- Parámetros del sistema.