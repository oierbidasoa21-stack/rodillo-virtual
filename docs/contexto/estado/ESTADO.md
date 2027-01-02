# Estado del proyecto

_Última actualización: 2027-01-02 (T28, ciclista con aspecto de persona, en PR)._

**Forma de trabajar:** en automático, sin pedir aprobación. El coordinador (Claude en la nube) reparte las tareas al agente de cambios, que trabaja con una rama y un PR por issue; el coordinador revisa y fusiona con _squash_. Desde la Fase 13 nadie sube directo a `main`. **Solo ordenador**: no hay móvil.

## En una frase

Las **fases 0 a 7 están hechas y publicadas** en https://oierbidasoa21-stack.github.io/rodillo-virtual/, más las mejoras de después (realismo 3D, forma y fatiga, fantasma, voz, plan del entrenador, Docker y pantalla completa). **Las fases 9 (mantenimiento), 13 (GitHub profesional), 14 (Docker de producción y seguridad), 15a (mejoras aceptadas), 10 y 11 (paisaje real, niveles 1 y 2), 15b (FIT y sugerencias de zonas), «Datos en Supabase», la 12 (paisaje real, nivel 3 con datos públicos de España y Francia) y las tareas T14 (crear una ruta en un mapa) y T13 (ciclista realista) y T19 (seguridad complementaria) están cerradas: el orden de ejecución está terminado.** Orden de ejecución: 9 → 13 → 14 → 15a → 10 → T14 → 11 → 12 → 15b → Datos en Supabase → T13 → T19; la 8 queda en espera hasta que llegue el rodillo FTMS que el usuario va a comprar. El repo se queda público (T3 descartada) y la licencia es «todos los derechos reservados» (decisiones del 2026-11-28). Las fases 3 a 7 están comprobadas con **sensores simulados**; falta probarlas con hardware real.

## Fases

