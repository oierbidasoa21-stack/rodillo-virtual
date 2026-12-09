# T19 — Seguridad complementaria

Issue #66 (milestone «Tareas sueltas»). Lo último del orden de ejecución, decidido por el usuario el 2026-11-28: las ideas de seguridad del punto 5 del [estudio del 2026-11-27](../estudios/2026-11-27-rodillo-inteligente-produccion-aws.md), como complemento «pensado para empresa», después de todo lo demás. Empieza el 2026-11-29, tras cerrar T13; la Fase 12 sigue esperando la decisión del usuario (Google no da esas teselas en el EEE).

## Qué entra

1. **Revisión de seguridad** de la app tal como está, con lo que salga anotado y, si es pequeño, arreglado.
2. **Límites de tamaño al importar** (GPX, `.zwo`, copia de seguridad, plan, `athlete.json` y el texto pegado del plan), para que un archivo enorme no cuelgue la app.
3. **Copia de seguridad cifrada** opcional, con contraseña.
4. **Recordatorio de copia**: un aviso suave si hace tiempo que no hay copia.
5. **Trampas que avisan** (_canary tokens_ o _honeytokens_) sobre Supabase. Es la segunda mitad de las «bombas de contexto», según la decisión del 2026-11-28: la primera, la CSP, ya está hecha en la Fase 14.

## Regla de oro: nada del usuario en el repo público

El repo es público. **Ninguna pieza de T19 mete en él datos, claves ni tokens del usuario**, tampoco señuelos:

- Los tokens señuelo (URL de aviso, claves falsas) los crea el usuario en canarytokens.org y los pega **directamente en su proyecto de Supabase** (editor SQL). Nunca van al repo, a variables de GitHub ni a la web.
- **Nada de claves falsas en el repo.** Las de AWS de canarytokens, por ejemplo, las detecta el escaneo de secretos de GitHub, que puede bloquearlas o hacer que se revoquen, y además cualquiera que lea el repo sabría que son señuelos.
- El repo trae solo el **mecanismo** (la función que registra el acceso y avisa) y la guía para el usuario. **Qué tabla hace de señuelo y cómo se llama lo elige el usuario y no se versiona**: quien lea el repo sabe que hay trampas, pero no dónde.
- La contraseña de la copia cifrada no se guarda en ningún sitio, ni siquiera en el navegador.

## Diseño

### 1 · Revisión de seguridad

Una pasada por el código y la configuración actuales. Se apunta en `estudios/2026-11-29-revision-seguridad.md` con: hallazgo, riesgo, arreglo y estado. Repaso:

- Todo lo que entra de fuera: archivos importados, respuestas de servicios y filas de Supabase. Hay que ver que se valida antes de guardarlo y que nada se pinta como HTML (no hay `innerHTML` ni `dangerouslySetInnerHTML` en `src/`; se comprueba en CI con una regla de ESLint).
- CSP y cabeceras de la Fase 14.
- RLS y permisos de Supabase.
- Que no haya secretos en el repo ni en el historial.
- Dependencias, con `npm audit`.
- Almacenamiento local.
- Qué sale en los registros de la consola.

Lo pequeño se arregla en el mismo PR. Lo grande se apunta como paso nuevo de este plan o como tarea.

### 2 · Límites al importar

- **Lógica pura en `domain/`** (con tests): los límites por tipo y el mensaje en español. Se comprueba **antes de leer el archivo** (`File.size`), no después.

  | Qué se importa                               | Límite | Por qué ese número                                                             |
  | -------------------------------------------- | ------ | ------------------------------------------------------------------------------ |
  | Copia de seguridad (JSON)                    | 200 MB | Las grabaciones ocupan unos 400 KB por hora: 200 h de rodillo caben con margen |
  | Copia de seguridad cifrada                   | 270 MB | La misma en base64 (un tercio más)                                             |
  | GPX                                          | 20 MB  | Una ruta de 300 km con un punto por segundo ronda los 5 MB                     |
  | `.zwo`                                       | 1 MB   | Un `.zwo` real ocupa unos pocos KB                                             |
  | Plan del entrenador (archivo o texto pegado) | 1 MB   | Es texto escrito por una persona o un agente                                   |
  | `athlete.json`                               | 64 KB  | Unos pocos campos                                                              |

