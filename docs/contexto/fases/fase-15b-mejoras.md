# Fase 15b — Mejoras aceptadas (después del paisaje real)

Issues #61 y #62 (etiqueta `fase-15b`). Empieza el 2026-11-29 mientras el usuario decide si crea la clave de Google de la Fase 12; si la crea, la 12 va después de esta.

## #61 · Exportar FIT junto al TCX

**Qué pide el issue:** botón «Descargar FIT» junto al TCX, generado en el navegador con el FIT SDK oficial de Garmin y con los mismos datos. Cuando exista, el FIT pasa a ser el archivo que se descarga al guardar (Strava, opción b). El usuario lo quiere para su entrenador.

**Lo que dice la licencia del SDK** (`@garmin/fitsdk` 21.222.0, revisada el 2026-11-29): da una licencia de uso para los «fines internos» del licenciatario y para «usar el protocolo FIT en cualquier software». Al mismo tiempo prohíbe «distribuir, publicar o poner a disposición de terceros» la tecnología licenciada (sección 2.c) y la trata como información confidencial (sección 4). La app es pública: el código del SDK iría dentro del JavaScript que sirve GitHub Pages a cualquiera.

**Opciones:**

| Opción              | Qué es                                                                                                                                                                                                                                                                                                      | Pros                                                                                          | Contras                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **A (recomendada)** | Codificador FIT propio y mínimo en `domain/` (cabecera, definiciones, mensajes `file_id`, `event`, `record`, `lap`, `session` y `activity`, y CRC), según el protocolo FIT. El SDK oficial solo como **dependencia de desarrollo** para los tests: decodifica nuestros archivos y comprueba que son válidos | No se publica código de Garmin; el archivo se valida con el decodificador oficial; unos 10 KB | Hay que escribir y mantener el codificador (unas 300 líneas)                     |
| B                   | El SDK oficial en la app, cargado solo al descargar el FIT                                                                                                                                                                                                                                                  | Es lo que dice el issue; menos código propio                                                  | Publica el SDK en Pages, lo que choca con 2.c; añade 200–300 KB (carga diferida) |
| C                   | Una librería libre de terceros que escriba FIT                                                                                                                                                                                                                                                              | Sin código propio                                                                             | Más dependencias y la misma duda de fondo sobre la conformidad con el protocolo  |

