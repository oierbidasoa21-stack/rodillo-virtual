# Estructura del proyecto

Qué hay en cada carpeta y para qué sirve cada archivo. Las rutas son relativas a la raíz del repositorio.

**Cómo se reparte el código.** La lógica que calcula cosas (zonas, métricas, física, rutas, mundo 3D) está en `src/domain/`. Es pura: no sabe nada de React ni del navegador y se prueba en Node. Alrededor están los sensores (`src/sensors/`), las teselas del paisaje real (`src/tiles/`), la grabación (`src/recording/`), el almacenamiento (`src/storage/`), el estado (`src/store/`) y la interfaz (`src/ui/`).

**Tests.** Cada `nombre.test.ts` está junto al archivo que prueba (por ejemplo, `fitness.test.ts` junto a `fitness.ts`). No se listan uno a uno.

## Raíz

| Archivo                                                       | Para qué sirve                                                                                                              |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `README.md`                                                   | Qué es la app, cómo se usa y cómo se arranca.                                                                               |
| `CLAUDE.md`                                                   | Reglas del proyecto para Claude Code (stack, arquitectura, convenciones, forma de trabajar).                                |
| `package.json` / `package-lock.json`                          | Dependencias y scripts (`dev`, `build`, `test`, `lint`). El lock fija las versiones exactas.                                |
| `index.html`                                                  | Página de entrada que carga `src/main.tsx`.                                                                                 |
| `vite.config.ts`                                              | Configuración de Vite: ruta base (`/rodillo-virtual/` en GitHub Pages, `/` en Docker), PWA y tests.                         |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`    | TypeScript en modo estricto: para la app y para los archivos de configuración que corren en Node.                           |
| `eslint.config.js`                                            | Reglas de ESLint, incluidas las de React Hooks.                                                                             |
| `.prettierrc.json`, `.prettierignore`                         | Formato del código con Prettier y qué archivos no se formatean.                                                             |
| `.nvmrc`                                                      | Versión de Node (24) que usan CI y Docker.                                                                                  |
| `.gitignore`, `.gitattributes`                                | Qué no se sube a git (dependencias, builds, datos personales, capturas de prueba) y finales de línea.                       |
| `Dockerfile`                                                  | Imagen Docker: compila la app con Node y la sirve con nginx sin root; imágenes fijadas por digest.                          |
| `compose.yaml`                                                | `docker compose up -d` → http://localhost:8080, endurecido (solo lectura, sin capacidades). Perfil `prod`: Caddy con HTTPS. |
| `.env.example`                                                | Plantilla del `.env` (ignorado) con el dominio del perfil `prod`.                                                           |
| `.dockerignore`                                               | Qué no entra en la imagen: dependencias, `data/`, `config/*.local.json` (datos personales), `.git`, `docs/`.                |
| `LICENSE`                                                     | Todos los derechos reservados: el código se puede ver, pero no reutilizar sin permiso.                                      |
| `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`                       | Cómo proponer cambios y normas de trato.                                                                                    |
| `SECURITY.md`, `SUPPORT.md`                                   | Cómo avisar de un fallo de seguridad en privado y dónde pedir ayuda.                                                        |
| `CHANGELOG.md`                                                | Cambios por versión; lo mantiene release-please.                                                                            |
| `commitlint.config.js`                                        | Reglas de Conventional Commits que CI comprueba en cada PR.                                                                 |
| `release-please-config.json`, `.release-please-manifest.json` | Configuración de release-please y última versión publicada.                                                                 |

## Carpetas de primer nivel

| Carpeta                  | Para qué sirve                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/`     | `ci.yml`: lint, tests, build e imagen Docker. `deploy.yml`: publica en GitHub Pages desde `main`. `commitlint.yml`, `codeql.yml`, `scorecard.yml`, `release-please.yml`, `labels.yml` y `milestones.yml`: Conventional Commits, análisis de seguridad, versiones, etiquetas y milestones. `supabase.yml`: migraciones y tests de RLS de Supabase, aparte y solo si cambia `supabase/`. |
| `.github/`               | Plantillas de issue y de PR, `CODEOWNERS`, `dependabot.yml`, `labels.json`, `milestones.json` e imagen para compartir el repo.                                                                                                                                                                                                                                                         |
| `config/`                | `athlete.example.json`: atleta de ejemplo (peso, bici, zonas de pulso). El tuyo va en `athlete.local.json`, que no se sube.                                                                                                                                                                                                                                                            |
| `tools/`                 | Scripts que se ejecutan a mano y no forman parte de la app: `build-regions.py` (contornos de regiones de la Fase 12, desde Natural Earth).                                                                                                                                                                                                                                             |
| `docker/`                | `nginx.conf` (caché, rutas a `index.html`, sin versión), `security-headers.conf` (CSP y cabeceras, también fuente de la `<meta>` de Pages) y `Caddyfile` (HTTPS del perfil `prod`).                                                                                                                                                                                                    |
| `supabase/`              | Datos en Supabase (#63): `config.jsonc` (base local para desarrollo y CI), `migrations/` (tablas sincronizadas con RLS y, desde T19, el mecanismo de las trampas en el esquema `private`, en SQL versionado) y `tests/database/` (tests pgTAP de las políticas y de las trampas). Sin claves: el proyecto real lo crea el usuario.                                                     |
| `e2e/`                   | Prueba de extremo a extremo con Playwright (T25): `flujo.spec.ts` importa una ruta, descarga su paisaje, la ve en la demo 3D, la rueda con sensores simulados y la busca en el historial; `fixtures.ts` contesta los servicios externos con datos inventados. Configuración en `playwright.config.ts`.                                                                                 |
| `public/icons/`          | Iconos de la app y de la PWA (192, 512, maskable, Apple y SVG).                                                                                                                                                                                                                                                                                                                        |
| `docs/`                  | Documentación (ver abajo).                                                                                                                                                                                                                                                                                                                                                             |
| `src/`                   | Código de la app (ver abajo).                                                                                                                                                                                                                                                                                                                                                          |
| `data/`                  | _(No se sube.)_ Tus exportaciones y archivos `.tcx`, `.fit` y `.gpx` personales.                                                                                                                                                                                                                                                                                                       |
| `node_modules/`, `dist/` | _(No se suben.)_ Dependencias instaladas y build de producción.                                                                                                                                                                                                                                                                                                                        |

## `docs/`

| Ruta                                | Para qué sirve                                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `ROADMAP.md`                        | Fases del proyecto con sus tareas marcadas.                                                                   |
| `ESTRUCTURA.md`                     | Este documento.                                                                                               |
| `MANUAL.md`                         | Manual de uso de toda la app, para personas, con capturas.                                                    |
| `manual/`                           | Capturas del manual (PNG a 1280×900, con sensores simulados y el atleta de ejemplo).                          |
| `despliegue/README.md`              | Cómo se publica la app (Pages, Docker, `prod`), cada pieza de seguridad, cómo actualizar y cómo volver atrás. |
| `agente-entrenador.md`              | Cómo conectar la app con tu agente entrenador (informe hacia el agente y plan semanal de vuelta).             |
| `reference/rodillo-pulso-v1.html`   | La versión 1 en un solo HTML: referencia funcional de la Fase 1.                                              |
| `contexto/README.md`                | Cómo se organiza el contexto entre conversaciones y qué se actualiza tras cada tarea.                         |
| `contexto/estado/ESTADO.md`         | Dónde está el proyecto ahora mismo.                                                                           |
| `contexto/fases/`                   | El plan de cada fase y de cada tanda de mejoras, escrito antes de empezarla.                                  |
| `contexto/decisiones/DECISIONES.md` | Decisiones técnicas y de producto, con su motivo.                                                             |
| `contexto/arquitectura/`            | Mapa de módulos y cómo encajan.                                                                               |
| `contexto/pruebas/PRUEBAS.md`       | Qué se comprobó en cada fase y cómo.                                                                          |
| `contexto/pruebas/scripts/`         | Scripts de prueba en navegador headless (demo 3D, forma, fantasma, voz, plan…).                               |
| `contexto/pendientes/PENDIENTES.md` | Lo que falta o está a medias.                                                                                 |
| `contexto/registro/CAMBIOS.md`      | Registro de commits por fase.                                                                                 |
| `contexto/sesiones/`                | Resumen de cada sesión de trabajo.                                                                            |

## `src/`

| Archivo    | Para qué sirve                                           |
| ---------- | -------------------------------------------------------- |
| `main.tsx` | Arranque: carga las fuentes y los estilos y monta React. |

### `src/domain/` — lógica pura, con tests

**`zones/`** · zonas de pulso y de potencia

| Archivo            | Para qué sirve                                                                                                                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `zones.ts`         | Zonas Z1–Z6 contadas en 10″: buscar una zona, clasificar un valor, dentro/encima/debajo, validar; nombres antiguos (L1…VO2).                                                                                                        |
| `legacy.ts`        | Renombra L1…VO2 a Z1…Z6 en cualquier dato guardado (migración de la base, copias, archivo de atleta).                                                                                                                               |
| `heartRate.ts`     | Pasar de la cuenta en 10″ a ppm y al revés.                                                                                                                                                                                         |
| `powerZones.ts`    | Zonas de potencia a partir del FTP.                                                                                                                                                                                                 |
| `athleteConfig.ts` | Esquema y validación de `config/athlete.*.json` (peso, bici, zonas).                                                                                                                                                                |
| `suggest.ts`       | Sugerencias de zonas (Fase 15b): umbral del test (media de los últimos 20′) o de una sesión de test con saltos, mejor 20′ del historial, pista por esfuerzo en sesiones suaves y zonas escaladas al umbral nuevo. Nunca las aplica. |

**`workout/`** · sesiones estructuradas

| Archivo       | Para qué sirve                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| `types.ts`    | Modelo de sesión: bloques (calentamiento, serie, recuperación…), objetivos (zona, % FTP, vatios), repeticiones.  |
| `expand.ts`   | Despliega las repeticiones en una lista de pasos y calcula la duración total.                                    |
| `player.ts`   | Reproductor como máquina de estados: avance por segundos, aviso a 10 s, cuenta atrás, saltar, alargar, terminar. |
| `targets.ts`  | Vatios objetivo de un bloque y banda de ±5 % alrededor.                                                          |
| `edit.ts`     | Operaciones del editor: añadir, mover, duplicar y borrar bloques y repeticiones.                                 |
| `validate.ts` | Comprueba que una sesión es válida antes de guardarla.                                                           |
| `migrate.ts`  | Convierte sesiones guardadas con el modelo antiguo (antes de la Fase 4).                                         |
| `library.ts`  | Sesiones de ejemplo que trae la app.                                                                             |
| `ramp.ts`     | Test de rampa: escalones de vatios y FTP estimado al terminar.                                                   |
| `zwo.ts`      | Importar y exportar sesiones en formato `.zwo`.                                                                  |

**`metrics/`** · métricas de cada sesión y de la forma

| Archivo         | Para qué sirve                                                                                |
| --------------- | --------------------------------------------------------------------------------------------- |
| `rpe.ts`        | Esfuerzo percibido de 1 a 10 tras la sesión (Fase 15b): validación y su nombre («Muy duro»…). |
| `summary.ts`    | Resumen de una sesión terminada (duración, carga, kcal, pulso, potencia, ruta).               |
| `hrTime.ts`     | Tiempo en cada zona a partir del pulso medido.                                                |
| `timeInZone.ts` | Tiempo por zona planificado y realizado según los bloques.                                    |
| `load.ts`       | Carga por pulso: minutos en zona × peso de la zona.                                           |
| `power.ts`      | NP, IF, TSS, kJ, potencia media y máxima.                                                     |
| `kcal.ts`       | kcal estimadas (por MET y zona, o a partir de kJ).                                            |
| `fitness.ts`    | Condición (42 días), fatiga (7 días) y frescura, y totales por semana.                        |

**`physics/`**

| Archivo           | Para qué sirve                                                                       |
| ----------------- | ------------------------------------------------------------------------------------ |
| `virtualSpeed.ts` | Velocidad virtual a partir de potencia, peso y pendiente (aire, rodadura, gravedad). |

**`trainer/`**

| Archivo     | Para qué sirve                                                                                |
| ----------- | --------------------------------------------------------------------------------------------- |
| `curves.ts` | Curvas velocidad → potencia de rodillos «tontos», cada una con su fuente, y la personalizada. |

**`route/`** · rutas

| Archivo       | Para qué sirve                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `route.ts`    | Modelo de ruta: remuestreo, distancias, pendiente, desnivel.                                                                         |
| `gpx.ts`      | Leer archivos GPX.                                                                                                                   |
| `examples.ts` | Las tres rutas de ejemplo, inventadas (Embalse, Puerto, Rompepiernas).                                                               |
| `position.ts` | Dónde estás en la ruta a una distancia: coordenadas, altura y pendiente.                                                             |
| `ride.ts`     | Avance por la ruta en cada instante, por potencia (física) o por velocidad de rueda.                                                 |
| `climbs.ts`   | Detecta las subidas de una ruta (para los avisos de voz).                                                                            |
| `routing.ts`  | Crear una ruta en el mapa (T14): petición a BRouter, lectura de su respuesta y paso del recorrido a ruta, con la altura del relieve. |

**`world/`** · geometría del mundo 3D

| Archivo            | Para qué sirve                                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `path.ts`          | Proyecta la ruta a metros locales y la suaviza (spline cada metro); pose del ciclista (rumbo desde la tangente) y posición de la cámara.                                                                                                                                        |
| `road.ts`          | Mallas de carretera, arcenes, líneas central y laterales, y balizas.                                                                                                                                                                                                            |
| `terrain.ts`       | Suelo: ruido, colinas, altura junto a la carretera, rejilla del terreno, generador aleatorio con semilla.                                                                                                                                                                       |
| `scenery.ts`       | Árboles, matorrales y rocas a lo largo de la carretera, y anillo de montañas del horizonte.                                                                                                                                                                                     |
| `roadside.ts`      | Público (más en subidas, curvas, salida y llegada) y quitamiedos en las curvas cerradas.                                                                                                                                                                                        |
| `realTerrain.ts`   | Paisaje real (Fase 10): corrección de altura del GPX (mediana), suelo real fundido con la carretera y con el relieve fino (Fase 12), distancia a la ruta, rejilla cercana y horizonte lejano; altura de la malla dibujada, sobre la que se apoyan los objetos de OpenStreetMap. |
| `buildingStyle.ts` | Aspecto de un edificio según su uso (Fase 12): color de pared y tejado, dibujo de fachada y altura de planta.                                                                                                                                                                   |
| `buildings.ts`     | Edificios de OpenStreetMap en una malla (Fase 11): planta extruida desde el suelo real más bajo, paredes y tejado plano; fuera los que no tienen relieve debajo o pisan la carretera.                                                                                           |
| `osmNature.ts`     | Naturaleza y carreteras de OpenStreetMap (Fase 11): árboles solo dentro de los bosques (y los sueltos del mapa), agua plana o siguiendo la pendiente, carreteras y ríos como franjas sobre el terreno; sin túneles, puentes ni el tramo de la ruta.                             |
| `fineGround.ts`    | Suelo fino (Fase 12): bloques z16 con el relieve fino cerca del ciclista, su malla, el borde fundido con el terreno cercano y la altura en sus triángulos para los objetos.                                                                                                     |
| `orthoBlock.ts`    | Ortofoto del nivel 3 (Fase 12): bloque de 4 × 4 teselas sobre las mismas celdas del terreno real, un poco más alto, con su foto de 0 a 1; bloques cercanos al ciclista, el más cercano primero.                                                                                 |
| `autoQuality.ts`   | Calidad automática del 3D (T24): con los fps de cada segundo, baja o sube la resolución y el nivel, con histéresis.                                                                                                                                                             |
| `quality.ts`       | Niveles de calidad del 3D (baja, media y alta), también para el terreno real y su alcance.                                                                                                                                                                                      |

**`buildings/`** · edificios oficiales (Fase 12)

| Archivo       | Para qué sirve                                                                                                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `official.ts` | Qué servicio pedir en cada tramo (Catastro, Navarra, Gipuzkoa, Bizkaia, Araba o BD TOPO), por teselas z15 a ±300 m, sus URL, páginas y atribución. |
| `parse.ts`    | Leer sus respuestas (GML o GeoJSON) como edificios de OSM: planta, altura, plantas y uso.                                                          |
| `merge.ts`    | Juntar los oficiales con los de OSM sin duplicados.                                                                                                |

**`plan/`** · puente con el agente entrenador

| Archivo           | Para qué sirve                                                                      |
| ----------------- | ----------------------------------------------------------------------------------- |
| `plan.ts`         | Leer el plan semanal (`rodillo-virtual/plan@1`) con todos sus errores; días hechos. |
| `report.ts`       | Informe para el agente: zonas, forma y sesiones de las últimas 4 semanas.           |
| `instructions.ts` | Instrucciones para el agente (las que se descargan desde la app).                   |

**`geo/`** · paisaje real (Fase 10)

| Archivo         | Para qué sirve                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mercator.ts`   | Teselas Web Mercator: lon/lat ↔ tesela, teselas que cubren una zona, zona alrededor de una ruta.                                                                                     |
| `terrarium.ts`  | Leer la altura guardada en los colores de una tesela de relieve (Terrarium).                                                                                                         |
| `heights.ts`    | Mosaico de alturas con interpolación bilineal; sin dato donde falta una tesela, nunca una supuesta.                                                                                  |
| `localFrame.ts` | Metros locales del mundo 3D ↔ lon/lat (el mismo marco que la carretera).                                                                                                             |
| `landscape.ts`  | Qué teselas necesita el paisaje de una ruta (cerca y horizonte) y cuánto pesan.                                                                                                      |
| `mapView.ts`    | Vista del mapa de crear ruta: pantalla ↔ lon/lat, mover, acercar sobre el cursor, teselas visibles y encuadre.                                                                       |
| `imagery.ts`    | Mosaico de fotos de satélite: qué teselas, a cuántos píxeles caben en una textura y coordenadas de textura de cada punto del terreno.                                                |
| `utm.ts`        | ETRS89 / UTM (EPSG:25830, el de los catastros españoles) ↔ lon/lat, con las series de Krüger (Fase 12).                                                                              |
| `stretches.ts`  | Qué tendrá cada tramo de una ruta en el nivel 3 (España, Francia, los dos o ninguno), por kilómetros, para el aviso de la descarga.                                                  |
| `geotiff.ts`    | Lector mínimo de GeoTIFF (Fase 12): sin comprimir, en tiras, `int16` con signo y georreferencia en grados; valor interpolado en un punto.                                            |
| `fineRelief.ts` | Relieve fino del nivel 3 (Fase 12): teselas z15 a lo largo de la carretera, teselas BIL francesas que necesita cada una, lectura del BIL y unión de los modelos de España y Francia. |
| `ortho.ts`      | Ortofoto del nivel 3 (Fase 12): franjas de teselas a lo largo de la carretera, bloques, tamaño estimado y unión de las fotos de España y Francia en la frontera.                     |
| `regions.ts`    | Qué servicios del nivel 3 consultar para una zona: España, Francia, el Catastro estatal o los forales (Navarra, Gipuzkoa…) (Fase 12).                                                |
| `regionData.ts` | Contornos simplificados y con margen de esas regiones. Lo genera `tools/build-regions.py` desde Natural Earth; no se edita a mano.                                                   |

**`fit/`** · archivo FIT (Fase 15b)

| Archivo       | Para qué sirve                                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `crc.ts`      | CRC-16 del protocolo FIT (cabecera y archivo).                                                                                                       |
| `writer.ts`   | Escritor mínimo de FIT: mensajes de definición y de datos, cabecera de 14 bytes y CRC. Propio, no el SDK de Garmin (su licencia no deja publicarlo). |
| `activity.ts` | Archivo de actividad con los mismos datos que el TCX: un registro por segundo, vuelta, sesión y eventos.                                             |

**`sync/`** · sincronización con Supabase (Datos en Supabase)

| Archivo        | Para qué sirve                                                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reconcile.ts` | Qué tablas se sincronizan y, con los cambios locales pendientes y las filas bajadas, qué subir, qué escribir aquí y qué descartar (gana el cambio más reciente; los borrados viajan). |

**`osm/`** · paisaje real con OpenStreetMap (Fase 11)

| Archivo             | Para qué sirve                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`          | Objetos de OpenStreetMap que guarda la app (edificios, bosques, agua, carreteras, ríos y árboles) y solo las etiquetas que usa. |
| `query.ts`          | La consulta a Overpass: ruta simplificada (≤ 100 puntos), radio por tipo de objeto y geometría recortada a la zona del relieve. |
| `parse.ts`          | Leer la respuesta de Overpass; una consulta incompleta (sin tiempo o memoria) es un error, no datos.                            |
| `buildingHeight.ts` | Altura de un edificio por sus etiquetas (`height`, plantas × 3 m o típica de su tipo, marcada como aproximada).                 |
| `buildingHeight.ts` | Altura de un edificio por sus etiquetas: `height`, plantas × 3 m o la típica de su tipo (marcada como aproximada).              |
| `geometry.ts`       | Punto dentro de un polígono y unir los trozos de un multipolígono en anillos.                                                   |

**`ftms/`** · rodillo inteligente (Fase 8)

| Archivo   | Para qué sirve                                                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ftms.ts` | Protocolo FTMS (0x1826): leer Indoor Bike Data, las funciones del rodillo y su rango de potencia; escribir las órdenes del Control Point (control, ERG, simulación) y leer sus respuestas. |

**`gears/`** · cambios virtuales (Fase 8)

| Archivo           | Para qué sirve                                                                                                                                                              |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trainerOrder.ts` | Qué se pide al rodillo cada segundo: el ERG del bloque, la potencia de la marcha, la pendiente o soltarlo; y si ha cambiado.                                                |
| `gears.ts`        | Marchas virtuales para un rodillo de un solo piñón: la tabla de desarrollos, subir y bajar, y la potencia objetivo (ERG) que sale de la cadencia, la marcha y la pendiente. |

**En la raíz de `domain/`** · seguridad complementaria (T19)

| Archivo             | Para qué sirve                                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `importLimits.ts`   | Tamaño máximo de cada importación, comprobado antes de leer el archivo, con su mensaje.                                       |
| `backupReminder.ts` | Cuándo sale el recordatorio de copia: con sesiones, sin copia ni sincronización en 30 días y sin «Ahora no» en los últimos 7. |

### `src/tiles/` — descarga y caché de teselas (Fase 10)

| Archivo          | Para qué sirve                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sources.ts`     | Direcciones de los servidores de teselas (relieve, satélite, ortofoto y relieve fino de España y Francia y mapa de calles, los únicos que admite la CSP) y su atribución. |
| `download.ts`    | Descarga con pocas peticiones a la vez, progreso, cancelación y fallos sin inventar nada.                                                                                 |
| `cache.ts`       | Guardar, leer y borrar teselas en Cache Storage (`rodillo-virtual-tiles`), para usarlas sin conexión.                                                                     |
| `decode.ts`      | Pasar una tesela de relieve a alturas en el navegador.                                                                                                                    |
| `heights.ts`     | Leer de la caché las teselas de relieve de una ruta GPX ya descargadas, y componer su relieve fino (Fase 12); sin ninguna, la vista 3D es la de siempre.                  |
| `ortho.ts`       | Componer un bloque de ortofoto (Fase 12) desde la caché, con un borde transparente; en la frontera, la foto francesa y la española unidas píxel a píxel.                  |
| `imagery.ts`     | Componer las fotos de satélite guardadas de una ruta en una imagen; donde falta una tesela, color neutro.                                                                 |
| `landscape.ts`   | Descargar el paisaje de una ruta (relieve, foto y ortofoto) y borrar sus teselas sin tocar las que usa otra ruta.                                                         |
| `lineHeights.ts` | Alturas de un recorrido (ruta creada en el mapa) desde las teselas de relieve, que baja a la misma caché.                                                                 |
| `mapTiles.ts`    | Teselas del mapa de calles (capa OSM de EOX) en memoria, con pocas peticiones a la vez.                                                                                   |
| `csp.test.ts`    | Comprueba que `connect-src` de la CSP coincide con los servidores de teselas y el de rutas.                                                                               |

### `src/buildings/` — edificios oficiales (Fase 12)

| Archivo       | Para qué sirve                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `download.ts` | Pedir los edificios oficiales de una ruta, por trozos y páginas, con límite de tamaño y de tiempo; los trozos que fallan se cuentan. |

### `src/sensors/` — sensores (Web Bluetooth y simulados)

| Archivo                         | Para qué sirve                                                                                                       |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `types.ts`                      | Interfaz común de sensor y lecturas (con su origen: real o simulado).                                                |
| `sensorBase.ts`                 | Gestión de estado y suscriptores, compartida por todos los sensores.                                                 |
| `manager.ts`                    | Un sensor por tipo; copia su estado y sus lecturas a la store.                                                       |
| `freshness.ts`                  | Cuándo una lectura deja de valer (si tiene más de 5 s, no se muestra).                                               |
| `cscCalculator.ts`              | Velocidad y cadencia a partir de las vueltas de rueda y de biela.                                                    |
| `estimatedPower.ts`             | Potencia estimada con la curva del rodillo (siempre marcada como estimada).                                          |
| `liveRide.ts`                   | De dónde salen la potencia, la cadencia y la velocidad: el rodillo inteligente primero (medida), si no, la estimada. |
| `trainer/control.ts`            | Lo que la app puede pedir a un rodillo inteligente (ERG, simulación, soltar).                                        |
| `ble/bleSensor.ts`              | Base Bluetooth: conectar, suscribirse y reconectar.                                                                  |
| `ble/heartRateSensor.ts`        | Banda de pulso (servicio 0x180D).                                                                                    |
| `ble/cscSensor.ts`              | Sensor de velocidad y cadencia (servicio 0x1816).                                                                    |
| `ble/ftmsSensor.ts`             | Rodillo inteligente (FTMS, 0x1826): lecturas y órdenes en cola, con respuesta.                                       |
| `parse/heartRate.ts`            | Interpreta los mensajes de la banda (ppm, contacto, intervalos RR).                                                  |
| `parse/csc.ts`                  | Interpreta los mensajes del sensor de velocidad y cadencia.                                                          |
| `simulated/simulatedSensor.ts`  | Base de los sensores simulados.                                                                                      |
| `simulated/simulatedHr.ts`      | Pulso simulado que tiende al objetivo.                                                                               |
| `simulated/simulatedCsc.ts`     | Velocidad y cadencia simuladas.                                                                                      |
| `simulated/simulatedTrainer.ts` | Rodillo inteligente simulado: responde a la pendiente y al ERG.                                                      |
| `simulated/follow.ts`           | El simulador sigue la zona o la potencia del bloque en curso.                                                        |
| `simulated/clock.ts`            | Reloj inyectable para que los tests controlen el tiempo.                                                             |

### `src/osm/` — datos de OpenStreetMap (Fase 11)

| Archivo       | Para qué sirve                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overpass.ts` | Pide a Overpass los objetos de alrededor de la ruta, una vez y solo al descargar el paisaje; explica los errores sin reintentar. Atribución ODbL. |

### `src/cloud/` — proyecto de Supabase (Datos en Supabase)

| Archivo              | Para qué sirve                                                                                                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `config.ts`          | Lee `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (https o local; rechaza una clave `service_role`) y añade el origen a la CSP.                                                                            |
| `client.ts`          | El cliente de Supabase con carga diferida (sin proyecto, ni se descarga) y la dirección de vuelta del enlace mágico.                                                                                        |
| `env.d.ts`           | Tipos de las dos variables.                                                                                                                                                                                 |
| `sync.ts`            | Una ronda de sincronización: bajar desde los cursores, reconciliar con la cola, escribir aquí lo que gana, subir el resto y solo entonces mover los cursores y vaciar la cola. Si falla, no se pierde nada. |
| `supabaseBackend.ts` | Las tablas del proyecto (bajar por `updated_at`, subir con `upsert`); el RLS limita todo a las filas del usuario.                                                                                           |

### `src/routing/` — cálculo de recorridos (T14)

| Archivo      | Para qué sirve                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `brouter.ts` | Pide a BRouter el recorrido entre los puntos elegidos, una vez y solo al pulsar «Calcular»; explica los errores sin reintentar. |

### `src/recording/` — grabación y archivos

| Archivo          | Para qué sirve                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| `recording.ts`   | Muestras a 1 Hz (pulso, potencia, velocidad, cadencia, distancia, altura, posición).                        |
| `recorder.ts`    | Graba en cada tick lo que dan los sensores y la posición en la ruta.                                        |
| `session.ts`     | Foto de la sesión en curso (para retomarla) y grabación guardada.                                           |
| `tcx.ts`         | Exportar a TCX (Strava, Garmin…).                                                                           |
| `sessionFile.ts` | El archivo de una sesión: FIT por defecto o TCX, con el mismo nombre; sin posición en las rutas de ejemplo. |
| `chart.ts`       | Datos para las gráficas del historial (medias por tramo, huecos, marcas del eje).                           |
| `ghost.ts`       | Fantasma: reproduce tu mejor salida en la ruta y calcula la diferencia.                                     |

### `src/storage/` — datos en el navegador (IndexedDB con Dexie)

| Archivo              | Para qué sirve                                                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `db.ts`              | Tablas y versiones de la base de datos, con sus migraciones (v5: planes; v6: zonas Z1…Z6; v7: rutas con paisaje real; v8: objetos de OpenStreetMap; v9: cola de sincronización). |
| `repositories.ts`    | Leer y guardar sesiones, historial, grabaciones, rutas, planes y ajustes; cada escritura de una tabla sincronizada deja su apunte en la cola de Supabase.                        |
| `settings.ts`        | Ajustes con sus valores por defecto (atleta de ejemplo, voz, pitidos, tema…).                                                                                                    |
| `encryptedBackup.ts` | Copia cifrada (T19): cifrar y abrir la copia con contraseña (PBKDF2 y AES-GCM, con WebCrypto).                                                                                   |
| `backup.ts`          | Copia de seguridad: exportar e importar todo en un JSON (formato 4).                                                                                                             |
| `persist.ts`         | Pide al navegador almacenamiento persistente, para que no borre los datos.                                                                                                       |

### `src/store/` — estado de la app (Zustand)

| Archivo              | Para qué sirve                                                 |
| -------------------- | -------------------------------------------------------------- |
| `loadAll.ts`         | Carga todas las stores desde IndexedDB al arrancar.            |
| `uiStore.ts`         | Pestaña activa, sesión o ruta en marcha, demo, editor, avisos. |
| `settingsStore.ts`   | Ajustes (atleta, zonas, rodillo, voz, tema).                   |
| `workoutsStore.ts`   | Sesiones propias.                                              |
| `historyStore.ts`    | Historial.                                                     |
| `routesStore.ts`     | Rutas importadas de GPX.                                       |
| `plansStore.ts`      | Planes del agente entrenador.                                  |
| `sensorsStore.ts`    | Estado y última lectura de cada sensor.                        |
| `simulationStore.ts` | Parámetros de los sensores simulados.                          |

### `src/audio/` — sonido y voz

| Archivo            | Para qué sirve                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `beeper.ts`        | Pitidos con Web Audio.                                                                    |
| `speech.ts`        | Voz en español con la síntesis de voz del navegador.                                      |
| `announcements.ts` | Textos que se dicen al empezar cada bloque y 10 s antes de cambiar.                       |
| `cues.ts`          | Convierte los eventos del reproductor en pitidos y voz.                                   |
| `coach.ts`         | Avisos de entrenador: pulso fuera de zona, mitad y último minuto, subidas, resumen final. |

### `src/ui/` — interfaz (React)

**Generales**

| Archivo                          | Para qué sirve                                                                           |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| `App.tsx`                        | Pestañas y qué pantalla se ve (reproductor, ruta, demo, editor…).                        |
| `TopBar.tsx`                     | Barra superior fija (T23): marca, secciones, iconos de los sensores, Sensores y Ajustes. |
| `icons.tsx`                      | Iconos propios en SVG, monocromo (pulso, velocidad, rodillo, ajustes…).                  |
| `Toast.tsx`                      | Mensajes breves.                                                                         |
| `ConfirmButton.tsx`              | Botón que pide una segunda pulsación para acciones que borran.                           |
| `BackupReminder.tsx`             | Recordatorio de copia de seguridad (T19), en Inicio y en Ajustes.                        |
| `NumberInput.tsx`                | Campo numérico con límites.                                                              |
| `WorkoutProfile.tsx`             | Perfil de bloques de una sesión, coloreado por zona.                                     |
| `ZoneStrip.tsx`                  | Franja con las zonas de pulso (en Ajustes → Zonas de pulso).                             |
| `format.ts`                      | Formato de tiempos, minutos y zonas.                                                     |
| `download.ts`                    | Descargar archivos (TCX, .zwo, copia de seguridad, informe).                             |
| `zoneStyle.ts`, `targetStyle.ts` | Colores por zona y por tipo de objetivo.                                                 |

**Pantallas y piezas**

| Carpeta     | Para qué sirve                                                                                                                                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `home/`     | Inicio como menú principal (T23): escena 3D de la app (`hero.jpg`), «Empezar a rodar» y tarjetas (`HomeTile`) hacia sesión libre, workout, ruta y semana.                                                                                                                 |
| `library/`  | Sección Sesiones: `LibraryView` (lista, importar y exportar `.zwo`) y `WorkoutCard` (cada sesión).                                                                                                                                                                        |
| `plan/`     | `PlanCard`: plan del entrenador (copiar informe, instrucciones, importar plan, empezar cada día).                                                                                                                                                                         |
| `editor/`   | Editor de sesiones: `EditorSheet`, `BlockRow`, `RepeatGroup`, `ItemControls`, `TargetInput`.                                                                                                                                                                              |
| `player/`   | Reproductor de sesiones: `Player`, métricas en vivo, contador de pulso de 10″, alertas de sensores y resumen final.                                                                                                                                                       |
| `ramp/`     | Test de rampa: tarjeta para empezarlo y resultado con el FTP estimado.                                                                                                                                                                                                    |
| `routes/`   | Sección Rutas: `RoutesView`, `RouteCard` (cada ruta, importar GPX) , `LandscapeControl` (descargar, completar y borrar el paisaje real de una ruta GPX, con su aviso) y `DemoCard` (demo 3D).                                                                             |
| `map/`      | Crear una ruta en el mapa (T14): `MapCanvas` (mapa propio en canvas, sin librerías) y `RouteMapSheet` (puntos, aviso, cálculo con BRouter, perfil y guardar).                                                                                                             |     |
| `ride/`     | Rodar una ruta: `RideView`, HUD, perfil, minimapa, franja 2D, etiqueta del fantasma, modo y resumen., la sección Rodar (`RideHubView`) y las marchas virtuales (`GearControl`).                                                                                           |
| `world/`    | Vista 3D (Three.js): escena, terreno, horizonte, carretera, árboles, matorrales, público, quitamiedos, cielo, sol, ciclista y, con paisaje real descargado, terreno y horizonte reales con la foto de satélite encima (sin árboles ni rocas inventados). Se carga aparte. |
| `history/`  | Sección Historial: lista, panel de forma, gráficas de condición y fatiga y de carga semanal, y detalle de cada sesión.                                                                                                                                                    |
| `sensors/`  | Sección Sensores: conectar banda y sensor, y sensores simulados para desarrollar.                                                                                                                                                                                         |
| `settings/` | Sección Ajustes: atleta y zonas, rodillo, copia de seguridad y archivo de atleta.                                                                                                                                                                                         |
| `session/`  | Guardar una sesión al terminar y aviso para retomar una sin terminar.                                                                                                                                                                                                     |
| `pwa/`      | Registro del service worker y aviso de actualización de la PWA, que espera si hay una sesión en marcha.                                                                                                                                                                   |
| `hooks/`    | Hooks: reloj del reproductor, grabación, guardado continuo, voz, pantalla siempre encendida, tema, ancho de un elemento…, control del rodillo (`useTrainerControl`), sesión libre (`useQuickRide`).                                                                       |
| `styles/`   | CSS: `tokens.css` (sistema de diseño de T23: neutros, un acento, zonas, tipografía, espaciado, radios, sombras y movimiento; oscuro por defecto y claro), `shell.css` (barra superior, menú principal y transiciones), `app.css`, `player.css`, `ride.css`, `editor.css`. |
