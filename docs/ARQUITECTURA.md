# Arquitectura

```
ui  ──►  data  ──►  core
 │                   ▲
 └───────────────────┘
platform (archivos, actualizaciones) lo usa ui
styles   (design system) lo usa ui
```

- **core**: funciones puras. Recibe datos y devuelve resultados. Todas las fórmulas
  financieras viven aquí y solo aquí.
- **data**: la única capa que conoce la base de datos. Expone repositorios y servicios
  (añadir movimiento, copia de seguridad, restaurar…).
- **ui**: muestra datos y llama a `data`. No calcula: pide los resultados a `core`.