**Propuesta: A.** Cumple lo que pide el usuario (un FIT válido, comprobado con el SDK oficial) sin publicar el SDK. La decisión es del coordinador, porque cambia lo que dice el issue; mientras tanto se avanza con lo que no depende de ella (#62).

**Datos del FIT (los mismos que el TCX):**

- un `record` por segundo con hora, pulso, cadencia, velocidad, distancia, altitud, posición (salvo en las rutas de ejemplo inventadas) y potencia;
- `lap` y `session` con los totales y las kcal;
- la potencia estimada se marca en el nombre de la sesión o en un campo de desarrollador, como en las notas del TCX;
- las sesiones simuladas no se ofrecen para Strava, igual que ahora.

**Interfaz:** «Descargar FIT» junto a «Exportar TCX» en el detalle del historial, y el FIT pasa a ser la descarga al guardar (el TCX sigue disponible). Manual y capturas al día.

## #62 · Zonas desde un test y sugerencias (T20)

**Regla de oro:** la app **nunca cambia las zonas sola**. Propone, explica el porqué con los datos y el usuario acepta o descarta.

**De dónde salen las sugerencias** (T20 de `PENDIENTES.md`):

1. **Test guiado de umbral de 30′**, como sesión de la biblioteca: calentamiento, 30′ a tope sostenible y vuelta a la calma. El umbral es el **pulso medio de los últimos 20′** del bloque de test. Solo cuenta si hay pulso medido (nunca de bloques ni de simulados).
2. **Historial:** el mejor pulso medio sostenido durante 20′ en sesiones con pulso medido. Si supera al umbral configurado, es una pista.
3. **Sensaciones:** al terminar cada sesión, una escala de esfuerzo de 1 a 10 (RPE) opcional. Si en sesiones o bloques de Z2 el esfuerzo es alto (≥ 7) de forma repetida, la app sugiere revisar las zonas.

**Cómo se calculan las zonas nuevas sin inventar porcentajes:** se **escalan las zonas actuales del usuario** (las de su entrenador) por la razón entre el umbral nuevo y el actual, que es el límite inferior de Z4. Después se redondean a pulsaciones en 10″. Así se conserva la forma de sus zonas y solo se mueve el umbral. Ejemplo a mano para el test: si Z4 empieza en 26 y el test da 27,5, cada límite se multiplica por 27,5 / 26 ≈ 1,058.

**Datos:**

- `SessionSummary.rpe?: number` (1–10), opcional. Igual que `hrCap` en la 15a, es un campo opcional nuevo sin cambio de índices: las entradas antiguas no lo tienen y no hay que reescribir nada, así que **no sube la versión de Dexie**.
- La copia de seguridad lo exporta tal cual y, al importar, lo valida (entero de 1 a 10 o nada).
- Las sugerencias no se guardan: se calculan del historial cada vez. Solo se guarda qué sugerencia descartó el usuario, para no repetirla (en los ajustes).

**Interfaz:**

- resumen al terminar: «¿Cómo de duro ha sido?» con 1–10, opcional;
- en Ajustes → Zonas, una tarjeta «Sugerencia» con las zonas actuales y las propuestas lado a lado, el porqué (test del día X: media de 20′ = N ppm; o «en 4 de tus 5 últimas sesiones de Z2 marcaste esfuerzo 8») y los botones «Aplicar» y «Descartar»;
- el test de umbral en la biblioteca, con su explicación.

## Plan (2026-11-29)

Un PR cada vez, **desde `main` actualizado y sin encadenar**. #62 va primero porque no depende de la decisión sobre el FIT:

| Orden | Issue   | Qué                                                                                                                                                                              | Depende de |
| ----- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1     | #62 (a) | Sensaciones 1–10 al terminar: `rpe` en el resumen, copia de seguridad, historial. Manual                                                                                         | —          |
| 2     | #62 (b) | `domain/zones/suggest.ts`: umbral del test (media de los últimos 20′), mejor 20′ del historial, pista por esfuerzo en Z2, escalado de zonas y redondeo. Con tests y casos a mano | —          |
| 3     | #62 (c) | Test de umbral de 30′ en la biblioteca, tarjeta de sugerencia en Ajustes (aplicar y descartar). Manual y capturas. Cierra #62                                                    | 1, 2       |
| 4     | #61     | FIT según la opción que decida el coordinador; botón, descarga al guardar, manual. Cierra #61                                                                                    | decisión   |
| 5     | —       | Cierre de fase: contexto, ROADMAP                                                                                                                                                | 1–4        |

## Criterios

- Lint, tests y build en verde en cada PR; la lógica en `src/domain/` con tests y al menos un caso calculado a mano (media de 20′ y escalado de zonas; CRC y tamaño de un FIT conocido).
- La app nunca inventa datos: sin pulso medido no hay umbral ni sugerencia; las zonas solo cambian si el usuario pulsa «Aplicar».
- FIT: cada archivo generado en los tests se decodifica con el SDK oficial sin errores, y los valores (número de registros, pulso, potencia, distancia, kcal) coinciden con los del TCX de la misma sesión.
- Comprobado en el navegador con sensores simulados y el atleta de ejemplo (nunca los datos reales de `config/athlete.local.json`).
- Manual y capturas al día en cada PR que cambie lo que se ve.
- Contexto en el **PR de cierre de fase**.

## Hecho

Cerrada el 2026-11-29. Plan en #127 y un PR por paso, todos desde `main` y fusionados con _squash_ por el coordinador:

| Issue   | PR   | Qué                                                                                                                                                                                                                                                                                  |
| ------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| #62 (a) | #129 | «¿Cómo de duro ha sido?» 1–10 al terminar y en el detalle; `rpe` opcional sin subir Dexie; copia de seguridad que lo valida                                                                                                                                                          |
| #61     | #130 | FIT con un **codificador propio** en `domain/fit/` (decisión del coordinador por la licencia del SDK de Garmin, 2.c y 4); FIT por defecto al guardar, TCX a petición; el SDK solo como dependencia de desarrollo para validar en los tests, y un test impide importarlo desde la app |
| #62 (b) | #131 | `domain/zones/suggest.ts`: umbral del test, mejor 20′ del historial, zonas escaladas, pista por esfuerzo y orden de las fuentes                                                                                                                                                      |
| #62 (c) | #132 | Test de umbral 30′ en la biblioteca y tarjeta «Sugerencia de zonas» en Ajustes con «Aplicar» y «Descartar»; se recuerda la sugerencia ya resuelta                                                                                                                                    |

**Cómo se comprobó:**

- Lint, tests (475 al final) y build en cada PR; casos a mano: CRC «123456789» = 0xBB3D, cabecera FIT byte a byte, 10′ a 150 + 20′ a 165 → 27,5 en 10″, escalado de las zonas de ejemplo.
- Cada FIT de los tests se decodifica con el SDK oficial (integridad correcta) y sus totales coinciden con los del TCX.
- **Contra GitHub Pages** (2026-11-29, tras el Deploy de #132): `fase15b-esfuerzo.mjs` (marca 7, persiste, se quita), `fase15b-fit.mjs` (el `.fit` descargado decodifica, 180 registros = 180 _trackpoints_, mismo tiempo y kcal), `fase15b-zonas.mjs` (test inventado → propuesta → «Aplicar» cambia la tabla y la tarjeta no vuelve; pista por esfuerzo → «Descartar» → no vuelve) y `fase14-csp.mjs` (sin violaciones), sin errores.

**Desviaciones:**

- #61 no usa el FIT SDK de Garmin como decía el issue (texto del issue actualizado con el motivo).
- Falta que el usuario haga un **test de umbral con su banda real** para ver una sugerencia con sus datos (las pruebas usan sesiones inventadas).
