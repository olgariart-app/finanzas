# Estado del proyecto

| Fase | Contenido | Versión | Estado |
|---|---|---|---|
| 0 | Base técnica, PWA, tests, publicación automática | 0.1.0 | Hecho |
| 1 | Lógica financiera en `core/` | 0.2.0 | Hecho |
| 2 | Datos (Dexie), copias de seguridad y migraciones | 0.3.0 | Hecho |
| 3 | Design system Soft Minimal Premium y pantallas | 0.4.0 | Hecho |
| — | Botón +, fijos, subcategorías propias, diseño más vivo | 0.5.0 | Hecho |
| — | Idiomas, modo oscuro, icono nuevo, cierre con X, fondos animados | 0.6.0 | Hecho |
| — | Pestaña Ahorro, navegación lateral, perfil desplegable, Dark Soft, fondos | 0.7.0 | Hecho |
| — | Perfil con ventanas, calendario y progreso simplificados, vidrio mate, colores | 0.8.0 | Hecho |
| — | Disponible hasta fin de mes, próximos pagos, búsqueda, ritmo de objetivos, observaciones | 0.9.0 | Hecho |
| — | Ahorro total opcional en Perfil | 0.10.0 | Hecho |
| — | Aportaciones vinculadas a objetivos, fijos por confirmar, calendario editable, colores, ahorros | 0.11.0 | Hecho |
| — | Perfil reorganizado, categorías editables, fijos editables, informes PDF, ahorro neto | 0.12.0 | Hecho |
| — | Cristal mate, PDF nuevo, importes con dos decimales, tick en próximos pagos, fijos unificados | 0.13.0 | Hecho |
| — | Fijos arrastrados, encuadre de foto, borrar todo, animaciones de temporada (prueba) | 0.14.0 | Hecho |
| — | Fondos nuevos, meta anual opcional, calendario oscuro, meses pulsables, informe en Excel | 0.15.0 | Hecho |
| — | Acento automático según el fondo, sin coral, «Fijo» suave, tarjeta de meta anual | 0.15.1 | Hecho |
| — | Tick suave, iconos de Perfil, escala del calendario en el acento, subcategorías simplificadas | 0.15.2 | Hecho |
| — | Ordenar subcategorías arrastrando; «Volver a próximos pagos» en los fijos confirmados | 0.15.3 | Hecho |
| — | Decoración de invierno: gorros de Papá Noel en 3D | 0.15.4 | Hecho |
| — | Decoraciones 3D de las cuatro estaciones, acumulación en la barra, tocar la barra y fechas especiales | 0.16.0 | Hecho |
| — | Ramas 2D con viento, césped en primavera, sin mariquita, sandía del derecho, otoño más rápido | 0.16.1 | Hecho |
| — | Cerezo y arce realistas, otoño en fundido, brotes nuevos, interruptor de adornos | 0.16.2 | Hecho |
| — | Ramas como árbol, hojas de otoño en el borde, sin días especiales, Apariencia sin textos explicativos | 0.16.3 | Hecho |
| 4 | Prueba en el iPhone y paso de datos de la versión anterior | 1.0.0 | Pendiente |

## Funcionalidades (0.4.0)

- **Añadir**: bienvenida (logo, «Hola, nombre», avatar), resumen del mes, formulario de gasto o
  ingreso con categorías y subcategorías, últimos movimientos; editar y borrar con «Deshacer».
- **Progreso**: mes (ritmo de gasto, presupuesto por partida, reparto, subcategorías, día de la
  semana) y año (ingresos vs gastos, ahorro acumulado, tasa mensual, reparto real vs plan,
  presupuesto anual, récords).
- **Calendario**: intensidad de gasto por día, ingresos marcados, movimientos del día y añadir
  en ese día.
- **Perfil**: nombre, ingreso previsto, meta anual, reparto con deslizadores y repartos
  predefinidos, exportar copia (menú de compartir), restaurar (archivo o texto pegado, también
  de la primera versión), exportar CSV, borrar todo con «Deshacer», instrucciones de instalación.

## Cambios de la 0.5.0

- **Añadir** ya no es una pestaña: botón **+** flotante (abajo a la derecha, en todas las
  pantallas) que abre un panel con todo el formulario. La primera pestaña pasa a ser **Inicio**.
