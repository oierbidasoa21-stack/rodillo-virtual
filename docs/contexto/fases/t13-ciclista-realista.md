# T13 — Ciclista realista

Issue #65 (milestone «Tareas sueltas»). Pregunta del usuario del 2026-11-27: los niveles de paisaje real mejoran el entorno, no el ciclista, que sigue siendo el «muñequito» de la Fase 7 (cilindros, esferas y cajas en `src/ui/world/WorldRider.tsx`). Va después de «Datos en Supabase» en el orden de ejecución. Se adelanta a la Fase 12 porque esta espera la decisión del usuario sobre la clave de Google (en el EEE no hay Photorealistic 3D Tiles), y no depende de ella. Detalle en `pendientes/PENDIENTES.md` (T13).

## Qué hará

Un ciclista y una bici que se parezcan a los de verdad vistos desde la cámara de persecución, a 1 metro de la pantalla:

- **Bici** de carretera _endurance_ con tubos de sección y grosor reales, manillar de carretera con manetas, bielas con pedales, plato, piñones y cadena, frenos y cubiertas de 700×32. El radio de la rueda sale de la circunferencia por defecto de la app (2155 mm, unos 0,343 m), no de un número aparte.
- **Ciclista** con el cuerpo formado por volúmenes suaves en vez de cilindros: torso inclinado, brazos con codo y manos en las manetas, piernas con muslo, gemelo, tobillo y zapatilla, y cabeza con casco y gafas. El maillot y el culotte llevan una textura propia generada en un canvas, con franjas y colores sin marcas.
- **Movimiento** a partir de los datos que ya llegan, sin inventar ninguno:
  - pedaleo con la cadencia medida, o la cadencia natural de ahora (80 rpm) si no hay sensor, igual que hoy;
  - tobillo que acompaña la pedalada;
  - un ligero balanceo de cadera y hombros con cada pedalada;
  - el torso que se inclina hacia delante en llano y se yergue un poco en subida, según la pendiente de la ruta;
  - la inclinación en las curvas que ya existe.
- **El fantasma** usa el mismo modelo, con su color translúcido.
- **El público** sigue igual; ver «Fuera de alcance».

## Decisión previa: modelo propio generado en código, no un glTF descargado

El issue habla de «modelo glTF con esqueleto, propio o con licencia libre (CC0 o CC-BY)». Lo obligatorio es la licencia; glTF era el camino supuesto. Se elige un **modelo propio generado en código** (geometrías de Three.js: tubos, tornos y cápsulas, fusionadas por material), por estos motivos:

- **Licencia segura.** No hay un ciclista sobre bici en CC0 que encaje: los personajes CC0 con esqueleto, como los de Quaternius o Kenney, son genéricos y no van montados en una bici. Los de Sketchfab con CC-BY obligan a abrir una cuenta para bajarlos, y su procedencia es difícil de verificar (muchos son copias). Y el modelo no puede parecerse a los de Zwift: uno propio lo garantiza.
- **Encaja con lo que ya funciona.** Las piernas ya se resuelven con cinemática inversa: un pedal real, la ley de los cosenos para la rodilla y el pie sobre el pedal. Un glTF con esqueleto obligaría a reajustar su animación a nuestra bici y a nuestras medidas, y el pie acabaría resbalando sobre el pedal.
- **Ligero y con tests.** No hay archivo binario en el repo ni nada que descargar, el modelo funciona sin conexión desde el primer momento y la geometría (medidas de la bici, puntos del cuerpo, ángulos de la pedalada) se puede probar en `domain/` con casos calculados a mano.
- **Rendimiento controlado.** Al fusionar las piezas por material quedan pocas llamadas de dibujo. Hoy son unas 45 mallas sueltas por ciclista (las 16 de los radios incluidas).

Se anota en `DECISIONES.md` con el PR del paso 1. Si algún día aparece un modelo CC0 que encaje, se puede cambiar sin tocar la lógica de movimiento, porque los puntos del cuerpo salen de `domain/`.

## Diseño

- **`src/domain/world/rider.ts`** (puro, con tests): medidas de la bici (ruedas, eje de pedalier, sillín, manillar) y del cuerpo, todas en metros y con nombres con unidades. Calcula la pose en cada instante: ángulo de biela → pedal → tobillo → rodilla → cadera, codos y manos, inclinación del torso según la pendiente. La función `knee` de hoy se mueve aquí, con sus tests. La pose sale de entradas simples (ángulo de biela, pendiente y velocidad), sin Three.js.
- **`src/ui/world/rider/`**: la construcción de la bici y del cuerpo en geometrías fusionadas por material (piezas rígidas) y las partes móviles (ruedas, bielas y segmentos de pierna y brazo). `WorldRider.tsx` se queda con el movimiento, la cámara y el fantasma, como ahora.
- **Calidad gráfica** (Ajustes, Fase 15a): en «Baja», menos segmentos por tubo y sin radios finos; en «Media» y «Alta», el modelo completo. Se añade un campo al preset con su test.
- **Sin cambios de datos**: ni Dexie ni ajustes nuevos. Elegir los colores del maillot y de la bici queda como posible mejora; no entra aquí para no ampliar el alcance.

## Plan

Un PR por paso, cada uno desde `main` y sin encadenar (`refs #65`, y el último `closes #65`):

