# Fase 11 — Paisaje real · nivel 2 (OpenStreetMap)

Segundo nivel del paisaje real (Fase 10: relieve y satélite). Sobre ese relieve se ponen los objetos que OpenStreetMap conoce de la zona: edificios, bosques, agua y las carreteras de alrededor. Issues #27, #28 y #29 en el milestone «Fase 11». El nivel 3 (Google 3D, #30) es la Fase 12.

## Fuente: Overpass API

- **Servicio:** `https://overpass-api.de/api/interpreter`, la instancia principal de Overpass, sin clave. Devuelve JSON con la geometría (`out geom`) y permite CORS (`Access-Control-Allow-Origin: *`).
- **Comprobado el 2026-11-28 desde el contenedor:** `overpass.private.coffee` contestó con `Access-Control-Allow-Origin: *` (con un 504 por carga, el CORS va igual en los errores); `overpass-api.de` cortó la conexión desde el proxy del contenedor. La comprobación que vale es la del navegador: el PR de #27 la repite en Chrome headless y contra GitHub Pages. Si `overpass-api.de` no responde con CORS, se usa otra instancia pública con CORS y se cambia el origen en la CSP; queda anotado.
- **Licencia:** ODbL. Atribución «© colaboradores de OpenStreetMap» con enlace a `openstreetmap.org/copyright`, en la vista 3D y en el manual.
- **Uso responsable** (mismo criterio que con BRouter, T14): **una sola consulta por descarga de paisaje**, solo al pulsar el botón, sin reintentos en bucle ni descargas en segundo plano; `timeout` y `maxsize` en la consulta para no cargar el servidor. Lo descargado se guarda y no se vuelve a pedir.

## Diseño

### Qué se pide (una consulta)

La consulta va por un **pasillo alrededor de la ruta**, no por su rectángulo: en una ruta larga o en diagonal el rectángulo trae ciudades enteras que no se ven. Se usa el filtro `around` de Overpass con la ruta simplificada (≤ 100 puntos) y radios distintos según lo que se ve de lejos:

| Qué                     | Etiquetas OSM                                                        | Radio                     |
| ----------------------- | -------------------------------------------------------------------- | ------------------------- |
| Edificios               | `building=*` (ways y multipolígonos)                                 | 600 m                     |
| Carreteras de alrededor | `highway=*` de motorway a track/path                                 | 1 km                      |
| Bosques                 | `natural=wood`, `landuse=forest` (ways y multipolígonos)             | 2 km                      |
| Árboles sueltos         | `natural=tree` (nodos)                                               | 600 m                     |
| Agua                    | `natural=water`, `waterway=riverbank`, `waterway=river/stream/canal` | 4 km (la rejilla cercana) |

Los radios grandes son los de la rejilla cercana de la Fase 10 (4 km); más allá, el horizonte sigue siendo solo relieve y foto.

### Código

- `src/domain/osm/` (puro, con tests):
  - `query.ts`: construye la consulta Overpass QL (ruta simplificada, radios, `[out:json][timeout:60][maxsize:…]`).
  - `parse.ts`: JSON de Overpass → objetos propios (`OsmBuilding`, `OsmArea` de bosque o agua, `OsmLine` de carretera o río, `OsmTree`), con multipolígonos (anillos exteriores e interiores) y descartando lo que no tiene geometría.
  - `buildingHeight.ts`: `height` si está; si no, `building:levels` × 3 m (+ tejado); si no hay nada, una altura por tipo (casa, nave, iglesia…) **marcada como aproximada**. Es la «altura aproximada» del ROADMAP: el edificio existe, solo su altura se estima.
  - `trees.ts`: reparto de árboles **solo dentro de los bosques de OSM**, con una semilla fija por bosque (siempre los mismos), densidad según la calidad y sin árboles en la carretera ni dentro de edificios o agua. La posición de cada árbol del bosque es aproximada; los `natural=tree` van en su sitio exacto.
- `src/osm/`: la petición (`fetch` con `AbortController`, una vez, sin reintento) y su guardado.
- `src/ui/world/`: edificios extruidos sobre el relieve real (base a la cota más baja de su planta), bosques con los árboles de siempre instanciados, agua plana a la cota de su orilla (triangulación con `ShapeUtils` de Three.js, sin dependencias nuevas) y carreteras de alrededor como cintas sobre el relieve, sin repetir la de la ruta.

### Datos y privacidad

- **Dónde se guarda:** tabla nueva `osm` en Dexie (**v8**, clave `routeId`, con su migración y test desde una base v7) con los objetos ya procesados, no el JSON crudo. No va en la copia de seguridad, igual que las teselas: se puede volver a bajar.
- **Cuándo se pide:** dentro del mismo «Descargar paisaje real» de la Fase 10, como un paso más (teselas + OSM). En rutas que ya tienen paisaje, «Completar» baja lo que falte, también OSM. «Borrar paisaje» borra también lo de OSM.
- **Aviso de privacidad:** se amplía el que ya hay: Overpass sabrá el pasillo de la ruta (la consulta lleva la ruta simplificada), no el GPX ni quién eres.
- **Nunca se inventa:** sin datos de OSM, o si la consulta falla, el paisaje es el de la Fase 10 (relieve y foto, sin objetos). Una zona sin bosques en OSM no tiene árboles, aunque la foto los muestre. Si un objeto de OSM cae fuera del relieve descargado, no se dibuja.

### Rendimiento

La calidad del 3D (Fase 15a) fija los límites: número máximo de edificios, de árboles y radio de dibujo. Edificios fusionados en una sola geometría por zona y árboles con `InstancedMesh`. Se mide el tiempo de construcción en una zona con pueblo y bosque, igual que en la Fase 10.

## Plan (2026-11-28)

