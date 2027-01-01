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
- La CPU por fotograma es baja. El trabajo está en la gráfica, así que hay que dibujar menos, no calcular menos.