- **Subcategorías propias**: «+ Añadir» junto a las subcategorías de cada categoría (también
  ingresos). Se pueden quitar en Perfil sin tocar los movimientos que las usan.
- **Ingresos y gastos fijos**: interruptor «Fijo cada mes» al añadir. Se apuntan solos cada mes
  el mismo día; se ven y se paran en Perfil o desde el propio movimiento («Dejar de repetir»).
- Diseño: paleta más saturada, fondos ambientales intensos, tarjetas con volumen, logotipo de
  hucha sobre azul verdoso (también en el icono de la app).
- Corregido: la fecha se salía de la tarjeta en el iPhone.

## Cambios de la 0.6.0

- **Idiomas**: español, catalán e inglés (Perfil → Idioma). Toda la interfaz, fechas, importes,
  categorías, subcategorías de serie y datos de ejemplo. Al empezar se usa el idioma del
  dispositivo.
- **Apariencia**: modo claro y oscuro (Perfil → Apariencia), al momento.
- Las dos preferencias se guardan por separado y no tocan los datos financieros.
- **Icono** nuevo: hucha blanca con moneda sobre turquesa y lavanda (diseño elegido por Olga).
- **Botón X** en todos los paneles; cerrar el de añadir descarta lo escrito.
- **Fondos ambientales** repartidos por toda la pantalla con movimiento muy lento
  (quietos con «reducir movimiento»).
- Comprobado: 3 idiomas × 2 temas a 360, 393 y 1280 px sin textos cortados ni elementos
  fuera de sus tarjetas.

## Cambios de la 0.7.0

- **Logotipo**: la imagen de referencia aprobada (hucha blanca 3D con moneda sobre turquesa).
- **Pestaña Ahorro** (5 pestañas: Inicio, Progreso, Ahorro, Calendario, Perfil): meta de ahorro
  del año y objetivos con nombre, icono, cantidad objetivo, ahorrado y fecha opcional; progreso,
  lo que falta, cuota mensual hasta la fecha; crear, editar, aportar o retirar y eliminar
  (con confirmación y «Deshacer»). Van aparte de los movimientos.
- **Perfil** en secciones desplegables; «Apariencia e idioma» reúne tema, idioma y fondo.
  El ingreso mensual previsto y la meta anual ya no están en el perfil (la meta anual está
  en Ahorro; el ingreso previsto se sigue usando como base del presupuesto si no hay ingresos).
- **Modo oscuro Dark Soft** con turquesa y tarjetas claramente separadas del fondo.
- **Fondos**: tres combinaciones (turquesa y azul, verde y turquesa, lavanda y azul); en claro
  con más blanco entre colores, en oscuro mucho más sutiles.
- **Botón +** solo en Inicio (se quita «Añadir en este día» del calendario).
- **Ingresos**: Salario, Extra y «+ Añadir».
- **Navegación lateral** entre pestañas siguiendo el dedo, con umbral y vuelta atrás.
- **Calendario**: vista mensual y anual (doce meses con ingresos, gastos y balance, meses con
  más actividad, ahorro acumulado; tocar un mes abre su calendario).
- **Progreso**: sin «Ritmo de gasto».
- Comprobado: actualización real desde la 0.6.0 sin perder ni duplicar datos; 3 idiomas ×
  2 temas a 360, 393 y 1280 px sin desbordamientos; gestos táctiles.

## Cambios de la 0.8.0

- **Perfil**: lista de opciones; cada una abre su ventana a pantalla completa (Tu perfil,
  Apariencia e idioma, Reparto del presupuesto, Tus datos, Instalar). Sin «Ingresos y gastos
  fijos» ni «Tus subcategorías» (un fijo se sigue pudiendo parar desde el propio movimiento).
- **Calendario anual**: cada mes muestra solo su ahorro (verde o rojo si es negativo); sin
  marcas de actividad ni gráfico de ahorro acumulado.
- **Progreso**: «¿En qué se va el dinero?» y el presupuesto por categoría en una sola tarjeta;
  sin el gráfico por día de la semana.