- **Límites de estructura**, para lo que pasa el tamaño pero sería absurdo: puntos de un GPX, bloques de un `.zwo` y filas de una copia. Se ajustan durante la revisión a lo que ya validan los parsers.

### 3 · Copia cifrada

- En **Ajustes → Copia de seguridad**, «Exportar» ofrece una casilla **«Cifrar con contraseña»** (desactivada por defecto), con la contraseña dos veces y un aviso: **si se olvida, la copia no se puede abrir**.
- **WebCrypto** (sin dependencias):
  - la clave se deriva con **PBKDF2-SHA-256 de 600 000 iteraciones**, la cifra que recomienda OWASP para ese algoritmo, y una sal aleatoria de 16 bytes;
  - se cifra con **AES-GCM de 256 bits** y un IV aleatorio de 12 bytes. GCM también autentica, así que una copia manipulada o una contraseña mal escrita se detectan siempre.
- **Formato**: un sobre JSON con `app`, `format: 'encrypted'`, la versión, `kdf`, iteraciones, sal, IV y los datos en base64. «Importar» lo reconoce, pide la contraseña y, al descifrar, valida la copia igual que una normal.
- El código va en `src/storage/` (usa `crypto.subtle`, que existe en el navegador y en Node 20, así que se prueba en Vitest). Tests:
  - la copia vuelve igual tras ida y vuelta;
  - una contraseña mal escrita da un error claro;
  - un byte cambiado se rechaza;
  - dos exportaciones con la misma contraseña dan sal e IV distintos.
- Las copias sin cifrar siguen funcionando igual que ahora.

### 4 · Recordatorio de copia

- **Cuándo sale**: si hay al menos una sesión en el historial, la última copia exportada tiene más de **30 días** (o no hay ninguna) y **tampoco ha habido una sincronización correcta con Supabase en 30 días**. Si la sincronización funciona, los datos ya tienen copia y no se molesta.
- **Dónde**: un aviso discreto en **Inicio** y en Ajustes → Copia de seguridad, con «Exportar ahora» y «Ahora no». «Ahora no» lo esconde 7 días.
- **Datos**: dos campos opcionales en los ajustes, `lastBackupExportMs` y `backupReminderSnoozedUntilMs`, como otros campos opcionales anteriores (sin subir Dexie: los ajustes viejos simplemente no los tienen). Se sincronizan con el resto de los ajustes, y no pasa nada.
- La decisión de cuándo avisar es una función pura en `domain/` con tests de cada caso.

### 5 · Trampas que avisan (Supabase)

En una app sin servidor propio hay poco que vigilar. Lo que sí está expuesto es el **proyecto de Supabase**: la URL y la clave pública están en la web a propósito, y lo que protege los datos es RLS. Las trampas avisan si alguien usa esa clave para husmear o si algún día una fuga deja ver más de la cuenta.

- **Mecanismo, en una migración del repo:**
  - un esquema `private`, que PostgREST no expone;
  - en él, una tabla `canary_hits` (cuándo, qué etiqueta y qué rol), una tabla de configuración con una sola fila para la **URL de aviso** (vacía en el repo; la rellena el usuario) y una función `private.canary_hit(label)`, `SECURITY DEFINER` con `search_path` fijo;
  - la función apunta el acceso y, si hay URL configurada, la llama con `pg_net`, **como mucho una vez cada 10 minutos por etiqueta**, para no inundar el correo del usuario;
  - devuelve `false`, así que la fila nunca se ve.
  - **Cambio al hacerlo (paso 5, 2026-12-09)**: una lectura por la API (`GET`) va en una transacción de solo lectura, donde la función no puede apuntar nada ni usar `pg_net`. Ahí solo deja una línea en el registro de Postgres. Por eso la función acepta `reveal` (`canary_hit(etiqueta, true)` enseña la fila) y la guía propone que el señuelo se vea con una clave falsa dentro: el aviso de una lectura llega cuando alguien prueba esa clave. Ver «Hecho».
