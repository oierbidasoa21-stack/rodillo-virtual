# Cómo se prueba

## 1. Tests unitarios (Vitest)

- `npm run test`: **228 tests en 38 archivos** al cerrar la Fase 5.
- Cada fórmula tiene al menos un caso calculado a mano en el propio test (por ejemplo, 246,6 W en llano con 90,6 kg dan 10 m/s; 1 h a 200 W con FTP 200 da TSS 100).
- Almacenamiento con `fake-indexeddb`, incluidas las migraciones v1 → v2 → v3 desde bases de la versión anterior.
- Bluetooth con dispositivos falsos y temporizadores simulados (reintentos 1-2-4… 30 s).

Antes de cada commit tienen que pasar `npm run lint`, `npm run test` y `npm run build`.

> ⚠️ En Windows, lanza los comandos desde la ruta con la unidad en **mayúscula** (`C:\Users\…`). Si la carpeta se abre como `c:\…`, Vitest carga dos veces sus módulos y falla con `Cannot read properties of undefined (reading 'config')` sin ejecutar ningún test. Ver [`entorno/ENTORNO.md`](../entorno/ENTORNO.md).

### Base de datos de Supabase (desde «Datos en Supabase»)

Las migraciones de `supabase/migrations/` y las políticas RLS se prueban con **pgTAP** contra un PostgreSQL local de la CLI de Supabase (Docker), sin proyecto ni claves:

```
npx -y supabase@3.4.0 db start      # levanta la base y aplica las migraciones
npx -y supabase@3.4.0 test db       # tests de supabase/tests/database
npx -y supabase@3.4.0 stop --no-backup
```

En CI lo hace el workflow `Supabase`, aparte del obligatorio y solo si cambia `supabase/`. Los tests incluyen uno que falla si alguna tabla de `public` queda sin RLS.

Para probar la app contra Supabase sin el proyecto del usuario: `npx -y supabase@3.4.0 start` (base, autenticación y **Mailpit** para los correos en `http://127.0.0.1:54324`), build con `VITE_SUPABASE_URL=http://127.0.0.1:54321` y la clave _publishable_ que imprime la CLI (son las de demostración de la CLI, no secretas), y `pruebas/scripts/supabase-login.mjs` (inicio de sesión) y `supabase-sync.mjs` (dos «ordenadores», con dos contextos del navegador, que se sincronizan, también sin conexión). Ojo: Supabase no deja pedir dos enlaces seguidos para el mismo correo; la prueba espera y reintenta.

## 2. Pruebas en navegador headless

Claude usa la skill `browser-automation` (un Chrome sin ventana, con patchright) contra `npm run preview` (build de producción) y, al cerrar cada fase, contra la web publicada.

- Tamaño de escritorio (1280×800 o 1280×900), en claro y oscuro, con capturas que Claude revisa.
- **Reloj simulado** (`page.clock`) para recorrer sesiones y rutas enteras en segundos.
- **Sensores simulados** (Ajustes → Desarrollo) para pulso, velocidad, cadencia y potencia.
- Sin conexión: `page.context().setOffline(true)`.
- Service worker: patchright evalúa en un contexto aislado donde `navigator.serviceWorker` no funciona; se inyecta un `<script>` con `page.addScriptTag` y se lee el resultado de un atributo del DOM.
- Versión nueva de la PWA: se añade un comentario a `dist/sw.js` con `vite preview` en marcha.
- Migraciones en navegador real: se siembra IndexedDB con la versión antigua desde una página del mismo origen servida con `page.route`.

**Scripts:** a partir de ahora se guardan en [`scripts/`](scripts/). Los de las fases 0–5 vivían en una carpeta temporal de Claude y se borraron; abajo queda qué comprobaba cada uno.

## 3. Qué se comprobó en cada fase (resumen)

