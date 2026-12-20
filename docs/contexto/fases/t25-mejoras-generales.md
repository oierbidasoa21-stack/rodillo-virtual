# T25 — Mejoras generales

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
- **4 · Fantasma más visible** (2026-12-20). Ya tenía color propio, etiqueta flotante y barra de diferencia en el perfil, y se le añade:
  - **Contorno blanco**: cada pieza se dibuja otra vez por detrás, empujada hacia fuera en el shader (2 cm + 3 mm por metro de distancia a la cámara), con un solo programa para todas.
  - **Etiqueta** algo más grande.
  - **Cifra en el perfil**: la diferencia en segundos junto a la marca del fantasma («Fantasma +8 s»), con `formatGap` (con test).
  - **Prueba**: `pruebas/scripts/t25-fantasma.mjs` siembra una salida inventada (el fantasma nunca sale de una salida simulada) y abre la demo.
  - **Nota técnica**: `MeshBasicMaterial` solo tiene `objectNormal` con mapa de entorno o skinning, así que el contorno usa el atributo `normal`.
