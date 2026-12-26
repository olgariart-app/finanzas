# Arquitectura

```
ui  ──►  data  ──►  core
 │                   ▲
 └───────────────────┘
platform (archivos, actualizaciones) lo usa ui
styles   (design system) lo usa ui
```

- **core**: funciones puras (`stats`, `monthPlan` para lo libre hasta fin de mes y los
  próximos pagos, `search`, `insights`, `goals`, `categories` y `categoryEdit`, `savings`,
  `report` para los informes, `backup/merge` para combinar copias…).
- **ui/reports**: dibuja los informes PDF con jsPDF a partir de `core/report`. Recibe datos y devuelve resultados. Todas las fórmulas
  financieras viven aquí y solo aquí.
- **data**: la única capa que conoce la base de datos. Expone repositorios y servicios
  (añadir movimiento, copia de seguridad, restaurar…).
- **ui**: muestra datos y llama a `data`. No calcula: pide los resultados a `core`.

- `ui/reports/pdf.ts` y `ui/reports/excel.ts`: informes PDF y Excel; `ui/reports/xlsx.ts`: generador XLSX propio (estilos, fórmulas, gráficos nativos).
