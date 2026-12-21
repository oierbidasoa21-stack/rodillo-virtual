# Registro de cambios

Todos los commits de `main`, del más antiguo al más reciente, agrupados por fase. Se genera a partir de `git log`; al cerrar cada tarea o fase se añaden los nuevos al final.

Formato: `hash` · fecha · mensaje (Conventional Commits, en inglés).

## Fase 0 — Base del proyecto

Ramas: chore/phase-0-setup, docs/phase-0-done, ci/skip-deploy-on-docs

- `acdff57` · 2026-10-02 · docs: add project instructions, roadmap and v1 reference
- `74f1db4` · 2026-10-02 · docs: move roadmap and v1 reference into docs/
- `a143aa5` · 2026-10-02 · chore: scaffold vite react-ts app
- `177a855` · 2026-10-02 · chore: add eslint and prettier
- `311c4d0` · 2026-10-02 · test: set up vitest with sample domain test
- `bdbb00f` · 2026-10-02 · chore(config): move athlete data to local config
- `755a567` · 2026-10-02 · chore: create source folder structure
- `eb04c52` · 2026-10-02 · ci: add lint, test, build and pages deploy workflow
- `a814a6b` · 2026-10-02 · docs: add readme and tick phase 0 tasks
- `10f647b` · 2026-10-02 · docs: tick ci and pages deploy in phase 0
- `1b0970e` · 2026-10-02 · ci: skip pages deploy on docs-only changes

## Fase 1 — Port de la v1 (workout player por pulso)

Ramas: feat/phase-1-port

- `0167af5` · 2026-10-02 · feat(zones): add configurable hr zones, classification and config parser
- `73c6aff` · 2026-10-02 · feat(workout): add workout model, editor ops, library and player state machine
- `6202cf8` · 2026-10-02 · feat(metrics): add time in zone, zone load and MET kcal estimate
- `9e24d6b` · 2026-10-02 · feat(storage): add dexie database for workouts, history and settings
- `4eeecf9` · 2026-10-02 · feat(zones): keep zones contiguous when editing a bound
- `6dfc1bf` · 2026-10-02 · feat(store): add zustand stores backed by dexie
- `4720e5b` · 2026-10-02 · feat(ui): add app shell with tabs, zone strip, themes and self-hosted fonts
- `c341515` · 2026-10-02 · feat(ui): add workout library with own and built-in sessions
- `fc6815e` · 2026-10-02 · feat(ui): add workout editor with blocks, repeats and validation
- `ec84a12` · 2026-10-02 · feat(ui): add settings with athlete data, zones, import/export and theme
- `622bb11` · 2026-10-02 · fix(ui): keep zone table readable on narrow screens
- `7fad6e5` · 2026-10-02 · feat(audio): add beeps and spanish voice cues driven by player events
- `5e847ce` · 2026-10-02 · feat(ui): keep the screen on during a session with wake lock
- `4e46dff` · 2026-10-02 · feat(ui): add guided 10-second pulse counter
- `b4e6f2c` · 2026-10-02 · feat(ui): add session summary with planned vs ridden time per zone
- `dd758c7` · 2026-10-02 · feat(ui): add history with 7-day totals
- `4b675a4` · 2026-10-02 · feat(ui): add full-screen workout player and wire it into the app
- `b570867` · 2026-10-02 · docs: close phase 1 and move roadmap to phase 2

## Fase 2 — PWA (y cambio a pruebas en ordenador)

Ramas: feat/pwa, docs/desktop-first

- `d1f97ba` · 2026-10-02 · docs: add pwa phase to roadmap and renumber later phases
- `d6b964f` · 2026-10-02 · feat(pwa): add app icons
- `52fe0fe` · 2026-10-02 · feat(pwa): add web manifest and service worker with precache
- `6f44756` · 2026-10-02 · feat(pwa): show update prompt, deferred while a session is running
- `b4a91ca` · 2026-10-02 · feat(storage): request persistent storage
- `4c533fd` · 2026-10-02 · docs: document install and offline use
- `0966193` · 2026-10-02 · docs: fix roadmap ticks marked by mistake and a stale phase reference
- `65af4be` · 2026-10-02 · docs: test on desktop chrome first and move mobile testing to a final phase
- `8183d20` · 2026-10-02 · docs: close phase 2 and move roadmap to phase 3

## Fase 3 — Sensores Bluetooth (con simulados)

Ramas: feat/sensors

