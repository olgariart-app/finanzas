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

## 10. Design system «Soft Minimal Premium» (fase 3)

- Tokens en `src/styles/tokens.css` (CSS) y `src/styles/palette.ts` (gráficos SVG).
- Base neutra; acentos con significado: salvia = positivo/ahorro/ingresos, terracota =
  gastos y alertas, azul = informativo y Necesidades, amarillo = atención y Ocio, lavanda =
  Formación. Inversión en gris oscuro. Las categorías solo se colorean en puntos, iconos y
  gráficos, nunca en tarjetas.
- Gradientes solo en el fondo (`.ambient`), con composición distinta por pantalla. El relleno
  de los deslizadores es una barra sólida bajo el control, no un gradiente.
- Instrument Serif para saludos, títulos y frases destacadas; Plus Jakarta Sans para cifras,
  botones, formularios y texto.
- Navegación por #hash (`#anadir`, `#progreso`, `#calendario`, `#perfil`) para que funcione
  en GitHub Pages sin configuración de servidor.

## 11. Ingresos y gastos fijos (0.5.0, estructura de datos 2)

- Una regla por fijo (tabla `recurring`): día del mes, mes de inicio y último mes registrado.
- Al abrir la app (y al volver a ella) se registran los meses que falten hasta hoy. Cada mes
  tiene un id fijo (`fijo:<regla>:<AAAA-MM>`) y la regla guarda el último mes registrado: no se
  duplica nada y un mes borrado no vuelve.
- Si el día no existe en un mes (31 en febrero), se usa el último día del mes.
- Cada mes genera un movimiento normal: se edita o borra solo ese mes. Parar una regla no borra
  lo ya registrado.

## 12. Subcategorías propias

- Se guardan en el perfil por categoría. Al quitarlas, los movimientos conservan su texto y se
  pueden seguir editando.

## 13. Estructura 2 y compatibilidad

- Dexie versión 2 (tabla nueva y perfil completado) y copias con estructura 2 y migración 1 → 2.
- La suma de control de una copia antigua se comprueba con su contenido original; un test usa
  una copia real generada con la 0.4.0 (`tests/fixtures/copia-estructura-1.json`).

## 14. Identidad más viva (0.5.0, a petición de Olga)

