# T25 — Mejoras generales

**Estado: cerrada el 2026-12-21.** Los diez puntos están hechos, en #212, #213, #219–#224, #227 y #230. Aparte, #225 pasa el job de E2E a la imagen oficial de Playwright. Las capturas finales están en `pruebas/capturas/t25-final-*.png` (ver «Cierre»).

Lo pidió el usuario el 2026-12-11 a través del coordinador: «todas las mejoras posibles, en cualquier área». Se empieza al terminar T24 y se trabaja sin esperar aprobación. Cada punto tiene su issue y su PR, con el manual al día, y se avisa al coordinador con cada número. Al acabar, parar y esperar.

Fuera de T25: T22 (espera la prueba del usuario), la subida a Strava (necesita que el usuario cree una app en Strava) y todo lo que requiera hardware real.

## Plan, en este orden

1. **Demo clara** (#202).
   - «Ver demo 3D» elige por defecto la última ruta con paisaje descargado.
   - La vista 3D lleva la etiqueta «Paisaje real» o «Mundo inventado».
   - Si faltan edificios u OpenStreetMap, lo dice ahí, con un enlace a «Completar».
2. **Prueba de extremo a extremo en CI** (#203), con Playwright y datos inventados: importar una ruta, descargar el paisaje, demo 3D con edificios, sesión corta, resumen e historial. El PR falla si algo se rompe.
3. **Primera vez** (#204): un asistente corto en Inicio en una instalación nueva.
   - Pasos: peso y zonas (o «usar ejemplo»), sensores (o simulados) y primera ruta.
   - Se puede saltar y no vuelve a salir.
4. **Fantasma más visible** (#205): color propio con contorno, etiqueta flotante («Tú, 22 nov») y la diferencia en el perfil.
5. **Importar KML y TCX** además de GPX (#206). Sin altitud, se pide al relieve y se marca así.
6. **Colores de los edificios de OSM** con el mismo criterio por uso que los oficiales (#207).
7. **Atajos de teclado en el player** y **accesibilidad básica** (#208).
   - Atajos con la ayuda «?».
   - Foco visible, contraste AA en los dos temas y aria en la barra.
8. **Árboles mejores y ligeros** (#209): más detalle cerca e impostores lejos, sin perder fps (se mide con el contador de T24).
9. **Rendimiento de carga** (#210): tamaño del bundle, división por sección y precarga del 3D al entrar en Rodar. Se mide antes y después.
10. **Errores y estados vacíos o cargando** en todas las pantallas (#211): mensajes claros y nunca una pantalla en blanco.

## Hecho

- **1 · Demo clara** (2026-12-11).
  - **Demo:** pone primero las rutas con paisaje real (`optgroup`) y elige por defecto la descargada más tarde. Sin ninguna, el puerto de ejemplo.
  - **Vista 3D:** etiqueta «Paisaje real» o «Mundo inventado» junto al nombre.
  - **Lo que falta** lo dice una línea debajo, calculada con `ui/routes/landscapeGaps.ts` (con test). La tarjeta de la ruta usa la misma función para su botón «Completar».
  - **Completar en Rutas:**
    - En la demo, el botón abre Rutas con el aviso de esa ruta abierto (`completeLandscapeFor` en el store de la interfaz) y lo centra en pantalla.
    - En una salida de verdad solo lo dice, para no cortarla.
  - **Prueba:** `pruebas/scripts/t25-demo-clara.mjs`, con una ruta inventada en Hendaya y Overpass contestado con un error para que falte OpenStreetMap.
- **2 · Prueba de extremo a extremo** (#213, 2026-12-11): `e2e/flujo.spec.ts` con `@playwright/test` 1.63.0, servicios externos contestados con datos inventados (`e2e/fixtures.ts`) y job «End-to-end (Playwright)» en CI, en la lista de obligatorios desde el punto 3.
- **3 · Primera vez** (2026-12-20):
  - **Asistente** en Inicio, `ui/home/Onboarding.tsx`. Tres pasos: peso y bici, sensores (conectar o simulados) y primera ruta (demo 3D o importar). Se puede saltar y no vuelve a salir.
  - **El paso actual** se guarda en el store de la interfaz, así que se sigue en el mismo paso tras visitar Sensores.
  - **`onboardingDone` en los ajustes**, con test. Solo sale en una instalación nueva.
  - **Capturas:** `t11-capturas-manual.mjs` saca la captura `38-primera-vez` y salta el asistente.
  - **Prueba:** `pruebas/scripts/t25-primera-vez.mjs`.
- **4 · Fantasma más visible** (2026-12-20). Ya tenía color propio, etiqueta flotante y barra de diferencia en el perfil, y se le añade:
  - **Contorno blanco**: cada pieza se dibuja otra vez por detrás, empujada hacia fuera en el shader (2 cm + 3 mm por metro de distancia a la cámara), con un solo programa para todas.
  - **Etiqueta** algo más grande.
  - **Cifra en el perfil**: la diferencia en segundos junto a la marca del fantasma («Fantasma +8 s»), con `formatGap` (con test).
  - **Prueba**: `pruebas/scripts/t25-fantasma.mjs` siembra una salida inventada (el fantasma nunca sale de una salida simulada) y abre la demo.
  - **Nota técnica**: `MeshBasicMaterial` solo tiene `objectNormal` con mapa de entorno o skinning, así que el contorno usa el atributo `normal`.
- **5 · KML y TCX** (2026-12-20).
  - **Lector**: `domain/route/trackFile.ts`, con tests, reconoce el formato por el contenido.
    - KML: `LineString` o `gx:Track`. Una línea con todas las altitudes a 0 se toma como sin altitud.
    - TCX: los `Trackpoint` con posición, y el nombre del `Course`. Si el TCX es de rodillo, sin posiciones, da un error que lo explica.
  - **Sin altitud**, también un GPX sin `<ele>` (que antes se rechazaba): un aviso pide permiso, porque se manda la zona a AWS Terrain Tiles. La altitud sale con `lineHeights` del relieve, como en «Crear en el mapa», y la ruta queda con la descripción «Altitud del relieve: el archivo no la traía».
  - **Interfaz**: el botón pasa a «Importar ruta».
  - **Prueba**: `pruebas/scripts/t25-kml-tcx.mjs`, con el relieve contestado con una tesela inventada.
- **6 · Colores de los edificios de OSM por uso** (2026-12-20).
  - **Etiquetas**: el lector de Overpass guarda también `building:use`, `amenity`, `shop`, `office`, `craft`, `tourism`, `leisure`, `religion` y `man_made`.
  - **`buildingClass`**: si `building` no dice el uso (casi siempre `yes`), lo deduce de esas etiquetas, con las mismas clases, colores y fachadas que los oficiales. Tiene tests.
  - **Paisajes anteriores**: no guardaron esas etiquetas; el manual dice que hay que volver a descargarlos.
  - **Comprobado** con el pueblo inventado de `fase11-edificios`, con usos variados.
- **7 · Atajos de teclado y accesibilidad** (2026-12-20).
  - **Atajos**:
    - Espacio empieza, pausa o reanuda; C cuenta el pulso; V cambia entre 2D y 3D; «?» abre la ayuda; Esc la cierra. F (pantalla completa) y ↑/↓ (marchas) ya existían.
    - Terminar no tiene tecla.
    - El mapeo es puro (`ui/player/keys.ts`, con test) y lo escucha `usePlayerKeys`. Espacio cancela su efecto por defecto, para que no pulse también el botón que tiene el foco.
    - Ayuda en un diálogo (`KeysHelp`) y botón «?» junto a «Pantalla completa».
  - **Accesibilidad**:
    - El foco visible ya existía (`:focus-visible` con el acento).
    - Contraste AA en los dos temas: medidos todos los tokens de texto. En claro, `--ok` y `--warn` no llegaban a 4,5:1 y se han oscurecido (#297a54 y #a15c1b, 4,6–5,2:1).
    - Barra: Sensores y Ajustes pasan a su propia lista de pestañas (un `role="tab"` debe estar dentro de una), y el botón de los iconos de sensores dice el estado de cada uno.
  - **Prueba**: `pruebas/scripts/t25-atajos.mjs`.
- **8 · Árboles mejores y ligeros** (2026-12-20).
  - **Cerca del ciclista** (250 m): modelo más detallado, con sombra. Pinos de tres pisos de 12 lados, frondosos con tres copas y troncos de 7 lados. Se recalcula cada 0,8 s si el ciclista se ha movido 15 m, con `nearIndices` en `domain/world/lod.ts` (con test).
  - **Lejos**: impostores, dos planos cruzados con la silueta de cada tipo dibujada en un canvas (8 triángulos, sin sombra). Se colocan una sola vez para todos los árboles, y el shader los oculta a menos de 225 m de la cámara; la franja de 25 m evita huecos.
  - **Árboles de OpenStreetMap**: usan el mismo componente.
  - **Medida** (`pruebas/scripts/t25-arboles.mjs`): con el contador de fps de T24, demo del puerto de ejemplo en «Alta», sin calidad automática y 40 s.
    - Ventana de 480×420: de 4,0 a 5,8 fps de media (+45 %).
    - Ventana de 1280×900: de 3 a 4 fps.

    En headless el 3D va por software y manda el número de vértices, justo lo que ahorran los impostores.

  - **Nota técnica**: con `DoubleSide`, three.js invierte la normal de la cara trasera y esa cara salía negra. Por eso los impostores son de una cara, con los planos duplicados en el otro sentido.
- **9 · Rendimiento de carga** (2026-12-21).
  - **División por sección**: cada sección (salvo Inicio) y cada vista a pantalla completa (editor, player, vista de ruta) es su propio trozo, con `React.lazy` en `ui/sections.ts`. React y Dexie van en trozos con nombre (`react`, `dexie`), que cambian menos que la app. El borrado de teselas de un paisaje se carga al usarlo, así las tablas de regiones (44 kB) salen de la primera carga.
  - **Precarga**: al entrar en **Rodar** se piden la vista de ruta y el 3D; con la app quieta (`requestIdleCallback`), el resto de secciones, sin el 3D.
  - **Mientras llega** una sección sale «Cargando…» (`ui/Loading.tsx`), que aparece con 0,25 s de retraso para no parpadear en una carga rápida.
  - **Medida**, build de `main` contra el nuevo, mismo servidor estático sin compresión, CPU 4× más lenta, contexto nuevo en cada carga:
    - JavaScript de la primera carga: de 658 kB (212 kB con gzip) a 418 kB (135 kB), −36 %.
    - Hasta ver Inicio (`pruebas/scripts/t25-carga.mjs`, mediana de 7): a 10 Mbit/s, de ~1,55 s a ~1,08 s (−30 %); a 30 Mbit/s, de ~1,1 s a ~0,96 s; sin límite de red, igual (dentro del ruido).
    - Del clic en «Empezar» a tener el código del 3D (`pruebas/scripts/t25-precarga-3d.mjs`, 3 s en Rodar antes de empezar, 10 Mbit/s, sin service worker): antes ~4,3 s siempre; ahora el 3D ya está descargado al empezar en todas las pruebas, y en la mitad la espera baja a ~0,5 s. En la otra mitad queda una tarea de React de ~2 s al montar el 3D (compilar y construir la escena con la CPU frenada), que la precarga no quita.
    - Con el service worker instalado (visitas siguientes) todo sale de la caché, así que lo que más cuenta ahí es tener menos JavaScript que analizar al abrir.
  - **Pruebas**: con las secciones en trozos aparte, `getByRole('button', { name: 'Conectar' })` encontraba también el botón de la barra («…sin conectar», desde el punto 7) antes de que llegara Sensores. La prueba E2E y los scripts usan el nombre exacto, esperan a las tarjetas y pulsan siempre la primera que queda. Con el reloj simulado, React no muestra la sección hasta que avanza el reloj: `t11-capturas-manual.mjs` lo avanza hasta que no queda «Cargando…».
- **10 · Errores y estados vacíos o cargando** (2026-12-21).
  - **Errores de dibujo**: un `ErrorBoundary` (`ui/ErrorBoundary.tsx`) en tres sitios.
    - En cada sección: muestra `ErrorPanel` con «Reintentar» y «Recargar la app»; la barra y las otras secciones siguen.
    - En el editor, el player y la vista de ruta: pantalla completa con «Cerrar», y durante una sesión recuerda que lo grabado está guardado (cada 10 s) y que al recargar se ofrece seguir.
    - En el 3D: el mensaje sale dentro de la vista, con «Seguir en 2D», y la salida no se para.
  - **Qué dice**: `ui/errorText.ts` (con tests) distingue una parte de la app que no se ha podido descargar (Chrome, Firefox y Safari lo dicen distinto), donde solo sirve recargar, de cualquier otro error. Sin conexión, lo dice. «Detalles» guarda el texto del error para poder contarlo.
  - **Cargando**: al abrir, mientras se leen los datos, «Abriendo tus datos…» en vez de la página vacía. Las secciones ya tenían «Cargando…» desde el punto 9.
  - **Almacenamiento bloqueado**: el mensaje dice qué revisar en Chrome y trae «Reintentar».
  - **Vacíos**: «Mi semana» dice «Nada aún» en vez de «0 sesiones · 0′ · carga 0». «Mis rutas» vacío nombra GPX, KML y TCX y «Crear en el mapa». Historial, Mis sesiones y el resto ya tenían su texto.
  - **Prueba**: `pruebas/scripts/t25-errores.mjs` corta la descarga del 3D y del Historial, bloquea IndexedDB en otra pestaña y captura los vacíos de una instalación nueva.

## Cierre (2026-12-21)

- **Capturas del manual rehechas** con los scripts de siempre, contra el build de `main`:
  - Cambian las vistas 3D por la etiqueta «Paisaje real» o «Mundo inventado», la línea de lo que falta, el botón «?» y los árboles nuevos: `18-paisaje-3d`, `22-mapa-3d`, `24-edificios-3d`, `25-osm-naturaleza-3d`, `32-nivel3-3d` y `36-rodillo-marchas`.
  - Las demás coinciden con las del repo, salvo las fechas y el movimiento del 3D, y no se suben. `10-rutas` ya iba en #230.
  - `22-mapa-3d` es de la primera pasada a DSF=1: en la de DSF=2, BRouter no contestó a la app desde la nube.
- **Scripts arreglados** para las secciones que se cargan al abrirlas: `fase8-control`, `fase8-rodillo` y `t23-capturas-juego` pulsaban el «Empezar» de una tarjeta de la biblioteca, que queda detrás del player, en vez del botón del player.
- **Juego final para el usuario** en `pruebas/capturas/t25-final-*.png`, 8 pantallas a 1280×900 en oscuro: asistente, demo con etiqueta, fantasma, importar ruta (sin altitud), ayuda de atajos, edificios de OSM, árboles y error del 3D. La lista de qué script saca cada una está en `pruebas/scripts/t25-capturas-final.mjs`.