- `1e3788a` · 2026-10-02 · feat(settings): add configurable wheel circumference (700×32 default)
- `c59bc4c` · 2026-10-02 · chore: add web bluetooth types
- `7985754` · 2026-10-02 · feat(sensors): add common sensor interface and store
- `d70efbe` · 2026-10-02 · feat(sensors): decode heart rate and csc packets
- `67fdca6` · 2026-10-02 · feat(sensors): add simulated heart rate and speed/cadence sensors
- `8c7e908` · 2026-10-02 · feat(sensors): connect heart rate and csc over web bluetooth
- `8e427d0` · 2026-10-02 · feat(ui): add sensors screen with pairing and live status
- `e11094a` · 2026-10-03 · feat(player): show live heart rate, speed and cadence with sensor alerts
- `4757310` · 2026-10-03 · feat(metrics): use measured heart rate for time in zone
- `33b4a29` · 2026-10-03 · docs: document sensors and note the pending hardware test
- `eb56125` · 2026-10-03 · docs: close phase 3 and move roadmap to phase 4

## Fase 4 — Potencia estimada, ramp test y métricas

Ramas: feat/power

- `65e218d` · 2026-10-03 · feat(trainer): add speed to power curves for fluid trainers
- `2ac120b` · 2026-10-03 · feat(physics): solve virtual speed from power, slope and mass
- `a480d59` · 2026-10-03 · feat(metrics): add NP, IF, TSS, kJ, best average and Coggan power zones
- `4637983` · 2026-10-03 · feat(workout): give blocks an hr, %FTP or watts target and migrate stored workouts
- `875757d` · 2026-10-03 · feat(workout): add ramp test protocol and FTP estimate
- `27df3eb` · 2026-10-03 · docs: tick physics task in phase 4
- `98a07c2` · 2026-10-03 · feat(storage): export and import a full backup of workouts, history and settings
- `97b2309` · 2026-10-03 · feat(settings): choose trainer curve and set FTP with power zones
- `2f66ac1` · 2026-10-03 · feat(sensors): show live estimated power and let the simulator ride power targets
- `0977e78` · 2026-10-03 · feat(ramp): guided ramp test that estimates and saves FTP
- `7e93bb0` · 2026-10-03 · feat(metrics): summarise estimated power: avg, max, NP, IF, TSS, kJ and power zones
- `40c9431` · 2026-10-03 · feat(editor): power blocks as % of FTP, with two power sessions in the library
- `31da36b` · 2026-10-03 · feat(player): power blocks with watts band, power summary and TSS in history
- `299430e` · 2026-10-03 · docs: document power, ramp test and backups; note the pending trainer test
- `f12dba4` · 2026-10-03 · docs: close phase 4 and move roadmap to phase 5

## Fase 5 — Rutas en 2D

Ramas: feat/routes

- `514a3f5` · 2026-10-03 · feat(route): read GPX and build routes resampled every 10 m with smoothed grades
- `04b9609` · 2026-10-03 · feat(route): position on a route and ride along it by power or by wheel speed
- `e3827be` · 2026-10-03 · feat(route): add three invented example routes
- `8a35898` · 2026-10-03 · feat(storage): store imported routes (Dexie v3) and include them in backups
- `22acbbc` · 2026-10-03 · feat(metrics): summarise rides on a route: distance, climbing, speed and mode
- `12cc36d` · 2026-10-03 · feat(ui): routes tab with GPX import and a race view for free rides
- `c03c3de` · 2026-10-03 · feat(player): ride a workout on a route that loops until the workout ends
- `271472d` · 2026-10-03 · docs: document routes, close phase 5 and move roadmap to phase 6

## Fase 6 — Grabación y exportación

Ramas: feat/recording

- `44f89cc` · 2026-11-25 · feat(recording): record one sample per second and build TCX files
- `349d7e9` · 2026-11-25 · feat(recording): add a serialisable recorder for heart rate, power, samples and wheel distance
- `fa0e23a` · 2026-11-25 · feat(storage): store recordings and the session in progress (Dexie v4)
- `1e02a64` · 2026-11-25 · feat(recording): record every session, save it in progress and offer to resume it
- `72b5ebe` · 2026-11-25 · feat(history): open a saved session with charts, TCX export and delete
- `012c967` · 2026-11-25 · feat(workout): import and export .zwo workouts
- `d66cb75` · 2026-11-25 · docs: close phase 6 (recording, recovery, history detail, TCX and .zwo)