| Fase     | Comprobación en navegador                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | Crear/editar/borrar sesiones y persistencia tras recargar; ajustes e importación de `athlete.json`; sesión completa con contador de pulso y resumen; historial                                                                                                                                                                                                                                                                                                  |
| 2        | Manifest e iconos; service worker activo; **sesión entera sin conexión**; aviso de actualización que espera al player y al editor                                                                                                                                                                                                                                                                                                                               |
| 3        | Sensores simulados con valores en directo; «Sin cadencia»; caída y reconexión; player con «En zona»; resumen «Medido por pulsómetro (simulado)»                                                                                                                                                                                                                                                                                                                 |
| 4        | Migración v1 → v2 sembrada; copia de seguridad exportar/importar; ramp test completo hasta guardar el FTP; sesión por potencia con NP/IF/TSS y TSS en el historial                                                                                                                                                                                                                                                                                              |
| 5        | Migración v2 → v3; importar GPX bueno y roto; Puerto entero en modo potencia (velocidad en llano/subida, distancia y desnivel finales); modo rueda; sesión sobre ruta con 2 vueltas; player con ruta cabe en 1280×900                                                                                                                                                                                                                                           |
| 6        | Sesión guardada cada 10 s, recarga, «Sesión sin terminar» y Retomar; detalle con 5 gráficas, TCX de 240 puntos y borrar; `.zwo` exportar/importar igual, rampa con aviso y archivo roto (scripts `fase6-*.mjs`)                                                                                                                                                                                                                                                 |
| 7        | Demo 3D en el Puerto y el Rompepiernas a 60 fps (headless), HUD, cambio 2D/3D, nada guardado; la salida de la Fase 6 en 3D sigue grabando (script `fase7-demo-3d.mjs`)                                                                                                                                                                                                                                                                                          |
| Mejoras  | Forma con 60 sesiones sembradas (`mejoras-forma.mjs`), aviso de subida en el Rompepiernas (`mejoras-voz.mjs`), fantasma sembrado en el Puerto a 7,5 m/s (`mejoras-fantasma.mjs`), plan con errores y válido, Empezar (`mejoras-plan.mjs`)                                                                                                                                                                                                                       |
| Fase 15a | Pestaña Inicio vacía y con historial y plan (`mejoras-inicio.mjs`), fantasma con etiqueta y marca en el perfil (`mejoras-fantasma.mjs`), CSP sin violaciones tras cada PR (`fase14-csp.mjs`)                                                                                                                                                                                                                                                                    |
| Fase 10  | Teselas y CSP (`fase10-teselas.mjs`), terreno real (`fase10-terreno.mjs`), foto de satélite (`fase10-satelite.mjs`) y todo el flujo por la interfaz (`fase10-paisaje.mjs`), con servicios reales y rutas inventadas; también contra GitHub Pages                                                                                                                                                                                                                |
| T14      | Petición real a BRouter y CSP (`t14-rutas.mjs`), crear y guardar una ruta en el mapa por la interfaz (`t14-mapa.mjs`) y verla en 3D con su paisaje real (`t14-mapa-3d.mjs`); también contra GitHub Pages                                                                                                                                                                                                                                                        |
| Fase 11  | Datos de OpenStreetMap por la interfaz: una consulta, borrado y «Completar» tras un 429 (`fase11-osm.mjs`), edificios en 3D (`fase11-edificios.mjs`) y bosques, agua y carreteras (`fase11-naturaleza.mjs`), con respuestas de Overpass **inventadas** (desde el contenedor Overpass no responde); `fase11-osm.mjs` con `REAL_OVERPASS=1` usa el servicio real                                                                                                  |
| Fase 15b | Esfuerzo 1–10 que se guarda y se quita (`fase15b-esfuerzo.mjs`), FIT descargado y decodificado con el SDK de Garmin frente al TCX (`fase15b-fit.mjs`) y sugerencias de zonas con un test inventado, «Aplicar» y «Descartar» (`fase15b-zonas.mjs`); también contra GitHub Pages                                                                                                                                                                                  |
| Supabase | Inicio de sesión con enlace (`supabase-login.mjs`) y sincronización entre dos contextos, también sin conexión (`supabase-sync.mjs`), contra el Supabase local de la CLI con correos inventados en Mailpit; contra GitHub Pages con el proyecto real, sin pedir enlaces (`supabase-pages.mjs`)                                                                                                                                                                   |
| T13      | Rendimiento de la Demo 3D en las tres calidades frente a la versión anterior (`t13-ciclista.mjs`), revisión visual del ciclista con una página temporal de Vite (no se sube) y captura de cerca en `capturas/`; también contra GitHub Pages                                                                                                                                                                                                                     |
| Fase 12  | Ortofoto por la interfaz con una ruta **inventada** que cruza el Bidasoa (`fase12-ortofoto.mjs`): aviso con cinco servicios, teselas de PNOA y la Géoplateforme en la caché, atribución en 3D, captura en `capturas/` y borrado; servicios reales (`fase12-servicios.mjs`); relieve fino por la interfaz con la misma ruta (`fase12-relieve.mjs`): recortes del MDT y teselas del RGE ALTI en la caché, atribución, tiempo hasta ver el paisaje en 3D y captura |

## 4. Pruebas manuales del usuario (pendientes)

Todas en Chrome para Windows, con la web publicada:

- **Fase 2:** instalar la app, abrirla sin conexión y ver el aviso de actualización (pasos detallados en `sesiones/2026-10-02_03.md`).
- **Fases 3–5:** con banda de pulso, sensor de velocidad y rodillo reales (milestone «Pruebas con hardware real»).