- **Colores**: verde y rojo (con texto del mismo tono más oscuro) para balances; el resto en
  pastel brillante.
- **Fondos**: más intensos, con la separación entre colores; opciones Turquesa y azul, Verde y
  turquesa y Coral y naranja (Lavanda desaparece: quien la tuviera pasa a Turquesa). En oscuro,
  fondo más oscuro entre los halos.
- **Tarjetas de vidrio mate** en los dos temas (translúcidas, con desenfoque y grano fino).
- **Modo oscuro**: casillas del calendario distinguibles del fondo de la tarjeta.
- **Objetivos** (antes «Ahorro», con el mismo icono); la meta anual se cambia en una ventana
  centrada.
- **Teclado**: ningún panel lo abre solo; aparece al tocar el campo.
- **Panel de añadir**: deslizar a la izquierda o la derecha cambia entre ingreso y gasto.
- **Pestañas**: sin parpadeo de la barra al pulsar una pestaña lejana.

## Cambios de la 0.9.0

- **Inicio · Hasta fin de mes** (dentro de la tarjeta de resumen): gastos fijos pendientes,
  ingresos fijos previstos (si los hay), «Libre para gastar», gasto diario orientativo y días que
  quedan. Botón (i) con la explicación y la cuenta con céntimos. Sin ingresos registrados ni
  previstos muestra un aviso en lugar de una cifra.
- **Inicio · Próximos pagos**: los tres siguientes gastos fijos con fecha y cuánto falta;
  «Pagado» apunta ya el del mes actual (una sola vez, con deshacer). «Ver todos» abre la lista de
  ingresos y gastos fijos: pagar, dejar de repetir y reanudar.
- **Inicio · Buscar**: ventana con todos los movimientos, búsqueda por concepto (sin acentos ni
  mayúsculas), periodo (este mes, mes anterior, este año, todos), tipo y, en «Más filtros»,
  categoría e importe mínimo y máximo. Los filtros se combinan; recuento y totales; quitar filtros.
- **Objetivos**: estado «En línea», «Por detrás» o «Alcanzado» con icono y texto, y lo que
  tocaría llevar a estas alturas. Sin fecha no se opina del ritmo.
- **Progreso (mes)**: «Lo más destacado» con hasta tres observaciones (gasto frente al mismo
  tramo del mes anterior, ahorro, partida principal); las de gasto y partida abren sus
  movimientos.
- **Visual**: tarjetas algo más claras en oscuro; en claro, más separadas del fondo; la etiqueta
  «fijo» más blanca en oscuro.
- Datos: **sin cambios de estructura** (Dexie sigue en la versión 3 y la copia en el formato 3).
  Todo lo nuevo se calcula a partir de los movimientos y las reglas fijas.

## Cambios de la 0.10.0

- **Perfil · Tus ahorros** (opcional): ventana para escribir todo el dinero ahorrado (cuentas,
  hucha, inversiones). Guarda también el día en que se indicó; se puede quitar (con deshacer).
- **Objetivos**: si se ha indicado, tarjeta «Tus ahorros» con el total, lo que hay en los
  objetivos y lo que queda sin asignar; aviso si los objetivos suman más que el total.
- Es solo informativo: no crea movimientos ni cuenta en «Libre para gastar».
- Datos: **estructura 4**. Dexie versión 4 con migración (el perfil guardado se completa con
  «no indicado») y migración 3 → 4 del formato de copia. Las copias antiguas (estructuras 1 a 3 y
  la del primer HTML) se restauran con el ahorro total sin indicar. Comprobado con una
  actualización real de la 0.9 a la 0.10 sin pérdida de datos.

## Cambios de la 0.11.0

- **Avisos**: desaparecen solos con un desvanecimiento suave.
- **Gráfico circular**: sin datos, anillo gris y sin porcentajes; con una sola categoría, anillo
  completo de su color; con varias, cada una en su proporción.
- **Objetivos y gastos de ahorro conectados**: «Gasto › Ahorro › Objetivo» muestra un selector de
  objetivo (con uno solo se elige solo; con varios hay que elegir; sin objetivos, «Crear
  objetivo»). «Aportar» desde un objetivo crea el mismo movimiento (con fecha). Retirar crea un
  ingreso «Ahorros». Cada objetivo tiene su historial («Movimientos»); editar o borrar un
  movimiento actualiza el objetivo. Una sola operación: cuenta una vez.
