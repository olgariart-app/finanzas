# Finanzas

App personal para registrar gastos, ingresos y ahorro, con presupuesto por porcentajes,
estadísticas mensuales y anuales y calendario. Es una aplicación web instalable (PWA)
pensada para el iPhone.

- Estado de cada funcionalidad: [docs/ESTADO.md](docs/ESTADO.md)
- Decisiones técnicas: [docs/DECISIONES.md](docs/DECISIONES.md)
- Arquitectura: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)

## Estructura

```
src/
  core/       Lógica financiera pura (TypeScript): modelos, categorías, cálculos, validaciones,
              formato de copias. Sin React, sin base de datos, sin navegador.
  data/       Base de datos local (IndexedDB con Dexie), repositorios, copias y migraciones.
  platform/   Funciones del dispositivo: compartir y abrir archivos, actualizaciones.
  styles/     Design system: colores, tipografía, espaciados, radios, sombras y fondos.
  ui/         Pantallas, componentes, navegación, formularios y gráficos (React).
tests/        Tests automáticos (Vitest).
tools/        Utilidades de desarrollo (generar iconos).
```

Un test automático impide que `src/core` dependa de las demás capas y que algo fuera de
`src/data` use la base de datos directamente.

## Comandos

```bash
npm install
npm test          # tests automáticos
npm run dev       # servidor de desarrollo
npm run build     # versión publicable en dist/
```

Cada cambio en `main` pasa los tests y se publica en GitHub Pages:
https://olgariart-app.github.io/finanzas/

## Privacidad

El repositorio y la web son públicos, pero solo contienen el programa. Los datos financieros
se guardan únicamente en el iPhone y en las copias de seguridad que exportes tú.
