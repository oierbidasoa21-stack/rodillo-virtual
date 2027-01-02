# T26 — Aplicación de escritorio y fluidez del 3D

Pedida por el usuario el 2027-01-01, a través del coordinador (issue #234): «lo podrías hacer para que fuese aplicación? Y hacer todas las optimizaciones posibles para que en un ordenador vaya con buena fluidez». El plan completo y sus motivos están en `pendientes/PENDIENTES.md` (T26) y en `decisiones/DECISIONES.md` (2027-01-01).

## Cómo se trabaja

- Los ocho puntos en orden, **un PR por punto y solo uno abierto a la vez**. Se avisa al coordinador con cada número y se espera a que lo fusione. Un punto muy grande se parte en varios PR.
- **Se optimiza lo que sale en las mediciones**, no a ojo. Cada PR de rendimiento trae una tabla de antes y después con la misma ruta y el mismo nivel: draw calls, triángulos, memoria y ms de CPU, medidos con «Medir rendimiento» (`pruebas/scripts/t26-medir.mjs`).
- **En la nube no hay GPU**: el 3D va por SwiftShader, así que sus fps no se presentan como los del portátil del usuario.
- **Con «Alta», la calidad visual no empeora** a simple vista. Cuando cambie algo que se ve, el PR lleva capturas de antes y después.
- Lo que no se puede comprobar aquí se dice en cada PR: fps reales, Bluetooth real e instalación en Windows.

## Plan, en este orden

1. **Medir rendimiento**: botón en Ajustes, 30 s por una ruta inventada fija e informe copiable. Da la línea base.
2. **Menos trabajo por fotograma**, según lo que salga en el 1.
3. **Nivel «Muy baja» y límite de fps** (automático, 30, 60). Los umbrales de `autoQuality.ts` (LOW_FPS 30, HIGH_FPS 50) pasan a ser relativos al límite.
4. **Carga y memoria del paisaje.**
5. **Gráfica dedicada y contexto WebGL perdido.** `powerPreference: 'high-performance'` ya se pide desde la Fase 7; falta recuperar la vista si se pierde el contexto.
6. **Electron** en `desktop/`, con el mismo build, un protocolo propio seguro y un selector de Bluetooth propio.
7. **Instalador** NSIS en CI (`windows-latest`), publicado en las releases con su SHA-256. No depende del PR de release-please.
8. **Pasar los datos** del navegador a la aplicación.

## Hecho

- **1 · Medir rendimiento** (2027-01-01).
  - **Botón**: Ajustes → Tus datos → «Rendimiento del 3D» → «Medir rendimiento».
  - **La prueba**: una demo marcada «MEDICIÓN» por el Puerto de la Sierra Imaginaria, con la calidad elegida y la calidad automática apagada. No deja pasar a 2D. Espera 3 s a que el mundo arranque y mide 30 s.
  - **Cómo mide**: `ui/world/PerfProbe.tsx`, dentro del lienzo.
    - Un `useFrame` de prioridad −1000 marca el inicio de cada fotograma; las prioridades negativas no le quitan el dibujo a React Three Fiber.
    - Envuelve `gl.render` para tener el final del fotograma y sus draw calls y triángulos, pasadas de sombra incluidas.
    - Al final lee `gl.info.memory` y la gráfica, con `WEBGL_debug_renderer_info`.
  - **Cuentas e informe**: `domain/world/perfReport.ts`, con tests.
    - fps medios y del 1 % peor (la media del 1 % de intervalos más largos).
    - Mediana y p95 entre fotogramas, y CPU media, p95 y máxima.
    - Aviso y pasos si el dibujo va por software (SwiftShader, llvmpipe, Microsoft Basic Render).
    - El navegador se resume como «Chrome 131 · Windows», sin nada personal.
  - **Versión en el informe**: sale de `package.json` con `define` de Vite (`__APP_VERSION__`).
  - **Prueba**: `pruebas/scripts/t26-medir.mjs` mide, comprueba que «Copiar informe» deja el texto en el portapapeles y cierra. La captura del manual es `40-medir-rendimiento.png`.

- **2 · Menos trabajo por fotograma, primera parte: lo que hay por la ruta** (2027-01-01).
  - **Qué se vio** (desglose por malla en la escena): cada malla instanciada (arbustos, rocas, postes, público y árboles cercanos) se recorta como un todo, con una esfera alrededor de todas sus copias. Repartidas por 20 km, esa esfera siempre tocaba la vista y la caja de sombras de 80 m. Resultado: todo se dibujaba siempre, y dos veces con sombras. La pasada de sombras eran 53 de los 116 draw calls y 0,76 de los 1,86 millones de triángulos.
  - **Arbustos, rocas y postes por bloques** (`ui/world/ChunkedInstances.tsx`, con `domain/world/chunks.ts` y sus tests): una malla por cuadrado de 400 m. La cámara y la caja de sombras se saltan los bloques que no ven. Los bloques más lejos de `propFarM` (1,5 km, 1 km y 600 m según la calidad) se ocultan, porque a esa distancia un arbusto no llega a un píxel. Se probaron 250, 400 y 600 m: 250 m daba más draw calls (156) y 600 m lo mismo que 400.
  - **Público en una ventana** a lo largo de la carretera: de 60 m por detrás a `crowdAheadM` por delante (800, 500 y 300 m). La ventana se rehace cada 20 m, y la animación solo recorre a esa gente. Cada persona conserva sus colores.
  - **Medida**, con el build de `main` y este en la misma sesión (nube, SwiftShader, mundo inventado):

    | Calidad | Triángulos por fotograma    | Draw calls | CPU por fotograma (media) |
    | ------- | --------------------------- | ---------- | ------------------------- |
    | Alta    | 1.861.262 → 487.494 (−74 %) | 114 → 132  | 2,2 → 2,0 ms              |
    | Media   | 1.285.506 → 405.735 (−68 %) | 114 → 127  | 1,9 → 2,0 ms              |
    | Baja    | 567.719 → 327.491 (−42 %)   | 61 → 68    | 1,1 → 1,1 ms              |

    Los draw calls suben algo porque cada bloque visible es uno. La memoria de JavaScript del informe varía entre medidas, porque se lee sin recoger la basura. Tras recogerla, con la demo abierta: 15,3 MB en `main` y 17,7 MB aquí (los objetos de cada copia).

  - **A la vista, en «Alta»**: capturas de antes y después en `pruebas/capturas/t26-2-antes-despues-10s.png` y `-25s.png` (arriba `main`, abajo este). No falta nada que se vea.
  - **Queda para la segunda parte** (que, tras medir con paisaje real, va a la CPU y a las texturas; ver 1b): el terreno y el horizonte (unos 280.000 triángulos sin sombra), los árboles cercanos y las 20 mallas del ciclista, que van dos veces con sombras.

- **1b · Medir con paisaje real, paradas y memoria de texturas** (2027-01-01), pedido por el coordinador porque los tirones del usuario son con su paisaje descargado.
  - **Ruta**: en Ajustes, al lado del botón, una lista con la ruta inventada y las rutas propias que tengan paisaje real. El informe **no lleva el nombre ni coordenadas**: dice «ruta propia con paisaje real» y cuánto dibuja (edificios, árboles y bloques de ortofoto y de suelo fino, el máximo de la prueba). Cada parte lo cuenta en `ui/world/perfLoad.ts`.
  - **Paradas**:
    - Los fps siguen sin los intervalos de más de 500 ms, pero el informe dice cuántos hubo y el más largo, y cuántos fotogramas pasaron de 50 y de 100 ms.
    - Si la pestaña se oculta (`visibilitychange`), ese intervalo no cuenta para nada y se dice cuántas veces pasó.
    - La CPU, los draw calls y los triángulos cuentan todos los fotogramas: una parada también es un fotograma.
  - **Texturas en MB, estimadas**: mapas de todos los materiales y uniformes de los shaders, a 4 bytes el píxel (16 en coma flotante) y un tercio más con mipmaps, más los mapas de sombras. Es una estimación: el controlador puede rellenar o comprimir.
  - **Prueba**: `pruebas/scripts/t26-medir-paisaje.mjs`, con la ruta inventada de 1,3 km por el paseo de Hendaya de la Fase 12. Su paisaje se baja de los servicios públicos al probar y no va al repo; Overpass no contesta desde la nube. Comprueba que el informe no nombra la ruta ni lleva coordenadas.

### Con paisaje real (nube, SwiftShader, lienzo 1208×560)

| Caso                  | CPU por fotograma (media · p95 · máx.) | Draw calls | Triángulos | Texturas (estimado) | Lo que dibuja                                           |
| --------------------- | -------------------------------------- | ---------- | ---------- | ------------------- | ------------------------------------------------------- |
| Mundo inventado, Alta | 1,8 · 2,8 · 4,5 ms                     | 114        | 1.862.265  | 34 MB               | —                                                       |
| Paisaje real, Alta    | 6,6 · 11,4 · 15,1 ms                   | 110        | 698.039    | 122 MB              | 2525 edificios, 13 bloques de ortofoto, 7 de suelo fino |
| Paisaje real, Baja    | 2,7 · 7,7 · 16,2 ms                    | 73         | 237.071    | 89 MB               | 1500 edificios, 13 bloques de ortofoto, 6 de suelo fino |

Lo que cambia la conclusión del punto 1:

- **Con paisaje real la CPU sí cuenta**: 3,7 veces la del mundo inventado de media y picos de 15 ms, que en un portátil se comen un fotograma de 60 Hz. El trabajo repartido de T24 (suelo fino y ortofoto) y los edificios son los sospechosos; hay que desglosarlo en el punto 2.
- **Las texturas** pasan de 34 a 122 MB, y en «Baja» siguen en 89 MB con los mismos 13 bloques de ortofoto. Es lo primero que puede llenar una gráfica integrada: va al punto 4.
- **Los triángulos** son menos que en el mundo inventado. El recorte por bloques de la primera parte del punto 2 los baja sobre todo allí, porque los arbustos, las rocas y los árboles inventados no salen con paisaje real.
- **Objetivos para lo que queda del punto 2 y para el 4** (coordinador, 2027-01-02): la **CPU por fotograma** con paisaje real (6,6 ms de media en «Alta», con picos de 15 ms) y las **texturas** (en «Baja» siguen en 89 MB, con los mismos 13 bloques de ortofoto que en «Alta», así que ese nivel casi no alivia la memoria). Ya no son los triángulos.

### Línea base (nube, SwiftShader, 1280×900, lienzo 1208×560 a 1×)

El mundo inventado de la prueba, con el build de `main` más este punto. Los fps están ahí solo para ver que la prueba corre: en la nube no valen como los de un portátil.

| Calidad | Draw calls | Triángulos por fotograma | CPU por fotograma (media · p95) | Geometrías · texturas · programas | JS    |
| ------- | ---------- | ------------------------ | ------------------------------- | --------------------------------- | ----- |
| Alta    | 114        | 1.862.266                | 2,2 · 4,0 ms                    | 51 · 14 · 18                      | 36 MB |
| Media   | 114        | 1.285.506                | 1,9 · 3,1 ms                    | 51 · 14 · 18                      | 32 MB |
| Baja    | 61         | 567.719                  | 1,1 · 1,7 ms                    | 49 · 12 · 12                      | 38 MB |

Lo que apunta para el punto 2:

- Casi **1,9 millones de triángulos** por fotograma en «Alta» en el mundo inventado, pasadas de sombra incluidas.
- «Media» quita el 31 % de los triángulos, pero tiene **los mismos draw calls** que «Alta».
- La CPU por fotograma es baja en el mundo inventado: ahí el trabajo está en la gráfica. Con paisaje real no es así (ver 1b).

## Punto 2, segunda parte: la CPU con paisaje real (2027-01-02)

**Qué pesa.** La CPU del informe va desde el primer `useFrame` hasta el final del render. En el paseo de Hendaya, en Alta, son unos 2,4 ms de dibujo y escena más un trabajo del paisaje en cada fotograma mientras hay cola:

- `fine-build`, hasta 4,4 ms;
- `fine-reblend`, hasta 4;
- `fine-finish`, hasta 3,6;
- `ortho-upload`, hasta 2,9.

Aparte, fuera de ese número, se componía la ortofoto en el hilo principal entre fotogramas (`rv:ortho-tile`, hasta 10 ms por tesela de frontera), con varias teselas a veces en la misma tarea.

**Hecho:**

- **Worker para la ortofoto** (`tiles/orthoWorker.ts`, `tiles/orthoClient.ts`). El bitmap vuelve transferido y el worker vive mientras está abierta la vista 3D.
  - Sin Worker u OffscreenCanvas, o si el worker falla, se compone en el hilo principal.
  - Si el worker tarda más de 4 s con un bloque, ese bloque también se compone en el hilo principal y la respuesta tardía se cierra, así que nunca queda un hueco.
  - Los bloques que quedan atrás se cancelan: el worker salta sus teselas.
  - Los canvas usan `willReadFrequently`, porque las teselas de frontera se leen píxel a píxel.
- **Presupuesto del trabajo del paisaje** (`domain/world/frameBudget.ts`). Se mira la CPU del fotograma anterior, no el intervalo: si pasó de 12 ms, se espera, pero nunca más de 4 fotogramas ni 250 ms. Lo usan el suelo fino y la subida de la ortofoto. `FrameClock` marca el principio del fotograma y el final del render.
- **Informe de «Medir rendimiento»:**
  - la CPU separada en dibujo y escena y trabajo del paisaje, con en cuántos fotogramas hubo trabajo;
  - el trabajo pendiente al terminar;
  - las tareas largas del hilo principal (más de 50 ms);
  - la versión, que ya salía.
- **Tests:** la regla del presupuesto (no se para a 30 fps, nunca espera más de 4 fotogramas ni 250 ms), el cliente del worker (a tiempo, demasiado lento, cancelado, al cerrar y sin workers) y el desglose del informe.

**Lo que no se puede demostrar en la nube.** SwiftShader ocupa los 4 núcleos dibujando a 2-3 fps, y el worker se queda sin CPU: con la vista 3D parada, un bloque de 14 teselas tarda unos 45 ms, pero durante la medición tarda de 6 a 14 s. Por eso, en la nube:

- llegan menos bloques de ortofoto (de 6 a 7 con el plan B de los 4 s, frente a 16 en `main`);
- las cifras antes/después no comparan el mismo paisaje;
- cada fotograma lleva trabajo del paisaje, porque a 2 fps ninguno pasa de 12 ms de CPU;
- las tareas largas son los propios fotogramas de SwiftShader (unos 450 ms).

La prueba de verdad son dos informes del usuario en su Chrome, con su ruta con paisaje real y en Alta: uno antes y otro después. Se los pide el coordinador.

## Punto 3: «Muy baja» y límite de fps (2027-01-02)

- **«Muy baja»** (`domain/world/quality.ts`), por debajo de «Baja»:
  - dibuja a 0,75 de los píxeles de la pantalla, sin sombras;
  - horizonte a 1,6 km, y 6 km con paisaje real;
  - un 15 % de los árboles y las rocas y un 10 % del público;
  - ortofoto hasta 300 m y 1,2 km, y suelo fino hasta 250 m con 24 celdas;
  - 600 edificios y fotos de 1024 px;
  - el ciclista de Baja.

  La calidad automática también baja a «Muy baja» desde «Baja». Con Google, el error objetivo es 32 y el techo de memoria, 100 MB.

- **Límite de fps** (Ajustes: Automático, 60 o 30):
  - `FrameLimiter` pone `frameloop="never"` en el Canvas y pide los fotogramas con `advance`, al ritmo del límite. La regla (`limitFrame`, antes `frameDue`) tiene test; en el punto 4 pasó a guardar la fase, ver abajo.
  - Va en la prop del Canvas porque, con `setFrameloop`, un re-render devolvía el bucle de React Three Fiber con el reloj parado.
  - «Medir rendimiento» va siempre sin límite.
- **La calidad automática, relativa al límite:** por debajo de la mitad del objetivo baja y desde 5/6 sube. Con 60 son los 30 y 50 de siempre; con 30 eran 15 y 25, y en el punto 4 pasaron a 24 y 28.
- **Worker de la ortofoto** (pedido por el coordinador tras #248):
  - si el worker falla, los bloques que tenía pasan al hilo principal en el momento;
  - si dos bloques seguidos agotan los 4 s, el worker se deja para esa salida.
- **No verificable en la nube:** el límite en sí, porque SwiftShader no pasa de unos 20 fps. La prueba en el navegador comprueba que, con el límite, los fotogramas avanzan y la calidad automática sigue midiendo.

## Punto 4: carga y memoria del paisaje (2027-01-02)

Medido con `pruebas/scripts/t26-medir-paisaje.mjs`: ruta inventada de 1,3 km por el paseo de Hendaya, paisaje real descargado, 30 s, nube con SwiftShader y lienzo de 1208×560. «Antes» es `main` en c45e19c.

- **Fotos de la ortofoto del tamaño del nivel** (`QualityPreset.orthoBlockPx`):
  - 1024 px en Alta y Media, 512 en Baja y 256 en Muy baja;
  - el worker, o el hilo principal si hace falta, reduce el bloque con `createImageBitmap` antes de entregarlo (`tiles/ortho.ts`, `orthoBitmap`, con test);
  - el borde transparente se calcula como fracción del bloque entero, así que sigue cuadrando con la foto reducida;
  - antes, Baja guardaba los mismos bloques de 1024² que Alta, unos 5,6 MB cada uno con mipmaps.
- **El suelo fino reparte el trabajo**:
  - al encajar los bordes con los vecinos hace un bloque por fotograma; antes los hacía todos de golpe;
  - la revisión de cada 0,5 s ya no encaja los bordes ella misma: deja el trabajo pendiente.
- **`limitFrame`** (pedido por el coordinador): el límite de fps guarda la fase.
  - El siguiente fotograma toca a los `1000/fps` ms del anterior que tocaba, no del último que se dibujó, y tras una pausa se vuelve a sincronizar.
  - Antes, en una pantalla de 75 o 144 Hz el límite de 60 daba 37,5 o 48 fps.
  - Test con 60, 75, 90, 120 y 144 Hz, con límites de 60 y 30.
- **Umbrales con el límite de 30** (pedido por el coordinador): baja por debajo de 24 y sube desde 28 (`fpsThresholds`). Con 60 siguen siendo 30 y 50. Hay test de que no oscila: un portátil que en Alta va a 20 fps y en Media a 29 acaba en Media.
- **`JOBS=1`** en el script de medición da lo que tardó cada trabajo del paisaje (`rv:*`), en total y el máximo.
- **Aviso de CodeQL** en `tiles/orthoWorker.ts` (#248, «Missing origin verification in postMessage handler»):
  - se añade la comprobación del origen;
  - es un worker dedicado, así que solo le puede escribir la página que lo creó y el aviso probablemente no aplica;
  - queda abierto para que decida el usuario.

### Texturas (estimado del informe)

| Nivel    | Antes  | Después | Bloques de ortofoto (antes / después) |
| -------- | ------ | ------- | ------------------------------------- |
| Alta     | 151 MB | 146 MB  | 15 / 14                               |
| Baja     | 92 MB  | 39 MB   | 13 / 13                               |
| Muy baja | 69 MB  | 19 MB   | 10 / 10                               |

Alta no cambia a propósito: la diferencia es un bloque menos cargado en esa pasada. Draw calls y triángulos, iguales en los tres niveles: Alta, 82 y unos 730.000; Baja, 55–57 y unos 227.000; Muy baja, 48–49 y unos 145.000.

### CPU del paisaje en Alta (suma de 30 s y máximo de una vez)

| Trabajo        | Antes               | Después (dos pasadas)           |
| -------------- | ------------------- | ------------------------------- |
| `fine-check`   | 14 ms · máx 8,5 ms  | 7,6 / 6,6 ms · máx 1,3 / 1,8 ms |
| `fine-reblend` | 95 ms · máx 7,5 ms  | 27 / 25 ms · máx 2,0 / 1,6 ms   |
| `fine-finish`  | 46 ms · máx 5,7 ms  | 22 / 19 ms · máx 5,7 / 2,6 ms   |
| `fine-build`   | 176 ms · máx 4,8 ms | 136 / 122 ms · máx 9,6 / 7,0 ms |
| `ortho-mesh`   | 21 ms · máx 6,5 ms  | 29 / 32 ms · máx 8,1 / 9,8 ms   |

- **Trabajo del paisaje por fotograma**: media de 4,0–4,4 ms antes y de 2,4–2,5 ms después.
- **`fine-build` y `ortho-mesh`** no cambian: sus máximos suben y bajan porque con SwiftShader los 4 núcleos van llenos.
- **`ortho-tile`** (unos 150 en 30 s): composición de la ortofoto en el hilo principal. En la nube el worker se queda sin CPU, agota los 4 s y el hilo principal hace de plan B, como ya se vio en el punto 2. En un portátil con gráfica lo compone el worker.

### Sin verificar desde la nube

- Los fps y la CPU reales.
- Si con gráfica Alta da tirones al arrancar.
- Cuánto se nota la foto de 256 px en Muy baja en una pantalla real. En la captura de la nube se ve borrosa pero sin costuras.

## Punto 5: contexto WebGL perdido (2027-01-02)

- **`powerPreference: 'high-performance'`** ya se pedía desde la Fase 7: no cambia.
- **Si se pierde el contexto** (`webglcontextlost`; lo escucha `ui/world/ContextWatch.tsx`):
  - sale un aviso encima del 3D: «La tarjeta gráfica ha reiniciado la vista 3D. Recuperándola…». El HUD y la salida siguen, porque están fuera del lienzo;
  - en cuanto el navegador lo devuelve (`webglcontextrestored`) o, como mucho, a los 5 s, el lienzo se vuelve a crear con otra `key`;
  - rehacerlo entero es más seguro que confiar en que three.js vuelva a subir todo: algunas fotos se entregan como `ImageBitmap` y no se pueden subir dos veces.
- **Si pasa tres veces en cinco minutos** (`domain/world/contextLoss.ts`, con test), deja de intentarlo. Lanza un `WebGLLostError` y el panel de error del 3D que ya había (T25) explica qué pasa y ofrece «Reintentar» o «Seguir en 2D».
- **Prueba en el navegador** (`pruebas/scripts/t26-contexto-webgl.mjs`, con `WEBGL_lose_context` sobre la demo 3D):
  - se pierde y se devuelve al cabo de 1 s: sale el aviso y el lienzo se rehace;
  - se pierde y no se devuelve: se rehace a los 6 s, y la demo siguió avanzando;
  - a la tercera pérdida, sale el panel y «Seguir en 2D» deja la demo en 2D;
  - sin errores de página.
- **Sin verificar**: una pérdida de verdad (reinicio del controlador o cambio de gráfica en Windows).