- **Fijos por confirmar**: ya no se apuntan solos. Cada mes queda pendiente; «Pagado»/«Cobrado»
  abre un diálogo con la fecha (la prevista; nunca futura) y el importe, o «No se ha producido
  este mes». Indicador «N pendientes de confirmar» en Inicio; en «Ver todos», pendientes,
  previstos y reglas. Lo pendiente no entra en ningún total.
- **Calendario**: en cualquier mes pasado, «Añadir en este día» con esa fecha; «Ver los
  movimientos del mes». Los días futuros no permiten añadir; ninguna fecha futura se acepta.
- **Colores**: ingresos y balance positivo en verde; gastos y balance negativo en rojo, en todas
  las listas, Próximos pagos, fijos y búsqueda. Pendientes en ámbar suave.
- **Repartir presupuesto**: control, barra, porcentaje y total se mueven a la vez.
- **Ahorros en Objetivos**: ahorros iniciales (Perfil), ahorrado desde el inicio y total; en
  objetivos y sin asignar.
- **Progreso**: sin el gráfico «Ahorro acumulado».
- Datos: **estructura 5**. Dexie versión 5 (índice goalId; meses omitidos en los fijos) y
  migración 4 → 5 de las copias. Comprobado con una actualización real de la 0.10.

## Cambios de la 0.16.3

- Primavera y otoño: además de la rama principal, otra más pequeña por encima; de las dos salen
  ramitas, y de estas otras más finas, con flores (primavera) u hojas (otoño) en las puntas.
  Las hojas de otoño van más separadas, repartidas por las ramitas.
- Otoño en la barra: las hojas se apoyan en la altura real del montón y la primera capa queda en
  el mismo borde de la barra. Antes, al llenarse, se quitaban las de abajo y las de encima
  quedaban flotando; ahora el montón simplemente deja de crecer.
- Quitados los días especiales (San Valentín, Sant Jordi, Halloween y Año Nuevo), con sus
  imágenes.
- Apariencia e idioma, en los tres idiomas: sin textos explicativos (la nota del color de acento,
  las descripciones de los interruptores, la nota de las animaciones) y las épocas solo con su
  nombre («Invierno» en vez de «Invierno: nieve»).

## Cambios de la 0.16.2

- Rama de cerezo más realista y tupida: racimos de flores de cinco pétalos con la muesca en la
  punta, degradado de blanco a rosa, centro rosado y estambres, capullos y hojitas tiernas.
- Rama de otoño de arce: hojas palmeadas de cinco lóbulos en rojos, naranjas y amarillos, con
  nervios y algo de transparencia. Las dos siguen meciéndose con el viento.
- Otoño en la barra: se acumula algo más despacio y cada hoja aparece en fundido.
- Primavera en la barra: los tallos llevan hojitas alternas que apuntan hacia arriba (ya no
  parecen cruces) y las florecillas tienen cuatro pétalos y el centro amarillo.
- Apariencia: nuevo interruptor «Adornos» dentro de las animaciones de temporada. Quita el gorro,
  las ramas y los demás adornos de las tarjetas y deja las animaciones de fondo y de la barra.
  Se guarda en `finanzas.adornos` (no cambia la estructura de datos).

## Cambios de la 0.16.1

- Las ramas de primavera (cerezo) y otoño (hojas) son ahora un dibujo plano 2D, ligeramente
  animado como si hiciera viento: la rama se balancea y cada flor u hoja se mece a su ritmo (se
  quedan quietas con «reducir movimiento»). Fuente: tools/ramas.py.
- Primavera en la barra: primero crece una base uniforme de césped verde y después asoman unos
  tallos con hojitas y alguna florecilla. Al tocar la barra, el césped se mece con una ráfaga.
- Fuera la mariquita del botón +: el botón no lleva adorno en ninguna época.
- La sandía de verano, del derecho (corteza abajo).
- Otoño: las hojas se acumulan en la barra bastante más rápido.

## Cambios de la 0.16.0

