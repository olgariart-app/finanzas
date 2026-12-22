# Instrucciones del proyecto Finanzas

- Idioma: español en la interfaz, los commits y la documentación.
- Respeta las capas (ver docs/ARQUITECTURA.md). `tests/architecture.test.ts` lo comprueba.
- Las fórmulas financieras solo en `src/core`. La interfaz no calcula.
- Datos: nunca borrar ni sobrescribir sin autorización. Cualquier cambio de estructura va con
  una versión nueva de Dexie y su migración, y con migración en el formato de copia.
- Diseño: solo con los tokens de `src/styles`. Gradientes de color únicamente en el fondo de las
  pantallas; en los componentes, solo el brillo blanco suave del cristal mate (decisión 45).
- Flujo: rama por cambio, `npm test` y `npm run build` antes de unir a `main`. Commits
  descriptivos con versión. Actualiza docs/ESTADO.md y docs/DECISIONES.md cuando toque.