- **El señuelo lo crea el usuario** con una plantilla de la guía, en su editor SQL:
  - una tabla con un nombre atractivo que él elige y no se versiona, legible para `anon` y `authenticated`, con una política `using (private.canary_hit('<etiqueta>'))` y una fila;
  - como las tablas reales no dan nada a `anon`, el señuelo sería lo único que vería un escáner que pruebe la clave pública;
  - en esa fila, si quiere, pega una **clave falsa de canarytokens.org** (AWS o similar): si algún día alguien saca los datos saltándose RLS (por ejemplo con la clave `service_role` filtrada) y prueba la clave, también salta el aviso.
- **Token web en un documento privado** (fuera del repo): la guía explica cómo poner un _web bug_ de canarytokens.org en un documento suyo, por ejemplo una nota con el acceso a Supabase, para saber si alguien lo abre.
- **Tests pgTAP** en `supabase/tests/`:
  - leer un señuelo de prueba como `anon` o `authenticated` no devuelve filas y apunta el acceso;
  - nadie que no sea el propietario lee ni toca `private` (ni `anon`, ni `authenticated`);
  - el límite de un aviso cada 10 minutos funciona;
  - sin URL configurada no se llama a nada;
  - el test de «RLS en todas las tablas de `public`» sigue pasando.
- **Guía del usuario** en `pendientes/pasos-usuario-t19.md`: crear los tokens en canarytokens.org (el correo de aviso es el suyo y solo lo ve ese servicio), guardar la URL de aviso en su proyecto, crear el señuelo con la plantilla y probarlo una vez.
- **Lo que no detecta**, para tenerlo claro: quien haya leído el repo sabe que existen las trampas, aunque no cuál es la tabla. Un `SELECT` hecho con `service_role` se salta RLS y no dispara la función; para ese caso queda la clave falsa de dentro de la fila. Es un aviso extra, no una defensa: la defensa sigue siendo RLS y no usar nunca la `service_role`.

### Descartado

- **Usuario señuelo en Supabase Auth**: Supabase no deja enganchar un aviso a los intentos de entrar con un usuario concreto sin código de servidor, y el registro de cuentas nuevas ya está cerrado.
- **Ruta o archivo señuelo en la web de GitHub Pages**: los buscadores y los robots lo pedirían a todas horas, con avisos falsos constantes.
- **Claves falsas en el repo**: ver la regla de oro.

## Plan

Un PR por paso, cada uno desde `main` y sin encadenar (`refs #66`, y el último `closes #66`):

| Orden | Qué                                                                                                                                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Revisión de seguridad: `estudios/2026-11-29-revision-seguridad.md` y los arreglos pequeños; regla de ESLint contra `innerHTML` y `dangerouslySetInnerHTML`                    |
| 2     | Límites al importar: `domain/` con los límites y los mensajes, comprobados antes de leer cada archivo; tests y manual                                                         |
| 3     | Copia cifrada: `src/storage/` con WebCrypto, casilla al exportar y contraseña al importar; tests de ida y vuelta, contraseña mal escrita y manipulación; manual y captura     |
| 4     | Recordatorio de copia: función pura con tests, aviso en Inicio y Ajustes, «Ahora no» 7 días; manual y captura                                                                 |
| 5     | Trampas en Supabase: migración del mecanismo (`private`, `canary_hit`, `pg_net`), tests pgTAP y guía del usuario. El señuelo y los tokens los pone el usuario, fuera del repo |
| 6     | Cierre: prueba contra GitHub Pages (pasos 2–4), contexto y `ROADMAP`; el usuario prueba el señuelo una vez desde su proyecto                                                  |