- El mismo adorno en Inicio, Objetivos y Perfil, en la esquina superior derecha de la primera
  tarjeta; Progreso y Calendario, sin adorno.
  - Invierno: gorro de Papá Noel colgado del borde de la tarjeta.
  - Primavera: rama de cerezo en flor que entra por la derecha por encima de la tarjeta; además,
    una mariquita en el botón + (es la única estación con adorno en el botón).
  - Verano: sandía.
  - Otoño: la misma rama con hojas de otoño.
  - En Inicio, si está el aviso de datos de ejemplo, la rama se cuelga del aviso para no tapar
    su botón.
- Fechas especiales (solo con «Según la fecha»): corazón (12–14 de febrero), rama de rosas con
  pétalos rojos cayendo (Sant Jordi, 21–23 de abril), calabaza (25–31 de octubre) y confeti
  (31 de diciembre y 1 de enero).
- Acumulación en la barra de pestañas en todas las estaciones: nieve en invierno; en primavera
  los pétalos se posan y brotan hierbas y alguna flor; en verano, una ola suave; en otoño, un
  montón de hojas. Siempre en el tramo recto de la barra.
- Al tocar la barra, lo acumulado salta y cae (la ola salpica) y vuelve a acumularse poco a poco.
- Los adornos son archivos WebP aparte que solo se descargan con su época y quedan guardados para
  usar sin conexión. Fuente: tools/adornos.c (sustituye a tools/gorro.c).

## Cambios de la 0.15.4

- Con las animaciones de temporada en invierno, gorros de Papá Noel realistas (render 3D propio)
  colgados de la esquina de la tarjeta principal de cada pantalla, del avatar de Perfil y del
  botón +. No tapan contenido ni reciben toques; desaparecen al apagar las animaciones.

## Cambios de la 0.15.3

- Subcategorías: mantener pulsada una fila (~0,5 s) la levanta y se puede arrastrar a otra
  posición; al soltar se guarda. Un toque normal abre la edición; desplazar la lista sigue
  funcionando. «Subir» y «Bajar» siguen en el panel como alternativa.
- Fijo confirmado, desde «Últimos movimientos»: «Volver a próximos pagos» deshace la
  confirmación (deja de contar y vuelve a quedar pendiente con su tick); «Eliminar» lo quita de
  verdad y ese mes ya no queda pendiente. Las dos se pueden deshacer.

## Cambios de la 0.15.2

- Tick de «Próximos pagos» claro y en el acento muy poco saturado (también en oscuro).
- Perfil en claro: círculos de icono algo más marcados.
- Calendario: la escala de gasto va en el color de acento (sigue al fondo), en claro y en oscuro;
  adiós al salmón. En oscuro, el día elegido se ve invertido.
- Subcategorías: una fila por subcategoría; al tocarla se abre un panel con nombre, subir o
  bajar, pasar a otra categoría y eliminar. La descripción del apartado, en el color del título.

## Cambios de la 0.15.1

- El color de acento ya no se elige: va con el fondo (turquesa → turquesa, verde y turquesa →
  verde, lavanda/coral/melocotón → lavanda, mantequilla/champán/salvia → miel).
- Se quitan el fondo «Coral y naranja» y los acentos coral y azul. Quien los tuviera pasa a
  turquesa.
- La etiqueta «Fijo» de los movimientos es más suave: fondo claro del acento y texto del acento.
- Vuelve la tarjeta «Meta de ahorro del año» en Objetivos. Sin meta, solo invita a ponerla, sin
  cifras.

## Cambios de la 0.15.0

- **Fondos**: dos combinaciones nuevas, «Lavanda, coral y melocotón» y «Mantequilla, champán y
  salvia», con cuatro colores cada una (claro: luminosos y suaves; oscuro: profundos con halos).
  Todas las combinaciones tienen ahora cuatro zonas de color (`--amb-4`) y su propio color base.
  La elegida se guarda en las preferencias del dispositivo. Las tarjetas no cambian.
- Halos algo más grandes e intensos y movimiento un poco más amplio; en claro, fondo un poco más
  oscuro y colores más saturados (coral, sobre todo).