Sustituye en parte a la decisión 10: acentos saturados, color de marca azul verdoso (#10A5A5)
para el logotipo, el botón + y la pestaña activa, fondos ambientales intensos y tarjetas con
volumen (luz arriba, canto abajo y sombra en capas, sin gradientes en los componentes).

## 15. Idiomas con i18n propio (0.6.0)

- Diccionarios por claves en `src/i18n` (sin librería: tres idiomas y textos sencillos). El
  español es la referencia; los demás tienen el mismo tipo y TypeScript avisa si falta una
  clave. Para añadir un idioma: un archivo nuevo y una línea en `src/i18n/index.ts`.
- `core` no contiene textos: devuelve códigos (errores de validación, de copias, de
  subcategorías) que la interfaz traduce.
- Las subcategorías de serie se guardan con su nombre en español (identificador estable) y se
  traducen al mostrarlas; las propias se muestran tal cual. Lo mismo con los datos de ejemplo.
- Fechas, importes y porcentajes con `Intl` según el idioma (es-ES, ca-ES, en-GB).
- Un test falla si un componente escribe texto a mano.

## 16. Tema claro y oscuro (0.6.0)

- Variables por función (fondo fuerte, botón principal, canto de luz, color de sombra…)
  redefinidas en `:root[data-theme='dark']`; los componentes no cambian. Los gráficos SVG usan
  variables CSS en `style`.
- Colores semánticos iguales en los dos temas; solo los textos pequeños de color se aclaran.

## 17. Preferencias del dispositivo fuera de la base de datos

Tema e idioma se guardan en `localStorage` (cada uno con su clave), no en IndexedDB ni en las
copias: son del dispositivo, se leen antes de pintar (sin parpadeo) y no pueden afectar a los
datos financieros.

## 18. Fondo ambiental animado

Seis halos con `radial-gradient` repartidos (arriba, laterales y abajo) que se mueven con
`transform` en ciclos de 58 a 80 s. Sin `filter: blur` (caro en iPhone), sin recibir toques y
quietos con `prefers-reduced-motion`.

## 19. Objetivos de ahorro separados de los movimientos (0.7.0, estructura 3)

Tabla propia (`goals`). La cantidad ahorrada se actualiza a mano (aportar o retirar) y no crea
movimientos: así el mismo dinero nunca cuenta dos veces en el balance. Si en el futuro se
vinculan aportaciones a movimientos, deberá ser con un enlace explícito (id del movimiento) y
sin duplicar importes. Dexie versión 3 y copias con migración 2 → 3 (test con una copia real
de la 0.6.0).

## 20. Navegación lateral con desplazamiento nativo

Las pestañas son paneles de un contenedor con `scroll-snap` horizontal: el navegador hace que
la pantalla siga al dedo, encaje al soltar (o vuelva si no se llega a la mitad) y separe el
gesto vertical (cada panel tiene su propio desplazamiento) del horizontal. Todas las pestañas
están montadas: no pierden estado ni posición. Las no visibles son `inert`. Los paneles
emergentes se pintan en `<body>` (portal) para quedar por encima de la barra de pestañas.
Cambiar de pestaña sustituye la entrada del historial (no la añade).

## 21. Dark Soft y combinaciones de fondo

Paleta oscura de Olga (fondo #171D1F, tarjetas #293538, anidados #303D40, bordes #3B4A4D,
turquesa #65C9BE). Tarjetas con borde y sombra en los dos temas, y `card-primary` con algo más
de presencia para balances, ingresos y gastos. El fondo se elige entre tres combinaciones
(`data-ambient`), guardadas aparte de los datos; solo cambian los halos del fondo.

## 22. Logotipo a partir de la imagen aprobada

`tools/make-icons.py` usa la imagen original (`design/logo-referencia.png`): recorta en cuadrado
y rellena las esquinas con el turquesa porque iOS y Android redondean por su cuenta.

## 23. Vidrio mate en las tarjetas (0.8.0)

Superficie translúcida (`--glass`) + `backdrop-filter: blur() saturate()` + una textura de
grano SVG muy fina (`--grain`, no es un gradiente). Se aplica a tarjetas, indicadores y barra de
pestañas; los paneles emergentes siguen siendo opacos para leer bien los formularios.

## 24. Colores de balance y acentos pastel (0.8.0, sustituye en parte a la 14)

Verde (#22B573) y rojo (#EB4D4B) solo para balances positivos y negativos y para «se pasa del
presupuesto», con el texto en un tono más oscuro. El resto de acentos (categorías, gráficos,
marca) son pastel brillantes e iguales en los dos temas.

## 25. Sin enfoque automático

Ningún panel ni ventana enfoca un campo al abrirse: en el iPhone el teclado solo aparece al
tocar el campo.

## 26. «Libre para gastar» (0.9.0)

Libre = lo que te queda del mes (ingresos − gastos − lo apartado a ahorro e inversión)
+ ingresos fijos del mes aún no llegados − gastos fijos del mes aún no apuntados. Un mes de un
fijo cuenta como pendiente solo si es posterior al último mes registrado de la regla y no existe
su movimiento (id fijo), así nunca se descuenta dos veces. El dinero de los objetivos no cuenta.
Sin ingresos registrados ni previstos no se da cifra. Va dentro de la tarjeta de resumen para no
añadir otra tarjeta.

## 27. Pagar un fijo antes de su fecha sin cambiar la estructura

«Pagado» registra el mes actual con su id fijo (`fijo:<regla>:<mes>`) y la fecha de hoy, y avanza
`generatedThrough` en la misma transacción. Así el estado «pagado / pendiente» se deduce de los
datos existentes: no hace falta un campo nuevo, ni versión de Dexie, ni migración de copias.
Deshacer borra ese movimiento y devuelve la regla a como estaba. Solo se puede adelantar el mes
en curso.

## 28. Búsqueda en una ventana, sin pestaña nueva

Se abre desde «Últimos movimientos» y desde las observaciones de Progreso. Los filtros solo
seleccionan; editar y borrar siguen siendo los de siempre.

## 29. Ritmo de los objetivos

Esperado = días desde que se creó el objetivo / días hasta la fecha. «En línea» si lo ahorrado
llega a lo esperado con 5 puntos de margen. Sin fecha, con fecha anterior a la creación o en la
primera semana no se muestra estado de ritmo (no hay datos suficientes).

## 30. Observaciones del mes

El gasto se compara con el mismo tramo del mes anterior (del día 1 a hoy si el mes está en
curso). El ahorro solo se compara entre meses terminados; a mitad de mes se da el porcentaje
«de momento». Bajar el gasto y ahorrar más son observaciones distintas.

## 31. Ahorro total opcional (0.10.0)

Se guarda en el perfil (`savingsBalance`, en céntimos, y `savingsBalanceDate`), con null para «no
indicado». Es una cifra escrita a mano, no un saldo calculado: no hay movimientos que la
justifiquen y la app no la mezcla con ellos. Por eso no entra en «Libre para gastar» ni en el
ahorro del año. En Objetivos solo se compara con lo guardado en los objetivos. Un valor no válido
en una copia se descarta (queda sin indicar) en lugar de inventar una cifra.

## 32. Aportaciones a objetivos = movimientos (0.11.0, sustituye a la 9 y a la nota de la 23)

Una aportación es un gasto «Ahorro › Objetivo» con `goalId`; una retirada, un ingreso
«Ingreso › Ahorros» con `goalId`. Lo ahorrado de un objetivo = `saved` (lo que ya tenía al
crearlo) + aportaciones − retiradas, calculado siempre; no se guarda en dos sitios. El botón + y
«Aportar» llaman a la misma función (`addTransaction`) con las mismas reglas (objetivo existente,
categoría permitida, sin fecha futura, no retirar más de lo ahorrado). Borrar un objetivo
mantiene sus movimientos (siguen siendo ahorro) y solo los desvincula; deshacer los vuelve a
vincular.

## 33. Fijos: previsión hasta confirmar (0.11.0, sustituye a la 27)

Cada mes de un fijo está pendiente hasta confirmarlo (o hecho si tiene movimiento con su id
fijo, si se omitió o si se apuntó solo antes de la 0.11: mes ≤ generatedThrough). Confirmar crea
el movimiento con la fecha y el importe reales; el id fijo impide hacerlo dos veces. Borrar un
mes confirmado lo devuelve a pendiente (significa que no ocurrió); «No se ha producido este mes»
lo guarda en `skipped`. Al crear un fijo con fecha ya pasada, ese primer mes se apunta (es lo que
se está registrando). «Libre para gastar» solo cuenta las pendientes del mes en curso.

## 34. Sin fechas futuras

Un movimiento es algo que ya ha pasado: no se acepta una fecha posterior a hoy (al añadir,
editar, aportar o confirmar). Sí se puede empezar un fijo en una fecha futura (es una previsión).

## 35. Ahorros iniciales y ahorrado desde el inicio

Ahorrado desde el inicio = todo lo apartado en la app a Ahorro e Inversión − las retiradas
«Ahorros». Total = iniciales + desde el inicio. Lo de los objetivos es una parte del total, no se
suma.

## 36. Reparto del presupuesto sin retraso

La pantalla pinta un estado local al instante y guarda detrás; mientras hay guardados en curso
no se pisa con lo leído de la base de datos. La barra de los controles no tiene transición.

## 37. Ahorro neto = ingresos − todos los gastos (0.12.0, sustituye a la 35)

Lo pidió la persona: las aportaciones a objetivos (y a Inversión) son gasto del mes. El ahorro
neto mensual, la tasa de ahorro, la meta anual, «Ahorro neto desde el inicio» y los informes
usan la misma fórmula. Los ahorros iniciales se suman aparte y no son un ingreso. Lo reunido en
objetivos activos se muestra aparte, sin sumarlo al total.

## 38. Fijos con cambios desde un mes

Una regla guarda su configuración original y una lista `changes` (cada uno desde `fromMonth`).
Cada mes usa la vigente entonces (`configAt`). Cambiar desde un mes descarta los cambios
posteriores; cambiar desde el mes de inicio sustituye la original. Lo confirmado no cambia.
Eliminar un fijo quita la regla (y con ella sus pendientes y previstos) y conserva los
movimientos confirmados. Solo mensual (decisión de la persona).

## 39. Eliminar o finalizar un objetivo (sustituye en parte a la 32)

Finalizar pone `finishedAt`: sale de los activos y conserva todo. Eliminar borra el objetivo y
sus movimientos vinculados (aportaciones y retiradas), con confirmación que dice cuántos y
cuánto, y con deshacer. Ningún otro movimiento se toca.

## 40. Categorías como datos

Las categorías viven en el perfil (`categories`) con id, tipo, nombre (null = el de serie
traducido), icono, color, si es dinero apartado y sus subcategorías (`key` + nombre visible). Los
movimientos guardan el id y la clave: renombrar no los toca. Borrar algo con movimientos pide a
dónde pasan (una subcategoría puede dejarlos como están) y guarda una instantánea para deshacer.
«Objetivos › Objetivo» e «Ingreso › Ahorros» no se pueden borrar (los usan los objetivos).
Si una copia trae un movimiento de una categoría desconocida, la categoría se recupera.

## 41. Mes financiero

`monthStartDay` (1-28) decide a qué mes pertenece cada movimiento en Inicio, Progreso, búsqueda,
lo libre hasta fin de mes e informes. Las fechas no cambian. El calendario sigue con meses
naturales porque es una cuadrícula de días.

## 42. Preferencias de dispositivo y de datos

Tema (claro, oscuro, automático), idioma, fondo y acento son del dispositivo (localStorage). Moneda,
mes financiero, semana, formato de fecha y foto van en el perfil: viajan en las copias. La moneda
solo cambia el símbolo y el formato; no convierte importes.

## 43. Informes PDF en el dispositivo

jsPDF (librería abierta, sin servidor) se carga solo al generar un informe. Las cifras salen de
`core/report.ts` (solo movimientos registrados). Sus extras opcionales (HTML y SVG a PDF) no se
guardan para el modo sin conexión porque la app no los usa.

## 44. Volver arriba al cambiar de pestaña

Al quedarse en una pestaña principal, las demás vuelven arriba y se vuelven a montar (vuelven a
su mes actual). Abrir ventanas o formularios, cambiar de mes o editar no cambia de pestaña, así
que no mueven nada.

## 45. Cristal mate con brillo

Desde la 0.13 las superficies llevan un brillo blanco muy suave (degradado de luz) y un reflejo en
el borde, como pidió la dueña del proyecto. El color sigue siendo el de la paleta: los degradados
de color siguen siendo solo del fondo. Translucidez moderada para no perder legibilidad; sin
desenfoque (navegadores que no lo admiten) o con «reducir transparencia», el cristal es casi
opaco.

## 46. Fijos: fin desde un mes y tick

`stopFrom` (estructura 7) marca desde qué mes un fijo deja de repetirse: ese mes y los siguientes
dejan de estar pendientes; los anteriores y lo confirmado no cambian. «Volver a repetir» lo
quita. Las reglas paradas antes de la 0.13 (`active: false`) siguen igual. El tick confirma con la
fecha y el importe previstos (o la fecha de hoy si aún no ha llegado; vale hasta el mes
siguiente); tocar el nombre abre la confirmación detallada. Contra duplicados: el botón se
desactiva mientras guarda y el id fijo de cada mes impide registrarlo dos veces. Al crear un fijo
con una fecha que ya ha llegado, ese primer movimiento se apunta (es lo que se está registrando)
y los meses siguientes quedan pendientes, como desde la 0.11.

## 47. Importes con dos decimales

`cleanAmountInput` (core) limpia lo que se escribe o se pega: un solo separador (coma o punto) y
dos decimales como mucho; al pegar entiende los miles («1.250,50 €»). `parseAmount` rechaza más
de dos decimales al guardar. `MoneyInput` (ui) se usa en todos los campos de dinero.

## 48. Informe PDF con el tema de la app

El PDF usa el tema que se ve en la app (claro u oscuro) y el turquesa de acento. Ahorro = lo
apartado a objetivos, ahorro e inversión; gastos = el resto; balance = ingresos − gastos − ahorro;
saldo = ahorros iniciales + todo lo registrado hasta el cierre. La comparativa solo aparece si el
periodo anterior tiene movimientos. En el anual se listan los 40 movimientos más grandes para no
generar decenas de páginas (el total aparece en el título).

## 49. Volver deslizando desde el borde

Una franja invisible de 18 px en el borde izquierdo de las ventanas recoge el gesto (no deja al
navegador desplazar ni navegar con ese toque). Dentro de las ventanas solo se permite el gesto
vertical nativo (`touch-action: pan-y`), porque no hay nada que se desplace en horizontal; así un
deslizamiento lateral no activa el «atrás» del navegador. En Safari (no instalada) el gesto del
sistema desde el borde puede tener prioridad; en la app instalada no existe ese gesto.

## 50. Saltos de pestaña que terminan donde deben

Al pulsar una pestaña lejana, el carrusel se desplaza con animación. Si el dispositivo va lento,
podía haber una pausa a mitad de camino que se tomaba por el final y dejaba la app en otra pestaña
(visto al pasar de Perfil a Progreso). Ahora un salto pedido con la barra solo termina al llegar a
su pestaña, y si el navegador corta la animación se completa sin ella. Los gestos con el dedo no
cambian.

## 51. Fijos arrastrados (reglas acordadas con la dueña del proyecto, 0.14)

1. Un fijo sin confirmar sigue pendiente aunque acabe su mes; nunca cuenta solo.
2. Al confirmarlo más tarde cuenta en su mes original (fecha prevista por defecto) y el
   movimiento guarda `confirmedLate` (día en que se confirmó) para mostrar «pagado más tarde».
3. «Próximos pagos» enseña todos los del mes en curso y, aparte, los arrastrados; los del mes
   siguiente solo en «Ver todos».
4. Los gastos arrastrados restan de «Libre para gastar»; los ingresos arrastrados no suman hasta
   cobrarse (solo se informa de lo que te deben).
5. La repetición mensual continúa sola, haya o no meses anteriores pendientes. Para dejar de
   repetir, «Editar › Dejar de repetir desde». Para quitar un mes concreto, «Quitar de pendientes».

## 52. Borrar todo es de verdad todo

«Borrar todo» elimina la base de datos IndexedDB entera (incluidas las instantáneas para
deshacer) y las preferencias del dispositivo con prefijo `finanzas.`, y recarga la app. No se
puede deshacer: se pide escribir una palabra y se ofrece guardar una copia antes. El código de la
app que guarda el navegador para funcionar sin conexión no son datos y se mantiene.

## 53. Animaciones de temporada (prueba)

Opcionales, en Apariencia (activadas por la fecha mientras dura la prueba). Pocas partículas,
lentas, detrás del contenido (nunca encima de cifras), a ~30 fps y en pausa en segundo plano;
apagadas con «reducir movimiento». En invierno, la nieve se acumula como mucho 6 px sobre la
barra de pestañas y no se guarda. Si no encaja, se quita borrando `Seasonal.tsx` y su opción.

## 54. Encuadre de la foto

La foto se carga en un visor cuadrado con el círculo final marcado; se mueve y se amplía (hasta
×4) sin dejar huecos, y se guarda lo que queda dentro (256 px, JPEG). Las cuentas del encuadre
están en `platform/images.ts`.

## 55. Fondos con cuatro colores

Cada combinación define `--amb-1`, `--amb-2` y `--amb-4` (zonas de color), `--amb-3` (luz) y su
`--bg`. Los halos d y f usan el cuarto color para que se mezclen varias zonas. Los colores solo
están en el fondo; las tarjetas siguen siendo de cristal mate (decisión 45).

## 56. Meta anual sin valor por defecto

Hasta la 0.14 todo el mundo tenía una meta de 6000 € que nadie había puesto. Desde la 0.15, 0 =
sin meta y no se muestra nada. La migración (Dexie 9 y copias 8 → 9) pasa a 0 solo el valor
exacto de 6000 €, que es el que ponía la app; cualquier otra cantidad se conserva. Si alguien la
había puesto a mano en 6000 €, tiene que volver a ponerla.

## 57. Excel propio y con gráficos nativos

El Excel se escribe con un generador propio (`ui/reports/xlsx.ts`, Office Open XML comprimido con
fflate, ~9 KB) en lugar de una librería grande: estilos, fórmulas con su resultado guardado,
barras de datos y gráficos nativos que leen de las celdas (siguen siendo editables). Las cifras
del Resumen son fórmulas `SUMIFS` sobre la hoja Movimientos según su «Grupo» (Ingreso, Gasto o
Ahorro, el mismo criterio que la app), así que si se edita un movimiento el libro se recalcula.
Se comprueba con dos lectores independientes (openpyxl y LibreOffice): los valores recalculados
coinciden con los de la app.

## 58. Títulos de Perfil

«Los títulos de los menús principales» se interpretan como los títulos de los bloques (PERFIL
PERSONAL, PERSONALIZACIÓN, DATOS Y SOPORTE), que pasan a la tipografía de las opciones (sans).

## 59. Acento automático según el fondo (0.15.1)

El acento deja de ser una preferencia: se deriva del fondo (`ACCENT_FOR_AMBIENT`). Así los
colores siempre combinan. Lavanda y miel son acentos nuevos; su tono fuerte sobre su tono suave
cumple contraste AA. La preferencia antigua `finanzas.acento` se ignora.

## 60. «Fijo» suave

Sustituye a la 0.13 (blanco sobre acento intenso), que destacaba demasiado: ahora es fondo suave
del acento con texto del acento en tono fuerte (en oscuro, fondo apagado y texto claro).

## 61. Tarjeta de meta anual

Vuelve la tarjeta de la meta anual en Objetivos, pero sin cifras si no hay meta (decisión 56):
solo un texto y «Fijar una meta».

## 62. Escala del calendario en el acento (0.15.2)

Los cuatro niveles de gasto son mezclas del acento con blanco (claro) o con el gris claro de las
casillas (oscuro), y el más intenso es el acento en tono fuerte. Así la escala combina con el
fondo elegido; los días sin movimientos siguen en gris.

## 63. Arrastrar para ordenar (0.15.3)

`SortableList` usa eventos de puntero: mantener 450 ms sin mover el dedo (más de 8 px) inicia el
arrastre; si el dedo se mueve antes, es desplazamiento. Durante el arrastre un listener táctil no
pasivo bloquea el desplazamiento de la página. El click que sigue a soltar se ignora (y el
bloqueo se libera solo en 350 ms). Se mantienen «Subir» y «Bajar» por accesibilidad.

## 64. Deshacer la confirmación de un fijo (0.15.3)

Antes, borrar un fijo confirmado lo devolvía a pendientes sin decirlo. Ahora hay dos acciones:
«Volver a próximos pagos» (`unconfirmRecurring`: borra el movimiento y quita el mes de omitidos,
así vuelve a estar pendiente) y «Eliminar» (`deleteConfirmedRecurring`: borra el movimiento y
marca el mes como omitido, así no reaparece). Ambas con «Deshacer».

## 65. Decoraciones de temporada (0.15.4)

`Seasonal` marca la época en `<html data-season>` y las decoraciones son CSS puro (`::after`), sin
tocar los componentes. El gorro es un render 3D propio hecho con un pequeño trazador de rayos en
C (`tools/gorro.c`: terciopelo con brillo de borde, pelo con ruido, oclusión y sombra suave),
recortado y guardado como WebP de 5 KB incrustado en el CSS. Se coloca por fuera o sobre el
margen interior de las tarjetas; una prueba comprueba que no se cruza con ningún texto.

## 66. Decoraciones de las cuatro estaciones (0.16.0)

- El mismo adorno en Inicio, Objetivos y Perfil, en la esquina superior derecha de la primera
  tarjeta (primavera, otoño y Sant Jordi: una rama que entra desde el borde de la pantalla por
  encima de la tarjeta), elegido por CSS con `data-season` / `data-special` en `<html>` y `data-screen` del
  panel. Las fechas especiales van después en el CSS para ganar a la época y solo se activan con
  la época automática (`specialOf`, en platform/preferences, con sus pruebas).
- Los adornos son renders propios (tools/adornos.c, un solo trazador para todas las piezas) en
  WebP (150 px; las ramas, 380 px de ancho). Ya no se incrustan en el CSS (`assetsInlineLimit` los excluye): un archivo por
  pieza, que el navegador solo pide cuando su regla se aplica, y el precache incluye `webp`.
- La acumulación de cada estación vive en el lienzo de la barra (más alto, 64 px, para que quepa
  lo que salta al tocarla) y está recortada al tramo recto. Tocar la barra no cambia de pestaña
  por sí mismo: solo se escucha el `pointerdown` (pasivo) para el efecto.

## 67. Ramas 2D animadas por dentro (0.16.1)

Las ramas de primavera y otoño son SVG generados (tools/ramas.py) con su propia animación CSS
dentro del archivo: así el adorno sigue siendo un `::after` sin tocar los componentes y aun así
se mueve. La propia imagen respeta `prefers-reduced-motion`. El césped de la barra usa briznas
fijas por ancho (semilla determinista) que crecen juntas hasta una base uniforme antes de que
aparezcan los tallos.

## 68. Adornos opcionales (0.16.2)

Los adornos dependen solo de `data-season` / `data-special` en `<html>`, así que el interruptor
«Adornos» no marca la época en `<html>` cuando está apagado; las animaciones (lienzos) no miran
esos atributos y siguen igual. La preferencia es local (`finanzas.adornos`, por defecto activa),
como el resto de preferencias de apariencia.

## 69. Sin días especiales (0.16.3)

Se retiran las decoraciones de fechas especiales (decisión 66): `specialOf`, `data-special`, sus
reglas CSS y sus imágenes. Las épocas siguen como estaban. El montón de hojas de otoño usa una
altura por columnas (como la nieve) para que ninguna hoja quede sin apoyo.
