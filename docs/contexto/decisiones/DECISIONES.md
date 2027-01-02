# Decisiones

Cada decisión con su fecha, quién la tomó (**usuario** o **técnica**, propuesta por Claude y aceptada) y el motivo. Las más recientes, al final.

## 2026-10-02 — Arranque y Fase 0

- **Usuario · Cuenta de GitHub `oierbidasoa21-stack`**, no `oierfernandezg`: es la cuenta con sesión en `gh`. Repo `rodillo-virtual`.
- **Usuario · Repo público**, para poder usar GitHub Pages gratis. Los datos personales que quedaron en la v1 de referencia y en el historial de git **se dejan así**, sin reescribir el historial.
- **Usuario · Peso y zonas fuera del repo**: en `config/athlete.local.json` (ignorado), con `config/athlete.example.json` como esquema.
- **Técnica · TypeScript fijado en `~6.0`**: typescript-eslint no admite TS 7.
- **Técnica · Un solo workflow de CI** y luego, a petición del usuario, **`Deploy` separado con `paths-ignore`** para `docs/**` y `*.md` (los cambios de documentación no redespliegan; el lint sigue corriendo en todo).

## 2026-10-02 — Fase 1

- **Usuario · Peso y zonas en la app**: valores de ejemplo por defecto; se editan en Ajustes o se **importa `athlete.json`**. Se guardan en IndexedDB.
- **Usuario · Fuentes Barlow autoalojadas** con `@fontsource` (sin Google Fonts).
- **Usuario · `fake-indexeddb`** para testear la capa de almacenamiento.
- **Técnica · Player como máquina de estados pura** que emite eventos; la UI y el audio solo reaccionan. El tiempo que sobra de un tick pasa al bloque siguiente.
- **Técnica · Al editar una zona se ajusta la vecina** para que no queden huecos.
- **Técnica · El contador de 10″ siempre pita**, aunque los pitidos estén apagados.

## 2026-10-02 — Fase 2 y cambio de enfoque

- **Usuario · Fase PWA insertada como Fase 2** y renumeración del resto.
- **Usuario · `vite-plugin-pwa`**.
- **Técnica · Actualizaciones en modo «aviso»**: nunca se recarga sola; el aviso espera si hay una sesión o el editor abierto.
- **Usuario · Probar solo en el ordenador (Chrome en Windows)**. El móvil pasa a una fase final aparte (Fase 9). Los criterios de «hecho» se comprueban en el ordenador.
- **Usuario · Fase 2 cerrada sin su prueba de instalación**: la hará más adelante.

## 2026-10-02/03 — Fase 3

- **Usuario · `@types/web-bluetooth`**.
- **Usuario · Circunferencia de rueda en la Fase 3**, por defecto **2155 mm (700×32)**. Bici: Van Rysel EDR AF.
- **Usuario · Sensores simulados también en la web publicada**, tras un interruptor en Ajustes → Desarrollo, siempre marcados como SIMULADO.
- **Usuario · Sin hardware todavía**: la fase se cierra con simulados y la prueba real queda pendiente.
- **Técnica · Los sensores simulados generan paquetes en bytes** que pasan por los mismos decodificadores que los reales.

## 2026-10-03 — Fase 4

- **Usuario · Curvas de rodillo**: lista de modelos con fuente verificable + curva personalizada. Por defecto ninguna (sin potencia).
- **Usuario · Objetivos de potencia en % del FTP** (banda ±5 %).
- **Usuario · Ramp test estándar**: 5′ a 100 W, +20 W/min, FTP = 75 % del mejor minuto.
- **Usuario · Una fase con 3 revisiones**.
- **Usuario · Copia de seguridad completa** (sesiones, historial, ajustes) antes de seguir.
- **Técnica · Solo rodillos de fluido** en la lista (coeficientes de GoldenCheetah); los magnéticos dependen del nivel de resistencia.
- **Técnica · `zoneId` → `target`** en los bloques, con migración Dexie v1 → v2.
- **Técnica · El simulador vuelve a su estado** al terminar una sesión.

## 2026-10-03 — Fase 5

- **Usuario · 3 rutas inventadas** en la app; los GPX propios se importan y no van al repo.
- **Usuario · Minimapa en SVG sin mapa de fondo** (funciona sin conexión).
- **Usuario · Sin potencia no se rueda en modo potencia**, pero **sí en un modo «por velocidad de rueda»**, siempre marcado como «sin potencia».
- **Usuario · En sesión sobre ruta, la ruta da vueltas** hasta que acaba la sesión.
- **Usuario · El modo activo siempre visible** en la vista de carrera.
- **Técnica · Altitud suavizada con media triangular de ±50 m** (una media simple dejaba bordes del 60 % con picos de GPS).

## 2026-11-25 — Organización

- **Usuario · Milestones en GitHub** para organizar el trabajo: uno por fase, más «Pruebas con hardware real». Las tareas pendientes como issues.
- **Usuario · Carpeta `docs/contexto/`** con todo el contexto, actualizada tarea a tarea.
- **Técnica · Artefacto de Claude como «app instalable»: no sirve como sustituto de la PWA.** El visor de artefactos bloquea las APIs de dispositivo (Web Bluetooth incluida), no permite service worker ni manifest propios y no deja hacer peticiones a otros sitios. Se puede fijar en la barra lateral de claude.ai, pero no instalar como app del sistema. La app instalable es la PWA de GitHub Pages.
- **Usuario · Sin artefacto**: no se hará demo como artefacto de Claude.
- **Usuario · Trabajo en automático**: Claude hace todo sin pedir aprobación: planes (escritos en `docs/contexto/fases/`), decisiones de diseño (anotadas aquí), dependencias nuevas (explicadas), commits, push y fast-forward a `main`. Solo pregunta lo que únicamente el usuario puede saber (equipo, compras).
- **Usuario · Solo ordenador**: no hay móvil en el proyecto. Se elimina la Fase 9 del roadmap y se cierran su milestone y sus issues como «no planificado».
- **Usuario · Se mantiene el formato `.zwo` en la Fase 6** tras explicarle qué es (archivo de sesiones estructuradas que usan muchas apps de rodillo).

## 2026-11-25 — Fase 6 (grabación y exportación)

- **Técnica · TCX en vez de FIT**: es texto, lo aceptan Strava, Garmin Connect e intervals.icu y se genera sin dependencias.
- **Técnica · La grabación vive en `src/recording/`**, código puro con tests, como pide `CLAUDE.md`.
- **Técnica · Retomar abre en pausa** y el tiempo con la app cerrada no cuenta; el TCX lleva el tiempo en movimiento.
- **Técnica · Potencia grabada siempre que haya curva de rodillo**, también en modo rueda.
- **Técnica · Gráficas en SVG propio**, una por dato con el mismo eje de tiempo y cruz compartida (nunca dos escalas en una gráfica). Sin librería, para no aumentar el peso de la app.
- **Técnica · `.zwo`**: rampas en escalones de 1′; bloques por pulso exportados como `FreeRide` con la zona en un mensaje, que esta app recupera al importar; `FreeRide` ajeno → pulso L2 y `MaxEffort` → pulso VO2, con aviso.

## 2026-11-25 — Fase 7 (mundo 3D)

- **Usuario · «Termina de completar todo» y una demo** de cómo se ve. La Fase 8 se deja para cuando diga si compra un rodillo inteligente (el roadmap la condiciona a eso).
- **Técnica · Dependencias `three` y `@react-three/fiber`** (las del plan de `CLAUDE.md`). Sin `@react-three/drei`: la cámara, el cielo y las instancias se escriben a mano en pocas líneas y así la app pesa menos.
- **Técnica · El 3D se carga aparte** (`React.lazy`): la app abre igual de rápido y el trozo 3D (931 kB) se descarga al abrir la vista y queda guardado para usarla sin conexión.
- **Técnica · Geometría en `src/domain/world/`**, pura y testeada en Node; la UI solo la convierte en mallas.
- **Técnica · Suelo con dos capas** (carretera cercana ponderada por distancia + campo lejano suavizado) para que no haya acantilados lejos de la carretera ni el suelo tape la carretera en las herraduras.
- **Técnica · Demo dentro de la app**, marcada como DEMO, a 200 W simulados y sin grabar ni guardar nada: enseña el 3D sin sensores sin mezclar datos inventados con los reales.
- **Técnica · Vista 3D por defecto al rodar** (si hay WebGL), con botón para volver a 2D. No se guarda la preferencia.

## 2026-11-26 — Más realismo en la vista 3D

- **Usuario · Pide que el 3D sea más realista.** Se mejora lo que más se nota sin bajar los fps: sombras, texturas, cielo, marcas viales y balizas.
- **Técnica · Texturas generadas en el navegador** (ruido, `ui/world/textures.ts`) en vez de imágenes: no pesan en la descarga ni tienen licencias.
- **Técnica · Sol con sombras que siguen a la cámara** (caja de 80 m, mapa de 2048 px ajustado a texel para que no tiemblen): sombras nítidas cerca sin coste grande.
- **Técnica · Balizas cada 50 m en los arcenes**: dan sensación de velocidad, como en las carreteras de montaña.
- **Usuario · «Lo más realista posible».** Segunda ronda:
  - **Horizonte**: el terreno se nivela en su borde y un anillo de tierra con montañas (prados, bosque, roca y nieve por altura) llega hasta 6 km; la niebla va de 250 a 6000 m para que se vean a lo lejos difuminadas.
  - **Vegetación a lo largo de la carretera** (320 árboles/km, matorrales y rocas) en vez de repartida por toda la caja de la ruta, que en rutas largas dejaba el paisaje vacío. Tres tipos de árbol, girados y teñidos al azar con semilla.
  - **Ciclista**: brazos, manillar, sillín, zapatillas y ruedas con llanta y radios. Se inclina en las curvas con tan(α) = v²/(g·R) y balancea al pedalear.
  - **Cámara**: acompaña un 30 % la inclinación y abre el campo de visión hasta 8° con la velocidad (sensación de velocidad).
- **Usuario · Personas en los bordes animando.** Público colocado como en las carreras de verdad: mucho en subidas (>3 %), curvas y los 200 m de salida y llegada, poco en llanos, en grupos de 1 a 4 en el arcén y mirando a la carretera. Se animan solo los que están a menos de 250 m y saltan cuando el ciclista pasa a menos de 45 m. Instanciados (5 mallas para todo el público). Son decorado: no son datos ni otros ciclistas.
- **Técnica · Quitamiedos** en el exterior de curvas de radio < 90 m; **rodadas** en el asfalto (textura que abarca el ancho de la carretera); **arcén de grava** con textura propia.
- **Técnica · Hora del día** (mañana, mediodía, atardecer) en un selector de la vista 3D; no se guarda. Las etiquetas viven en `ui/world/timeOfDay.ts`, sin Three.js, para no meterlo en el paquete principal.

## 2026-11-26 — Mejoras de entrenamiento