## Fase 7 — Mundo 3D

Ramas: feat/world-3d

- `20a337b` · 2026-11-25 · feat(world): build the 3D road, ground and trees from a route
- `b9c98dc` · 2026-11-25 · feat(ride): ride routes in 3D with the HUD on top, and a 3D demo
- `e564906` · 2026-11-25 · docs: close phase 7 (3D world and demo)

## Después de la Fase 7 — realismo 3D y mejoras de entrenamiento

Ramas: feat/world-realism, feat/world-spectators, feat/fitness, feat/coach-plan

- `ad36302` · 2026-11-26 · feat(world): shadows, textures, sky with sun and clouds, edge lines and roadside posts
- `3250f48` · 2026-11-26 · fix(world): lighter plain verge; docs for the 3D realism pass
- `4c75763` · 2026-11-26 · feat(world): horizon mountains, dense roadside scenery, detailed rider that leans into corners
- `5aae342` · 2026-11-26 · feat(world): cheering spectators, guardrails, wheel tracks, gravel verges and time of day
- `25fe577` · 2026-11-26 · feat(history): condition, fatigue and freshness from the training load
- `bd35605` · 2026-11-26 · feat(audio): voice coaching: heart rate out of zone, long blocks, climbs ahead, summary
- `fdb32bd` · 2026-11-26 · feat(ride): race a ghost of your fastest earlier ride on the route
- `31f8f15` · 2026-11-26 · feat(plan): bridge with the coaching agent: training report out, weekly plan in
- `37a6215` · 2026-11-27 · chore(docker): self-hostable image and a guide to every folder and file
- `e3f81ec` · 2026-11-27 · feat(ui): full screen for rides and workouts (button or F key)
- `7d4c444` · 2026-11-27 · docs: plan phases 10–12 (real landscape from the GPX) — [PR #31](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/31)
- `6a48260` · 2026-11-27 · docs(roadmap): current phase 9 and the execution order — [PR #32](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/32)
- `74ebba5` · 2026-11-27 · docs(roadmap): full execution order with tasks T14, T13 and T19, and T12 in phase 9 — PR #32

## Fase 9 — Mantenimiento

### T1 · Zonas Z1…Z6 · rama `feat/zones-z1-z6`, [PR #33](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/33) (fusionado el 2026-11-28)

- `2af00bf` · 2026-11-27 · feat(zones): rename heart rate zones L1…VO2 to Z1…Z6, with migration
- `fe6d3b2` · 2026-11-27 · feat(ui): say and show Z1…Z6, and tell heart rate zones from power zones
- `cb0799c` · 2026-11-27 · docs: zones Z1…Z6 in CLAUDE.md, the structure guide, the agent guide and Dexie v6
- `5e00464` · 2026-11-27 · style: format the docs touched by the zone rename

### T12 · Curvas suaves · rama `fix/smooth-curves`, [PR #35](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/35) (fusionado el 2026-11-28)

- `7583d2a` · 2026-11-27 · fix(world): smooth curves: spline path every metre, heading from the tangent, gentler camera
- `8be9924` · 2026-11-27 · docs: phase 9 plan, T12 done and in review
- `856ae4b` · 2026-11-27 · fix(world): no stack overflow on long routes; close loops explicitly

### T2 · Seguimiento al día · rama `docs/tracking-up-to-date`, [PR #36](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/36) (fusionado el 2026-11-28)

- `e36e041` · 2026-11-27 · docs(roadmap): out-of-phase improvements, phases 13, 14, 15a and 15b, loose tasks and what is on hold
- `a687113` · 2026-11-27 · docs(claude): work split between the cloud and the VS Code agent; one PR per task, reviewed
- `7a3fe41` · 2026-11-27 · docs(contexto): split the 2026-11-26 session, complete the change log, T2 in review
- `7302908` · 2026-11-27 · docs(contexto): PR #36 for T2

### T11 · README y manual · rama `docs/t11-manual`, [PR #67](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/67) (fusionado el 2026-11-28)

- `ad29688` · 2026-11-27 · docs(manual): add desktop screenshots and the script that takes them
- `650611b` · 2026-11-27 · docs(manual): user manual for the whole app
- `33f3718` · 2026-11-27 · docs(readme): short front page that links to the manual
- `1cc33bd` · 2026-11-27 · docs(claude): cloud change agent in the work split; keep the manual up to date
- `907315e` · 2026-11-27 · docs(contexto): T11 in review in PR #67
- `fd308cb` · 2026-11-27 · docs(roadmap): Supabase phase after 15b, public repo, all rights reserved, FTMS trainer to buy
- `c91929e` · 2026-11-27 · docs(roadmap): close phase 9, tick T2, link issues to phases; T2 commits in the log

## Fase 13 — GitHub profesional

Desde aquí cada PR se fusiona con _squash_: en `main` queda un commit por PR, con el título del PR.

- `2fcb662` · 2026-11-27 · docs: plan de la Fase 13 y archivos estándar del repo ([#68](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/68), closes #39)
- `01d6b54` · 2026-11-27 · chore(github): plantillas de issue y PR, CODEOWNERS, Dependabot y etiquetas ([#69](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/69), closes #40)
- `d444219` · 2026-11-27 · ci(milestones): create phase milestones and file issues by their phase label ([#70](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/70), closes #43)
- `c9c3570` · 2026-11-27 · ci(security): CodeQL on every PR and weekly, and OpenSSF Scorecard ([#71](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/71), closes #44)
- `48f257e` · 2026-11-27 · ci: commitlint en cada PR y release-please ([#79](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/79), closes #42)
- `f510567` · 2026-11-27 · docs(readme): badges, links to the standard files and a social preview image ([#80](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/80), closes #38)
- `4cb666d` · 2026-11-27 · docs(claude): todo entra en main por PR con squash y checks obligatorios ([#81](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/81), refs #41)
- `ea9dcf0` · 2026-11-27 · chore(deps): Bump the produccion group with 4 updates (#75, Dependabot)
- _(y el PR de cierre de la fase, con este registro)_

## Fase 14 — Docker de producción y seguridad

Con _squash_ (un commit por PR):

- `84a98e5` · 2026-11-28 · feat(docker): plan de la Fase 14 y nginx sin root con solo lectura ([#86](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/86), closes #46)
- `97e8383` · 2026-11-28 · feat(security): CSP estricta y cabeceras de seguridad en Docker y GitHub Pages ([#88](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/88), closes #47)
- `07cca57` · 2026-11-28 · build(deps): imágenes Docker por digest y acciones por hash de commit ([#89](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/89), closes #48)

Con merge normal (la cadena #90–#93 dependía de los anteriores; se fusionó así para no rehacer cada rama tras cada _squash_):

- `0605900` · ci(security): npm audit and a Trivy scan of the image in CI · `827acc3` · build(docker): apply Alpine security fixes and drop curl from the image ([#90](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/90), closes #49)
- `d9f4503` · ci(release): publish the image to GHCR on each release, with SBOM, provenance and a cosign signature ([#91](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/91), closes #52 y #50)
- `0aa46e2` · feat(docker): prod profile with Caddy in front for HTTPS and HSTS · `061adfb` · build(docker): keep .env out of the image build context ([#92](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/92), closes #51)
- `adfcea7` · docs(despliegue): how the app is deployed, updated and rolled back; SECURITY.md completed ([#93](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/93), closes #53)

Antes de la fase, actualizaciones de Dependabot: `57248f0` github-script v9 y TypeScript 7 en espera ([#85](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/85)), `183fd89` grupo de desarrollo (#76) y `e4c57e1` vite-plugin-pwa 2.0 (#78).

- _(y el PR de cierre de la fase, con este registro)_

## Fase 15a — Mejoras aceptadas (antes del paisaje real)

Con _squash_ (un commit por PR):

- `c65fdab` · 2026-11-28 · docs(contexto): phase 15a plan ([#96](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/96))
- `512d8d4` · 2026-11-28 · feat(world): selector de calidad gráfica del 3D ([#98](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/98), closes #54)
- `2b7ccdb` · 2026-11-28 · feat(session): descargar el archivo al guardar y botón «Abrir Strava para subir» ([#100](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/100), closes #56)
- `1518bf5` · 2026-11-28 · feat(sensors): reconexión de Bluetooth sin preguntar, si Chrome lo permite ([#101](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/101), closes #59)
- `32c6360` · 2026-11-28 · feat(player): transición entre bloques y cuenta atrás grande en los últimos 5 s ([#102](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/102), refs #60)
- `4d88799` · 2026-11-28 · docs(contexto): drop the finish arch (T16) and update the tracking page ([#103](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/103))
- `bb2f6b2` · 2026-11-28 · feat(home): add home panel with week, form and next plan session ([#105](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/105), closes #55)
- `962ba80` · 2026-11-28 · feat(metrics): add zone donut and make the ghost easier to spot ([#104](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/104), closes #60)
- `c2457af` · 2026-11-28 · feat(workout): pulso máximo de la sesión y del bloque, con aviso inmediato ([#99](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/99), closes #58)

Fuera de la fase, en los mismos días: `137e41c` página de seguimiento con la Fase 14 cerrada ([#97](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/97)), `e0d2ea1` nginx-unprivileged 1.31 ([#94](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/94), Dependabot) y `b68af17` grupo de acciones ([#87](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/87), Dependabot).

- _(y el PR de cierre de la fase, con este registro)_

## Fase 10 — Paisaje real · nivel 1

Con _squash_ (un commit por PR):

- `fdc0ab4` · 2026-11-28 · docs(contexto): phase 10 plan ([#108](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/108))
- `d5480a3` · 2026-11-28 · feat(geo): add tile maths, terrarium decoding and height mosaic ([#109](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/109), closes #22)
- `d65d190` · 2026-11-28 · feat(tiles): download and cache landscape tiles; open the CSP to the two tile servers ([#110](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/110), closes #23)
- `d570f3c` · 2026-11-28 · feat(world): real relief in the 3D view from cached elevation tiles ([#111](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/111), closes #24)
- `41896c0` · 2026-11-28 · feat(world): satellite photo on the real terrain and horizon ([#112](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/112), closes #25)
- `21754ba` · 2026-11-28 · feat(routes): download, complete and delete a GPX route's real landscape ([#113](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/113), closes #26)

Antes, del coordinador: `8afe09d` página de seguimiento con la Fase 15a cerrada ([#107](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/107)).

- _(y el PR de cierre de la fase, con este registro)_

## T14 — Crear una ruta en un mapa

Con _squash_ (un commit por PR):

- `5dd46cf` · 2026-11-28 · docs(contexto): T14 plan, create a route on a map ([#115](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/115))
- `4807184` · 2026-11-28 · feat(route): build a route from points routed by BRouter ([#116](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/116), refs #64)
- `d0aecdb` · 2026-11-28 · feat(routing): BRouter client, heights for a routed line, CSP opened to brouter.de ([#118](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/118), refs #64)
- `7059ce4` · 2026-11-28 · feat(routes): create a route on a map and save it ([#119](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/119), closes #64)

Del coordinador: `70aea01` página de seguimiento ([#117](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/117)).

- _(y el PR de cierre, con este registro)_

## Fase 11 — Paisaje real · nivel 2 (OpenStreetMap)

Con _squash_ (un commit por PR):

- `2284a1b` · 2026-11-29 · docs(contexto): plan for phase 11 (OpenStreetMap landscape) ([#121](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/121))
- `805cd84` · 2026-11-29 · feat(osm): OpenStreetMap data around a route with one Overpass query ([#123](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/123), closes #27)
- `ef82114` · 2026-11-29 · feat(world): OpenStreetMap buildings in 3D on the real relief ([#124](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/124), closes #28)
- `c62d926` · 2026-11-29 · feat(world): trees only in OpenStreetMap woods, water and roads around ([#125](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/125), closes #29)

Del coordinador: `c82b1c0` página de seguimiento ([#122](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/122)).

- _(y el PR de cierre de la fase, con este registro)_

## Fase 15b — Mejoras aceptadas (después del paisaje real)

Con _squash_ (un commit por PR):

- `5d65108` · 2026-11-29 · docs(contexto): plan for phase 15b (FIT export and zone suggestions) ([#127](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/127))
- `5013adf` · 2026-11-29 · feat(history): ask how hard a session felt, 1 to 10 ([#129](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/129), refs #62)
- `2b98742` · 2026-11-29 · feat(history): export sessions as FIT with an own encoder ([#130](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/130), closes #61)
- `12252e3` · 2026-11-29 · feat(zones): work out zone suggestions from a test, the history and effort ([#131](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/131), refs #62)
- `2b2552d` · 2026-11-29 · feat(zones): guided threshold test and a zone suggestion card in Settings ([#132](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/132), closes #62)

Del coordinador: `583ce75` cierre de la Fase 11 ([#126](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/126), mío, fusionado por él) y `65fc4e3` página de seguimiento ([#128](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/128)).

- _(y el PR de cierre de la fase, con este registro)_

## Datos en Supabase

Con _squash_ (un commit por PR):

- `7bd9034` · 2026-11-29 · docs(contexto): plan for «Datos en Supabase» and the user's steps ([#134](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/134))
- `a4f8be7` · 2026-11-29 · feat(supabase): synced tables with Row Level Security and their tests ([#136](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/136))
- `c678f30` · 2026-11-29 · feat(sync): reconcile local and remote changes, and queue every synced write ([#138](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/138))
- `18ab054` · 2026-11-29 · feat(cloud): sign in to an optional Supabase project with a magic link ([#139](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/139))
- `efde1db` · 2026-11-29 · feat(cloud): sync the user's data with their Supabase project ([#140](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/140), closes #63)

Del coordinador: `5f15db4` cierre de la Fase 15b ([#133](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/133), mío, fusionado por él), `1aa3cb6` página de seguimiento ([#135](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/135)) y `2e36171` guía paso a paso para Supabase y la clave de Google ([#137](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/137)).

- _(y el PR de cierre de la fase, con este registro)_

## T13 — Ciclista realista

Con _squash_ (un commit por PR):

- `f6d52e0` · 2026-11-29 · docs(contexto): plan for T13, a realistic rider built in code ([#142](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/142))
- `ede32f7` · 2026-11-29 · feat(world): work out the rider's pose in the domain, with ankle, arms and torso ([#144](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/144), refs #65)
- `f899346` · 2026-11-29 · feat(world): draw a detailed road bike, merged by material ([#145](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/145), refs #65)
- `d74726c` · 2026-11-29 · feat(world): draw a detailed rider with our own kit ([#146](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/146), refs #65)

Del coordinador: `405a9ab` cierre de «Datos en Supabase» ([#141](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/141), mío, fusionado por él) y `99b5335` página de seguimiento ([#143](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/143)).

- `a66a0f8` · 2026-11-29 · docs(contexto): close T13, checked against GitHub Pages ([#147](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/147))

## Fase 8 — Rodillo inteligente (FTMS), con rodillo simulado

Con _squash_ (un commit por PR):

- `e4ac53e` · 2026-12-09 · docs(contexto): decision to bring phase 8 forward with a simulated trainer ([#178](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/178), coordinador)
- `fc28f8f` · 2026-12-09 · docs(contexto): phase 8 plan, smart trainer brought forward with a simulated one ([#179](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/179))
- `07a6cb3` · 2026-12-09 · feat(ftms): FTMS protocol: Indoor Bike Data, features and Control Point orders ([#181](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/181), refs #10)
- `f4c8d9c` · 2026-12-09 · feat(gears): virtual gears for a single-cog trainer, sent as ERG targets ([#182](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/182), refs #180)
- `626ae1e` · 2026-12-09 · feat(sensors): smart trainer over FTMS and a simulated one, measured power first ([#183](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/183), refs #10)
- `50fd768` · 2026-12-09 · feat(trainer): drive the smart trainer: ERG blocks, route grade and virtual gears ([#184](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/184), refs #180, #11, #12)
- _(y el PR de cierre, con este registro; cierra #10, #11, #12 y #180)_

## T19 — Seguridad complementaria

Con _squash_ (un commit por PR):

- `5ffe7b2` · 2026-11-29 · docs(contexto): plan for T19, complementary security ([#148](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/148))
- `64594d7` · 2026-11-29 · fix(cloud): security review, with Supabase rows checked like a backup ([#150](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/150), refs #66)
- `0b8cf15` · 2026-12-04 · feat(security): reject imported files over a size limit, before reading them ([#153](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/153), refs #66)
- `aa41910` · 2026-12-09 · feat(security): optional encrypted backup with a password (T19, step 3) ([#171](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/171), refs #66)
- `0f1de04` · 2026-12-09 · feat(ui): backup reminder in Inicio and Ajustes after 30 days (T19, step 4) ([#172](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/172), refs #66)
- `b9ec31b` · 2026-12-09 · feat(supabase): canary trap mechanism with pg_net alerts and pgTAP tests (T19, step 5) ([#173](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/173), refs #66)
- `335ac4a` · 2026-12-09 · docs(contexto): close T19, checked against GitHub Pages ([#176](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/176), cierra #66)

Del coordinador: `b3d07e5` página de seguimiento ([#149](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/149)).

## Fase 12 — Paisaje real · nivel 3 (datos públicos de España y Francia)

Con _squash_ (un commit por PR), todos con refs #30:

- `97a4c49` · 2026-12-04 · docs(contexto): phase 12 services check and plan with Spanish and French public data ([#154](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/154))
- `a177bb7` · 2026-12-04 · feat(geo): phase 12 regions and EPSG:25830 projection ([#155](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/155))
- `83df63b` · 2026-12-04 · feat(geo): level 3 orthophoto plan, border join and sources (phase 12, 2a) ([#156](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/156))
- `3279027` · 2026-12-04 · feat(world): level 3 orthophoto drawn near the rider (phase 12, 2b) ([#157](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/157))
- `2b46b49` · 2026-12-04 · feat(geo): level 3 fine relief readers, plan and border join (phase 12, 3a) ([#158](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/158))
- `03cd16d` · 2026-12-04 · feat(world): level 3 fine relief downloaded and used in the real heights (phase 12, 3b) ([#159](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/159))
- `76ffbd6` · 2026-12-04 · feat(world): fine ground drawn near the rider with the level 3 relief (phase 12, 3c) ([#161](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/161))
- `73e42d1` · 2026-12-04 · feat(buildings): official building readers, plan and CSP, Bizkaia and Araba checked (phase 12, 4a) ([#162](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/162))
- `5e119a0` · 2026-12-04 · feat(buildings): official buildings downloaded, stored and drawn with OpenStreetMap (phase 12, 4b) ([#163](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/163))
- `a50df77` · 2026-12-04 · feat(world): building colours and façades by use (phase 12, 5) ([#164](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/164))
- `b34551e` · 2026-12-06 · feat(ui): level 3 stretches in the landscape notice and manual screenshots (phase 12, 6) ([#165](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/165))
- `4c79c3b` · 2026-12-09 · fix(tiles): retry passing tile failures, quieter IGN bursts and border-free notice stretches ([#174](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/174))
- `9c00f13` · 2026-12-09 · fix(buildings): read Navarra's nested use and give one-storey naves their typical height ([#175](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/175))

Del coordinador: `cb86f32` precio de las 3D Tiles de Google corregido y Fase 12 con datos públicos ([#152](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/152)) y `37311ff` página de seguimiento ([#160](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/160)). De Dependabot: `bb50e3b` ([#151](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/151)).

- `fcc68a5` · 2026-12-09 · docs(contexto): close phase 12, checked against GitHub Pages ([#170](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/170), cierra #30)

## T23 — Rediseño «tipo juego»

Con _squash_ (un commit por PR), todos con refs #186:

- `db1958f` · 2026-12-09 · feat(ui): game-like top bar, main menu and «Rodar», dark first (T23, 1) ([#188](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/188))
- `7d38337` · 2026-12-09 · feat(ui): sessions, editor and coach plan in the new style (T23, 2) ([#189](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/189))
- `61b658f` · 2026-12-09 · feat(ui): routes and demo in the new style (T23, 3) ([#190](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/190))
- `1f75058` · 2026-12-09 · feat(ui): history list and summary in the new style (T23, 4) ([#191](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/191))
- `b9ea2b2` · 2026-12-09 · feat(ui): restyle sensors and settings for the game-like UI (T23, 5) ([#192](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/192))
- `e92dfd4` · 2026-12-09 · feat(ui): restyle the player and race view for the game-like UI (T23, 6) ([#193](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/193))

Falta el PR de las capturas finales (manual completo y `t23-final-*.png`), que cierra #186.

## T24 — Rendimiento del 3D

Con _squash_, todos con refs #196:

- `3c33114` · 2026-12-11 · feat(world): automatic 3D quality from the measured frame rate (T24, 1) ([#197](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/197))
- `992c7e9` · 2026-12-11 · feat(ui): name the Sensores and Ajustes buttons and draw a real cog (T24, 5) ([#199](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/199))
- `37a87bf` · 2026-12-11 · feat(world): optional fps counter in the 3D view (T24, 2) ([#200](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/200))
- `2ed320b` · 2026-12-11 · perf(world): smooth out 3D spikes and change quality level on the same canvas (T24, 3) ([#201](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/201))

## T25 — Mejoras generales

Con _squash_, un PR por punto (#202–#211):

- `a840a0b` · 2026-12-11 · feat(routes): clearer demo with real landscape first and a world label (T25, 1) ([#212](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/212))
- `76bacae` · 2026-12-11 · test(e2e): end-to-end Playwright test in CI with invented data (T25, 2) ([#213](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/213))
- `85bf66f` · 2026-12-21 · feat(home): first-time guide in Inicio, and T24 closed in the context (T25, 3) ([#219](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/219))
- `9b5e387` · 2026-12-21 · feat(routes): import KML and TCX routes, heights from the relief when missing (T25, 5) ([#221](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/221))
- `c31793b` · 2026-12-21 · feat(player): keyboard shortcuts with a help, and basic accessibility (T25, 7) ([#223](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/223))
- `9be57bc` · 2026-12-21 · feat(world): ghost with an outline and its gap on the profile (T25, 4) ([#220](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/220))
- `66ec394` · 2026-12-21 · feat(world): colour OpenStreetMap buildings by their use like the official ones (T25, 6) ([#222](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/222))
- `48ab5e8` · 2026-12-21 · perf(world): detailed trees near the rider and light impostors far away (T25, 8) ([#224](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/224))
- `fc5c36d` · 2026-12-21 · ci: run the end-to-end job in Playwright's own image (T25) ([#225](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/225))
- `4a48156` · 2026-12-21 · perf(ui): split the code per section and preload the 3D on entering Rodar (T25, 9) ([#227](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/227))
- `8052385` · 2026-12-21 · feat(ui): clear messages for errors and empty or loading states (T25, 10) ([#230](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/230))

El cierre (contexto, capturas del manual y `pruebas/capturas/t25-final-*.png`) va en el PR `docs: close T25`.

## Documentación de contexto (`docs/contexto/`) desde `3250f48`

Commits de Claude en la nube (tareas, decisiones, estudios y página de seguimiento) y del agente de VS Code (estado y registro), que no estaban en ninguna fase:

- `fd5fa65` · 2026-11-27 · docs(contexto): note tasks T0–T6 and answers of 2026-11-27
- `176a5ec` · 2026-11-27 · docs(contexto): note roadmap proposal, GitHub, database and DIY trainer
- `0eb5b21` · 2026-11-27 · docs(contexto): Supabase without own backend, trainer to buy, private repo
- `df693d4` · 2026-11-27 · docs(contexto): propose execution order 9, 13, 14, 15a, then 10–12
- `4f10fa8` · 2026-11-27 · docs(contexto): confirm execution order, Supabase for Strava, buy a trainer
- `94ab5f7` · 2026-11-27 · docs(contexto): note what sharing the project means for Strava uploads
- `ad32059` · 2026-11-27 · docs(contexto): Strava flow for a single user and FIT for the coach
- `fc11f55` · 2026-11-27 · docs(contexto): Strava upload happens automatically on save
- `28e2ade` · 2026-11-27 · docs(contexto): note how the Strava API app is created and where the secret goes
- `0972364` · 2026-11-27 · docs(contexto): correct Strava API, now only for subscribers
- `def98fa` · 2026-11-27 · docs(contexto): note why going through iGPSPORT does not help with Strava
- `26591e8` · 2026-11-27 · docs(contexto): Strava via file download on save and manual upload (option b)
- `1dcf14f` · 2026-11-27 · docs(contexto): note README rewrite and a user manual for the whole app (T11)
- `ce4b946` · 2026-11-27 · docs(contexto): note tasks T12–T20 and the user's notes of 2026-11-28
- `d801afd` · 2026-11-27 · docs(contexto): place tasks T12–T20 in the execution order
- `872aa72` · 2026-11-27 · docs(contexto): add the tracking page source and link it
- `07792f8` · 2026-11-27 · docs(contexto): context bombs, curves first and data in Supabase
- `1876f6c` · 2026-11-27 · style(contexto): format the tracking page
- `c44b779` · 2026-11-27 · docs(contexto): T0 done, phase 9 current, T1 in review in PR #33
- `4a3ea52` · 2026-11-27 · docs(contexto): review of PR #33 and a clearer work split
- `e25ad76` · 2026-11-27 · docs(contexto): coach instructions at the end; make the ghost easier to see
- `e7f9270` · 2026-11-27 · docs(contexto): PR #35 for T12 in the log, phase plan and task status
- `4256c85` · 2026-11-27 · docs(contexto): tracking page with T1 done and T12 in review
- `b631779` · 2026-11-27 · docs(contexto): T12 review fixes in the phase plan, log and session
- `61fa23b` · 2026-11-27 · docs(contexto): T12 approved on the tracking page
