# Datos en Supabase (#63)

Fase propia, después de la 15b (decidido el 2026-11-28; T8 de `pendientes/PENDIENTES.md` y puntos 8–8.1 del [estudio del 2026-11-27](../estudios/2026-11-27-rodillo-inteligente-produccion-aws.md)). Objetivo: que los datos del usuario no vivan solo en un navegador y se puedan recuperar en otro ordenador, **sin programar un backend propio** y **sin perder el modo sin conexión**.

## Principios

- **La app sigue funcionando sin cuenta y sin conexión.** Dexie sigue siendo donde lee y escribe la interfaz; Supabase es una copia sincronizada. Sin Supabase configurado, o sin sesión iniciada, la app es exactamente la de ahora.
- **Sin backend propio y sin secretos en el repo.** La app habla directamente con Supabase con `supabase-js`. La URL del proyecto y la clave pública (_anon_ o _publishable_) son públicas a propósito: lo que protege los datos son las **políticas RLS**, que van en todas las tablas y con tests. La clave `service_role` no se usa nunca, ni en el repo, ni en la web, ni en GitHub.
- **Un solo usuario.** Cada fila lleva su dueño (`user_id = auth.uid()`) y las políticas solo dejan al dueño. Además, tras crear su cuenta, el usuario desactiva el registro de cuentas nuevas en Supabase.
- **Coste 0**: plan gratuito, en **región UE**. El pulso es un dato de salud: Supabase actúa como encargado del tratamiento (DPA). Los límites del plan gratuito (tamaño de la base y pausa de proyectos inactivos) se comprueban al crear el proyecto y se anotan aquí; si el proyecto se pausa, la app sigue en local y la sincronización avisa.
- **La app nunca inventa datos**, tampoco al sincronizar: si hay conflicto, gana la última escritura (un único usuario), y nada se mezcla campo a campo.

## Qué se sube y qué no

| Dato                                            | Se sube | Por qué                                                                                                                                                            |
| ----------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sesiones propias (`workouts`)                   | Sí      | Son del usuario y se pierden si se borra el navegador                                                                                                              |
| Historial (`history`) con su esfuerzo           | Sí      | Lo más valioso: forma, fatiga, sugerencias de zonas                                                                                                                |
| Grabaciones 1 Hz (`recordings`)                 | Sí      | Para las gráficas, el FIT y el umbral del test. Es lo que más ocupa (unos 400 KB por hora en JSON): se mide en el primer PR y, si hace falta, se guarda comprimido |
| Ajustes (`settings`), con el atleta y sus zonas | Sí      | Zonas, peso y rodillo: tenerlos en otro ordenador                                                                                                                  |
| Planes del entrenador (`plans`)                 | Sí      | Pequeños                                                                                                                                                           |
| Rutas importadas (`routes`)                     | Sí      | Son GPX del usuario (lugares reales): solo los ve su dueño, igual que todo lo demás                                                                                |
| Paisajes (`landscapes`, `osm`, teselas)         | **No**  | Se pueden volver a descargar; ocupan mucho                                                                                                                         |
| Sesión en curso (`inProgress`)                  | **No**  | Es de este navegador y dura minutos                                                                                                                                |

Las sesiones con sensores simulados se suben igual (ya van marcadas como simuladas): la marca viaja con ellas.

## Diseño

### Base de datos (carpeta `supabase/`, migraciones SQL versionadas)

- Una tabla por tipo, con la misma forma: `user_id uuid` (por defecto `auth.uid()`), `id text`, `data jsonb` (el objeto tal cual lo guarda Dexie), `updated_at timestamptz` y `deleted boolean` (borrados que también se sincronizan). Clave primaria `(user_id, id)`. `settings` tiene una sola fila por usuario.
- **RLS activado en todas** y cuatro políticas por tabla (`select`, `insert`, `update`, `delete`) con `user_id = auth.uid()`. Nada para el rol `anon`.
- **Tests de RLS** con pgTAP (`supabase test db`), en CI con la CLI de Supabase y Docker: un usuario no ve ni toca las filas de otro, `anon` no ve nada, y no se puede escribir una fila con el `user_id` de otro.

### Login