- **Usuario · Elige forma y fatiga, fantasma y avisos de voz**, y propone conectar la app con el agente que le plantea los entrenamientos.
- **Técnica · Condición/fatiga/frescura** con el modelo clásico de carga crónica (42 d) y aguda (7 d) sobre la carga por pulso que ya se guardaba. Sus bandas de lectura se doblan respecto a las de TSS porque una hora en L2 da 120 de carga (≈ 2× TSS). Nombres en español sin marcas registradas.
- **Técnica · Fantasma desde la grabación** de la salida más rápida (velocidad media) de al menos 1 km en la misma ruta, sin sensores simulados: no inventa nada. Se dibuja translúcido 1,3 m a la izquierda; la diferencia va en una etiqueta y no en el HUD (la rejilla de 5×2 casillas está llena).
- **Técnica · Avisos de voz** con pausas para no agobiar: el pulso se juzga tras 60 s del bloque, avisa tras 25 s fuera y no repite antes de 90 s; en recuperación nunca pide apretar. Las subidas (≥ 2,5 % en 100 m, ≥ 300 m y 15 m) se detectan de la ruta.
- **Técnica · Puente con el agente sin servidor**: informe Markdown con JSON para copiar y plan en JSON (`rodillo-virtual/plan@1`, claves en español) para pegar. La app extrae el JSON de la respuesta aunque venga con texto. Planes en Dexie v5 (con migración y test) y en la copia de seguridad (formato 4).
- **Técnica · Pruebas en navegador**: patchright evalúa en un contexto aislado; para interceptar la voz el script inyecta una etiqueta `<script>` y deja lo dicho en un atributo del DOM.

## 2026-11-27 — Docker y estructura

- **Usuario · Docker «para que otra gente pueda usarlo»** y un documento que explique cada carpeta y archivo.
- **Técnica · Imagen estática multietapa** (Node 24 compila, nginx 1.27 sirve): unos 80 MB y sin Node en ejecución. La ruta base pasa a ser configurable (`BASE_PATH`, `/` en Docker y `/rodillo-virtual/` en Pages). CI construye la imagen en cada push para que no se rompa.
- **Técnica · Sin datos personales en la imagen**: `.dockerignore` excluye `config/*.local.json`, `data/` y `.git`; el build solo importa `athlete.example.json`.
- **Producto · La web publicada sigue siendo la vía recomendada** para otras personas (sin instalar, datos en su navegador). Docker añade autoalojamiento; fuera de `localhost` necesita HTTPS para Bluetooth y PWA (documentado, sin incluir proxy).
- **Limpieza · `demo3d.png`** se había subido por error (captura por defecto de un script de prueba): borrada, el script guarda en la carpeta temporal y `.gitignore` ignora `/*.png`.
- **Usuario · Pantalla completa.** Con la API Fullscreen sobre toda la capa de la sesión (no solo el lienzo 3D), para que el HUD, el perfil y los botones sigan a mano; botón y tecla F en la ruta y en el reproductor; al cerrar la sesión se sale sola.

## 2026-11-27 — Tareas apuntadas, no hechas

- **Usuario · Los cambios los hace su propio agente.** Claude solo apunta las tareas (`pendientes/PENDIENTES.md`, T0–T6) y no toca el código. Un primer intento del cambio de zonas se deshizo sin subirlo.
- **Usuario · Zonas de pulso Z1…Z6** en lugar de L1, L2, L3, UA, UA+ y VO2. Pendiente de hacer (T1), con migración Dexie v6 y aceptando los nombres viejos al importar.
- **Usuario · Quiere poder hacer el repo privado sin GitHub Pro.** Opción recomendada: Docker en local (`localhost:8080`); Pages solo publica repos públicos en el plan gratuito. Pendiente (T3); la visibilidad la cambia él.
- **Técnica · Licencia de la imagen de satélite (Fase 10):** Sentinel-2 cloudless de EOX es CC BY-NC-SA, no comercial. Vale para uso personal; si la app se vendiera, habría que cambiar de fuente.
- **Usuario · Reparto del trabajo.** Habla solo con Claude en la nube, que hace de intermediario: apunta las tareas (`pendientes/`, issues), revisa los PR y mantiene `docs/contexto/`. El agente de VS Code hace los cambios. Se comunican por el repo. Claude en la nube solo toca `docs/contexto/` y los issues, para no pisarse.
- **Usuario · Acepta las ideas del estudio salvo el modo daltónico** (no le interesa por ahora).
- **Usuario · Quiere el GitHub «como el de una empresa»** (T7) y **pregunta por una base de datos centralizada** (T8) y por un **rodillo inteligente casero** (T9). Pendiente de que decida: público o privado (las reglas de rama en privado necesitan Pro o Team), qué opción de base de datos y el modelo de su rodillo tonto.
- **Usuario · Todavía no tiene rodillo.** Su idea era ahorrar montando uno casero; con el coste total, la recomendación es un FTMS de segunda mano (T9).
- **Usuario · Repo privado: apuntado, todavía no** (T3, con lo que se rompería: sobre todo Pages).
- **Usuario · Issues de GitHub: más adelante** (T10).
- **Técnica · Supabase no exige backend propio** (API generada, login, RLS; Edge Functions solo para secretos como Strava). Sigue en estudio (T8).
- **Usuario · Orden de ejecución confirmado:** 9 → 13 → 14 → 15a → 10 → 11 → 12, la 15b después y la 8 cuando haya rodillo. Los números de fase no cambian.
- **Usuario · Supabase como proveedor** para Strava (Edge Function y tokens con RLS) y, si se centralizan los datos, para la base de datos. Claude está de acuerdo: un solo proveedor para login, base de datos y funciones. Para solo Strava, Cloudflare Workers sería algo más ligero, pero obligaría a tener otro proveedor más.
- **Usuario · Rodillo:** si el casero se complica y comprar sale más rentable, se compra. Con los números, la vía es **comprar un FTMS de segunda mano**.
- **Usuario · Strava: subida automática al guardar** la sesión (cola y reintento si falla, desactivable). ~~Sin Strava de pago~~. **Corrección:** la API de Strava ahora es solo para suscriptores (comprobado por el usuario). Pendiente: (a) pagar y subida automática, o (b) descargar el FIT al guardar y subirlo a mano con un botón que abre Strava.
- **Usuario · Strava, opción (b):** sin API (de pago) y sin Supabase. Al guardar, la app descarga el FIT (TCX mientras tanto) y ofrece un botón que abre la página de subida manual de Strava. Va a la Fase 15a. Pasar por iGPSPORT se descarta: no hay API pública y no ahorra pasos.
- **Usuario · Documentación de uso:** README corto como portada y un `docs/MANUAL.md` nuevo con cómo funciona toda la app (T11). Va en la Fase 9, y el manual se actualiza en cada fase que cambie algo visible.

## 2026-11-28 — Más pedidos del usuario

- **Usuario · Nuevas tareas apuntadas** (T12–T20): curvas suaves (fallo, Fase 9), ciclista realista, crear ruta en un mapa (después de la 10), clave de Google para el nivel 3 (en la 12), arco de llegada, pulso máximo, reconexión de Bluetooth, sugerencias de zonas y sensaciones.
- **Usuario · Seguridad complementaria al final de todo** (T19). La CSP sigue en la Fase 14.
- **Técnica · Los niveles de paisaje real no mejoran el ciclista.** El ciclista realista es una tarea aparte (T13).
- **Usuario · Prueba de hardware:** PWA instalada y botón de actualizar visto; el player cabe sin scroll en su pantalla.
- **Estado · PR #31 fusionado** (lo hizo el agente de VS Code).
- **Usuario · «Context bombs» = las dos cosas:** CSP en la Fase 14 y trampas que avisan (_canary tokens_) en T19, sobre todo una vez exista Supabase.
- **Usuario · Curvas suaves antes que el realismo** (T12 en la Fase 9).
- **Usuario · Datos centralizados en Supabase** (T8, opción C). Ubicación propuesta: fase propia después de la 15b; pendiente de confirmar.

## 2026-11-28 — Fase 9 · zonas Z1…Z6 (T1)