## Hecho

- **1** (#150): revisión de seguridad y sus arreglos pequeños; regla de ESLint contra el HTML inyectado.
- **2** (#153): límites de tamaño al importar, antes de leer el archivo.
- **3** (2026-12-09): copia cifrada con contraseña. `src/storage/encryptedBackup.ts` con WebCrypto: PBKDF2-SHA-256 de 600 000 iteraciones, sal de 16 bytes, AES-GCM de 256 bits con IV de 12 bytes y un sobre JSON. Contraseña de al menos 8 caracteres, escrita dos veces, que se borra del formulario al exportar y no se guarda en ningún sitio. Al importar, la app reconoce el sobre y pide la contraseña; una mal escrita y un archivo manipulado dan el mismo mensaje (GCM no los distingue). Límite de importación de 270 MB para la cifrada; la normal sigue en 200 MB. Probado en el navegador con `pruebas/scripts/t19-copia-cifrada.mjs`.
- **4** (2026-12-09): recordatorio de copia. Función pura `src/domain/backupReminder.ts` (sale con sesiones en el historial y sin copia exportada ni sincronización correcta en 30 días; «Ahora no» lo esconde 7 días) y aviso `src/ui/BackupReminder.tsx` en Inicio y en Ajustes → Copia de seguridad. Dos campos opcionales en los ajustes (`lastBackupExportMs`, `backupReminderSnoozedUntilMs`), sin subir la versión de Dexie. Exportar, cifrada o no, apunta la fecha. Probado en el navegador con `pruebas/scripts/t19-recordatorio.mjs`.
- **5** (2026-12-09): trampas en Supabase. Migración `supabase/migrations/20261209120000_canary.sql`: esquema `private` (la API no lo expone), `canary_hits`, `canary_config` (una fila, URL de aviso vacía) y `private.canary_hit(etiqueta, reveal)`, `SECURITY DEFINER` con `search_path` vacío, que nunca falla. Siempre deja `canary_hit label=…` en el registro de Postgres; si la transacción admite escritura, apunta el acceso y avisa con `pg_net`, como mucho una vez cada 10 minutos por etiqueta. Comprobado con el Supabase local de la CLI: un `GET` de PostgREST es de solo lectura y no puede escribir, y la conexión aparte con `dblink` no vale (localhost es `trust` y dblink exige contraseña), así que el aviso de las lecturas lo da la clave falsa de un señuelo visible. 21 tests pgTAP en `supabase/tests/database/canary.test.sql`; guía del usuario en `pendientes/pasos-usuario-t19.md`. Nada del usuario en el repo.
- **6** (2026-12-09): cierre. Pasos 2–4 comprobados contra GitHub Pages con `t19-limites.mjs`, `t19-copia-cifrada.mjs` y `t19-recordatorio.mjs`, todo en verde y sin errores. Falta solo lo del usuario: poner su señuelo en su proyecto de Supabase y probarlo una vez (`pendientes/pasos-usuario-t19.md`). Entre los pasos 5 y 6 entraron dos arreglos de la Fase 12 tras la prueba del coordinador con la ruta real (#174 y #175).

## Criterios

- Lint, tests y build en verde en cada PR; las migraciones y los tests pgTAP pasan en CI.
- Ningún dato, token ni clave del usuario en el repo, en variables de GitHub ni en la web. Lo comprueba el escaneo de secretos de GitHub y se revisa a mano en cada PR.
- Un archivo por encima del límite se rechaza al momento, con un mensaje claro y sin colgar la app.
- Una copia cifrada solo se abre con su contraseña, y si está manipulada se rechaza.
- El recordatorio no sale si hay copia reciente o sincronización correcta, y «Ahora no» se respeta.
- Las trampas avisan una vez, no inundan, y sin URL no llaman a nada.
- Probado en Chrome headless con datos inventados y el atleta de ejemplo; manual al día.
