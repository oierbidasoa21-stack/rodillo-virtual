# Fase 12 — Paisaje real · nivel 3 con datos públicos de España y Francia (T21)

Issue #30 (reescrita el 2026-12-03). Sustituye a las Photorealistic 3D Tiles de Google, que Google no da en el EEE (decisión del 2026-12-03 en `DECISIONES.md`). Sobre los niveles 1 y 2, cada tramo de la ruta usa los datos públicos de su país: España (IGN, Catastro y catastros forales) y Francia (IGN, Géoplateforme). Fuera de los dos, el paisaje sigue como hasta ahora: AWS, EOX y OSM.

Este documento recoge la **comprobación de servicios** (2026-12-04) y el **plan**. No hay código todavía.

## Comprobación de servicios (2026-12-04)

Cómo se comprobó:

- **Desde el contenedor**, con `curl` y una cabecera `Origin` como la de GitHub Pages: respuesta, tamaño y cabeceras CORS.
- **Desde Chrome headless**: una página en blanco servida en `localhost` lee con `fetch` una muestra de cada servicio. **Los 8 servicios se leen desde otro origen**, y el proxy del contenedor no cortó ninguno.
- **Licencias y límites**, leídos en las páginas oficiales.
- **Lugares de prueba**: Irún, Bera, Urrugne y Hendaya, como coordenadas sueltas, más Madrid para el Catastro. No se usó ninguna ruta del usuario.

### España

| Fuente                                    | Servicio                                                                                                                                              | Formato y teselado                                                                                                                                                                                                                                         | CORS   | Muestra                                                                                                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ortofoto PNOA** (IGN)                   | WMTS `https://www.ign.es/wmts/pnoa-ma`, capa `OI.OrthoimageCoverage`                                                                                  | JPEG 256 px, `GoogleMapsCompatible` (mismo esquema que la Fase 10). Responde hasta z20                                                                                                                                                                     | `*`    | z18: **13 KB** de media por tesela (15 teselas entre Irún y Bera)                                                                                                                   |
| **MDT 5 m** (IGN)                         | WCS 2.0.1 `https://servicios.idee.es/wcs-inspire/mdt`, cobertura `Elevacion4258_5` (también `_25`, `_200`…)                                           | Recorte por latitud y longitud (`SUBSET=Lat(…)&SUBSET=Long(…)`). `GEOTIFFINT16`: GeoTIFF **sin comprimir**, metros enteros, 266 × 200 px para unos 0,97 km² (unos 5 m). También `application/asc`, que llega en `multipart/related`                        | `*`    | **~110 KB por km²**                                                                                                                                                                 |
| **Edificios del Catastro** (DGC, INSPIRE) | WFS `https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx`, consulta directa con `typenames=bu:Building` o `bu:BuildingPart` y `bbox` en EPSG:25830         | Solo GML 3.2. El número de plantas va en `BuildingPart` (`numberOfFloorsAboveGround`)                                                                                                                                                                      | `*`    | Madrid centro, 300 × 300 m: `Building` 0,7 MB en 19 s; `BuildingPart` **2,6 MB en 10 s**. Sin cabecera `User-Agent` de navegador el servidor responde 400; el navegador ya la manda |
| **Edificios de Navarra** (IDENA / RRTN)   | WFS `https://inspire.navarra.es/services/BU/wfs`, `BU:Building`                                                                                       | **GeoJSON** (`outputFormat=application/json`), EPSG:25830. Lleva `heightAboveGround` (m), `numberOfFloorsAboveGround`, `currentUse` y año                                                                                                                  | `*`    | Bera, 0,5 km²: **249 edificios, 41 KB, 1 s**                                                                                                                                        |
| **Edificios de Gipuzkoa** (DFG, b5m)      | WFS `https://b5m.gipuzkoa.eus/inspire/wfs/gipuzkoa_wfs_bu`, `bu-ext2d:Building`                                                                       | Solo GML 3.2, EPSG:25830. **`heightAboveGround` viene a 0**; `numberOfFloorsAboveGround` sí (569 de 678)                                                                                                                                                   | `*`    | Irún centro, 0,5 km²: **678 edificios, 1,55 MB comprimido (6,8 MB GML), 16 s**                                                                                                      |
| **Edificios de Bizkaia** (DFB)            | ArcGIS REST `https://geo.bizkaia.eus/arcgisserverinspire/rest/services/Catastro/Buildings/MapServer/2/query` (también WFS en `…/MapServer/WFSServer`) | **GeoJSON** (`f=geojson`) en longitud y latitud, 1.000 por página (`exceededTransferLimit` avisa de que hay más). Lleva `numberOfFloorsAboveGround` y uso con los códigos INSPIRE numéricos (`1`, `4_3`…); la altura (`hag_value1`) viene vacía            | origen | Centro de Bilbao, tesela z15: **618 edificios, 95 KB, 1,3 s** (comprobado en el paso 4)                                                                                             |
| **Edificios de Araba** (DFA)              | WFS GeoServer `https://geo.araba.eus/geoserver/INSPIRE_BU/wfs`, `INSPIRE_BU:BU.Building`                                                              | **GeoJSON** (`outputFormat=application/json`) aunque las capacidades solo anuncien GML, EPSG:25830. Lleva `heightAboveGround`, `numberOfFloorsAboveGround` y `currentUse`. Con el User-Agent «Mozilla/5.0» a secas no responde; con el de un navegador, sí | origen | Centro de Vitoria-Gasteiz, tesela z15: **1.551 edificios, 2,4 MB, 4,4 s** (comprobado en el paso 4)                                                                                 |