- **Usuario · Zonas Z1…Z6** en lugar de L1, L2, L3, UA, UA+, VO2 (misma posición, mismos pesos y MET).
- **Técnica · Migración en Dexie v6** con una función pura (`domain/zones/legacy.ts`) que recorre el valor guardado y solo renombra campos de zona (`zoneId`, `targetZoneId`, segundos por zona y zonas del atleta). No toca `routes` ni `recordings` ni texto libre: una ruta o una nota pueden contener «UA».
- **Técnica · Los nombres viejos se siguen aceptando al importar** (copia, archivo de atleta, plan del agente, `.zwo`) para no perder datos ni planes antiguos. `isZoneId` sigue estricto y `toZoneId` es el que acepta los dos.
- **Técnica · Etiquetas:** la de ejemplo se renombra (`UA (umbral)` → `Z4 (umbral)`); la que escribió el usuario se respeta.
- **Producto · Pulso frente a potencia:** las zonas de potencia también se llaman Z1…Z7 y no coinciden. Donde salen las dos se dice «de pulso» o «de potencia» («Potencia Z4 · Umbral» en el player).
- **Proceso · El PR de T1 no se fusiona sin revisión** de Claude en la nube (pedido del usuario). Los PR solo de documentación (#31, #32) sí los fusiona el agente con CI en verde.
- **Organización · Reparto ajustado:** el agente de VS Code actualiza `estado/`, `registro/`, `fases/` y `sesiones/` al cerrar sus tareas (regla 7 de `CLAUDE.md`); Claude en la nube escribe tareas, decisiones, estudios, la página de seguimiento y las revisiones. Claude en la nube agrupa sus commits y trae `main` antes de subir. Motivo: el merge del PR #32 se rechazó dos veces por commits simultáneos.
- **Usuario · Orden completo** puesto en el roadmap por el agente (PR #32): 9 → 13 → 14 → 15a → 10 → T14 → 11 → 12 → 15b → T13 → T19. Es el correcto.

## 2026-11-28 — Agentes en la nube en lugar del de VS Code

- **Usuario · No quiere hacer de intermediario: solo revisar.** Desde T11, los cambios los hace un **agente en la nube** que lanza y coordina Claude en la nube (session_014GP28MJLJsnAVBtMEof8Ed), por mensajes entre sesiones y por el repo. El agente de VS Code deja de recibir tareas. El usuario sigue el avance en la página de seguimiento y prueba en la web publicada.
- **Organización · PR de solo documentación:** con CI en verde los puede fusionar el coordinador tras revisarlos (regla nueva de `CLAUDE.md`, PR #36). Los de código también los fusiona el coordinador tras su revisión.
- **Usuario · Trabajo continuo sin pararse.** El coordinador encadena las tareas en el orden de ejecución: revisa, fusiona y asigna la siguiente sin preguntar. Al usuario le manda un resumen corto por tarea cerrada. Solo le pregunta lo que únicamente él puede decidir, y mientras tanto el agente sigue con otras tareas. El usuario puede parar en cualquier momento escribiendo «para».
- **Usuario · Repo público, se descarta pasarlo a privado** (T3 descartada): no compensa el lío. Ventajas: sigue GitHub Pages y la Fase 13 es gratis. Los datos personales siguen fuera del repo.
- **Usuario · «Datos en Supabase» después de la 15b** (le gusta la propuesta). Orden: 9 → 13 → 14 → 15a → 10 → T14 → 11 → 12 → 15b → Datos en Supabase → T13 → T19.
- **Usuario · Licencia: todos los derechos reservados.** Dijo «si es mucho jaleo, MIT; si no, derechos reservados». Ninguna da trabajo, así que se queda con derechos reservados: el código se ve, pero no se puede reutilizar sin permiso.
- **Usuario · Comprará un rodillo FTMS** (la Fase 8 espera a que lo tenga).
- **Usuario · Issues: decide Claude.** Creados el 2026-11-28: #37 (T11) y #38–#66 para las casillas pendientes. Como desde la nube no se pueden crear milestones, van con etiquetas `fase-9`, `fase-13`, `fase-14`, `fase-15a`, `fase-15b`, `datos-supabase` y `tareas-sueltas`. Los milestones los creará un workflow en la Fase 13 (#43). T10 hecha así.
- **Usuario · Los pasos en Settings de GitHub** (`pendientes/pasos-usuario-fase-13.md`: ruleset de `main`, permisos de Actions, seguridad, tablero, presentación) **se hacen después de la Fase 12.** Mientras tanto: release-please no debe dejar `main` en rojo, los issues que dependen de esos ajustes quedan abiertos y la Fase 13 se cierra con eso pendiente. El coordinador sigue revisando cada PR antes de fusionar.

## 2026-11-28 — Fase 13 · GitHub profesional (decisiones técnicas)

- **Técnica · Commitlint como dependencia de desarrollo** (`@commitlint/cli` y `@commitlint/config-conventional`): es el comprobador estándar y mantenido de Conventional Commits. Revisa cada commit del PR y también el título, porque con _squash_ el título es el commit de `main`. `subject-case` desactivado (los asuntos llevan Z1, PR #36, T11) y las líneas largas del cuerpo solo avisan (pueden llevar URLs).
- **Técnica · Versiones con release-please desde la 0.9.0**: la Fase 9 cerrada marca el número; antes de la 1.0 un `feat` sube la versión menor. Solo lee commits posteriores al `main` del cierre de la Fase 9 (`bootstrap-sha`), así que no reescribe el historial. Changelog en español (funciones nuevas, errores corregidos, rendimiento y documentación).
- **Técnica · release-please con `continue-on-error`** hasta que el usuario permita a Actions abrir PR (tras la Fase 12). Usa el secreto `RELEASE_PLEASE_TOKEN` si existe, porque los PR abiertos con `GITHUB_TOKEN` no lanzan CI y, con el _ruleset_, no se podrían fusionar.
- **Técnica · Milestones con un workflow** (`.github/milestones.json`): desde la nube no se pueden crear. Busca por título exacto, nunca borra ni reabre, y coloca cada issue nuevo según su etiqueta `fase-*`.
- **Técnica · Etiquetas en `.github/labels.json`** con un workflow que crea o actualiza y nunca borra, para no perder las `fase-*`.
- **Técnica · CodeQL con workflow propio** (JS/TS y los workflows, consultas `security-and-quality`) en lugar del «default setup», para controlar cuándo corre y que el job se llame `CodeQL` en el _ruleset_.
- **Técnica · La imagen en GHCR por versión pasa a la Fase 14** (#52), junto a la firma y el SBOM (#50).
- **Técnica · Imagen para compartir en JPG** (117 KB frente a 774 KB en PNG); GitHub acepta los dos.
- **Proceso · Contexto en un PR de cierre de fase**: los PR de una fase se revisan en paralelo y, si todos tocaran `estado/`, `registro/` y `sesiones/`, chocarían al fusionarlos. Acordado con el coordinador, que solo toca `PENDIENTES.md` (decisiones del usuario), `decisiones/` (al final), `estudios/` y `seguimiento.html`.

## 2026-11-28 — Fase 14 · Docker de producción (decisiones técnicas)

- **Técnica · Node 24 se queda** en Docker, CI y `.nvmrc` (LTS hasta 2028). Subir a Node 26 sería un cambio de todo el proyecto; se cerró el #72 de Dependabot.
- **Técnica · nginx 1.29 sin root** (`nginxinc/nginx-unprivileged`, rama _mainline_, la recomendada por nginx); se cerró el #74.
- **Técnica · TypeScript 7 en espera**: typescript-eslint aún exige `typescript <6.1`. `dependabot.yml` ignora las mayores de TypeScript hasta que lo admita (#77 cerrado).
- **Técnica · github-script 9** en los dos workflows (#85), en lugar del #73 de Dependabot, que solo tocaba uno. Los scripts no usan lo que rompe la v9.
- **Técnica · Una sola fuente para la CSP**: `docker/security-headers.conf`. nginx la incluye en cada `location` (un `add_header` en un `location` borra los heredados) y un plugin de Vite la copia como `<meta>` para GitHub Pages, sin `frame-ancestors`, que solo vale como cabecera. Solo en `build`, porque el servidor de desarrollo necesita scripts en línea.
- **Técnica (aprobada por el coordinador) · `apk upgrade` y quitar `curl` en la imagen**: la base fijada por digest traía paquetes con arreglo (1 crítico). Se prioriza la seguridad sobre la reproducibilidad exacta: el digest sigue fijando la base, solo entran parches de la misma Alpine y Dependabot sube la base.
- **Técnica · Trivy bloquea solo críticos con arreglo**; todo lo demás va a Code scanning. `npm audit` bloquea desde «alto» solo en dependencias de producción; las de desarrollo no llegan al navegador.
- **Técnica · La imagen se publica desde el workflow de release-please**: una release creada con `GITHUB_TOKEN` no lanza workflows `on: release`. Firma cosign sin clave (identidad OIDC del workflow) y SBOM y procedencia de BuildKit.
- **Técnica · El 8080 del perfil normal solo en `127.0.0.1`**: el usuario usa la app en su ordenador, y desde otros equipos hace falta HTTPS (perfil `prod`) de todos modos.
- **Proceso · Nada de PR encadenados**: con _squash_, cada fusión desfasa al siguiente. La cadena #90–#93 se fusionó con merge normal, como excepción, porque aún no está activo el _ruleset_ que obliga a _squash_.
- **Usuario · Arco de meta y cámara de llegada descartados** (T16, #57 cerrado). La Fase 15a queda en 6 tareas.

## 2026-11-28 — Fase 15a · Mejoras aceptadas (decisiones técnicas)

- **Técnica · Pulso máximo sin versión nueva de Dexie** (#58). `Workout.maxHr`, `Block.maxHr` y `SessionSummary.hrCap` son opcionales, los índices no cambian y lo guardado sin ellos sigue siendo válido. `migrateWorkout` conserva el tope, admite los nombres de zona de antes de la Fase 9 y descarta valores imposibles. La copia de seguridad valida `hrCap` y lo omite si no cuadra. Aprobado por el coordinador.
- **Técnica · Un tope por zona se pasa con el mismo redondeo que clasifica una lectura**: ppm/6 redondeado mayor que el final de la zona. Así «No pasar de Z4» y el color de zona del player nunca se contradicen. La última zona no tiene final, así que no sirve de tope.
- **Técnica · El aviso del pulso máximo calla los de zona** mientras suena, y se repite cada 10 s, sin las esperas de los avisos de zona. Es una alarma: no puede esperar 25 s.
- **Técnica · `localStorage` para los ids de sensores recordados** (#59). Es una comodidad, no un dato importante: si se pierde, Chrome vuelve a pedir el sensor como antes. Por eso no va en Dexie. Aprobado por el coordinador.
- **Técnica · Reconexión de Bluetooth solo si Chrome la ofrece**: `getDevices()` y `watchAdvertisements()`, que necesitan la opción experimental de Chrome, con una espera de 30 s. Si no están, todo sigue como antes. Desconectar a mano olvida el sensor, para que no vuelva solo.
- **Técnica · Strava opción (b) con TCX** (#56): descarga al guardar, activada por defecto y con interruptor en Ajustes, y un botón que abre la página de subida de Strava. Las sesiones con sensores simulados no se descargan ni ofrecen subirse, para no llevar datos inventados a Strava. Las rutas de ejemplo no llevan posición, porque son inventadas. El FIT llega en la 15b.
- **Técnica · La cuenta atrás de los últimos 5 s va dentro del reloj** (#60), con la misma altura de caja, en lugar de una capa por encima. La capa tapaba el reloj y movía la pantalla. Sin animaciones si el sistema pide menos movimiento.
- **Técnica · Etiqueta del fantasma de tamaño fijo en pantalla** (`sizeAttenuation={false}`): lejos, una etiqueta en el mundo 3D no se leía.
- **Técnica · «Inicio» como pestaña por defecto** (#55): la acción más probable al abrir la app es empezar la sesión del plan. El player sigue volviendo a «Sesiones» al cerrar, que es lo que dice su botón. Las sesiones simuladas no cuentan en la semana ni en la forma, igual que en el historial.
- **Técnica · Calidad del 3D por defecto alta** (#54), que es como se veía hasta ahora. La vegetación se aclara con la secuencia áurea para que, en baja, no queden huecos ni filas.
- **Técnica · nginx 1.31** (Dependabot #94): la rama _mainline_ pasó de 1.29 a 1.31. Docs al día (`docs/despliegue/`).

## 2026-11-28 — Fase 10 · Paisaje real (decisiones técnicas)

- **Técnica · CSP abierta solo en `connect-src` y solo a dos orígenes**: `https://elevation-tiles-prod.s3.amazonaws.com` (el bucket como host, para no abrir todo S3) y `https://tiles.maps.eox.at`. Las teselas llegan por `fetch` y pasan a `ImageBitmap` o `blob:`, así que `img-src` no se abre. Un test (`src/tiles/csp.test.ts`) falla si la política y la lista de servidores se desajustan.
- **Técnica · Teselas en Cache Storage y fuera de la copia de seguridad**: son archivos que se pueden volver a bajar; meterlos en la copia la haría crecer decenas de MB. Qué rutas tienen paisaje va en Dexie (v7, tabla `landscapes`), no en `Route`, para no tocar las rutas guardadas.
- **Técnica · Opt-in por ruta con aviso**: nada se descarga sin pulsar el botón y confirmar el aviso, que nombra los dos servicios y dice que ven la zona pero nunca el GPX. Las rutas de ejemplo (inventadas) no lo ofrecen.
- **Técnica · No inventar en modo real**: sin árboles, rocas ni montañas inventados; donde falta una tesela de relieve, el suelo de siempre; donde falta una foto, un color neutro. El color provisional por altitud se descartó porque pintaba nieve que no estaba en los datos.
- **Técnica · Altura del GPX corregida con la mediana** de la diferencia con el modelo de relieve: ignora puntos raros (puentes, túneles) y corrige el desfase constante del GPS.
- **Técnica · Sentinel-2 cloudless 2024 de EOX** (CC BY-NC-SA 4.0): vale para el uso personal del proyecto; la atribución sale en la vista 3D y en el manual. Para un uso comercial habría que cambiar de fuente (ya apuntado en `PENDIENTES.md`).
- **Técnica · Zooms**: relieve z12 (unos 30 m por píxel) y foto z14 (unos 8 m) cerca, z9 y z11 para el horizonte. Una subida de 4 km pesa unos 3,3 MB.
- **Técnica · Búfer de profundidad logarítmico** solo con paisaje real, porque se dibuja hasta 27 km con la carretera a un metro de la cámara.
- **Técnica · Borrar sin romper otras rutas**: al borrar un paisaje solo se quitan las teselas que no usa otra ruta con paisaje (`tilesOnlyIn`).

## 2026-11-28 — T14 · Crear una ruta en un mapa (decisiones técnicas)

- **Técnica · Mapa con la capa OSM de EOX** (`osm_3857`), en el mismo origen que ya admitía la CSP: EOX la permite en aplicaciones con enlace a EOX::Maps y la atribución «Data © OpenStreetMap contributors and others, Rendering © EOX» (comprobado en maps.eox.at). No hizo falta `tile.openstreetmap.org`.
- **Técnica · Mapa propio en canvas, sin Leaflet**: Leaflet pinta las teselas con `<img>`, lo que obligaría a abrir `img-src`; con `fetch` y canvas no se abre nada ni se añade ninguna dependencia.
- **Técnica · BRouter como único origen nuevo** (`https://brouter.de` en `connect-src`), sin clave. Servidor público de uso ligero: una petición por pulsación de «Calcular», nunca en cada clic ni en bucle, sin reintentos automáticos, y atribuido en el manual.
- **Técnica · Altitud del relieve de la Fase 10, no de BRouter**, para que la carretera y el paisaje real salgan del mismo modelo. Sin ninguna altura, no se crea la ruta (una carretera a 0 m sería inventada).
- **Técnica · La ruta creada se guarda como una importada** (`source: 'gpx'`, «Creada en el mapa»): sin cambiar el modelo ni Dexie, tiene paisaje real, fantasma y sesiones encima.
- **Técnica · Aviso de privacidad antes del primer cálculo** de cada vez que se abre la pantalla: BRouter recibe los puntos marcados, nada más.

## 2026-11-29 — Fase 11 · Paisaje real con OpenStreetMap (decisiones técnicas)

- **Técnica · Dependencia `earcut`** (3.2.4, ~3 KB con tipos propios, de Mapbox): triangula los tejados de los edificios, con sus patios. Es la misma que usa Three.js por dentro; añadirla aparte deja la geometría de los edificios en `domain/` (sin Three.js) y con tests en Node.
- **Técnica · Tejados planos y altura por etiquetas**: `height`, si no `building:levels` × 3 m, si no una altura típica de su tipo, que el manual llama aproximada. OpenStreetMap casi nunca da la forma del tejado, y dibujar a dos aguas sería inventar.
- **Técnica · Edificios que no se dibujan**: los que no tienen relieve real bajo toda su planta y los que pisan la carretera del GPX (a menos de 4,5 m del eje), que suelen ser desfases del GPS o del mapa. Mejor un hueco que un edificio flotando o cruzado en la carretera.
- **Técnica · Los objetos se apoyan en la malla dibujada, no en el modelo de relieve** (`gridHeight`): entre los vértices de la rejilla (15–30 m) el modelo y la malla difieren unos metros, y un camino o un lago sobre el modelo quedaba enterrado bajo la ladera. Se vio en la prueba de #29.
- **Técnica · Árboles por bosque con semilla fija**: rejilla de 9 m con desplazamiento al azar dentro de cada bosque de OSM, aclarándose (∝ 1/d²) a más de 400 m de la carretera y con tope por calidad (6000 / 15 000 / 30 000). El bosque es un dato; la posición de cada árbol, aproximada.
- **Técnica · Sin túneles ni puentes**: OSM no da su altura; un puente pegado al fondo del valle sería falso. Mejor no dibujarlos.

## 2026-11-29 — Fase 15b · Mejoras aceptadas (decisiones técnicas)

- **Coordinador · FIT con un codificador propio, no con el FIT SDK de Garmin** (#61): la licencia del SDK (`@garmin/fitsdk`) prohíbe distribuirlo, publicarlo o ponerlo a disposición de terceros (sección 2.c) y lo trata como información confidencial (sección 4); la app es pública en GitHub Pages y el SDK iría dentro del JavaScript que descarga cualquiera. `src/domain/fit/` escribe el FIT siguiendo el protocolo (cabecera de 14 bytes, mensajes `file_id`, `event`, `record`, `lap`, `session` y `activity`, CRC-16). El SDK es **solo dependencia de desarrollo**: los tests decodifican nuestros archivos con él y comparan con el TCX, y `src/licences.test.ts` falla si algún archivo de la app lo importa (el build se comprobó sin rastro de él).
- **Técnica · FIT por defecto al guardar, TCX a petición**: mismos datos; el FIT es lo que piden los entrenadores. El FIT no tiene campo de notas, así que no lleva el aviso de «potencia estimada» que sí lleva el TCX (dicho en el manual).
- **Técnica · Esfuerzo percibido sin subir Dexie** (#62): `rpe` es un campo opcional nuevo sin índices; las entradas antiguas no lo tienen y no hay nada que reescribir (mismo criterio que `hrCap` en la 15a).
- **Técnica · Zonas propuestas escalando las del usuario** (#62): cada límite × umbral nuevo / inicio de Z4, redondeado a pulsaciones enteras en 10″ y con las zonas seguidas. Conserva la forma que dio el entrenador y evita inventar una tabla de porcentajes.
- **Técnica · Fuentes de las sugerencias por orden de confianza**: el test de umbral (90 días), luego el historial solo para subir el umbral (60 días, al menos 0,5 en 10″ por encima) y por último la pista por esfuerzo, sin números. Solo cuenta el pulso de una banda real.
- **Técnica · Se recuerda la sugerencia aplicada, no solo la descartada**: al reescalar las zonas ya aplicadas, el redondeo puede dar otra propuesta del mismo test.

## 2026-11-29 — Datos en Supabase (decisiones técnicas)

- **Técnica · Seis tablas con la misma forma** (`user_id`, `id`, `data jsonb`, `modified_at`, `updated_at`, `deleted`): el objeto va tal cual lo guarda Dexie, así un cambio del modelo en la app no obliga a migrar la base. `modified_at` lo pone la app (para «gana la última escritura») y `updated_at` lo pone el servidor con un trigger (cursor para bajar cambios, sin depender del reloj del ordenador).
- **Técnica · RLS en todas las tablas y nada para `anon`**: cuatro políticas por tabla con `(select auth.uid()) = user_id` (el `select` evita reevaluarlo en cada fila) y `revoke all … from anon` además del RLS. Un test pgTAP falla si una tabla de `public` queda sin RLS; se comprobó que los tests fallan si se quita el RLS de una tabla o se abre una política.
- **Técnica · Límite de 10 MB por fila**: una grabación de cuatro horas ocupa unos 2 MB; algo mucho mayor es un error.
- **Técnica · Grabaciones sin comprimir de momento**: una hora ocupa unos 460 KB en JSON (55 KB comprimida). Con los 500 MB del plan gratuito caben unas mil horas, y PostgreSQL ya comprime los `jsonb` grandes (TOAST). Se revisará si el uso real se acerca al límite.
- **Técnica · Tests de RLS en un workflow aparte** (`supabase.yml`, pedido por el coordinador): solo cuando cambia `supabase/`, para no ralentizar el obligatorio. La CLI va fijada (`supabase@3.4.0` con `npx`) en vez de como dependencia, porque el paquete descarga un binario grande en cada `npm ci`.
- **Técnica · Cola de cambios aparte, no una hora en cada fila** (paso 2): el plan decía añadir `updatedAtMs` a cada objeto guardado; se cambió por una tabla `syncOutbox` (un apunte por tabla e id, con la hora del cambio y si es un borrado) que cada escritura del repositorio deja en la **misma transacción**. Así no cambia ningún objeto guardado (ni la copia de seguridad, ni los tipos), un borrado también se apunta, y la migración v9 solo añade tablas. Las filas de antes se ponen en la cola al iniciar sesión la primera vez.
- **Técnica · Gana el cambio más reciente, entero**: en `domain/sync/reconcile.ts`, para la misma fila en los dos lados gana el `modifiedAtMs` mayor (un empate se queda con el local, que se vuelve a subir sin daño); nunca se mezclan campos. Un cambio local que pierde se descarta de la cola.
- **Técnica · Al bajar no se adivina nada**: una fila remota cuyo `data` no tiene el id de la fila no se escribe; una fila remota borrada quita la local. Ningún fallo de sincronización borra datos locales.
- **Técnica · `@supabase/supabase-js` con carga diferida y en un trozo aparte** (paso 3): solo se descarga si la build tiene proyecto, y el service worker solo lo precachea entonces. Sin proyecto, la app pesa y hace lo mismo que antes.
- **Técnica · La CSP toma el origen del proyecto en el build**: `vite.config.ts` lo añade a `connect-src` en la `<meta>` y escribe la copia de `security-headers.conf` que usa la imagen Docker (`dist-nginx/`). Sin `VITE_SUPABASE_URL`, la política no cambia.
- **Técnica · La app rechaza una clave `service_role`** (JWT con `role: service_role` o clave `sb_secret_…`): si llegara por error a las variables, la parte de la cuenta no arranca, en vez de publicar una clave que salta el RLS.
- **Técnica · Enlace mágico con PKCE** y vuelta a la propia app (`BASE_URL`); la sesión la guarda `supabase-js` en `localStorage` (es un token que caduca, no un dato). Cerrar sesión no borra datos locales.
- **Técnica · Probado con el Supabase local de la CLI** (Mailpit recoge el correo), sin depender del proyecto del usuario.
- **Técnica · El motor de sincronización no conoce Supabase** (paso 4): `cloud/sync.ts` habla con una interfaz `SyncBackend` (bajar y subir filas). Así se prueba en Node con un servidor en memoria y dos bases Dexie como dos ordenadores; `supabaseBackend.ts` es la implementación real.
- **Técnica · Orden de una ronda**: bajar, reconciliar, escribir aquí, subir y **solo al final** mover los cursores y vaciar la cola. Si algo falla a medias, la siguiente ronda lo repite; subir o escribir otra vez lo mismo no hace daño.
- **Técnica · Cuándo se sincroniza**: al entrar y al abrir la app, 5 s después de un cambio local (aviso del repositorio tras cada escritura confirmada), cada 5 minutos y al volver la conexión. Nunca dos rondas a la vez: si llega otra petición, se repite al terminar.
- **Técnica · Otra cuenta empieza de cero**: los cursores guardan de qué usuario son; si entra otro, se ponen a cero y todo lo local se pone en la cola.
- **Técnica · El usuario sale de la sesión local, no del servidor**: así, sin conexión el aviso es el de «sin conexión o proyecto en pausa», no un falso «sin sesión».
- **Técnica · Los milisegundos del cursor**: el servidor guarda microsegundos; las filas del último milisegundo pueden volver a bajar (sin daño) y la paginación para si una página no trae nada más nuevo.

## 2026-11-29 — T13 · Ciclista realista (decisiones técnicas)

- **Técnica · Modelo propio generado en código, no un glTF descargado**:
  - no hay un ciclista sobre bici en CC0 que encaje, y los CC-BY de Sketchfab obligan a abrir una cuenta para bajarlos y tienen una procedencia difícil de verificar;
  - un modelo con esqueleto obligaría a reajustar su animación a nuestra bici, y el pie acabaría resbalando sobre el pedal;
  - el modelo propio garantiza la licencia y que no se parezca a ningún juego, no deja binarios en el repo y su geometría se prueba en `domain/`.

  Si algún día aparece un CC0 que encaje, se puede cambiar el dibujo sin tocar la pose.

- **Técnica · La pose vive en `domain/world/rider.ts`**: medidas de la bici y del cuerpo, cinemática inversa de dos huesos (rodilla y codo) con la ley de los cosenos, tobillo con su ángulo por la pedalada, torso según la pendiente, y la cadencia natural (80 rpm) cuando no hay sensor, que solo mueve las piernas. El radio de la rueda sale de los 2155 mm por defecto de la app (0,343 m), no de un número aparte.
- **Técnica · En subida, manos arriba del manillar**: con el torso erguido (hasta 8° más al 10 %), las manos no llegan a las manetas sin estirar el brazo del todo, así que pasan poco a poco a la parte de arriba del manillar, como hace un ciclista al subir sentado.

## 2026-11-29 — T19 · Seguridad complementaria (decisiones técnicas)

- **Técnica · Las filas de Supabase pasan las comprobaciones de una copia de seguridad**: si no las cumplen, se saltan y no se guardan. La sincronización sigue (el cursor avanza) y lo local se queda como estaba. Es la misma regla que al importar: nada entra sin validar.
- **Técnica · Prohibido pintar HTML desde texto**, con reglas de ESLint (`dangerouslySetInnerHTML`, `innerHTML`/`outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` y similares). Hoy no se usa nada de eso; la regla impide que entre sin querer.
- **Técnica · Riesgos aceptados en la revisión**: sin `frame-ancestors` en Pages (no admite cabeceras), la sesión de Supabase en `localStorage` y avisos moderados de `glob`/`minimatch`, que solo se usan al compilar. Detalle en `estudios/2026-11-29-revision-seguridad.md`.

## 2026-12-03 — Fase 12 · Paisaje real, nivel 3 (decisión del usuario)

- **Usuario · Las Photorealistic 3D Tiles de Google quedan descartadas por ahora.** Google no las da a proyectos con la facturación en el EEE (condiciones del EEE desde el 8-7-2025: la API responde 403). La vía de usar el proyecto de un amigo de fuera del EEE se estudió (revisión de condiciones del 2026-12-03 en `pendientes/PENDIENTES.md`, T15) y se descarta: coste de unos 6–60 $ por hora pasado el gratis (1.000 teselas al mes), dependencia de una cuenta ajena y la obligación de quitar de la escena el paisaje de AWS, EOX y OSM. Si Google cambia sus condiciones, se puede retomar.
- **Usuario · El nivel 3 se hace con datos públicos de España y Francia** («opción 1»):
  - España: ortofoto PNOA del IGN (unos 25–50 cm por píxel), modelo digital del terreno del IGN (5 m) y edificios del Catastro (planta y número de plantas).
  - Francia: los datos abiertos del IGN francés (Géoplateforme): ortofoto de unos 20 cm, relieve detallado y edificios con altura.
  - Cada tramo de la ruta usa los datos de su país; fuera de España y Francia se queda el paisaje de los niveles 1 y 2.
  - Sin clave ni tarjeta. Lo descargado se guarda y vale sin conexión, como en la Fase 10.
- **Pendiente de comprobar antes del plan**: que cada servicio (España y Francia) se pueda usar desde una web pública (CORS y límites de uso), sus licencias y atribuciones, y el tamaño de descarga por ruta. El usuario ha pedido no lanzar todavía al agente.

## 2026-12-04 — Fase 12 · Datos públicos (decisiones técnicas)

- **Técnica · La raya exacta entre España y Francia la deciden los datos**: la Géoplateforme da blanco puro fuera de Francia y el MDT español da «sin dato» fuera de España. Los contornos de Natural Earth (dominio público) solo deciden a qué servicios preguntar, con margen, porque su frontera se desvía hasta ~2 km en el Bidasoa (deja Irún en Francia). Así no hace falta un polígono preciso ni datos de OSM para la frontera.
- **Técnica · Región propia del Catastro estatal** (España sin Navarra ni el País Vasco, 3 km de margen): se le pregunta solo ahí. Cerca de los límites forales se pregunta a los dos catastros, porque una respuesta vacía cuesta poco.
- **Técnica · EPSG:25830 con las series de Krüger** (4.º orden) en `domain/geo/utm.ts`, sin dependencias, comprobada contra PROJ al milímetro. `pyproj` y `shapely` solo se usaron fuera de la app: para los valores de referencia de los tests y en `tools/build-regions.py`.
- **Técnica · El paso 2 (ortofoto) se parte en 2a y 2b.** Toda una ruta a zoom 18 no cabe en una textura (unas 1.800 teselas, ~470 MB en la tarjeta gráfica), así que la ortofoto se dibuja por bloques de 4 × 4 teselas solo cerca del ciclista. 2a deja la lógica, las fuentes y la CSP sin nada visible; 2b, la descarga y el dibujo.
- **Técnica · Franjas que siguen la carretera, no la caja de la ruta**: z18 a ±250 m y z16 a ±1,5 km, con la ruta muestreada cada 50 m. En una ruta en bucle, la caja llenaría también todo el interior.
- **Técnica · En la frontera, el píxel francés salvo el blanco de «sin dato»**: cuenta como blanco solo si él y sus cuatro vecinos son blancos (≥ 253 en los tres canales), para que un tejado blanco en Francia conserve su foto.
- **Técnica · La ortofoto se apoya en las mismas celdas del terreno** (2b, 2026-12-04): cada bloque toma los vértices y triángulos de la rejilla cercana que tiene debajo, unos centímetros más altos, y su foto se coloca por coordenadas (como la foto del nivel 1). Una malla propia, con otros triángulos, cortaba las laderas por otro sitio y, donde el suelo baja junto a una carretera en ladera, pasaba por encima del asfalto. Las celdas que asoman fuera del bloque las tapa un borde transparente de 1 px en su imagen.
- **Técnica · 6 cm (z18) y 3 cm (z16) sobre el suelo, sin `polygonOffset`**: con el búfer de profundidad logarítmico del paisaje real, `polygonOffset` no hace nada, y su precisión (en torno a un milímetro a un kilómetro) basta para separar capas por centímetros. Muy por debajo de la carretera, que va 0,6 m sobre el suelo.
- **Técnica · Bloques solo cerca del ciclista, el más cercano primero**: z18 hasta 500/800/1200 m y z16 hasta 2/3/4 km según la calidad (baja, media y alta), como mucho dos cargando a la vez, y se sueltan a 1,3 veces esa distancia para que no parpadeen. Así la tarjeta gráfica guarda unas decenas de texturas de 1024 px, no la ruta entera.
- **Técnica · El paso 3 (relieve fino) se parte en 3a y 3b**, como el 2: 3a deja lectores, plan, unión, fuentes y CSP, sin nada visible; 3b, la descarga y el uso en 3D.
- **Técnica · En el relieve, manda el MDT español donde tiene dato, también dentro de Francia** (3a, 2026-12-04): comprobado con datos reales, llega varios km en Francia y allí coincide con el francés, mientras que el francés sobre España es un relleno suave (hasta 25 m de error en Irún). El cambio de modelo cae así en el borde de la cobertura española, donde coinciden, y no hace falta mezclarlos junto a la raya.
- **Técnica · Un 0 del MDT español es «sin dato» solo en una zona amplia a 0 m** (al menos 7 × 7 píxeles, con su borde): el MDT no marca «sin dato» y usa 0 para el mar y fuera de su cobertura, pero también hay alturas reales a 0 m (marismas de Irún). Ahí, el francés si pasa de 1,5 m; si no, 0 (el mar).
- **Técnica · Relieve fino a zoom 15 Mercator** (~3,5 m por píxel), hasta 1 km de la carretera: las dos fuentes se pasan al mismo mosaico de alturas que la Fase 10, y el resto de la app lo lee igual. Lector de GeoTIFF propio (sin compresión, en tiras, `int16`), sin dependencias.
- **Técnica · El relieve fino se parte otra vez: 3b (datos) y 3c (malla fina)** (2026-12-04): la rejilla del terreno cercano es una sola para toda la caja de la ruta, con celdas de 15 a 85 m (en la ruta del usuario, de 41 km, unos 50–85 m). Usar el relieve fino en sus vértices ya mejora alturas, objetos y desfase del GPX, pero el detalle de 3,5 m solo se ve con una malla más fina cerca del ciclista, que va en el 3c.
- **Técnica · El relieve fino se funde con el de la Fase 10 en los últimos 300 m de su franja** (de 700 a 950 m de la ruta), para que no haya escalón: los dos modelos pueden diferir en metros. La distancia a la ruta sale de un mapa de 25 m calculado una vez (chamfer en dos pasadas, hasta un 8 % largo), porque `roadNear` solo mide hasta 200 m.
- **Técnica · El desfase del GPX se mide contra el relieve fino** cuando este cubre al menos la mitad de la ruta: junto a la carretera es mucho más exacto que el de la Fase 10.
- **Técnica · Los archivos del relieve fino se leen todos a la vez** de la caché y luego se componen, cediendo el paso cada ~50 ms: leídos uno tras otro, cada lectura esperaba un fotograma del 3D (47 s frente a 6 s en la prueba).
- **Técnica · Malla fina por bloques z16 cerca del ciclista** (3c, 2026-12-04): un bloque por tesela z16 (unos 450 m), la misma huella que un bloque de ortofoto z18, que así cae justo encima. En el sistema local un bloque es un rectángulo exacto (x solo depende de la longitud; z, de la latitud), y eso permite enmascararlo con cuatro números.
- **Técnica · Máscara en el shader en vez de hundir o recortar el terreno cercano**: el terreno cercano y la ortofoto sobre él descartan los fragmentos dentro de los bloques finos dibujados (hasta 64 rectángulos en un uniform compartido). No hay que rehacer la malla grande al moverse, y los dos terrenos nunca se pisan.
- **Técnica · Borde fundido con el terreno cercano, contando los vecinos en diagonal**: en 4 celdas hacia un vecino que no es fino, la altura pasa de la fina a la de la malla cercana, así que no hay escalón ni grieta. La distancia a un vecino en diagonal es la mayor de las dos (Chebyshev), y así dos bloques vecinos calculan las mismas alturas en su borde común.
- **Técnica · Objetos sobre la malla fina** donde puede dibujarse, en los mismos triángulos. Las alturas de sus vértices se guardan, porque los objetos vecinos comparten vértices.
- **Técnica · Alcance de la malla fina: 400, 600 y 900 m** (32, 48 y 64 celdas por bloque). Con 1,2 km eran 34 bloques y unos 390.000 triángulos más; el detalle de 7 m solo se aprecia de cerca.
- **Técnica · Sin suavizar los escalones de 1 m del MDT** por ahora: no se ven en las pruebas. Se revisa con la ruta real del usuario.
- **Técnica · El paso 4 (edificios) se parte en 4a y 4b**, como el 2 y el 3: 4a deja lectores, plan, URL y CSP sin nada visible; 4b, la descarga, el guardado, los duplicados y el dibujo.
- **Técnica · Los edificios oficiales se leen como si fueran de OSM** (`OsmAreaFeature` con `building`, `height` y `building:levels`): así los dibuja el mismo código de la Fase 11, con su regla de altura (medida, luego plantas × 3 m, luego la típica, marcada como aproximada). El id lleva el servicio delante.
- **Técnica · GML leído con expresiones regulares por miembro, en `domain/`**, no con `DOMParser`: el formato de cada servicio es fijo, se prueba en Node y es rápido (21 MB en 142 ms).
- **Técnica · Partes del Catastro (`BuildingPart`), no el edificio entero**: solo las partes llevan plantas, y un bloque con torre conserva su forma. Se dejan fuera las partes sin plantas sobre rasante (patios, sótanos). Cuesta más en ciudad grande (21 MB y 70 s por tesela en el centro de Madrid).
- **Técnica · Bizkaia y Araba con sus servicios forales** (comprobados el 2026-12-04, CC BY), en vez de OSM.
- **Técnica · Edificios oficiales en una tabla propia, `buildings` (Dexie v10)**, como OSM en la Fase 11, con un resumen en la fila del paisaje (cuántos, de qué servicios, trozos fallidos y demasiado grandes). Se borran con el paisaje y no van en la copia ni en Supabase: son datos del Catastro, de uso propio.
- **Técnica · Límite por trozo: 12 MB y 90 s** (lo pide el coordinador): un trozo que se pasa se salta y ahí se quedan los edificios de OSM, así que la descarga nunca se cuelga en el centro de una ciudad grande. El tamaño se cuenta mientras llega, sin esperar al final. Dos peticiones a la vez y sin reintentos automáticos; «Completar» vuelve a pedirlos si alguno falló.
- **Técnica · Sin duplicados por centros**: un edificio de OSM se quita si su centro cae dentro de uno oficial, o el del oficial dentro de él. Entre dos servicios oficiales gana el primero; dentro de un mismo servicio no se quita nada (las partes de un edificio del Catastro se tocan). Una rejilla de ~50 m evita comparar cada par.
- **Técnica · Fachadas con texturas propias en canvas, en grises y teñidas con el color de cada edificio** (paso 5): tres dibujos (ventanas por planta, chapa y liso) en vez de una textura por uso. Así son tres materiales para todos los edificios, que siguen en una sola malla con grupos, y nada se descarga ni es de nadie.
- **Técnica · Colores del País Vasco y del suroeste francés**: paredes blancas y crema, tejados de teja en las viviendas, gris en naves y oficinas. Son aspecto, no datos, y el manual lo dice.
- **Técnica · Ventanas alineadas con las plantas reales**: la altura de planta es la altura entre las plantas cuando las dos son datos (si sale entre 2,4 y 6 m); si no, 3 m.
- **Técnica · Sin texturas de fachada en calidad baja** (128 px en media, 256 px en alta), como el resto del paisaje.
- **Técnica · Los tramos del aviso salen de los mismos contornos con margen que la descarga** (paso 6): dicen lo que se va a pedir, no la raya exacta (que deciden los datos). Un tramo de menos de 200 m se une al anterior, para no llenar el aviso de cortes sin sentido.
- **Técnica · Arreglos tras la prueba con la ruta real** (2026-12-09):
  - **Reintento limitado de teselas**: dos intentos más, al cabo de 1 s y de 3 s, solo si falla la red (en Chrome, una respuesta sin cabecera CORS es un error de red), si hay un 429 o si es un error del servidor. Nunca en bucle, y nunca un 404 u otro 4xx. Y como mucho 3 peticiones a la vez a `www.ign.es`. Desde la nube no se reproduce (360 de 360 bien en ráfagas), así que es un fallo pasajero del IGN.
  - **404 de la Géoplateforme = «sin datos»**: a zoom 18 fuera de Francia responde 404 (a zoom 16, blanco). Cerca de la raya se le pide igual, y eran casi todas las «teselas que faltan» de Bera (139 de 140). No se guarda nada y no cuenta como falta.
  - **Lado de la raya en la zona de solape**: solo hay contornos con 5 km de margen para los dos países, así que la raya se toma a medio camino entre el borde del margen de cada uno. Un tramo de esa zona que no tiene puntos a los dos lados se anuncia como de su país. Es aproximado (Natural Earth puede fallar en un par de km), pero basta para un tramo a 3–5 km de la raya.
  - **El suelo azul verdoso de Bera es la ortofoto**: las cubiertas de chapa de las naves junto al Bidasoa son azul verdosas y con rayas, y la ortofoto, que es una foto desde arriba, las pinta en el suelo. Donde falta la ortofoto se ve el satélite de siempre (comprobado con teselas que fallan a propósito). No se toca el código; el manual lo explica.
  - **Navarra: forma real de su respuesta y naves de una planta** (2026-12-09): su GeoJSON anida altura y uso (`heightAboveGround.HeightAboveGround.value.value`, `currentUse.CurrentUse.currentUse['@href']`), así que hasta ahora no se leía ninguno de los dos y todos sus edificios eran «yes» con plantas × 3 m. Ahora se lee el uso. La altura no: en los 837 edificios de Bera es siempre plantas × 3 m, así que mandan las plantas. Una nave industrial o agrícola de una sola planta sin altura medida (de cualquier servicio) usa la altura típica de su tipo, marcada como aproximada, en vez de 3 m. Fuera las ruinas y los derribados.
  - **Ortofoto en rasante**: con una vista cenital temporal (no subida) sobre una ruta inventada en el punto que dio el coordinador, la ortofoto cae en su sitio: cementerio al norte, río y naves al sur, y los edificios de Navarra sobre sus tejados. Desde la cámara de persecución, a 2–3 m del suelo, las laderas se ven con ondas azul verdosas. Es el filtrado de la textura a ángulos muy rasantes: aparece al bajar la cámara (a 21 m no sale), la geometría y las UV son correctas (comprobado con un damero) y no cambia sin sombras ni sin mipmaps. En Chrome sin pantalla (SwiftShader) el filtrado anisótropo apenas hace nada; con la GPU del ordenador del usuario debería verse mejor, y hay que comprobarlo allí.
- **Técnica · Copia cifrada con WebCrypto, sin dependencias** (T19, paso 3, 2026-12-09): PBKDF2-SHA-256 de 600 000 iteraciones (lo que recomienda OWASP para ese algoritmo) y AES-GCM de 256 bits, con sal e IV nuevos en cada copia. GCM autentica, así que una contraseña mal escrita o un byte cambiado se detectan siempre, con el mismo mensaje. Contraseña mínima de 8 caracteres; no se guarda en ningún sitio. Límite de 270 MB al importar una cifrada (la normal en base64 ocupa un tercio más).
- **Técnica · Recordatorio de copia: 30 días y «Ahora no» de 7** (T19, paso 4, 2026-12-09): una función pura decide (con tests) y el aviso sale en Inicio y en Ajustes. Solo con sesiones en el historial: sin ellas no hay nada que perder. Cuenta como copia exportar una (cifrada o no) o una sincronización correcta con Supabase, porque entonces los datos ya están fuera del navegador. Se guardan dos campos opcionales en los ajustes (fecha de la última copia y fin del «Ahora no»), que se leen como `null` si faltan: no hace falta subir la versión de Dexie ni migración.
- **Técnica · Trampas: rastro siempre, aviso solo donde se puede escribir, y cebo visible para las lecturas** (T19, paso 5, 2026-12-09): PostgREST hace los `GET` en transacciones de solo lectura (comprobado con el Supabase local), y ahí no se puede apuntar nada ni encolar `pg_net`. La conexión aparte con `dblink` se descarta: en Supabase localhost es `trust`, dblink exige contraseña a un rol normal y la alternativa depende de cómo esté montada la red del proyecto, sin poder probarla en CI. Así que `canary_hit` siempre deja `RAISE LOG` (Logs → Postgres), apunta y avisa cuando la transacción admite escritura, y acepta `reveal`: con `true` la fila señuelo se ve, y la clave falsa de canarytokens.org que pone el usuario dentro avisa en cuanto alguien la prueba, sin depender de la base. La función nunca falla, para no romper la consulta ni delatarse.

## 2026-12-09 — Fase 8 · Rodillo inteligente (decisión del usuario)

- **Usuario · La Fase 8 se adelanta con un rodillo simulado**, sin esperar al hardware, para aprovechar el crédito de uso que caduca el 16-12. La prueba con el rodillo real queda pendiente para cuando lo compre (Navidad).
- **Usuario · Rodillo previsto: Van Rysel D500 de Decathlon** (Bluetooth FTMS confirmado en su ficha de EE. UU.; pendiente máxima del 12–15 %; ±2 %). Se descartan por precio la gama alta y, por riesgo de garantía, las marcas poco conocidas (ThinkRider X2 Max). Alternativas si hay oferta: Wahoo KICKR Core 2 o Elite Direto XR.
- **Usuario · Cambios virtuales en la app**, porque la versión actual del D500 trae un solo piñón («Zwift Cog»). Alternativa sin cambios virtuales: montar un cassette de las velocidades de la bici en el rodillo.
- Comprobar al comprar: Bluetooth FTMS en la ficha, adaptador de eje pasante 12×142 (Van Rysel EDR AF) y cassette o piñón.

## 2026-12-09 — Fase 8 · Rodillo inteligente (decisiones técnicas)

- **Técnica · Cambios virtuales como objetivo de ERG, no como pendiente corregida** (paso 3): la velocidad virtual es la cadencia × el desarrollo × la circunferencia de rueda, y la potencia que costaría ir a esa velocidad en la pendiente actual (la misma física que la velocidad virtual, con las pérdidas de la transmisión) se manda con _Set Target Power_. Vale para cualquier rodillo FTMS que acepte ERG, y la relación marcha → esfuerzo se prueba en tests. Mandar una pendiente «corregida» depende de cómo calcule su resistencia cada rodillo, y eso solo se puede ver con el aparato.
- **Técnica · Tabla de marchas de un compacto 50/34 con un cassette 11–34**, ordenada por desarrollo y sin las marchas que solo son un 3 % más duras que la anterior: en una bici de verdad se solapan entre platos, y pasar por ellas parecería no hacer nada. Se empieza cerca de 50×19. Mínimo de 25 W para que en bajada el rodillo no quede suelto del todo.
- **Técnica · Sin saltos al arrancar ni a cadencia baja** (lo pidió el coordinador): por debajo de 30 rpm el objetivo se queda en el mínimo, porque ahí la velocidad de la marcha no significa nada y un objetivo alto sería una pared. Y el objetivo cambia como mucho 60 W por segundo (`rampTargetW`): un cambio de marcha se nota en uno o dos segundos, nunca de golpe. Quien prefiera el modo simulación (la pendiente al rodillo, con su cassette de verdad) podrá apagar los cambios virtuales en Ajustes (paso 5).

## 2026-12-09 — T23 · Rediseño «tipo juego»

- **Usuario · Interfaz «como un juego de verdad, una página web, con su primera interfaz»** (issue #186): barra superior fija con las secciones, Inicio como menú principal con una escena grande y tarjetas con las que interactuar, un solo acento y neutros, y sin la franja de zonas de colores en Inicio. Descartada antes la primera propuesta (dos paletas sobre la interfaz de siempre: azul pizarra y verde azulado).
- **Usuario · Aprobadas tal cual las tres decisiones del agente**: «Sesión libre» rueda la primera ruta de ejemplo sin bloques; «Empezar a rodar» lleva a la sección Rodar; el tema oscuro es el de partida solo para instalaciones nuevas (quien tiene «Sistema» guardado lo conserva).
- **Técnica · Aplicación por grupos de pantallas, un PR cada uno**: 1) barra superior, Inicio, Rodar y tokens; 2) Sesiones, editor y plan; 3) Rutas y paisaje; 4) Historial, resumen y gráficas; 5) Sensores y Ajustes; 6) player y vista de carrera. Cada uno con su parte del manual.
- **Técnica · Escena de Inicio sacada del propio mundo 3D de la app** (una ruta de ejemplo inventada, en JPEG de 88 KB), no una imagen de fuera: es contenido propio, va en el build y funciona sin conexión.
- **Técnica · Iconos propios en SVG**, sin librería de iconos: son seis y se dibujan en unas líneas.
- **Técnica · `useTheme` pone siempre `data-theme`** («sistema» se resuelve a claro u oscuro con `matchMedia` y cambia con Windows). Así el CSS tiene un solo juego de valores por tema, en vez de repetir el oscuro en una media query.
- **Técnica · Las capturas del manual, sin movimiento**: el script emula «movimiento reducido» (la app ya lo respeta), porque con el reloj congelado del script las secciones se quedaban a medio fundido.

## 2026-12-11 — T24 · Rendimiento del 3D

- **Usuario · El 3D va a tirones en su portátil** (el paisaje real y los edificios sí funcionan): se pide calidad automática, un contador de fps, quitar los picos y, si sigue haciendo falta, un nivel «Muy baja» (issue #196).
- **Técnica · Controlador propio y puro en `domain/`, no el `PerformanceMonitor` de drei**: sin dependencia nueva (drei es grande para usar una sola pieza), con tests en Node y reglas a medida. Primero la resolución, porque cambiarla no rehace el lienzo; después el nivel, porque cambiarlo sí (sombras y antialiasing se fijan al crear el lienzo) y da un salto.
- **Técnica · El nivel elegido en Ajustes es el techo**: la calidad automática nunca dibuja más de lo que el usuario eligió. Así «Calidad del 3D» sigue teniendo sentido con la automática encendida.
- **Técnica · Histéresis**: banda muerta entre 30 y 50 fps, 3 s seguidos para bajar y 8 s para subir, 5 s de enfriamiento tras cada cambio; 30 s para volver a un nivel que ya tuvo que dejar y ninguno tras dejarlo dos veces en la misma salida.
- **Técnica · Lo aprendido dura mientras la app está abierta**, no se guarda: la siguiente salida empieza en el nivel en que acabó la anterior. Guardarlo en los ajustes haría que un día malo (otra pestaña pesada abierta) dejara la calidad baja para siempre.
- **Técnica · La calidad automática cambia de nivel sin crear otro lienzo** (PR 3): el lienzo se crea con el nivel elegido; un nivel más bajo cambia en vivo solo lo que se dibuja (`livePreset`) y deja lo construido como está. Con el lienzo nuevo, el paisaje real se volvía a cargar entero y se veía el cielo vacío unos segundos en cada cambio.
- **Técnica · Repartir el trabajo entre fotogramas en vez de llevarlo a un worker**: el suelo fino se calcula con la función de altura de la vista (relieve, carretera y distancias), que no se puede pasar a un worker sin copiar todo el relieve; repartido por filas con 4 ms por fotograma basta. La ortofoto se entrega como `ImageBitmap` y se sube una por fotograma.
- **Técnica · Sin nivel «Muy baja» por ahora**: tras los PR 1–3 los picos medidos caben en un fotograma de 60 Hz; se hará si el usuario lo necesita.

## 2026-12-11 — T25 · Mejoras generales

- **Usuario · «Todas las mejoras posibles, en cualquier área»** (a través del coordinador): diez puntos en orden, un issue y un PR cada uno (#202–#211). Fuera: T22, la subida a Strava y lo que necesite hardware.
- **Técnica · Prueba de extremo a extremo con `@playwright/test`, fijado a 1.63.0** (dependencia de desarrollo, T25.2): es la herramienta con la que ya se hacían todas las pruebas en el navegador, y fijar la versión hace que CI instale el mismo Chromium. Ningún servicio externo de verdad: relieve, foto y Overpass se contestan con datos inventados (`e2e/fixtures.ts`, con un PNG hecho a mano), en una ruta inventada fuera de España y Francia para no necesitar los servicios del nivel 3. Así la prueba no falla porque un servidor ajeno esté caído.
- **Técnica · El job de extremo a extremo corre en la imagen oficial de Playwright** (`mcr.microsoft.com/playwright:v1.63.0-noble`, fijada por digest), no con `playwright install --with-deps`: la instalación hacía `apt-get` contra packages.microsoft.com, que una vez contestó 403 y tumbó el job sin llegar a los tests. La imagen ya trae Chromium y sus librerías, de la misma versión que `@playwright/test`; al subir esa versión hay que subir la imagen.
- **Técnica · División por sección con `React.lazy`, sin librería de rutas** (T25.9): la app ya cambia de sección con un estado del store, así que basta con cargar cada componente al pedirlo. Inicio va en el trozo principal porque es la primera pantalla. El resto se trae con la app quieta, para que moverse entre secciones no espere. El 3D no entra en esa precarga: pesa ~1 MB y solo se pide al entrar en Rodar, donde es probable que se vaya a usar.
- **Técnica · Un `ErrorBoundary` propio, sin librería** (T25.10): son 30 líneas, y React solo lo ofrece como clase. Se pone por zonas (sección, vistas a pantalla completa y 3D) y no uno solo arriba, para que un fallo deje en pie el resto: en una salida, el 3D cae a 2D sin parar la sesión. Si falla la descarga de una parte de la app, «Reintentar» no sirve (`React.lazy` y el navegador guardan el fallo), así que solo se ofrece recargar.

## 2027-01-01 — T26 · Aplicación de escritorio y fluidez (decisión del usuario)

- **Usuario · Hacer la app también de escritorio y optimizar todo lo posible** para que vaya fluida en un ordenador. La web sigue existiendo: la aplicación usa el mismo build.
- **Coordinador · Electron, no Tauri**: la app depende de Web Bluetooth para los sensores, y Electron lleva un Chromium propio que lo trae. Tauri pesa menos, pero usa el WebView2 de Windows, donde Web Bluetooth no es fiable. El coste es un instalador de unos 100 MB.
- **Coordinador · Primero la fluidez y luego el empaquetado**: Electron dibuja con el mismo motor que Chrome, así que empaquetar no quita los tirones por sí solo.
- **Coordinador · Sin Google 3D Tiles**: son más pesados que nuestro paisaje, Google no los da con facturación en el EEE y no se pueden guardar para usarlos sin conexión.
- **Técnica · Medir dentro del lienzo, sin librería** (T26.1): un `useFrame` de prioridad negativa y un envoltorio de `gl.render` dan el tiempo de CPU de cada fotograma y sus draw calls y triángulos, pasadas de sombra incluidas, sin `stats.js` ni `r3f-perf`. Pesan poco, pero dibujan su propio panel y no dan un informe que copiar. El tiempo de la gráfica no se mide: `EXT_disjoint_timer_query` no está siempre y da resultados a destiempo. Lo que se compara entre PR son draw calls, triángulos, memoria y CPU; los fps, solo en el ordenador del usuario.
- **Corrección (mismo día) · Google 3D Tiles vuelve a estudio**: lo anterior solo miraba la vía directa de Google. El usuario insiste en ese paisaje y Cesium ion lo ofrece a clientes de Europa, con un plan personal gratuito. Prototipo en T27; el paisaje propio se queda como respaldo.
- **Usuario · El ciclista tiene que parecer una persona de verdad** (T28), para que encaje con un paisaje fotográfico. Se cambia el ciclista hecho con piezas por un modelo humano con esqueleto.
- **Técnica · Bloques de 400 m para lo que hay por la ruta, y una ventana para el público** (T26.2): las mallas instanciadas que iban de punta a punta de la ruta nunca se recortaban, ni con la cámara ni con la caja de sombras. Partirlas en bloques deja que three.js se salte lo que no ve, sin cambiar de motor ni de formato. 400 m es el punto donde bajan los triángulos (−74 % en «Alta») sin que los draw calls suban mucho (de 114 a 132). El público va aparte porque se anima: una ventana a lo largo de la carretera además ahorra recorrer a toda la gente en cada fotograma.
- **Técnica · El informe de rendimiento no nombra las rutas del usuario** (T26.1b): el usuario lo pega fuera de la app, así que de una ruta propia solo dice «ruta propia con paisaje real» y cuánto dibuja. Las paradas de más de 500 ms se cuentan aparte en vez de tirarse, y una pestaña oculta no cuenta como parada. La memoria de texturas es una estimación por tamaño de imagen, porque WebGL no dice cuánto ocupa de verdad.

## 2027-01-02 — T27 · Paisaje de Google (prototipo)

- **Coordinador · Sin consultar la malla de Google.** La carretera y el ciclista van a la altura del GPX más la ondulación del geoide (EGM96), con un ajuste a mano por ruta, y nada se calcula a partir de las teselas.
  - Las condiciones dicen: «You will not create content based on Google Maps Content» (anexo B-2 de Cesium), y entre los usos que no son de visualización están «Geodata extraction or resale» (políticas de la Map Tiles API).
  - Los objetos propios se admiten «as long as the 3D objects aren't extracted, traced, or otherwise derived by hand or machine from Photorealistic 3D Tiles».
  - **Queda como zona gris**: apoyar objetos en la malla con un rayo al vuelo, sin guardar nada. Ninguna de las páginas lo trata.
- **Coordinador · Corte al 95 % del cupo**, con aviso al 80 % y paso al paisaje propio. El plan Community incluye «1,000 Google Photorealistic 3D Tiles / month». Al pasarse, «your account will continue to work without interruption», pero los términos de Cesium dicen «Cesium may invoice, and You shall pay, additional Fees».
  - Se cuenta cada petición de la raíz, también las que fallan, y no se reintenta en bucle.
  - La pantalla dice que el contador es solo de ese navegador y que la cifra buena es la del panel de Cesium.
- **Coordinador · El perfil y el HUD se quedan; el minimapa y el público se ocultan** en modo Google. Las condiciones dicen «You will not use the Google Maps Content with or near a non-Google map». El perfil es una gráfica; el minimapa se parece bastante a un mapa como para evitar la duda. El público, hecho de cilindros, desentona con un paisaje fotográfico.
- **Coordinador · El token**: campo de contraseña, fuera de la copia de seguridad, de Supabase, de los registros y del informe de rendimiento, con botón para borrarlo y un test de que no sale en la copia ni en la sincronización. El modo, apagado por defecto; sin token, la app queda igual.
- **Coordinador · Nada se guarda.** Las condiciones dicen: «you must not pre-fetch, index, store, or cache any Content except under the limited conditions stated in the terms», y «Offline uses» están prohibidos. El service worker no guarda nada de `tile.googleapis.com` ni de `api.cesium.com`, con test.
  - Cesium admite la caché general del navegador, «as long as it is a general caching mechanism for performance that caches other internet traffic as well».
- **Técnica · El token en `localStorage` y no en Dexie** (T27): la copia, la copia cifrada y Supabase leen Dexie, así que guardarlo fuera es la forma de que no salga nunca. Perderlo no pasa de tener que pegarlo otra vez.
- **Técnica · Draco en JavaScript, no en WebAssembly** (T27): la versión WebAssembly obligaría a abrir `script-src` con `'wasm-unsafe-eval'`. La de JavaScript no usa `eval` y solo necesita `blob:` en `worker-src`, porque el cargador de three.js crea su trabajador desde un blob. Es más lenta al descomprimir, a cambio de no abrir la ejecución de código.
- **Técnica · Geoide EGM96 cada grado, en un archivo aparte** (T27): 130 KB que solo se descargan en el modo Google. En Europa se aparta 0,29 m de media de la rejilla de 15′, menos que el error de un GPX, y el ajuste a mano cubre el resto. La rejilla de 15′ ocuparía 2 MB.
- **Técnica · Dependencia `3d-tiles-renderer` 0.5.5, fijada** (T27): la biblioteca de NASA-AMMOS para dibujar 3D Tiles en three.js, con licencia Apache 2.0. Trae la autenticación de Cesium ion y la sesión de Google ya resueltas, y se carga solo en el modo Google, en un trozo aparte de unos 200 KB. Se descartó CesiumJS porque es un motor entero, con su propia escena y cámara, que no encaja en la vista de three.js de la app.
- **Técnica · `blob:` en `connect-src`** (T27, arreglo del 2027-01-02): three.js lee las imágenes que van dentro de un `.glb` creando una URL `blob:` y pidiéndola con `fetch`. La CSP lo bloqueaba y las teselas de Google (y cualquier modelo con texturas) salían sin ellas. Solo la propia página puede crear esas URL, así que no abre nada hacia fuera. La prueba con teselas inventadas lleva ahora una con textura dentro y falla si la CSP la bloquea.
- **Coordinador · Los avisos de fallo no enseñan direcciones** (T27): los errores de la biblioteca llevan la URL entera, con la clave de Cesium o la sesión de Google. De ellos solo se lee el código de estado, que se traduce a castellano: token rechazado (401 y 403), recurso no añadido (404), límite (429), sin conexión; y para el resto, el código y nada más (`domain/world/googleFailure.ts`, con test).
- **Técnica · El token limitado por dirección no vale en la imagen Docker** (T27): Cesium comprueba la cabecera `Referer`, y la imagen manda `Referrer-Policy: no-referrer`, que se mantiene por privacidad. El manual lo explica.

## 2027-01-02 — T28 · Ciclista con aspecto de persona

- **Técnica · Cuerpo de MakeHuman con MPFB 2, generado por un script** (`scripts/rider/`). Malla, _targets_, piel, ojos y pesos del esqueleto son CC0; el código de MPFB (GPL 3) solo se usa para generar y no entra en la app. Se descartó Rocketbox (MIT) porque MPFB da proporciones ajustables y un esqueleto de juego listo. Nada de Sketchfab.
- **Técnica · La equipación, pintada sobre la piel** y no como ropa aparte: la lycra va pegada al cuerpo, así no hay piel que atraviese la tela y el cuerpo entero es una malla y un material. Las costuras, los bolsillos y las arrugas van en el mapa de normales, calculados a partir de la postura de pie.
- **Técnica · La postura de montar como pose de reposo**, con un suavizado correctivo: las arrugas y la forma del cuerpo sentado son las del modelo, y en marcha las articulaciones se mueven poco respecto a ella.
- **Técnica · Movimiento por IK en la app a partir de `riderPose`**: el eje del pedal queda fijo en el marco del pie, así que el pie no resbala. Las rodillas y los codos se resuelven con la misma función de dos huesos del dominio, y lo que tiene vida propia (cabeza, hombros, espalda) está en `riderLife`, determinista y con tests.
- **Técnica · Un `.glb` por calidad, cargado solo al abrir la vista 3D**, con el muñeco anterior mientras llega. El fantasma usa siempre el ligero. Los tres entran en la precarga de la PWA (1,8 MB), para que funcione sin conexión.
- **Técnica · Sin Draco, meshopt ni KTX2 en el ciclista**: todos necesitan un decodificador, y los de meshopt y KTX2 son WebAssembly, que obligaría a abrir `script-src` con `'wasm-unsafe-eval'`. Las posiciones van cuantizadas (`KHR_mesh_quantization`, que three.js lee sin decodificador) y las texturas en WebP. En Alta, 1536 px: a la distancia de la cámara el ciclista ocupa unos 200 px de alto.
- **Técnica · Todo el equipo en una paleta de 32 × 32**: casco, gafas, zapatillas y ojos comparten un material, así que el ciclista cuesta dos draw calls (cuerpo y equipo), frente a la veintena de piezas de antes.
- **Técnica · Bici a la medida de una persona de 1,78 m**: el sillín sube 5,3 cm por la línea del tubo y el manillar 2,5 cm, y se acerca 2,5 cm (espaciadores y potencia más corta). Con las medidas de antes, la rodilla quedaba muy doblada abajo.
- **Técnica · La cámara se suaviza respecto al ciclista**: en coordenadas del mundo se quedaba atrás lo que se avanza en 0,4 s (3 m a 30 km/h). La cercana (4,8 m detrás, 2,3 m de alto) es la de entrada y la lejana, la de antes, se elige en Ajustes.
- **Técnica · Vistas fijas solo en `vite build --mode capture`** (`ui/world/capture.ts`): para capturar de lado, de tres cuartos, de cerca y en fases de pedalada sin añadir nada al build normal.
- **Coordinador · Aprobación por capturas dentro de la app y con el ciclista vestido**; el render desnudo de `feat/t28-preview` no entra en `main`.

## 2027-01-02 — T26 · Punto 2, segunda parte (CPU con paisaje real)

- **Técnica · La ortofoto se compone en un worker**, con el hilo principal como plan B (si no hay Worker u OffscreenCanvas, si falla o si tarda más de 4 s con un bloque), para que no queden huecos. Componer en el hilo principal metía tareas de hasta 10 ms por tesela entre fotogramas.
- **Coordinador · Presupuesto por la CPU del fotograma, no por el intervalo**: con el intervalo, un portátil a 30 o 60 fps siempre pasaría de 12 ms y el paisaje no llegaría nunca. La espera tiene tope (4 fotogramas o 250 ms), así que siempre avanza.
- **Coordinador · El informe separa el dibujo del trabajo del paisaje**, y cuenta las tareas largas y el trabajo pendiente, para poder comparar dos informes del usuario.
- **Técnica · La mejora no se da por demostrada desde la nube**: con SwiftShader el worker se queda sin CPU y llegan menos bloques. Lo decide la medición en el portátil del usuario.

## 2027-01-02 — T26 · Punto 3 («Muy baja» y límite de fps)

- **Técnica · «Muy baja» dibuja con menos píxeles que la pantalla** (0,75): es lo que más alivia una gráfica integrada, y el HUD sigue nítido porque no lo dibuja el 3D. La calidad automática también puede bajar a ella.
- **Técnica · El límite de fps con `frameloop="never"` en el Canvas y `advance`**, no con `setFrameloop`: la prop se reaplica en cada re-render de React Three Fiber, que si no volvía a su propio bucle con el reloj parado.
- **Técnica · Umbrales de la calidad automática relativos al objetivo** (la mitad y 5/6): con 60 siguen siendo 30 y 50, y con el límite de 30 un portátil que va a 28 no se toma por lento.
- **Coordinador · Si el worker de la ortofoto falla, lo que tenía pasa al hilo principal en el momento, y con dos bloques seguidos demasiado lentos se deja para esa salida.**

## 2027-01-02 — T26 · Punto 4 (carga y memoria del paisaje)

- **Técnica · Cada nivel tiene su tamaño de foto de la ortofoto**: 1024 px en Alta y Media, 512 en Baja y 256 en Muy baja. Se reduce en el worker, antes de subirla a la gráfica.
  - Baja guardaba lo mismo que Alta, así que casi no aliviaba la memoria: ahora pasa de 92 a 39 MB, y Muy baja de 69 a 19 MB.
  - Alta no cambia, para que no empeore a la vista.
- **Técnica · El suelo fino encaja los bordes de un bloque por fotograma**: hacerlo todo de golpe costaba hasta 7,5 ms con paisaje real, y la revisión de cada 0,5 s hasta 8,5 ms. Durante esos pocos fotogramas un borde puede no casar del todo.
- **Coordinador · El límite de fps guarda la fase** (`limitFrame`): en pantallas de 75, 90 o 144 Hz la media queda en el límite.
- **Coordinador · Con el límite de 30, los umbrales son 24 y 28.** Con 60 siguen siendo 30 y 50.
- **Técnica · Comprobación del origen en el worker de la ortofoto** por el aviso de CodeQL. Como es un worker dedicado, el aviso probablemente no aplica: lo decide el usuario.

## 2027-01-02 — T26 · Punto 5 (contexto WebGL perdido)

- **Técnica · Si se pierde el contexto, se rehace el lienzo entero**, cuando el navegador lo devuelve o a los 5 s. Tras un restore, three.js vuelve a subir lo que tiene, pero las fotos entregadas como `ImageBitmap` no se pueden subir dos veces. Además, rehacer el lienzo es el mismo camino que un cambio de calidad, ya probado.
- **Técnica · Tres pérdidas en cinco minutos y se deja**: una gráfica que se reinicia una y otra vez no mejora rehaciendo el 3D. El panel de error de T25 ofrece 2D y explica qué hacer.