- La nieve acumulada se queda dentro del tramo recto de la barra de pestañas.
- El botón + aparece y desaparece con el mismo fundido de opacidad.
- Perfil: los títulos de los bloques usan la tipografía de las opciones.
- **Meta de ahorro anual** opcional: sin valor por defecto; si no hay meta, no se muestra ninguna
  tarjeta ni cifra. Se ofrece al empezar de cero y se fija o quita desde Objetivos.
- **Calendario en oscuro**: casillas claras y escala de gasto en violeta; días sin movimientos en
  gris claro; el seleccionado, en el acento.
- **Progreso anual**: los meses de «Tasa de ahorro» se pueden pulsar para abrir su análisis.
- **Informe en Excel** (mensual y anual, junto al PDF): Resumen, Categorías, Evolución,
  Objetivos y Movimientos, con la estética del PDF, fórmulas que se recalculan, barras de datos y
  gráficos nativos de Excel (dona, columnas y línea). Generado en el dispositivo.
- Estructura de datos 9: la meta anual de 6000 € que ponía la app pasa a «sin meta» (Dexie y
  copias).

## Cambios de la 0.14.0

- **Fijos arrastrados** (reglas acordadas, decisión 51): «Próximos pagos» muestra todos los fijos
  del mes y, aparte y en ámbar, los de meses anteriores sin confirmar («Sin pagar» / «Sin
  cobrar»). Al confirmar uno arrastrado cuenta en su mes original (se recalcula) y queda marcado
  «pagado/cobrado más tarde · fecha». Los gastos arrastrados restan de «Libre para gastar»; los
  ingresos arrastrados solo se avisan («Te deben…»). La repetición mensual sigue sola. Se pueden
  quitar desde el detalle («Quitar de pendientes: ya no corresponde»). Nunca cuentan solos.
- **Foto de perfil**: antes de guardarla se encuadra (arrastrar, pellizcar o barra para ampliar).
- **Línea blanca** sobre el botón de guardar (Formación, Salud, Objetivos, Inversión): venía del
  reflejo del borde de los paneles (0.13); ahora es una sombra interior que no se desplaza.
- La burbuja con «Deshacer» siempre cabe en pantalla (dos líneas si hace falta).
- El botón + se va hacia la derecha al cambiar de pestaña.
- «Últimos movimientos» solo muestra los del mes en curso (hasta 10; el resto, en la búsqueda).
- Calendario mensual: la tercera cifra es el ahorro = ingresos − gastos.
- Perfil: títulos de los apartados más oscuros; en oscuro, círculos de icono claros con un toque
  del acento.
- Progreso: sin ingresos en el mes, la descripción de «¿En qué se va el dinero?» ya no muestra una
  cifra inventada.
- «Suscripciones» (y cualquier subcategoría) ya no se parte en el gestor de categorías.
- **Borrar todo** elimina la base de datos completa y todas las preferencias: la app queda como
  recién instalada. Pide escribir BORRAR y ofrece guardar antes una copia.
- **Animaciones de temporada (prueba)**: activables en Apariencia; por la fecha o una época fija.
  Invierno: nieve detrás del contenido que se acumula sobre la barra de pestañas.
- Estructura de datos 8: `confirmedLate` en los movimientos (opcional), con su versión de Dexie y
  su migración en las copias.

## Cambios de la 0.13.0

- **Cristal mate en toda la interfaz**: tarjetas, paneles, ventanas, barra de pestañas, botones
  redondos y avatar con translucidez moderada, desenfoque del fondo, brillo suave arriba,
  reflejo en el borde y sombras en capas. Misma paleta. En oscuro, más contraste con el fondo.
  Sin desenfoque o con «reducir transparencia», cristal casi opaco. Los halos del fondo se mueven
  aún menos y se quedan quietos con «reducir movimiento».
- **Informe PDF nuevo** (mensual y anual, claro u oscuro según la app): resumen (balance, ingresos,
  gastos, ahorro, saldo), indicadores (tasa de ahorro, categoría de mayor gasto y comparativa con
  el periodo anterior solo si tiene movimientos), dona de gastos con importes y %, evolución
  (barras de ingresos, gastos y ahorro, y línea de saldo), objetivos (acumulado, pendiente y
  progreso) y movimientos (fecha, concepto, categoría, tipo e importe; en el anual, los 40 más
  grandes). Todo vectorial, sin cortar tarjetas ni filas entre páginas y con estado vacío.
