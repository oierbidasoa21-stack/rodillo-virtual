# T27 — Paisaje de Google a través de Cesium ion (prototipo)

Pedida por el usuario el 2027-01-01 (issue #237). El plan y sus motivos están en `pendientes/PENDIENTES.md` (T27). Va antes que T28 y que los puntos 2–8 de T26: si el paisaje de Google convence, optimizar el propio importa menos.

## Antes del código

- **Condiciones leídas** (Cesium para Google, servicio de Cesium ion, políticas de la Map Tiles API, preguntas frecuentes, precios, anexo C y guías de cupos, tokens y atribución). Lo que sale y lo que decidió el coordinador está en `decisiones/DECISIONES.md` (2027-01-02).
- **Autenticación**, leída en el código de `3d-tiles-renderer` 0.5.5 (Apache 2.0):
  - `CesiumIonAuthPlugin` pide `https://api.cesium.com/v1/assets/2275207/endpoint` con el token del usuario en `access_token`.
  - Para el recurso de Google, la respuesta trae `externalType` y la URL de Google con una clave de Cesium.
  - La biblioteca registra sola `GoogleCloudAuthPlugin`, que abre la sesión con `root.json`, saca el `session` de la URL del primer hijo y pide las teselas a `tile.googleapis.com` con la clave y la sesión.

## Hecho (prototipo, 2027-01-02)

- **Ajustes → Paisaje de Google** (`ui/settings/GoogleSettings.tsx`):
  - el interruptor `googleTiles`, apagado de entrada;
  - el token en un campo de contraseña, con «Guardar» y «Borrar»;
  - el contador del mes y lo que se envía a quién.
- **Lo que solo guarda el navegador**, en `storage/googleLocal.ts`, en `localStorage` a propósito: el token, el contador del mes y la altura puesta a mano en cada ruta.
  - La copia, la copia cifrada y Supabase leen Dexie, así que el token nunca sale del navegador.
  - Un test lo comprueba con la copia y con una sincronización contra un servidor de mentira.
- **En la vista 3D** (`ui/world/WorldGoogle.tsx`, que se carga aparte y solo en ese modo):
  - Las teselas se colocan en el centro de la ruta, a la altura sobre el elipsoide del punto más bajo (GPX más geoide), con media vuelta porque el marco de la biblioteca tiene el norte en +Z (`domain/world/googleFrame.ts`).
  - Nuestra carretera baja con la curvatura de la Tierra (d²/2R, 7,8 m a 10 km) y va 0,4 m por encima, más el ajuste a mano.
  - No se lee nada de las teselas.
- **Geoide**: `public/egm96-1deg.bin`, la rejilla EGM96 del NGA (dominio público) cada grado.
  - La hace `scripts/egm96-grid.py` desde la de 15′ de PROJ.
  - En Europa se aparta 0,29 m de media (99 %: 1,8 m) de la de 15′.
  - Solo se descarga en el modo Google.
- **Lo que no sale en ese modo**:
  - el relieve, la foto, la ortofoto, el suelo fino, los edificios y la naturaleza de la app;
  - el mundo inventado;
  - los postes, los quitamiedos y el público;
  - el minimapa.

  Sí salen el perfil, el HUD, el ciclista y el fantasma. La cámara va 4 m más alta.

- **Créditos**, siempre a la vista:
  - «Google Maps», como texto;
  - los `copyright` de las teselas visibles;
  - los créditos de Cesium ion con su logo, como imagen `data:`, nunca como HTML inyectado;
  - qué parte es de Google.

  La biblioteca tira los créditos de ion en el caso de Google; se recogen envolviendo un método interno suyo (`_initializeFromAsset`), que el test con teselas inventadas comprueba.

- **Cupo** (`domain/world/googleQuota.ts`):
  - 1000 aperturas al mes, con aviso al 80 % y corte al 95 %.
  - Se cuenta cada petición real de `root.json`, también las que fallan, con un plugin de prioridad −1000 en `fetchData`. En `preprocessURL` contaba doble, porque la biblioteca lo llama también después de cargar la raíz.
  - Sin reintentos: `autoRefreshToken` apagado y, si falla la raíz, se vuelve al paisaje propio para toda la salida.
- **Detalle y memoria por calidad**: `errorTarget` 8, 14 y 24, y un máximo de 400, 250 y 150 MB. Se aplica en cada fotograma, porque el plugin de Google pone su propio `errorTarget` al registrarse.
- **CSP**:
  - `connect-src` solo suma `https://api.cesium.com` y `https://tile.googleapis.com`;
  - `worker-src` suma `blob:`, para el trabajador del descompresor Draco;
  - `script-src` sigue cerrado, porque se usa la versión de Draco en JavaScript (sin `eval`) y no la de WebAssembly.

  El descompresor (700 KB) se sirve en `draco/` y no lo precarga el service worker.

- **Service worker**: sus opciones están en `ui/pwa/workboxOptions.ts`, con un test de que no cachea nada en tiempo de ejecución ni precarga nada de fuera.
- **Manual**: «Paisaje de Google (en prueba)», con la captura `41-google-ajustes.png`.

## Cómo se ha probado

`pruebas/scripts/t27-google-inventado.mjs` contesta en lugar de Cesium y Google con respuestas de la misma forma y una tesela GLB inventada: un suelo a cuadros de 2 km, un poste rojo 300 m al este y otro azul 300 m al norte, en una ruta inventada recta hacia el norte. Comprueba:

- la etiqueta «Paisaje de Google» y los créditos (con el logo de mentira de ion);
- que no sale el minimapa;
- que el ajuste de altura se guarda por ruta;
- el token en `access_token`, y la clave y la sesión en las teselas;
- una petición de `root.json` y un paso del contador;
- con el token rechazado (401), una sola petición, el aviso y la vuelta al paisaje de la app;
- la orientación: el poste azul queda delante en la carretera y el rojo a la derecha (captura `pruebas/capturas/t27-google-inventado.png`).

## Lo que no se ha podido comprobar

- **Nada contra Cesium ni Google de verdad**: no hay token en la nube, y no se pide. Falta que el usuario pegue el suyo en su navegador.
- **Las teselas de Google reales**: si llevan Draco u otras extensiones (por ejemplo, texturas KTX2), cómo se ven de cerca y cuánta memoria piden.
- **Si la carretera cuadra en altura** con su GPX, y cuánto hay que ajustar.
- **Los fps en su portátil.**
- **El logo de Google Maps**: sale el texto «Google Maps», que la política admite «where space is limited». Si se queda, habría que poner el logo oficial.
- **Si el plan Community pide tarjeta** y qué pasa de verdad al pasarse del cupo.
