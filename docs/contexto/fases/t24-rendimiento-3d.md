# T24 — Rendimiento del 3D

Issue #196. Lo pidió el usuario el 2026-12-11 a través del coordinador. El paisaje real y los edificios funcionan en su Chrome, pero la vista 3D le va a tirones: su portátil va justo de recursos. Se trabaja sin esperar aprobación, con un PR por bloque, como en T23, y el manual al día en cada uno.

## Plan

1. **Calidad automática** (activada por defecto y desactivable en Ajustes).
   - La vista mide los fps.
   - Por debajo de ~30 de forma sostenida, baja primero la resolución (dpr, hasta 0,6) y después el nivel de calidad.
   - Con margen sostenido, vuelve a subir, como mucho hasta el nivel elegido en Ajustes.
   - Con histéresis para que no oscile.
   - El controlador es puro (`domain/world/autoQuality.ts`) y tiene tests.
2. **Contador de fps** opcional en la vista 3D: apagado por defecto y discreto. Muestra también el nivel y la resolución actuales cuando la calidad automática los cambia.
3. **Tirones puntuales con paisaje real**.
   - Perfilar una ruta inventada con ortofoto, relieve fino y edificios oficiales: la del paseo de Hendaya del manual, nunca el GPX del usuario.
   - Sospechas: la generación de los bloques de suelo fino y la subida de teselas de ortofoto a la GPU mientras se avanza.
   - Repartir ese trabajo entre fotogramas: colas, un presupuesto por fotograma y workers si hace falta.
   - Medir el tiempo de fotograma (p95 y máximo) en headless antes y después, y apuntarlo aquí.
4. **Nivel «Muy baja»**, solo si tras 1–3 sigue haciendo falta: sin suelo fino ni ortofoto fina, menos árboles lejanos y sin público.
5. **Barra superior** (pequeño): que los botones de Ajustes y Sensores se reconozcan, con un engranaje claro o el texto junto al icono.

## Hecho

- **PR 1** (2026-12-11): calidad automática.
  - **Controlador** (`autoQuality.ts`), con 16 tests:
    - una muestra de fps por segundo;
    - por debajo de 30 durante 3 s, baja la resolución un 20 % (hasta 0,6) y, ya en el mínimo, un nivel;
    - con 50 o más durante 8 s, sube en el orden contrario, nunca por encima del nivel elegido;
    - entre 30 y 50 no hace nada, y tras cada cambio deja 5 s de enfriamiento;
    - volver a un nivel que tuvo que dejar exige 30 s de margen, y si lo deja dos veces ya no vuelve a él en esa salida.
  - **`FrameRate`**: mide dentro del lienzo y descarta los fotogramas de más de medio segundo (pestaña oculta o lienzo recién creado).
  - **`World3D`**: guarda el estado en un ref y solo se vuelve a dibujar cuando cambia el nivel o la resolución.
    - La resolución se cambia sin rehacer el lienzo; un cambio de nivel sí lo rehace, como antes.
    - La siguiente salida empieza donde acabó la anterior mientras la app sigue abierta, para no volver a dar tirones en Alta.
  - **Ajustes**: casilla «Calidad automática» (`autoQuality`, activada por defecto). Los ajustes antiguos la leen como activada, sin subir la versión de Dexie.
  - **Prueba** `pruebas/scripts/t24-calidad-auto.mjs`. En Chrome headless (3D por software, muy lento) baja 1 → 0,8 → 0,64 → 0,6 y después Alta → Media → Baja, sin oscilar. Con la casilla apagada se queda en Alta.
- **Bloque 5** (#199, 2026-12-11): la barra superior lleva «Sensores» y «Ajustes» con su nombre junto al icono, y el de Ajustes es un engranaje dentado (el de antes parecía un sol).
- **PR 2** (#200, 2026-12-11): contador de fps opcional (Ajustes → Mostrar fps), abajo a la izquierda de la vista 3D, con lo que haya cambiado la calidad automática. Se redibuja solo; `World3D` le pasa la cifra por un ref.
- **PR 3** (2026-12-11): tirones.
  - **Medida**: `performance.measure` (`rv:…`, `ui/world/timed.ts`) en cada pieza de trabajo del 3D, recogidas por `pruebas/scripts/t24-perfil.mjs`. En Chrome headless el 3D va por software, unos 300 ms por fotograma incluso en una ventana de 480×420, así que el tiempo de fotograma no enseña los picos: se mide cada pieza.
  - **Ruta**: «Costa de Hendaya (inventada)», unos 4 km con ortofoto, relieve fino y 3925 edificios oficiales, 120 s de demo en «Alta» con la calidad automática apagada.
  - **Antes → después**, p95 / máximo en ms:

    | Pieza                                 | Antes                                                                                | Después                                                           |
    | ------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
    | Suelo fino, cálculo                   | 10,8 / 11,2, un bloque entero, y cabían dos en un fotograma con 12 ms de presupuesto | 4,4 / 14,3, unas filas por fotograma; el máximo es un caso suelto |
    | Suelo fino, malla                     | dentro del cálculo                                                                   | 1,5 / 1,5, en un fotograma propio                                 |
    | Suelo fino, bordes de los vecinos     | 4,6 / 4,6, en el mismo fotograma que el cálculo                                      | 4,2 / 4,5, en otro fotograma                                      |
    | Ortofoto, malla                       | 2,8 / 16,3                                                                           | 3,7 / 6,4                                                         |
    | Ortofoto, subida a la tarjeta gráfica | 4,7 / 5,9, varias en un fotograma                                                    | 3,3 / 3,8, una por fotograma                                      |
    | Ortofoto, tesela sobre el bloque      | 2,9 / 8,6                                                                            | 2,8 / 4,3                                                         |

    Antes, un fotograma con trabajo de suelo fino podía sumar unos 25 ms (dos bloques y los bordes); ahora ninguno pasa de unos 5 ms salvo el caso suelto.

  - **Cómo**: el suelo fino se calcula por filas (`fineBlockBuilder` en `domain/world/fineGround.ts`, con test) con 4 ms por fotograma; la malla y los bordes van en fotogramas propios; los bloques del mismo tamaño comparten sus triángulos. La ortofoto se entrega como `ImageBitmap` (sin copia) y entra en una cola: un bloque por fotograma se monta y se sube a la tarjeta (`initTexture`), en vez de todos a la vez dentro del render.
  - **Cambio de nivel sin rehacer el lienzo**: al probar con la calidad automática encendida salía el cielo vacío durante segundos, porque bajar de nivel creaba un lienzo nuevo y volvía a cargar todo el paisaje. Ahora el lienzo se crea con el nivel elegido en Ajustes; la automática cambia en vivo solo lo que se dibuja (sombras, distancia y niebla, público, árboles inventados, alcance del suelo fino y de la ortofoto: `livePreset`, con test) y lo que se construye se queda (vértices del terreno, foto, celdas del suelo fino, edificios y árboles de OSM, fachadas). `WorldLive` pone las sombras y el plano lejano de la cámara.
  - **Bloque 4 («Muy baja»)**: no hace falta por ahora. Los picos de trabajo ya caben en un fotograma, y la calidad automática baja resolución, sombras y alcance. Si el usuario sigue notando tirones con el contador de fps, se retoma.