- **Importes**: como mucho dos decimales al escribir y al pegar, con coma o punto, en todos los
  campos de dinero; se vuelve a comprobar al guardar.
- **Fijos**: se repiten el día elegido aunque ya haya pasado (29-31: último día de los meses
  cortos, sin cambiar la regla). Tick ✓ en cada elemento de «Próximos pagos» para marcarlo como
  pagado o cobrado (también el del mes siguiente, por adelantado, con fecha de hoy); un segundo
  toque no duplica. «Ver todos» siempre visible. Una sola tarjeta «Tus fijos» con nombre, importe,
  frecuencia y próxima fecha; «Editar» abre: modificar, dejar de repetir desde un mes (o volver a
  repetir) y eliminar con confirmación. Lo confirmado se conserva siempre.
- **Perfil**: «Fijo» en turquesa con texto blanco (contraste 5:1); guardar «Tus ahorros» vuelve a
  Perfil (si el importe no vale, el formulario sigue abierto); avatar con la primera letra del
  nombre (sin espacios, emojis ni símbolos) o el icono por defecto; volver deslizando desde el
  borde izquierdo en las ventanas.
- El botón + aparece con un fundido al volver a Inicio. Las palabras ya no se parten entre líneas.
- Corregido: al saltar entre pestañas lejanas con la app lenta, podía quedarse en otra pestaña.
- Estructura de datos 7: los fijos guardan desde qué mes dejan de repetirse (`stopFrom`), con su
  migración en Dexie y en las copias.

## Cambios de la 0.12.0

- **Ahorro neto** = ingresos − gastos, aportaciones a objetivos incluidas (en Inicio, Progreso,
  meta anual, informes y «Tus ahorros»). En Inicio es la cifra grande; la tercera cifra es lo
  aportado a objetivos. «Ahorro neto desde el inicio» suma lo mismo para todo el historial.
- **Objetivos**: «Marcar como conseguido» (sale de los activos, conserva importe, fecha e
  historial; se ve en «Objetivos conseguidos» y se puede reactivar) frente a «Eliminar» (borra
  también sus aportaciones y retiradas, con confirmación y deshacer).
- **Fijos**: editar desde un mes (nombre, importe, categoría, subcategoría y día) sin tocar los
  meses anteriores ni lo confirmado; eliminar desde «Pendientes» y «Previstos» (se conservan los
  movimientos confirmados). Los pendientes también aparecen en «Últimos movimientos» con su botón.
- **Navegación**: al cambiar de pestaña principal, las demás vuelven arriba y al mes actual.
- **Categorías**: «Ahorro» pasa a llamarse **Objetivos**; Ropa y Mascota en Necesidades; sin
  Hogar (los movimientos antiguos de Hogar se conservan). Administrador completo en Perfil.
- **Perfil** en tres bloques: Perfil personal (Tu perfil con foto o iniciales, Tus ahorros),
  Personalización (Apariencia e idioma con tema automático y color de acento, Categorías y
  etiquetas, Reparto del presupuesto con los modelos explicados, Preferencias financieras) y
  Datos y soporte (Tus datos con informes PDF, copia JSON, CSV de movimientos y objetivos,
  recuperar sustituyendo o combinando; Ayuda e información).
- **Preferencias financieras**: moneda (EUR, USD, GBP, CHF; solo cambia cómo se muestran),
  inicio del mes financiero (día 1 a 28; el calendario sigue con meses naturales), primer día de
  la semana y formato de fecha.
- **Informes PDF** mensual y anual generados en el dispositivo (jsPDF, se carga solo al usarlo).
- Visual: etiqueta «Fijo» con texto blanco; título de las ventanas sin cortar la «g»; más aire
  entre el selector de objetivo y la descripción.
- Datos: **estructura 6**. Dexie versión 6 (categorías en el perfil a partir de las de serie y
  las subcategorías propias; preferencias; objetivos `finishedAt`; fijos `changes`) y migración
  5 → 6 de las copias. Ningún movimiento cambia.
