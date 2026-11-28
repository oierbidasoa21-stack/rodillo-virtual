# T14 — Crear una ruta eligiendo puntos en un mapa

Issue #64 (milestone «Tareas sueltas»). Pedido el 2026-11-27 («con lo del GPX sería bomba»); va justo después de la Fase 10 porque reutiliza sus teselas y su relieve. Detalle en `pendientes/PENDIENTES.md` (T14).

## Qué hará

En **Rutas → Crear en el mapa**, el usuario mueve y acerca un mapa, marca salida, llegada y puntos de paso, la app calcula el recorrido por carreteras para bici, le pone altitud y lo guarda como una ruta más, igual que un GPX importado (con su paisaje real, si lo descarga).

## Servicios (comprobados el 2026-11-28 desde la nube: responden con CORS a GitHub Pages)

- **Mapa**: capa OpenStreetMap de EOX (`tiles.maps.eox.at/wmts/1.0.0/osm_3857/…`), **el mismo origen que ya admite la CSP** (Fase 10): el mapa no abre nada nuevo. Antes de usarla se comprueba su licencia y su atribución exactas («datos © colaboradores de OpenStreetMap, estilo © EOX»). Si no valiera, la alternativa es `tile.openstreetmap.org`, con su atribución y el `Referer` que pide su política de uso (la app usa `Referrer-Policy: no-referrer`, así que habría que pedirlo por petición), y abriendo ese origen en la CSP.
- **Cálculo del recorrido**: **BRouter** (`brouter.de`, sin clave, perfil de bici de carretera), que devuelve GeoJSON. Es el **único origen nuevo** en `connect-src`. OpenRouteService queda descartado porque pide clave, y Google Maps porque es de pago.
- **Altitud**: las teselas de relieve de la Fase 10 (Terrarium z12), ya decodificadas por `src/tiles`. No se usa la altitud de BRouter, para que la ruta y el paisaje real salgan del mismo modelo.

## Plan

Un PR por paso, cada uno desde `main` y sin encadenar:

| Orden | Qué                                                                                                                                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `src/domain/route/routing.ts` (puro, con tests): URL de BRouter a partir de los puntos, lectura validada de su GeoJSON y paso de una línea lon/lat + alturas a `Route` con `buildRoute` (el mismo remuestreo y suavizado que un GPX). Alturas desde un mosaico de relieve |
| 2     | Cliente de rutas (`src/routing/`), CSP con `https://brouter.de` en `connect-src` (y su test de CSP) y la altitud desde las teselas de relieve (descarga solo las que toca el recorrido, en la caché de la Fase 10)                                                        |
| 3     | Mapa propio en canvas (sin dependencias): teselas por `fetch`, arrastrar para mover, rueda para acercar, clic para añadir un punto, arrastrar un punto para moverlo, quitar el último. Atribución visible                                                                 |
| 4     | Pantalla «Crear en el mapa»: puntos, **aviso de privacidad** antes de calcular, recorrido y perfil de altitud, nombre y **Guardar**. Manual con capturas                                                                                                                  |

## Decisiones previas

- **Mapa propio en vez de Leaflet**: Leaflet pinta las teselas con `<img>`, y eso obligaría a abrir `img-src` en la CSP. Con un canvas y `fetch`, `img-src` sigue cerrado y no se añade ninguna dependencia. Para marcar puntos basta con mover, acercar y pulsar.
- **La ruta creada se guarda como las importadas** (`source: 'gpx'`, con la descripción «Creada en el mapa»): es un recorrido real como un GPX, así que tiene paisaje real, fantasma y lo demás sin tocar el modelo ni Dexie.
- **Privacidad**: antes de calcular, un aviso dice que BRouter recibe los puntos elegidos. Al mover el mapa, EOX ve qué zona se mira, igual que con el paisaje real. Nada se manda sin pulsar.
- **Uso de los servicios**: BRouter y EOX son instancias públicas. Una ruta se calcula solo al pulsar **Calcular**, nunca en cada clic, y las teselas del mapa se piden con pocas peticiones a la vez.

## Criterios

- Lint, tests y build en verde en cada PR. Lógica en `domain/` con casos a mano.
- Chrome headless con los servicios reales y puntos inventados (`pruebas/scripts/t14-*.mjs`). La CSP no da violaciones y cualquier otro origen sigue bloqueado.
- Manual y capturas en el PR de la pantalla.
- Contexto en un PR de cierre.