**Hallazgo importante: el Catastro estatal no cubre Navarra ni el País Vasco.** En Irún (Gipuzkoa) y en Bera (Navarra) responde «No records founded». Esos territorios tienen catastro foral propio, y por eso se añaden los WFS de Navarra y Gipuzkoa, y en el paso 4 los de **Bizkaia y Araba** (comprobados el 2026-12-04; «origen» en la columna de CORS: devuelven el origen de la página en vez de `*`, que también vale).

### Francia (Géoplateforme, `data.geopf.fr`)

| Fuente                     | Servicio                                                                                                        | Formato y teselado                                                                                                                                                      | CORS | Muestra                                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------- |
| **Ortofoto** (BD ORTHO)    | WMTS `https://data.geopf.fr/wmts`, capa `ORTHOIMAGERY.ORTHOPHOTOS`, `TILEMATRIXSET=PM`                          | JPEG 256 px, Pseudo-Mercator (equivalente a `GoogleMapsCompatible`), hasta z19                                                                                          | `*`  | z18: **13 KB** de media (15 teselas entre Hendaya y Urrugne)                                                     |
| **Relieve** (RGE ALTI)     | WMTS, capa `ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES`, `TILEMATRIXSET=WGS84G_6_14`, `FORMAT=image/x-bil;bits=32` | **No es Mercator**: rejilla geográfica (EPSG:4326). En el nivel 14, una tesela mide 0,011° × 0,011° (unos 0,9 × 1,2 km); 256 × 256 float32 (unos 4,8 × 3,5 m por píxel) | `*`  | **229 KB** por tesela con `deflate` (262 KB sin comprimir). Valores coherentes: −1 a 47 m en la costa de Urrugne |
| **Edificios** (BD TOPO v3) | WFS `https://data.geopf.fr/wfs/ows`, `BDTOPO_V3:batiment`                                                       | **GeoJSON**. Recuadro en `CRS:84` (longitud, latitud); con `EPSG:4326` y latitud primero devuelve 0. Lleva `hauteur` (m), `nombre_d_etages`, `usage_1` y `nature`       | `*`  | Hendaya centro, 0,5 km²: **982 edificios (941 con altura), 112 KB, 1 s**                                         |
| Altimetría puntual         | REST `https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json`                                     | JSON, hasta 5.000 puntos por petición                                                                                                                                   | `*`  | No hace falta si se usan las teselas BIL                                                                         |

### Licencias, atribución y límites

