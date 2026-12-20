# Estado del proyecto

| Fase | Contenido | Versión | Estado |
|---|---|---|---|
| 0 | Base técnica, PWA, tests, publicación automática | 0.1.0 | Hecho |
| 1 | Lógica financiera en `core/` | 0.2.0 | Hecho |
| 2 | Datos (Dexie), copias de seguridad y migraciones | 0.3.0 | Hecho |
| 3 | Design system Soft Minimal Premium y pantallas | 0.4.0 | Hecho |
| — | Botón +, fijos, subcategorías propias, diseño más vivo | 0.5.0 | Hecho |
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