Un PR por issue, **cada uno desde `main` actualizado y sin encadenar**:

| Orden | Issue | Qué                                                                                                                                                                           | Depende de |
| ----- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1     | #27   | `domain/osm` (consulta y parseo), `src/osm` (petición), Dexie v8 `osm`, paso OSM en la descarga de paisaje con su aviso y atribución ODbL. **Abre la CSP** a Overpass. Manual | —          |
| 2     | #28   | Edificios en 3D: altura por etiquetas o aproximada, extruidos sobre el relieve, límites por calidad. Manual y captura                                                         | #27        |
| 3     | #29   | Árboles solo en bosques de OSM (y `natural=tree`), agua y carreteras de alrededor sobre el relieve. Manual y captura                                                          | #27        |
| 4     | —     | Cierre de fase: contexto, ROADMAP y prueba contra GitHub Pages                                                                                                                | #27–#29    |

### CSP

Se añade **un solo origen** a `connect-src`: `https://overpass-api.de` (o la instancia que se elija en #27). Cambia `docker/security-headers.conf` (fuente única), `src/tiles/csp.test.ts` (que pasa a comprobar también el origen de Overpass), `SECURITY.md` y `docs/despliegue`. `img-src` sigue cerrado. `fase14-csp.mjs` vuelve a comprobar que no hay violaciones.

### Criterios

- Lint, tests y build en verde en cada PR. Casos a mano: consulta generada para una ruta de tres puntos, multipolígono con un hueco, altura por `building:levels`, punto dentro y fuera de un polígono, número de árboles de un bosque cuadrado con densidad conocida.
- Pruebas en Chrome headless (`pruebas/scripts/fase11-*.mjs`) con rutas GPX **inventadas**. Si Overpass no responde desde el contenedor, la respuesta se sustituye en la prueba por un JSON **inventado** (edificios, bosque y lago ficticios) con la forma real de Overpass, y la prueba con el servicio real se hace contra GitHub Pages en el cierre.
- Manual y capturas al día en cada PR que cambia lo que se ve (#27 aviso y atribución, #28 edificios, #29 árboles y agua).
- Contexto en el **PR de cierre de fase**.

## Hecho

Cerrada el 2026-11-29. Plan en #121 y un PR por issue, todos desde `main` y fusionados con _squash_ por el coordinador:

| Issue | PR   | Qué                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #27   | #123 | `domain/osm` (consulta por pasillo `around` con la ruta simplificada a 100 puntos, parseo con multipolígonos; una respuesta con `remark` de error es error, no datos), `src/osm/overpass.ts` (un POST, sin reintentos), Dexie v8 (`osm` y resumen en `landscapes`), paso OSM en «Descargar paisaje real» con aviso y crédito ODbL, «Completar» si falta OSM. CSP abierta solo a `https://overpass-api.de` |
| #28   | #124 | Edificios en 3D: altura por `height`, plantas × 3 m o típica de su tipo (aproximada); planta extruida desde el suelo más bajo, tejado plano con patios (`earcut`); fuera los que no tienen relieve debajo o pisan la carretera; tope por calidad. Crédito de OSM con enlace en la vista 3D                                                                                                                |
| #29   | #125 | Árboles solo en los bosques de OSM (y los sueltos del mapa), lagos planos y ríos anchos siguiendo la pendiente, carreteras y ríos como franjas; sin túneles ni puentes. Todo apoyado en la malla dibujada (`gridHeight`), también los edificios                                                                                                                                                           |

**Cómo se comprobó:**

- Lint, tests (448 al final) y build en cada PR; casos a mano en `domain/osm`, `buildings`, `osmNature` y `gridHeight`.
- Chrome headless con rutas GPX inventadas y respuestas de Overpass **inventadas** (desde el contenedor Overpass no responde: el proxy corta la conexión): `fase11-osm.mjs`, `fase11-edificios.mjs` y `fase11-naturaleza.mjs`.
- **Contra GitHub Pages** (2026-11-29, tras el Deploy de #125):
  - `fase11-osm.mjs`: 1 consulta, resumen guardado, borrado en cascada (0 filas en `osm`) y, con Overpass ocupado (429), relieve y foto guardados y «Completar» con 1 consulta más; sin violaciones de CSP.
  - `fase11-edificios.mjs`: 38 edificios, sin errores.
  - `fase11-naturaleza.mjs`: bosques, lago, pista, carretera y arroyo, sin errores.
  - `fase14-csp.mjs`: sin violaciones ni errores.
  - `fase11-osm.mjs` con `REAL_OVERPASS=1`: Overpass real no responde desde el contenedor; la app guarda relieve y foto, dice «Sin datos de OpenStreetMap todavía» y ofrece «Completar», como debe.
- Rendimiento (Node): malla de 10 000 edificios en 65 ms; árboles de un bosque de 8 km² en 25–40 ms.

**Desviaciones:**

- La consulta real a Overpass no se ha podido probar desde aquí. **Falta una prueba en el Chrome del usuario** con una ruta GPX suya: descargar el paisaje y ver que la tarjeta dice qué hay de OpenStreetMap y que en 3D salen edificios y bosques.
- Durante #29 se vio que apoyar los objetos en el modelo de relieve los enterraba bajo la ladera entre vértices de la malla; se cambió a la altura de la malla dibujada (`gridHeight`), también para los edificios de #28.

## Mejoras futuras (fuera de esta fase)

- **Edificios con más variedad** (pedido por el coordinador el 2026-11-29, tras #124): ahora salen como bloques gris claro casi iguales. Variar el color o el tono por tipo (casa, nave, iglesia…) y añadir algo de textura de fachada y de tejado. Sin inventar datos: si OSM da `building:colour`, `roof:colour` o `roof:material`, usarlos; si no, un tono por tipo que se note que es genérico.
