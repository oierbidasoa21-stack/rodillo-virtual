# T23 — Rediseño: profesional, bonita y simple

Issue #186. Pedido por el usuario el 2026-12-09, antes que nada más (T22 y lo demás, en pausa).

## Qué se pide

Interfaz **profesional, bonita y simple**, con **colores minimalistas**. Condiciones:

- el player se sigue leyendo a 1 m;
- los colores de zona siguen siendo funcionales, integrados con la paleta;
- tema claro y oscuro; escritorio; sin dependencias pesadas; nada de Zwift.

## Paso 1 · Propuesta (esta rama, sin fusionar)

Sistema de diseño en variables CSS (`src/ui/styles/tokens.css`), aplicado de forma provisional a los componentes básicos (`app.css`: cabecera, pestañas, tarjetas, botones, campos, avisos, estadísticas y chips):

- **Neutros** sobrios: fondo, superficie, superficie 2, borde, texto y texto secundario, en claro y oscuro.
- **Un solo acento**, con dos propuestas para elegir (atributo `data-palette` en `<html>`):
  - **A · «slate»**: azul pizarra (#3461C9 en claro, #7EA2F2 en oscuro);
  - **B · «teal»**: verde azulado (#127A70 en claro, #4CC2B2 en oscuro).
- **Zonas Z1–Z6** algo menos saturadas, siempre distinguibles.
- **Tipografía**: Barlow para textos y títulos (ya estaba, sin dependencias nuevas), con Barlow Condensed solo para los números grandes; escala de 12 a 28 px.
- **Espaciado** en rejilla de 4 px, **radios** de 6, 8 y 12 px y **sombras** suaves.

Capturas (1280×900) en `docs/contexto/pruebas/capturas/`, con el script `pruebas/scripts/t23-capturas-propuesta.mjs`:

- `t23-slate-light-{inicio,sesiones,rutas,player,ajustes}.png` y `t23-teal-light-…` (las mismas);
- `t23-slate-dark-{inicio,player}.png` y `t23-teal-dark-{inicio,player}.png`.

**Resultado (2026-12-09):** al usuario no le convence; las dos paletas quedan descartadas.

## Paso 1 (otra vez) · Dirección «tipo juego» (rama `feat/t23-game-ui`, sin fusionar)

Lo que pide el usuario: «como si fuese un juego de verdad, una página web, con su primera interfaz, con diferentes cosas con las que puedas interactuar, una barra arriba con las secciones». La franja de zonas de colores en Inicio le parece fea.

- **Barra superior fija** (`TopBar.tsx`), en lugar de la cabecera y las pestañas:
  - logo propio (una rueda sobre un rodillo, SVG) y nombre a la izquierda;
  - secciones en el centro, en una cápsula: Inicio, **Rodar**, Sesiones, Rutas e Historial;
  - a la derecha, los sensores como iconos monocromo (pulso, velocidad y rodillo) que se encienden al conectar, con un punto naranja si son simulados, y Sensores y Ajustes como botones de icono.
  - Iconos propios en `icons.tsx`, sin librería.
- **Inicio como menú principal** (`HomeView.tsx`):
  - zona protagonista con una escena del propio mundo 3D de la app (ruta de ejemplo inventada, `home/hero.jpg`, 88 KB) bajo un degradado oscuro;
  - «¿Salimos a rodar?», con «Empezar a rodar» (lleva a Rodar) y «Sesión libre»;
  - debajo, cuatro tarjetas grandes que se elevan al pasar el ratón: Sesión libre, Workout (la próxima del plan o la biblioteca), Ruta (la última importada o la de ejemplo) y Mi semana (sesiones, tiempo y carga). Cada una lleva a su sección.
- **Rodar** (`RideHubView.tsx`): las tres formas de empezar como tarjetas (libre, con un workout, en una ruta). La sesión libre rueda la primera ruta de ejemplo sin bloques, si los sensores lo permiten; si no, lleva a Sensores y dice qué falta.
- **Color**: un solo acento azul y neutros. Las zonas solo donde informan (player, gráficas y perfiles de las sesiones, editor). La franja de zonas sale de Inicio y queda en Ajustes → Zonas de pulso.
- **Tema oscuro por defecto** para quien empieza; el claro igual de cuidado. «Sistema» sigue al sistema operativo.
- **Movimiento discreto**: cada sección entra con un fundido corto; las tarjetas se elevan al pasar el ratón. Nada se mueve en el player.
- **Escritorio a 1280 y 1920**: contenido de hasta 1200 px. Barlow, y Barlow Condensed para los números grandes del player.

Capturas en `docs/contexto/pruebas/capturas/`, hechas con `pruebas/scripts/t23-capturas-juego.mjs`:

- `t23-juego-inicio-oscuro.png`, `t23-juego-inicio-claro.png` y `t23-juego-inicio-hover.png` (tarjeta con el ratón encima), a 1280×900;
- `t23-juego-barra-sin-sensores.png` y `t23-juego-barra-con-sensores.png`;
- `t23-juego-sesiones.png`, `t23-juego-rodar.png` y `t23-juego-player.png`, a 1280×900;
- `t23-juego-inicio-1920.png`, a 1920×1080.

Visto de paso: un efecto de React que devolvía el resultado de `window.scrollTo` dejaba la app en blanco en Chrome sin pantalla (React lo tomaba como función de limpieza). Ahora va en un bloque.

## Después del visto bueno

Se aplica a toda la app por partes, un PR por grupo de pantallas (inicio y navegación; sesiones y editor; player; rutas y vista de carrera; historial y resumen; sensores y ajustes), con el manual y sus capturas al día. Se termina de llevar cada pantalla al nuevo sistema (tarjetas, botones, tablas, editor, rutas, historial, sensores y ajustes).

## Hecho

- **Aprobado por el usuario el 2026-12-09**, tal cual, con las tres decisiones del agente.
- **PR 1** (2026-12-09): barra superior, Inicio, Rodar y tokens.
  - Fuera las tarjetas antiguas de Inicio (próxima sesión, semana y forma: su información está en la tarjeta Workout, en Mi semana y en el Historial), la cabecera, las pestañas, las píldoras de sensores y su CSS.
  - La franja de zonas pasa dentro de la tarjeta de Ajustes → Zonas de pulso.
  - La PWA guarda también los `.jpg` para que la escena de Inicio salga sin conexión.
  - Manual: navegación, Inicio y Rodar, con las capturas de `t11-capturas-manual.mjs` (sin movimiento) y la nueva `37-rodar.png`.
- **PR 2** (2026-12-09): Sesiones, editor y plan.
  - Cabecera de sección (`page-head`, reutilizable): título, una línea y las acciones principales («Nueva sesión» como botón principal e «Importar .zwo»).
  - Mis sesiones y la Biblioteca en cuadrícula de dos columnas (`card-grid`), con tarjetas que se elevan al pasar el ratón, la duración en una cápsula y la descripción en dos líneas como mucho.
  - Plan: días con fondo propio y el de hoy con el acento suave. Editor: filas, controles y repeticiones con los tokens (la repetición, con borde discontinuo en el acento).
  - Manual: texto de Sesiones y capturas `01-sesiones` y `06-editor`.
- **PR 3** (2026-12-09): Rutas y paisaje.
  - Cabecera de sección con «Crear en el mapa» e «Importar GPX» (principal); la Demo 3D destacada con un degradado del acento.
  - Mis rutas y las de ejemplo en cuadrícula de dos columnas, con tarjetas que se elevan, la etiqueta (Ejemplo o Importada) en cápsula y distancia, desnivel y pendiente máxima como fichas.
  - Manual: texto de Rutas y captura `10-rutas`. Las capturas del paisaje real (16–18, 23–25, 30–32) y del mapa (19–22) necesitan descargar datos de fuera; se rehacen al final de T23, con el resto.
- **PR 4** (2026-12-09): Historial, resumen y gráficas.
  - Cabecera de sección con «Borrar historial».
  - La lista de sesiones, dentro de una tarjeta, con cabecera de tabla en la superficie 2 y la fila al pasar el ratón en el acento suave.
  - El resumen y las gráficas ya tomaban los tokens (estadísticas, colores de las series y zonas): sin más cambios.
  - Manual: capturas `09-resumen`, `12-historial`, `13-detalle` y `14-graficas`.
- **PR 5** (2026-12-09): Sensores y Ajustes.
  - Cabeceras de sección en Sensores y Ajustes.
  - Las tres tarjetas de sensor en fila (`card-grid-3`), cada una con su icono (el mismo de la barra) en una insignia; conectado, el borde y la insignia pasan a verde. La etiqueta SIMULADO, debajo del título.
  - `t11-capturas-manual.mjs` oculta la barra superior fija en las capturas de un elemento, que si no tapaba la parte de arriba de las tarjetas altas.
  - Manual: texto de Sensores y Ajustes, capturas `02`–`05`.
- **PR 6** (2026-12-09): player y vista de carrera.
  - Vista 3D: escena con el radio grande y sombra, un degradado oscuro arriba para que el HUD se lea sobre un cielo claro, y el HUD en recuadros de cristal oscuro (desenfoque y texto claro), igual con tema claro u oscuro.
  - Marchas virtuales en una cápsula con botones redondos, más juntas para que el player quepa en 1280×900.
  - Player: tarjeta de zona con sombra, botones de abajo más marcados y radios con los tokens; el contador de pulso desenfoca el fondo.
  - Manual: texto del HUD y capturas `07-player`, `08-contador` y `11-ruta-3d`.
- **Capturas finales** (2026-12-09):
  - `html { scroll-padding-top }` con la altura de la barra: lo que entra en pantalla (un enlace, un campo con el foco, una captura de un elemento) se queda por debajo de la barra fija.
  - Las 37 capturas del manual rehechas en oscuro, con sus scripts de siempre: `t11-capturas-manual` (01–15 y 37), `fase11-osm` (16, 17 y 23, con su respuesta de Overpass inventada: Overpass real no respondía desde la nube), `fase10-paisaje` (18), `t14-mapa` y `t14-mapa-3d` (19–22), `fase11-edificios` (24), `fase11-naturaleza` (25), `fase15b-esfuerzo` y `fase15b-zonas` (26 y 27), `supabase-login` con el Supabase local de la CLI (28 y 29), `fase12-capturas-manual` (30–32), `t19-copia-cifrada` (33), `t19-recordatorio` (34), `fase8-rodillo` (35) y `fase8-control` (36). Las de elementos, a ×2.
  - Juego final para el usuario en `pruebas/capturas/t23-final-*.png`: 18 pantallas a 1280×900 en oscuro, con `t23-capturas-final.mjs` (inicio, rodar, sesiones, editor, player, contador de pulso, resumen, rutas, ruta en 3D, historial, detalle, gráficas, sensores y ajustes) y las de mapa, paisaje 3D, nivel 3 en 3D y marchas en la ruta.