| Fuente                      | Licencia                                                                                                                                                                                                                                                                                                                                                           | Atribución exacta                                                                             | Límites                                                                                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| IGN España (PNOA, MDT)      | «compatible con CC-BY 4.0» ([aviso legal del IGN](https://www.ign.es/web/ign/portal/info-aviso-legal))                                                                                                                                                                                                                                                             | «© Instituto Geográfico Nacional de España»                                                   | Ninguno publicado. Se pedirá con poca concurrencia, como en la Fase 10                                                                                                         |
| Catastro (DGC)              | [Licencia INSPIRE de la DGC (2016)](https://www.catastro.hacienda.gob.es/webinspire/documentos/Licencia.pdf): acceso «para uso propio del usuario titular de la licencia» o para productos de valor añadido transformados; **«no se autoriza la difusión, distribución o comercialización de la información original»**; no puede llamarse «cartografía catastral» | No fija texto; se citará «Dirección General del Catastro»                                     | «Se podrá suspender el servicio a cualquier usuario … cuando se detecte que su intensidad, frecuencia … vayan en detrimento» del resto                                         |
| Navarra (SITNA)             | CC BY 4.0 ([aviso legal](https://geoportal.navarra.es/es/aviso-legal))                                                                                                                                                                                                                                                                                             | «Fuente de los datos: SITNA – Gobierno de Navarra», con la fecha de actualización             | Ninguno publicado                                                                                                                                                              |
| Gipuzkoa (b5m)              | CC BY 4.0 ([lege-informazioa](https://b5m.gipuzkoa.eus/web5000/eu/lege-informazioa))                                                                                                                                                                                                                                                                               | Autoría con enlace a `https://b5m.gipuzkoa.eus` (texto de ejemplo: «b5m Gipuzkoa»)            | Ninguno publicado                                                                                                                                                              |
| Bizkaia (DFB)               | CC BY ([datos.gob.es](https://datos.gob.es/es/catalogo/e0dat0002-download-service-wfs-buildings-of-bizkaia-spain): CC BY 4.0 el servicio, CC BY 3.0 el conjunto de datos)                                                                                                                                                                                          | No fija texto; se citará «Diputación Foral de Bizkaia»                                        | Ninguno publicado                                                                                                                                                              |
| Araba (DFA)                 | CC BY 4.0 ([datos.gob.es](https://datos.gob.es/es/catalogo/e0dat0002-servicio-wfs-de-descarga-de-edificios-de-araba-alava-inspire))                                                                                                                                                                                                                                | No fija texto; se citará «Diputación Foral de Álava»                                          | Ninguno publicado                                                                                                                                                              |
| IGN Francia (Géoplateforme) | Licence Ouverte Etalab 2.0 por defecto ([CGU](https://cartes.gouv.fr/cgu/))                                                                                                                                                                                                                                                                                        | La fuente («IGN», como mínimo el nombre del concedente) y la fecha de la última actualización | WMTS: «Non soumis à limite d'usage». **WFS: 30 peticiones por segundo y por IP**; altimetría: 5 por segundo. Al pasarse, error 429 y bloqueo de 5 s (`retry-after`). Sin clave |

Notas:

- **Lo descargado vive solo en el navegador del usuario**, como en las fases 10 y 11. Así se cumple la licencia del Catastro: uso propio, sin redistribuir. **Nada de estos datos va al repo**: los tests usan respuestas inventadas.
- **La CSP** abrirá `connect-src` a `https://www.ign.es`, `https://servicios.idee.es`, `https://ovc.catastro.meh.es`, `https://inspire.navarra.es`, `https://b5m.gipuzkoa.eus`, `https://geo.bizkaia.eus`, `https://geo.araba.eus` y `https://data.geopf.fr`.
- **El aviso de privacidad** listará estos servicios: sabrán qué zona se descarga, nunca la ruta.

### Tamaño estimado por 40 km de ruta

Supuestos:

- ortofoto a z18 en una franja de ±250 m de la carretera y a z16 hasta ±1,5 km;
- relieve fino hasta ±1 km; más allá, el relieve de la Fase 10 (hasta 25 km);
- edificios hasta ±300 m.

| Parte                                             | España                                                                                                                    | Francia                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Ortofoto z18 (±250 m, unas 1.800 teselas × 13 KB) | ~23 MB                                                                                                                    | ~23 MB                                                           |
| Ortofoto z16 (±1,5 km, unas 600 teselas)          | ~11 MB                                                                                                                    | ~11 MB                                                           |
| Relieve fino (±1 km, unos 80 km²)                 | ~9 MB (GeoTIFF Int16)                                                                                                     | ~17 MB transferidos; ~10 MB guardados como enteros en decímetros |
| Edificios (±300 m, unos 24 km²)                   | Navarra y resto de España en zona rural: 1–3 MB. **Gipuzkoa o una ciudad grande con el Catastro: 10–30 MB y lento** (GML) | 1–3 MB                                                           |
| **Total**                                         | **~45–75 MB**                                                                                                             | **~45–55 MB**                                                    |

Es más que el nivel 1, pero va por ruta, una vez, y queda sin conexión. La franja de z18 se podrá ajustar con la calidad gráfica.

## Diseño

### Por país y por región

- **`domain/geo/regions`** (con tests; hecho en el paso 1): **qué servicios consultar** para una zona. Las regiones son **España**, **Francia**, **el área del Catastro estatal** (España sin Navarra ni el País Vasco), **Navarra**, **Gipuzkoa**, **Bizkaia** y **Araba**.
- **Contornos de Natural Earth** (dominio público), generados por `tools/build-regions.py` en `domain/geo/regionData.ts` (28 KB):
  - son **gruesos y con margen**: los países unos 5 km, los territorios forales 2 km y el área del Catastro 3 km;
  - **la frontera de Natural Earth se desvía hasta ~2 km en el Bidasoa** (deja Irún en Francia), así que no sirve para la raya exacta.
- **La raya exacta la deciden los datos, no el contorno** (cambio en el paso 1):
  - **ortofoto**: la Géoplateforme devuelve blanco puro fuera de Francia, así que manda la francesa donde no es blanca y PNOA en el resto. PNOA sobre Francia es una imagen borrosa de baja resolución, no blanco: no puede marcar el límite;
  - **relieve** (comprobado en el paso 3a): el MDT español llega varios km dentro de Francia con detalle (hasta ~1,69° O frente a Urrugne) y coincide allí con el francés; fuera de su cobertura y en el mar da 0. El francés sobre España es solo un relleno suave (en Irún difiere hasta 25 m). Así que **manda el español donde tiene dato, y el francés solo donde el español no tiene** (ver «Relieve fino», abajo);
  - **edificios**: cada servicio solo devuelve los de su territorio (Catastro estatal: «No records» en Navarra y Gipuzkoa).
- **Fuera de España y Francia** (o Andorra, Portugal…), el nivel 3 no se aplica a ese tramo.

### En la frontera

En una ruta que cruza de España a Francia:

- **Ortofoto**: las teselas donde el contorno con margen da los dos países se piden a las dos fuentes y se componen píxel a píxel (la francesa donde no es blanca). El resto, solo con la de su país.
- **Relieve**: el español donde tiene dato, también en el lado francés que cubre, y el francés más allá. No hace falta mezclarlos junto a la raya: el cambio de uno a otro no cae en la raya, sino en el borde de la cobertura española, ya dentro de Francia, donde los dos coinciden.
- **Edificios**: cada uno con su fuente; los servicios no se solapan, porque cada uno solo tiene su territorio. **Los de OSM se apartan donde hay datos oficiales**, para no duplicar con el nivel 2.
- **La atribución** muestra las fuentes de los tramos descargados.

### Formatos

- **GeoTIFF Int16 del IGN**: un lector mínimo propio en `domain/` para TIFF sin comprimir (cabecera, tiras e `int16`), con tests. Sin dependencias.
- **BIL del IGN francés**: `Float32Array` directa, sobre una rejilla geográfica distinta de la de Mercator.
- **Los dos relieves** se pasan al mismo mosaico de alturas que ya usa la Fase 10, para que el terreno no cambie.

### Relieve fino (paso 3a, comprobado el 2026-12-04)

- **MDT español**: WCS por caja (la tesela Mercator más dos píxeles), `GEOTIFFINT16` sin comprimir, en tiras, **metros enteros con signo**, rejilla de 0,000045° (unos 5 m). Sin etiqueta de «sin dato»: **0 m es a la vez el mar, la falta de cobertura y alturas reales** (marismas y orillas a 0 o −1 m en Irún). Por eso un 0 cuenta como «sin dato» solo si forma parte de una zona amplia a 0 m (al menos 7 × 7 píxeles, unos 35 m), con su borde; un 0 suelto es una altura. El formato ASCII (`application/asc`) da decimales pero tampoco marca «sin dato», y pesa más.
- **RGE ALTI francés**: teselas BIL float32 de 256 × 256 en la rejilla geográfica WGS84G nivel 14 (360° / 32 768 = 0,010986° de lado). «Sin dato» = −21 474 840. Sobre España, relleno suave.
- **La regla**, en `domain/geo/fineRelief.ts`: el español donde tiene dato (interpolando solo entre píxeles con dato, para que la costa o el borde de la cobertura no hundan la tierra); donde no tiene, el francés si pasa de 1,5 m (tierra fuera de la cobertura española) y si no, 0 (el mar); NaN donde ninguno tiene dato, y ahí se queda el relieve de la Fase 10.
- **Resultado**: zoom 15 (unos 3,5 m por píxel a 43°) hasta 1 km de la carretera, en el mismo mosaico de alturas que la Fase 10. Una tesela española pesa unos 95 KB; una francesa, unos 220 KB comprimida, y cada una sirve a varias teselas Mercator.
- **Pendiente para 3b**: los metros enteros del MDT dejan escalones de 1 m en lo llano; se verá en 3D si conviene suavizarlos.
- **GML de los catastros**: un lector de lo justo (planta, plantas, altura y uso) con `DOMParser` en el navegador, y la lógica de extracción pura en `domain/`.
- **GeoJSON de Navarra y de la BD TOPO**: directo.
- **Proyecciones**: EPSG:25830 (UTM 30N) a longitud y latitud en `domain/geo`, con un caso calculado a mano.

### Altura de los edificios

En este orden:

1. la altura medida (`hauteur` en Francia, `heightAboveGround` en Navarra, si no es 0);
2. plantas × 3 m (Gipuzkoa, Catastro);
3. la estimación de la Fase 11.

El **color y la fachada según el uso** (residencial, industrial, agrícola, religioso…) es la mejora apuntada en la Fase 11 y entra aquí.

## Plan

Un PR por paso, cada uno desde `main` y sin encadenar (`refs #30`, y el último `closes #30`). **Cerrada el 2026-12-09.**

| Orden | Qué                                                                                                                                                                                                                                                                                                                                |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `domain/geo/regions` con el polígono simplificado y su fuente, y la elección de fuente por tesela y por punto. Proyección EPSG:25830. Tests                                                                                                                                                                                        |
| 2a    | Ortofoto, sin cambios visibles: `domain/geo/ortho.ts` (franjas z18 a ±250 m y z16 a ±1,5 km siguiendo la carretera, bloques de 4 × 4 teselas, tamaño estimado, composición en la frontera píxel a píxel), URL y atribución de PNOA y la Géoplateforme, CSP con `www.ign.es` y `data.geopf.fr`. Tests                               |
| 2b    | Ortofoto visible: descarga con el paisaje (en la caché de teselas de la Fase 10), bloques dibujados sobre el terreno solo cerca del ciclista y soltados al alejarse, atribución en la vista 3D, prueba real desde aquí                                                                                                             |
| 3a    | Relieve fino, sin cambios visibles: lector de GeoTIFF Int16, BIL float32, plan de teselas z15 a ±1 km, unión de los dos modelos, URL y atribución, CSP con `servicios.idee.es`. Tests y prueba con datos reales desde aquí                                                                                                         |
| 3b    | Relieve fino en los datos: descarga con el paisaje, mosaico fino en las alturas del terreno cercano, de los objetos y del desfase del GPX, y relieve de la Fase 10 fuera de la franja, sin escalón en su borde (se funde en los últimos 300 m)                                                                                     |
| 3c    | Relieve fino a la vista: malla fina por bloques cerca del ciclista (como la ortofoto), con la ortofoto encima, y decidir si se suavizan los escalones de 1 m del MDT                                                                                                                                                               |
| 4a    | Edificios, sin cambios visibles: lectores de los seis servicios (GML del Catastro y Gipuzkoa; GeoJSON de Navarra, Bizkaia, Araba y la BD TOPO) que dan edificios como los de OSM, plan de peticiones por tesela z15 a ±300 m, URL, páginas, atribución y CSP. Tests con respuestas inventadas y prueba con datos reales desde aquí |
| 4b    | Edificios visibles: descarga con el paisaje, guardados en el navegador, sin duplicados entre servicios ni con los de OSM, y su atribución                                                                                                                                                                                          |
| 5     | Colores y fachadas según el uso (texturas propias en canvas), con el preset de calidad                                                                                                                                                                                                                                             |
| 6     | Interfaz: «Descargar paisaje real» dice qué niveles hay en cada tramo y el tamaño estimado; aviso de privacidad con los servicios; manual y capturas con rutas inventadas, una de ellas cruzando la frontera                                                                                                                       |
| 7     | Cierre: prueba contra GitHub Pages; el coordinador prueba con la ruta real del usuario, que nunca va al repo                                                                                                                                                                                                                       |

### Hecho

- **1** (#155): regiones y EPSG:25830.
- **2a** (#156): plan de la ortofoto, unión en la frontera, fuentes y CSP.
- **2b** (#157): la ortofoto se baja con el paisaje y se ve en 3D cerca del ciclista. Prueba real desde aquí con una ruta inventada de unos 3 km por la orilla del Bidasoa, de Irún hacia Hendaya (`pruebas/scripts/fase12-ortofoto.mjs`): aviso con cinco servicios y unos 12,7 MB, descarga en unos 20 s, 341 teselas de cada servicio, atribución con PNOA y BD ORTHO, caché vacía tras borrar, sin errores. Vista desde arriba (cámara alzada solo para la prueba): rotonda y campo de fútbol de Irún nítidos. A ras de suelo, el navegador sin GPU de la nube no tiene filtrado anisótropo y la foto se ve más borrosa que en Chrome con tarjeta gráfica.
- **3a**: lectores del GeoTIFF y del BIL, plan, unión y fuentes. Prueba con datos reales: tres teselas z15 (Behobia, Irún y Urrugne) compuestas con el código de la app, sin NaN y sin picos (una primera versión ponía el relleno francés, de hasta 25 m, en las marismas de Irún, que el MDT da a 0 m: de ahí la regla de la zona amplia).
- **3b**: el relieve fino se baja con el paisaje y se usa en las alturas. Prueba desde aquí con la ruta inventada del Bidasoa (`pruebas/scripts/fase12-relieve.mjs`):
  - aviso con cinco servicios y unos 21,2 MB;
  - 22 recortes del MDT y 28 teselas del RGE ALTI en la caché;
  - atribución con MDT05 y RGE ALTI, caché vacía tras borrar, sin errores.
  - **Tiempo hasta ver el paisaje en 3D: 6 s.** La primera versión tardaba 47 s porque leía los archivos uno tras otro y cada lectura esperaba un fotograma del 3D; ahora se leen todos a la vez. Componer una tesela cuesta unos 17 ms.
  - A la vista cambia poco: la rejilla del terreno cercano tiene celdas de 15 a 85 m según la ruta, y el detalle de 3,5 m se verá con la malla fina del 3c.
- **3c**: malla fina por bloques cerca del ciclista. Cada bloque es una tesela z16 (unos 450 m, la misma huella que un bloque de ortofoto z18) con 32, 48 o 64 celdas por lado según la calidad (unos 14, 9 y 7 m), hasta 400, 600 o 900 m del ciclista.
  - El terreno cercano y la ortofoto sobre él no se dibujan bajo los bloques (una máscara en su shader). Los bloques llevan la foto de nivel 1 y la ortofoto encima, compartiendo sus texturas.
  - Donde un bloque no tiene vecino fino, su borde se funde con el terreno cercano en 4 celdas; cuentan también los vecinos en diagonal, para que dos bloques den las mismas alturas en su borde común.
  - Edificios, árboles y agua se apoyan en la malla fina donde puede dibujarse.
  - Prueba desde aquí con dos rutas inventadas, la del Bidasoa y una por las colinas de Biriatou con alturas del RGE ALTI (esta no va al repo). Sin huecos ni grietas en las vistas desde arriba (cámara alzada solo para la prueba).
  - En alta, con 1,2 km de alcance, salían 34 bloques y unos 390.000 triángulos más: en el navegador sin GPU de la nube los fotogramas bajaban de 2,6 a 1,1 por segundo. Por eso el alcance quedó en 400, 600 y 900 m. En una tarjeta gráfica 400.000 triángulos son pocos, pero el detalle de 7 m solo se aprecia de cerca.
  - **Los escalones de 1 m del MDT** no se ven en estas pruebas; no se suavizan. Se mirará con la ruta real del usuario en el cierre.
- **4a**: lectores, plan, URL y CSP de los edificios oficiales.
  - **Bizkaia y Araba comprobados**: Bizkaia por ArcGIS REST en GeoJSON (solo plantas; la altura viene vacía), Araba por GeoServer en GeoJSON (altura y plantas). Sus licencias son CC BY.
  - Prueba con datos reales, una tesela z15 de cada uno: Irún (Gipuzkoa) 293 edificios, 0,6 MB, 5 s; Bera (Navarra) 289, 47 KB, 1 s; Bilbao (Bizkaia) 618, 95 KB, 1,3 s; Vitoria (Araba) 1.551, 2,4 MB, 4,4 s; Hendaya (BD TOPO) 364, 43 KB, 0,9 s; **centro de Madrid (Catastro) 8.446 partes, 21 MB, 70 s**. Leer cualquiera cuesta menos de 150 ms.
  - El Catastro es lento en una ciudad grande porque da cada parte del edificio (con sus plantas). Se mantiene así: con el edificio entero no habría alturas. El aviso de la descarga lo dirá en el 4b.
  - Gipuzkoa ya da altura (estimada) además de plantas; en el estudio de servicios venía a 0.
  - Con el User-Agent «Mozilla/5.0» a secas, Araba no responde (el de un navegador sí).
- **4b**: los edificios oficiales se bajan con el paisaje, se guardan en el navegador (Dexie v10, tabla `buildings`) y se dibujan con los de OSM sin duplicados. Prueba desde aquí con la ruta inventada del Bidasoa (`pruebas/scripts/fase12-edificios.mjs`):
  - aviso con seis servicios y los edificios oficiales nombrados;
  - **5.613 edificios** del Catastro de Gipuzkoa y la BD TOPO;
  - en 3D en 6,6 s, con su atribución;
  - al borrar, la tabla de edificios queda vacía, sin errores.
  - Overpass no responde desde la nube, como ya se sabía: los edificios oficiales se dibujan igual, sin OSM.
  - En una ciudad grande la descarga avisa, y un trozo de más de 12 MB o de más de 90 s se salta: ahí quedan los de OSM.
- **5**: colores y fachadas según el uso. Cada edificio toma de su uso (oficial o de OSM) un color de pared, uno de tejado y un dibujo de fachada: ventanas por planta, chapa o liso. Las texturas son propias, dibujadas en canvas en grises y teñidas con el color del edificio, de 128 px en calidad media y 256 px en alta; en baja, sin texturas. Las ventanas van una cada 3,5 m y por planta, y la planta mide la altura entre el número de plantas cuando las dos son datos. Comprobado en 3D con la ruta inventada del Bidasoa (`pruebas/capturas/fase12-fachadas-3d.png`).
- **6**: la interfaz de la descarga dice **qué tendrá cada tramo** por kilómetros (España, Francia, los dos junto a la frontera o ninguno), con los mismos contornos que la descarga. El aviso de privacidad con los servicios ya se fue completando del 2b al 4b. Manual con tres capturas nuevas hechas con rutas inventadas (`pruebas/scripts/fase12-capturas-manual.mjs`):
  - el aviso de una ruta de 29 km que cruza de cerca de Hernani a cerca de Donibane Lohizune (España, frontera y Francia), unos 95,7 MB;
  - la tarjeta y la vista 3D de una ruta de 1,3 km por el paseo de Hendaya, sin el estadio, con 2.526 edificios oficiales.
- **7 (cierre, 2026-12-09)**: comprobada contra GitHub Pages tras el Deploy de #165, con rutas inventadas: `fase12-edificios.mjs` (descarga en 45 s, 5.613 edificios oficiales, en 3D en 4,4 s, tabla vacía tras borrar), `fase12-relieve.mjs` (relieve fino en 4,5 s) y `fase14-csp.mjs` (sin violaciones de la CSP, service worker activo). Sin errores. **Queda la prueba del coordinador con el GPX real del usuario**, que no va al repo.

## Criterios

- Lint, tests y build en verde en cada PR. Lectores y proyecciones con casos calculados a mano.
- **Ningún dato descargado ni ninguna ruta del usuario en el repo**: los tests usan respuestas inventadas.
- La CSP solo abre los orígenes de la lista, y `fase14-csp.mjs` sin violaciones.
- En una ruta inventada que cruza la frontera, cada lado con su fuente, sin escalones visibles en el relieve ni huecos en la ortofoto.
- Fuera de España y Francia, el paisaje es el de los niveles 1 y 2, como ahora.
- Se respetan los límites: el WFS francés por debajo de 30 peticiones por segundo, y poca concurrencia con los servidores españoles.
- La atribución de cada fuente se ve en la vista 3D y en el manual.

## Pendiente o por confirmar

- **Licencia completa del IGN** (el PDF de condiciones): se leyó el aviso legal, que da la atribución y dice que es compatible con CC BY 4.0, pero no el PDF.
- **El relieve francés HIGHRES sobre España** da valores, pero es un relleno suave (comprobado en 3a): en España se usa siempre el MDT del IGN.
