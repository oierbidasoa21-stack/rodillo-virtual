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
