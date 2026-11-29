# Sistema visual de SIStrack

La pantalla piloto de Producción usa las primitivas de esta carpeta. Los módulos conservan sus datos, textos de dominio, consultas y comportamiento; estas piezas comparten la presentación.

- Los colores, radios y sombras `ui-*` se definen en `src/styles/globals.css` y se exponen a Tailwind desde `tailwind.config.ts`. Los tokens anteriores siguen disponibles para migrar otros módulos de forma gradual.
- `Button` conserva su variante predeterminada para las pantallas existentes. Usa `brand`, `secondary` o `ghost` en pantallas migradas; `buttonStyles` permite aplicar la misma apariencia a enlaces de navegación.
- `Surface` y `surfaceStyles` comparten el aspecto de los paneles. `MetricCard`, `PageHeader` y `StatePanel` resuelven patrones comunes sin incluir lógica de negocio.
- `Badge` define los tonos visuales. Cada módulo decide qué etiqueta y tono corresponden a su estado.
- `TextField` y las primitivas de `DataTable` comparten la apariencia de entradas y tablas; filtros, columnas y paginación permanecen en el módulo.
- Usa texto en estilo oración, unidades junto a los valores, estados de foco visibles y diseños que no requieran desplazamiento horizontal en móvil cuando exista una vista de tarjetas.

Migra una pantalla a la vez. Antes de extender un componente, comprueba si la variación es visual y reutilizable; las reglas propias del proceso deben permanecer en `features/`.
