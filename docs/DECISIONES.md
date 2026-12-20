# Decisiones técnicas

## 1. PWA con React + TypeScript + Vite (20 dic 2026)

Las mismas tecnologías que el proyecto `habitos-jardin`, que ya funcionan en el iPhone 16
sin Mac ni cuenta de desarrollador de Apple. Se instala desde Safari en la pantalla de inicio
y funciona sin conexión.

## 2. IndexedDB con Dexie para los datos

Base de datos del navegador, disponible sin conexión y con transacciones (se guarda todo o
nada). Dexie gestiona las versiones de la estructura. Sustituye al `localStorage` de la
primera versión (un solo archivo HTML), que no tenía versiones ni migraciones.

## 3. Copias de seguridad por archivo, sin servicios externos

iOS puede negar el almacenamiento persistente a las PWA y borrar datos si falta espacio. La
protección es un archivo JSON que se exporta con el menú de compartir de iOS y se guarda donde
se quiera. Lleva versión del formato, versión de la estructura y suma de control SHA-256. Al
importar se valida todo antes de tocar nada y se guarda un punto de restauración.

## 4. Importes en céntimos

Los importes se guardan como números enteros de céntimos para evitar errores de redondeo
(0,1 + 0,2). Solo la interfaz los convierte a euros.

## 5. Publicación en GitHub Pages con GitHub Actions

Cada cambio en `main` ejecuta los tests, compila y publica. Gratis y sin cuentas externas.
Requiere que el repositorio sea público (solo contiene el programa, no los datos).

## 6. Gráficos en SVG propio, sin librería

Los gráficos son pocos y sencillos (barras, líneas, anillo). Hechos con SVG en componentes
propios: no añaden peso a la app y siguen el design system sin pelear con estilos ajenos.

## 7. Fuentes incluidas en la app

Instrument Serif y Plus Jakarta Sans se incluyen con `@fontsource`, sin depender de Google
Fonts: la app se ve igual sin conexión.

## 8. Instantáneas para deshacer (fase 2)

Antes de importar una copia o de borrar datos se guarda una instantánea interna, y una al
día al abrir la app (máximo 15). «Deshacer» devuelve los datos a la última instantánea.
Las copias de la primera versión (un solo HTML) se leen y convierten: importes a céntimos
e identificadores con el prefijo `v1-`.

## 9. Datos de ejemplo solo la primera vez

Se cargan una única vez en una base de datos vacía y llevan la marca `isSample`. Borrarlos
no toca los movimientos propios y no vuelven a aparecer.
