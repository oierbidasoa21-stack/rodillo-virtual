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
- **Los triángulos** son menos que en el mundo inventado, y el recorte por bloques del punto 2 (en la rama `perf/t26-frame-work`) los baja allí.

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