- **Enlace mágico al correo** (Supabase Auth). En **Ajustes → Cuenta y sincronización**: escribir el correo, «Enviar enlace», y al volver del enlace la sesión queda iniciada.
- La sesión de Supabase (no los datos) la guarda `supabase-js` en `localStorage`, que es lo que hace de serie. Es un token que caduca y se renueva, no un dato del usuario; la regla de no usar `localStorage` para datos importantes se mantiene.
- Cerrar sesión no borra los datos locales.

### Sincronización

- **Lógica pura en `domain/sync/`** (con tests): a partir de las filas locales con su hora de cambio y las remotas, decide qué subir, qué bajar y qué borrar, con «gana la última escritura» y borrados como marcas.
- **Dexie v9** (cambiado al construirlo, ver `DECISIONES.md`): una tabla `syncOutbox` con un apunte por fila cambiada y no subida (tabla, id, hora del cambio, borrada o no), que cada escritura deja en la misma transacción, y otra `syncMeta` con los cursores y la última sincronización. Los objetos guardados no cambian. Las filas de antes no se tocan en la migración: se ponen en la cola al iniciar sesión la primera vez (`enqueueAll`).
- **Cuándo**: al iniciar sesión (primera subida de todo lo local), al abrir la app, al guardar una sesión y cada pocos minutos con la app abierta. Sin conexión, lo pendiente se queda en la cola y sale al volver.
- **Proyecto pausado**: en el plan gratuito, Supabase pausa el proyecto tras unos 7 días sin uso. Si la sincronización falla por eso, la app lo dice claro en Ajustes («Tu proyecto de Supabase está en pausa: reactívalo en supabase.com») y sigue trabajando en local. **Los datos locales nunca se borran ni se sustituyen por un fallo de sincronización**: lo pendiente espera en la cola hasta que el proyecto vuelva.
- **Estado visible**: «Sincronizado hace 2 min», «3 cambios pendientes» o el error, en Ajustes.
- La **copia de seguridad** en JSON se mantiene, igual que ahora.

### Configuración y CSP

- La URL y la clave pública llegan en el build como `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, desde **variables** del repositorio en GitHub Actions (no son secretos). Sin ellas, la parte de la cuenta no aparece y no se carga `supabase-js` (carga diferida).
- La **CSP** abre `connect-src` al origen del proyecto (`https://<proyecto>.supabase.co`), que se conoce cuando el usuario cree el proyecto. Se añade en `docker/security-headers.conf` y en su test, igual que con los demás servidores. Sin tiempo real: no hace falta `wss:`.
- La imagen Docker recibe las mismas dos variables como argumentos del build.

### `CLAUDE.md`

Al empezar la construcción (primer PR de código) cambia la regla «Sin backend, sin cuentas»: «Sin backend propio. Los datos pueden sincronizarse, si el usuario inicia sesión, con su proyecto de Supabase (RLS en todas las tablas). Sin cuenta, todo sigue en el navegador.»

## Lo que tiene que hacer el usuario

Detallado paso a paso en [`pendientes/pasos-usuario-supabase.md`](../pendientes/pasos-usuario-supabase.md). Es lo único que no pueden hacer los agentes:

1. Crear la cuenta y el proyecto de Supabase (plan gratuito, región UE).
2. Pasar al coordinador la **URL del proyecto** y la **clave pública** (las dos son públicas; nunca la `service_role`).
3. Configurar el enlace mágico: la URL de la web y `localhost` como direcciones de vuelta.
4. Aplicar las migraciones SQL (pegarlas en el editor SQL de Supabase cuando estén en `main`).
5. Crear las dos variables del repositorio en GitHub.
6. Entrar una vez con su correo y, después, **desactivar el registro de cuentas nuevas**.

Hasta que tenga el proyecto, los pasos 1–2 del plan se pueden hacer igual: las migraciones se prueban en CI con una base local, y la app sin variables funciona como ahora.

## Plan (2026-11-29)

Un PR cada vez, **desde `main` actualizado y sin encadenar**:

| Orden | Qué                                                                                                                                                   | Depende de                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1     | `supabase/`: migraciones (tablas, RLS, políticas) y tests pgTAP; trabajo de CI que los pasa con la CLI de Supabase. Medir el tamaño de una grabación  | —                                             |
| 2     | `domain/sync/`: la lógica de qué subir, bajar y borrar, con tests; Dexie v9 (`syncOutbox` y `syncMeta`) con su migración y la cola en cada escritura  | —                                             |
| 3     | Cliente de Supabase con carga diferida y configuración por variables; Ajustes → «Cuenta y sincronización» con el enlace mágico; cambio de `CLAUDE.md` | 1 y el proyecto del usuario (URL para la CSP) |
| 4     | Sincronización en marcha (subida inicial, cola sin conexión, estado en Ajustes); manual y capturas                                                    | 2, 3                                          |
| 5     | Cierre: prueba contra GitHub Pages con el proyecto real del usuario, contexto y ROADMAP                                                               | 1–4 y los pasos del usuario                   |

## Criterios

- Lint, tests y build en verde en cada PR; las migraciones y los tests de RLS pasan en CI.
- RLS en **todas** las tablas, comprobado por un test que falla si alguna tabla queda sin RLS.
- Ninguna clave secreta en el repo, en la web ni en los registros de CI; `npm run build` sin variables da la app de siempre.
- Sin conexión, la app hace todo lo de ahora; al volver, lo pendiente se sube.
- Comprobado en el navegador con el proyecto real del usuario y datos de prueba (atleta de ejemplo); manual al día.

## Hecho

Cerrada el 2026-11-29. Plan en #134 y un PR por paso, todos desde `main` y fusionados con _squash_ por el coordinador:

| Paso | PR   | Qué                                                                                                                                                                                                        |
| ---- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | #136 | `supabase/`: seis tablas con RLS, cuatro políticas por tabla, nada para `anon`, límite de 10 MB por fila; 19 tests pgTAP (uno falla si alguna tabla queda sin RLS) y workflow `Supabase` en CI             |
| 2    | #138 | `domain/sync/reconcile.ts` (gana el cambio más reciente, empate para lo local, borrados como marcas); Dexie v9 con `syncOutbox` y `syncMeta`, y la cola en la misma transacción que cada escritura         |
| 3    | #139 | Cliente con carga diferida y configuración por variables (rechaza una clave `service_role`); Ajustes → «Cuenta y sincronización» con enlace mágico (PKCE); la CSP añade el origen del proyecto al compilar |
| 4    | #140 | Sincronización en marcha: subida inicial, cada cambio a los 5 s, cada 5 min y al volver la conexión; estado y errores claros (sin conexión, proyecto en pausa, límite de enlaces); manual y capturas 26–29 |

Además, #137 (del coordinador) con la guía paso a paso del usuario.

**Cómo se comprobó:**

- Lint, tests (499 al final) y build en cada PR; los tests de RLS en CI con la CLI de Supabase.
- Con el Supabase **local** de la CLI y correos en Mailpit: `supabase-login.mjs` (enlace, sesión que sobrevive a recargar, cerrar sesión sin tocar los datos) y `supabase-sync.mjs` (dos «ordenadores» con el mismo correo inventado: la sesión de A llega a B, el peso cambiado en B llega a A, y sin conexión el cambio espera y sale solo al volver).
- **Proyecto real del usuario**, sin crear usuarios ni gastar correos: la salud de la autenticación responde y las seis tablas devuelven «permission denied» a `anon`.
- **Contra GitHub Pages** (2026-11-29, tras el Deploy con las variables): `supabase-pages.mjs` (el origen del proyecto está en la CSP, la tarjeta sale, la librería carga y desde la página se llega al proyecto sin violaciones de CSP) y `fase14-csp.mjs` (sin violaciones, _service worker_ activo), sin errores.

**Desviaciones y lo que falta:**

- Dexie v9 en lugar de añadir campos a los objetos guardados (anotado en `DECISIONES.md`).
- Falta que el usuario **entre con su correo** en su Chrome, compruebe que se sube su historial y, después, **desactive el registro de cuentas nuevas** (paso 6 de `pendientes/pasos-usuario-supabase.md`). Los agentes no piden enlaces al proyecto real.