| Fase            | Qué trae                                                                                                                                                             | Estado                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 0               | Base: Vite + React + TS, lint, tests, CI y despliegue en GitHub Pages                                                                                                | ✅ Hecha                                                                                             |
| 1               | Port de la v1: zonas por pulso, biblioteca, editor, player con voz y pitidos, contador de 10″, resumen, historial                                                    | ✅ Hecha                                                                                             |
| 2               | PWA: instalable y sin conexión, aviso de actualización, almacenamiento persistente                                                                                   | ✅ Hecha · falta tu prueba de instalación en el ordenador                                            |
| 3               | Sensores Bluetooth: pulsómetro y velocidad/cadencia, sensores simulados, reconexión                                                                                  | ✅ Hecha con simulados · falta prueba con hardware                                                   |
| 4               | Potencia estimada (curvas de rodillo), ramp test con FTP, NP/IF/TSS/kJ, bloques por potencia, copia de seguridad                                                     | ✅ Hecha con simulados · falta prueba con rodillo real                                               |
| 5               | Rutas 2D: GPX, 3 rutas inventadas, vista de carrera, perfil, minimapa, modo potencia y modo rueda, sesión sobre ruta                                                 | ✅ Hecha con simulados · falta prueba con hardware                                                   |
| 6               | Grabación a 1 Hz, recuperar sesión, exportar TCX, detalle con gráficas, `.zwo`                                                                                       | ✅ Hecha con simulados · falta subir un TCX real                                                     |
| 7               | Mundo 3D (Three.js): carretera desde la altimetría, ciclista, escenario, HUD                                                                                         | ✅ Hecha · falta verla en tu portátil                                                                |
| 8               | Rodillo inteligente FTMS: lectura, ERG y simulación                                                                                                                  | ✅ Hecha con rodillo simulado (2026-12-09) · falta la prueba con el D500 (lista en pendientes)       |
| 9               | Mantenimiento: zonas Z1…Z6, curvas suaves, seguimiento al día, README y manual                                                                                       | ✅ Cerrada (2026-11-28)                                                                              |
| 13              | GitHub profesional: archivos estándar, plantillas, milestones, CodeQL y Scorecard, commitlint, release-please                                                        | ✅ Cerrada (2026-11-28) · ajustes de GitHub del usuario tras la Fase 12 (#82)                        |
| 14              | Docker de producción y seguridad: nginx sin root, CSP y cabeceras, imágenes y acciones fijadas, Trivy y `npm audit`, GHCR firmada, Caddy                             | ✅ Cerrada (2026-11-28)                                                                              |
| 15a             | Mejoras aceptadas: calidad del 3D, pulso máximo, Strava sin API, reconexión de Bluetooth, transiciones, anillo de zonas, fantasma visible, Inicio                    | ✅ Cerrada (2026-11-28) · reconexión de Bluetooth sin probar con hardware (#19)                      |
| 10              | Paisaje real, nivel 1: relieve y foto de satélite de la zona en las rutas GPX, descargados a petición y guardados sin conexión, con aviso de privacidad y atribución | ✅ Cerrada (2026-11-28) · comprobada en GitHub Pages; falta verla con un GPX del usuario             |
| 11              | Paisaje real, nivel 2: edificios, bosques, agua y carreteras de OpenStreetMap sobre el relieve real, con una consulta a Overpass por descarga y atribución ODbL      | ✅ Cerrada (2026-11-29) · falta verla con un GPX del usuario y Overpass real (ver fase)              |
| 15b             | Mejoras aceptadas: exportar FIT (codificador propio), esfuerzo percibido 1–10, test de umbral 30′ y sugerencias de zonas que el usuario aplica o descarta            | ✅ Cerrada (2026-11-29) · falta probar un test con banda real                                        |
| Supabase        | Datos en Supabase: copia sincronizada en el proyecto del usuario (RLS en todas las tablas), enlace mágico, cola sin conexión                                         | ✅ Cerrada (2026-11-29) · falta que el usuario entre con su correo y cierre el registro              |
| 12              | Paisaje real, nivel 3: ortofoto, relieve fino y edificios oficiales de España y Francia junto a la carretera, unidos en la frontera, con fachadas según el uso       | ✅ Cerrada (2026-12-09) · comprobada en GitHub Pages; falta la prueba con el GPX del usuario         |
| T19             | Seguridad complementaria: revisión, límites al importar, copia cifrada, recordatorio de copia y trampas en Supabase (solo el mecanismo)                              | ✅ Cerrada (2026-12-09) · comprobada en GitHub Pages; falta que el usuario ponga y pruebe su señuelo |
| T23             | Rediseño «tipo juego»: barra superior fija, menú principal con escena 3D y tarjetas, sección Rodar, oscuro por defecto y todas las pantallas con los nuevos tokens   | ✅ Hecha (2026-12-09) · capturas finales para el usuario en `pruebas/capturas/t23-final-*.png`       |
| T24             | Rendimiento del 3D: calidad automática (resolución y nivel en vivo), contador de fps, picos de trabajo repartidos entre fotogramas, botones de la barra con nombre   | ✅ Cerrada (2026-12-11) · falta verla en el portátil del usuario con el contador de fps              |
| T25             | Mejoras generales: demo clara, E2E en CI, primera vez, fantasma, KML y TCX, colores OSM, atajos, árboles, carga por secciones y errores claros                       | ✅ Cerrada (2026-12-21) · capturas finales en `pruebas/capturas/t25-final-*.png`                     |
| T28             | Ciclista con aspecto de persona: cuerpo MakeHuman (CC0) con esqueleto, equipación propia, casco, bici detallada, pedaleo por IK, tres niveles y cámara cercana       | 🔄 En PR (2027-01-02) · falta verlo en el portátil del usuario                                       |
| ~~9 (antigua)~~ | ~~Pruebas en móvil~~                                                                                                                                                 | ❌ Descartada (solo ordenador)                                                                       |

GitHub tiene un **milestone por fase** y otro, **«Pruebas con hardware real»**, con las pruebas que faltan. Los milestones de las fases 9, 13, 14, 15a, 15b, Datos en Supabase y Tareas sueltas los crea el workflow `Milestones`, que coloca cada issue según su etiqueta `fase-*`. Las tareas pendientes están como **issues** dentro de su milestone.

## Qué funciona hoy (resumen)

- Biblioteca con 10 sesiones (8 por pulso de la v1 y 2 por potencia) y sesiones propias con editor (bloques por zona de pulso o % del FTP, repeticiones).
- Player a pantalla completa: zona u objetivo de potencia, reloj, perfil, voz y pitidos, +1′, saltar, contador de pulso de 10″, Wake Lock.
- Sensores Bluetooth (pulso, velocidad y cadencia) y **sensores simulados** en Ajustes → Desarrollo.
- Potencia estimada con 7 curvas de rodillos de fluido (con fuente) o curva personalizada; ramp test que estima el FTP; zonas Coggan.
- Rutas: 3 inventadas + importar GPX; vista de carrera con HUD, perfil y minimapa; modo potencia (física) o modo velocidad de rueda (sin potencia); sesión sobre ruta con vueltas.
- Resumen e historial: tiempo en zona (bloques o pulso medido), carga, kcal, potencia (NP, IF, TSS, kJ), distancia y desnivel.
- PWA instalable y sin conexión; copia de seguridad completa (exportar/importar JSON).
- Vista 3D al rodar (carretera desde la altimetría, terreno, árboles, un ciclista detallado sobre una bici de carretera de 700×32 y cámara) con el HUD encima, y **Demo 3D** sin sensores en Rutas.
- **Crear una ruta en el mapa**: puntos sobre un mapa de calles, recorrido por carreteras con BRouter (aviso antes), altitud del relieve real y guardada como una ruta importada.
- **Paisaje real** en rutas GPX: relieve y foto de satélite de la zona en la vista 3D, a petición (aviso de privacidad), sin conexión una vez bajado y con atribución. Encima, lo que tiene **OpenStreetMap**: edificios con su altura (o aproximada), árboles solo en los bosques del mapa, lagos, ríos y carreteras de alrededor.
- **Inicio** «tipo juego» (T23): escena 3D, «Empezar a rodar», sesión libre y tarjetas de workout, ruta y semana; barra superior fija con las secciones e iconos de sensores; tema oscuro por defecto. Pulso máximo por sesión o bloque con aviso inmediato. Descarga del TCX al guardar y botón para subirlo a Strava. Calidad del 3D en Ajustes.
- **FIT** (por defecto) o TCX de cada sesión, para Strava, Garmin Connect o el entrenador. **¿Cómo de duro ha sido?** (1–10) al terminar. **Test de umbral 30′** y **sugerencias de zonas** en Ajustes, que nunca se aplican solas.
- **Cuenta y sincronización** (Ajustes): con el enlace mágico al correo, los datos se copian en el proyecto de Supabase del usuario y se recuperan en otro ordenador; sin sesión o sin conexión, todo sigue en el navegador.
- **T25**: asistente de primera vez en Inicio; demo que dice si es paisaje real o mundo inventado y qué le falta; fantasma con contorno y diferencia en el perfil; importar rutas KML y TCX (sin altitud, del relieve); edificios de OSM coloreados por uso; atajos de teclado en el player con ayuda («?») y contraste AA; árboles detallados cerca e impostores lejos; cada sección se carga al abrirla y el 3D se precarga al entrar en Rodar; errores con mensaje claro (el 3D cae a 2D sin parar la salida) y nunca una pantalla en blanco. Una prueba de extremo a extremo con Playwright corre en cada PR.
- Grabación segundo a segundo de cada sesión; «Sesión sin terminar» para retomar o guardar lo que se cerró a medias; detalle en el historial con gráficas, exportar TCX y borrar; importar y exportar `.zwo`.

## Próximos pasos

1. **Fase 8** solo si el usuario compra un rodillo inteligente (pendiente de que lo diga).
2. Mejoras que pida el usuario (ver `pendientes/PENDIENTES.md`).
3. Cuando haya hardware: las pruebas del milestone «Pruebas con hardware real».

_2026-12-21: **T25 (mejoras generales) cerrada** en #212, #213, #219–#225, #227 y #230: los diez puntos, un PR cada uno, más la imagen oficial de Playwright para el job de E2E. Juego de capturas para el usuario en `pruebas/capturas/t25-final-*.png`._

_2026-11-26: vista 3D más realista (sombras, texturas, cielo con nubes, líneas laterales y balizas). El usuario ha probado el pulsómetro real (funciona) y ha importado una ruta GPX._

_2026-11-26 (2): segunda ronda de realismo 3D: montañas en el horizonte, vegetación densa con matorrales y rocas, ciclista detallado que se inclina en las curvas y cámara que acompaña._

_2026-11-26 (3): público animando en los bordes, quitamiedos, rodadas, arcén de grava y hora del día en la vista 3D._

_2026-11-26 (4): mejoras de entrenamiento: forma y fatiga en Historial, fantasma en las rutas, avisos de voz y plan del entrenador (informe y plan semanal con el agente del usuario). Ver `fases/mejoras-entrenamiento.md` y `docs/agente-entrenador.md`._

_2026-11-27: imagen Docker (`Dockerfile`, `compose.yaml`, `docker/nginx.conf`) y `docs/ESTRUCTURA.md` con qué es cada carpeta y archivo._

_2026-11-27 (2): el usuario pide **apuntar, no hacer**, una lista de tareas para su agente de cambios: fusionar el PR #31 (plan de los niveles de realismo, fases 10–12), zonas Z1…Z6, seguimiento al día, modo local con repo privado, Docker de producción, Fase 8 y AWS. Ver `pendientes/PENDIENTES.md` (T0–T6) y `estudios/2026-11-27-rodillo-inteligente-produccion-aws.md`._

_2026-11-27 (3): más tareas apuntadas: propuesta de roadmap (fases 9 y 13–15), GitHub profesional (T7), base de datos centralizada (T8, en estudio), rodillo casero (T9, en estudio). **Reparto:** Claude en la nube hace de intermediario y el agente de VS Code hace los cambios._

_2026-11-28: el agente de VS Code fusiona el PR #31 (plan de las fases 10–12) y el #32 (roadmap: «Fase actual: 9» y orden de ejecución). **T1 (zonas Z1…Z6) hecha en el [PR #33](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/33)**, con CI en verde y **abierto para que lo revise Claude en la nube** (no se fusiona sin revisión). 322 tests. Siguiente tarea de la Fase 9 tras la revisión: T12 (curvas suaves) o T2._

_2026-11-28 (2): PR #33 (T1, zonas Z1…Z6) revisado por Claude en la nube y fusionado. **T12 (curvas suaves) hecha en el [PR #35](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/35), abierto para revisión.** Plan y estado de la Fase 9 en `fases/fase-9-mantenimiento.md`. 328 tests._

_2026-11-28 (3): PR #35 (T12, curvas suaves) revisado dos veces y fusionado; Deploy en verde y demo comprobada en la web publicada. **T2 (seguimiento al día) en el [PR #36](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/36), abierto para revisión**: el `ROADMAP` ya recoge todas las fases y tareas apuntadas (13, 14, 15a, 15b, T14, T13, T19 y lo que está en espera). Queda T11 para cerrar la Fase 9._

_2026-11-28 (4): el agente de cambios pasa a ser una sesión en la nube lanzada y coordinada por Claude en la nube (regla 9 de `CLAUDE.md`); el usuario solo revisa. **T11 (README y manual) en el [PR #67](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/67), abierto para revisión**: `README.md` corto y [`docs/MANUAL.md`](../../MANUAL.md) con 12 apartados y capturas. Con T11 fusionada, la Fase 9 queda completa y la siguiente es la 13 (GitHub profesional)._

_2026-11-28 (5): PR #67 (T11) revisado por el coordinador. Con él se cierran T11 (issue #37) y la **Fase 9**; no hay milestone que cerrar, porque desde la nube no se crean (lo hará el workflow del issue #43 en la Fase 13). Las tareas pendientes del `ROADMAP` ya tienen issues con etiqueta de fase (#38–#66). **Siguiente: Fase 13 (GitHub profesional).**_

_2026-11-28 (6): **Fase 13 (GitHub profesional) cerrada**, en 7 PR (#68–#71, #79–#81) más este de cierre: archivos estándar con licencia «todos los derechos reservados», plantillas de issue y PR, Dependabot, etiquetas, milestones automáticos, CodeQL, Scorecard, commitlint, release-please (desde la 0.9.0) e insignias. Todo entra en `main` por PR con *squash*. **Pendiente del usuario tras la Fase 12:** los ajustes de GitHub de `pendientes/pasos-usuario-fase-13.md` (issue #82). Siguiente: actualizaciones mayores de Dependabot (#72–#78) y la **Fase 14**._

_2026-11-28 (7): **Fase 14 (Docker de producción y seguridad) cerrada** en #86, #88–#93: nginx sin root y de solo lectura, CSP estricta (también en GitHub Pages con `<meta>`, comprobada contra la web publicada), imágenes y acciones fijadas por hash, Trivy y `npm audit` en CI, imagen en GHCR con SBOM y firma (cuando haya versiones), perfil `prod` con Caddy y `docs/despliegue/`. vite-plugin-pwa 2.0 comprobado en la web publicada. Siguiente: **Fase 15a**._

_2026-11-28 (8): **Fase 15a (mejoras aceptadas) cerrada** en #98–#102, #104 y #105: calidad del 3D, pulso máximo con aviso inmediato, Strava sin API (descarga al guardar), reconexión de Bluetooth sin preguntar, transiciones y cuenta atrás, anillo de zonas, fantasma más visible y pestaña Inicio. El arco de meta (T16) quedó descartado por el usuario. Siguiente: **Fase 10 (paisaje real)**._

_2026-11-28 (9): **Fase 10 (paisaje real, nivel 1) cerrada** en #108–#113: relieve real y foto de satélite de la zona en las rutas GPX, descargados a petición, guardados sin conexión, con aviso de privacidad, atribución y CSP abierta solo a los dos servidores de teselas. Comprobada contra GitHub Pages. Siguiente: **T14 (crear una ruta en un mapa)**._

_2026-11-28 (10): **T14 (crear una ruta en un mapa) cerrada** en #115, #116, #118 y #119: mapa propio con la capa OSM de EOX, recorrido con BRouter (único origen nuevo en la CSP, una petición por cálculo y con aviso), altitud del relieve de la Fase 10. Comprobada contra GitHub Pages. Siguiente: **Fase 11 (paisaje real, nivel 2: OpenStreetMap)**._

_2026-11-29: **Fase 11 (paisaje real, nivel 2: OpenStreetMap) cerrada** en #121, #123, #124 y #125: una consulta a Overpass por descarga (único origen nuevo en la CSP), Dexie v8 con los objetos, edificios extruidos sobre el relieve, árboles solo en los bosques del mapa, agua y carreteras de alrededor, todo apoyado en la malla del terreno. Mejora futura anotada: edificios con color y textura por tipo. Siguiente: **Fase 12** (opcional, con clave de Google) o **15b**._

_2026-11-29 (2): **Fase 15b (mejoras aceptadas) cerrada** en #127, #129, #130, #131 y #132: FIT con un codificador propio (el SDK de Garmin solo en los tests, por su licencia), esfuerzo percibido 1–10, test de umbral 30′ y tarjeta de sugerencia de zonas. Comprobada contra GitHub Pages. Siguiente: **Datos en Supabase (#63)**, primero el plan; la Fase 12 espera la clave de Google._

_2026-12-09 (3): **Fase 8 (rodillo inteligente FTMS) hecha con un rodillo simulado**, adelantada por decisión del usuario, en #179 y #181–#184: protocolo FTMS, marchas virtuales para un rodillo de un solo piñón (como el Van Rysel D500, enviadas como ERG), sensor de rodillo real y simulado con la potencia medida por delante de la estimada, ERG en las sesiones por potencia, pendiente o marchas en las rutas, y el ajuste «Cambios virtuales». Comprobada contra GitHub Pages. La prueba con el rodillo real tiene su lista en pendientes._

_2026-12-09 (2): **T19 (seguridad complementaria) cerrada** en #150, #153 y #171–#173: revisión de seguridad, límites al importar, copia cifrada con contraseña (PBKDF2 y AES-GCM), recordatorio de copia a los 30 días y trampas en Supabase (solo el mecanismo; el señuelo, la URL y las claves los pone el usuario en su proyecto). Pasos 2–4 comprobados contra GitHub Pages. Antes, dos arreglos de la Fase 12 tras la prueba del coordinador con la ruta real: reintentos y «sin datos» de la Géoplateforme (#174) y la lectura de Navarra con las naves de una planta a su altura típica (#175). Falta del usuario: probar su señuelo y mirar la ortofoto en rasante en su GPU (T22)._

_2026-12-09: **Fase 12 (paisaje real, nivel 3 con datos públicos de España y Francia) cerrada** en 11 PR (#154–#165): servicios y plan, regiones y EPSG:25830, ortofoto PNOA y BD ORTHO por bloques cerca del ciclista, relieve fino (MDT de 5 m y RGE ALTI, con malla fina cerca del ciclista), edificios oficiales de seis servicios (Catastro, Navarra, Gipuzkoa, Bizkaia, Araba y BD TOPO) sin duplicados con OSM, fachadas según el uso y aviso por tramos. Dexie v10 (tabla `buildings`). Comprobada contra GitHub Pages con rutas inventadas (`fase12-edificios.mjs`, `fase12-relieve.mjs` y `fase14-csp.mjs`, sin errores ni violaciones de la CSP). **Falta la prueba del coordinador con el GPX real del usuario** (cruza Irún, Bera y Urrugne). Siguiente: **T19, pasos 3–6** (copia cifrada, recordatorio de copia, trampas en Supabase y cierre)._