| Orden | Qué                                                                                                                                                                                                                                                   |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `domain/world/rider.ts` con tests: medidas, pose de la pedalada con tobillo, brazos y torso según la pendiente; `knee` movida aquí. El ciclista actual pasa a usar estos puntos sin cambiar su aspecto. Decisión del modelo propio en `DECISIONES.md` |
| 2     | Bici detallada: cuadro con tubos de sección real, horquilla, manillar de carretera con manetas, bielas, pedales, plato, piñones, cadena, frenos y cubiertas de 700×32, fusionada por material; preset de calidad para el detalle                      |
| 3     | Ciclista detallado: cuerpo con volúmenes suaves, manos en las manetas, zapatillas, casco y gafas, y textura propia del maillot; tobillo, balanceo y torso en marcha. El fantasma, con el mismo modelo                                                 |
| 4     | Cierre: fps y llamadas de dibujo en Chrome headless en las tres calidades (antes y después), capturas del manual (vista 3D y Demo 3D) con `t11-capturas-manual.mjs`, contexto, `ROADMAP` y prueba contra GitHub Pages                                 |

Las capturas del manual que salen con el ciclista se rehacen en el PR donde cambia su aspecto (pasos 2 y 3), con sensores simulados y el atleta de ejemplo.

## Criterios

- Lint, tests y build en verde en cada PR. `domain/world/rider.ts` con casos calculados a mano:
  - el pie siempre sobre el pedal;
  - la longitud del muslo y de la tibia constante en toda la vuelta;
  - la rodilla delante de la línea cadera–pedal;
  - el radio de la rueda a partir de 2155 mm.
- **Rendimiento:** en Chrome headless a 1280×900, la Demo 3D no baja de los fps de antes en ninguna calidad (margen de un 5 %). Las llamadas de dibujo del ciclista bajan respecto a hoy.
- **La app nunca inventa datos:** sin cadencia, el pedaleo es el natural de ahora y el HUD sigue sin mostrar cadencia.
- Sin parecido con ningún juego comercial: colores y formas propias, sin logos ni marcas (tampoco Van Rysel).
- Manual y capturas al día; script de prueba en `pruebas/scripts/t13-ciclista.mjs` (fps, llamadas de dibujo, capturas de cerca en llano, subida y curva).
- Comprobado contra GitHub Pages tras el último PR.

## Fuera de alcance

- **Público con modelos mejores**: la nota de T13 lo deja para «al terminar». Si el ciclista queda bien, se apunta como tarea aparte con el mismo enfoque (volúmenes suaves y textura propia).
- **Ponerse de pie en las subidas** u otras animaciones que la app no puede saber por los sensores: necesitaría inventar cuándo ocurre.
- **Colores elegibles** del maillot y de la bici: posible mejora pequeña después.

## Hecho

Cerrada el 2026-11-29. Plan en #142 y un PR por paso, todos desde `main` y fusionados con _squash_ por el coordinador:

| Paso | PR   | Qué                                                                                                                                                                                                                                |
| ---- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | #144 | `domain/world/rider.ts`: cinemática inversa de dos huesos (rodilla y codo), tobillo que sigue la pedalada, balanceo, torso según la pendiente con las manos arriba del manillar en subida, radio de rueda desde los 2155 mm        |
| 2    | #145 | Bici de carretera detallada (cuadro, horquilla, manillar con manetas, transmisión, discos, ruedas de 700×32), fusionada por material; `riderSegments` en la calidad gráfica                                                        |
| 3    | #146 | Ciclista con piezas suaves, pelvis sobre el sillín, casco con rejillas, gafas curvas, guantes, zapatillas y equipo propio dibujado en canvas (sin marcas); el fantasma con el mismo modelo. Tras la revisión: sillín 5 cm más bajo |

**Cómo se comprobó:**

- Lint, tests (527 al final) y build en cada PR. Casos a mano: radio = 2,155 / 2π = 0,34298 m; rodilla de un ejemplo de 1,2 m con huesos de 1 m → 0,6 m a lo largo y 0,8 m hacia fuera. En toda la vuelta, el pie sobre el pedal y muslo y tibia de longitud constante; geometría de la bici (dirección a ~72°, distancia entre ejes de 1,02 m, vainas de 0,44 m); la cubierta toca el suelo a la altura del buje.
- Revisión visual del componente real `WorldRider` en una página temporal de Vite (no se sube), desde varios ángulos, en llano y en subida, en calidad baja y alta, y el fantasma. Captura de cerca en `pruebas/capturas/t13-ciclista-tres-cuartos.png`.
- **Rendimiento frente a `main` de antes de T13** (misma máquina, Chrome headless con render por software, dos rondas cada una, `pruebas/scripts/t13-ciclista.mjs`): Demo 3D a 2,7 → 2,6 fps en Alta, 3,25 → 3,4 en Media y 7,25 → 7,85 en Baja, dentro del margen del 5 %. **Llamadas de dibujo por ciclista: 46 → 34** (por pasada; la de sombras igual). Los triángulos suben de ~3.200 a 8.600 (Baja), 13.700 (Media) y 24.300 (Alta), poco frente al resto de la escena.
- **Contra GitHub Pages** (2026-11-29, tras el Deploy de #146): `t13-ciclista.mjs` (2,7 / 3,3 / 7,6 fps, sin errores), la Demo 3D de cerca con el ciclista nuevo y `fase14-csp.mjs` (sin violaciones, _service worker_ activo).

**Desviaciones y lo que falta:**

- Modelo generado en código en lugar de un glTF (decisión en `DECISIONES.md`).
- Las capturas del manual no cambian: desde la cámara de persecución, en headless, el ciclista sale pequeño y lejos. La captura de cerca está en `pruebas/capturas/`.
- Falta ver la fluidez real en el Chrome del usuario, con su GPU.
