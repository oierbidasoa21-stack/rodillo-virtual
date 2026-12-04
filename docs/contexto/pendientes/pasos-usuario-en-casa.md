# Lo que tienes que hacer en casa: Supabase y clave de Google

Dos altas que solo puedes hacer tú, con tus cuentas. Hazlas en el ordenador, con calma: en total, unos 40 minutos. Los menús de las dos webs están en inglés, así que los nombres van tal cual salen.

- **Parte A · Supabase** (datos en la nube, issue [#63](https://github.com/oierbidasoa21-stack/rodillo-virtual/issues/63)). Gratis, sin tarjeta.
- **Parte B · Clave de Google** (paisaje real nivel 3, Fase 12, issue [#30](https://github.com/oierbidasoa21-stack/rodillo-virtual/issues/30)). Pide tarjeta. **No la hagas por ahora:** ver el aviso de la Parte B.

> **Aviso (2026-12-03, corrección).** En una versión anterior de esta guía se decía que el uso gratuito de Google cubriría el uso personal. **No es así.** Las Photorealistic 3D Tiles tienen **1.000 teselas gratis al mes** y después cuestan **6 $ por cada 1.000** (página de precios de Google Maps Platform). Una hora rodando pide, según una estimación sin medir, entre 2.000 y 10.000 teselas: unos 6 a 60 $ por hora pasado el primer millar del mes. Además, **Google no da las 3D Tiles a proyectos con la facturación en el EEE** (desde el 8 de julio de 2025: la API responde 403). Por eso la Parte B queda en pausa; la alternativa es un nivel 3 con datos públicos españoles (en estudio).

Al terminar, pásame lo que dice el apartado **«Qué me pasas»** de cada parte. Nada más.

**Nunca compartas** (ni en el chat, ni en GitHub, ni en ningún archivo):

- la clave `service_role` / `secret` de Supabase;
- la contraseña de la base de datos de Supabase;
- los datos de tu tarjeta.

---

## Parte A · Supabase (unos 20 minutos)

### A1. Crear la cuenta y el proyecto

1. Entra en https://supabase.com y pulsa **Start your project**. Crea la cuenta con tu correo o con GitHub.
2. Si te pide crear una organización, ponle cualquier nombre (por ejemplo, tu nombre) y elige el plan **Free**.
3. Pulsa **New project** y rellena:
   - **Name:** `rodillo-virtual`
   - **Database password:** pulsa **Generate a password** y guárdala en tu gestor de contraseñas. La app no la usa; es por si algún día la necesitas tú.
   - **Region:** una de Europa, por ejemplo **Central EU (Frankfurt)**.
4. Pulsa **Create new project** y espera uno o dos minutos a que termine.

### A2. Copiar la URL y la clave pública

1. En el menú de la izquierda, abajo: **Project Settings** (la rueda) → **Data API** (o **API**).
2. Copia la **Project URL**. Es algo como `https://abcdefghijk.supabase.co`.
3. En **Project Settings → API Keys**, copia la clave **anon public** (en algunos proyectos se llama **publishable** y empieza por `sb_publishable_`).
   - La que **no** tienes que copiar es la **service_role** (o **secret**). Esa no sale nunca de Supabase.

### A3. Activar el enlace mágico (entrar sin contraseña)

1. **Authentication → Sign In / Providers → Email**: tiene que estar activado **Email**. Guarda si cambias algo.
2. **Authentication → URL Configuration**:
   - **Site URL:** `https://oierbidasoa21-stack.github.io/rodillo-virtual/`
   - **Redirect URLs** → **Add URL**, añade estas dos:
     - `https://oierbidasoa21-stack.github.io/rodillo-virtual/`
     - `http://localhost:5173/rodillo-virtual/`
   - Guarda.

### A4. Crear las tablas

Hazlo solo si te he dicho que el PR de las tablas ([#136](https://github.com/oierbidasoa21-stack/rodillo-virtual/pull/136)) ya está en `main`. Si no, sáltalo y lo hacemos otro día.

1. Abre en GitHub la carpeta [`supabase/migrations`](https://github.com/oierbidasoa21-stack/rodillo-virtual/tree/main/supabase/migrations).
2. Abre el archivo `.sql` que hay dentro y pulsa el botón de **copiar** (arriba a la derecha del archivo).
3. En Supabase: **SQL Editor → New query**, pega el contenido y pulsa **Run**. Tiene que decir **Success. No rows returned**.
4. En **Table Editor** deben salir seis tablas: `workouts`, `sessions`, `recordings`, `settings`, `plans` y `routes`. Cada una con el aviso **RLS enabled** (o un candado).

Si al ejecutar sale un error en rojo, cópiame el texto del error y no sigas.

### A5. Poner la URL y la clave en GitHub

1. Abre https://github.com/oierbidasoa21-stack/rodillo-virtual/settings/variables/actions (o **Settings → Secrets and variables → Actions** y la pestaña **Variables**, no **Secrets**).
2. **New repository variable**:
   - **Name:** `VITE_SUPABASE_URL` · **Value:** la Project URL de A2.
3. Otra vez **New repository variable**:
   - **Name:** `VITE_SUPABASE_ANON_KEY` · **Value:** la clave pública de A2.

### A6. Más adelante (no esta tarde)

Cuando la app tenga **Ajustes → Cuenta y sincronización** (te avisaré):

1. Entras con tu correo y pulsas el enlace que te llega.
2. En Supabase, **Authentication → Sign In / Providers**, desactivas **Allow new users to sign up**. Así nadie más puede crearse una cuenta en tu proyecto.

### Qué me pasas (Parte A)

- La **Project URL**.
- La clave **anon / publishable**. Las dos son públicas: van dentro de la web y están protegidas por las reglas de acceso de las tablas.
- Si hiciste A4: si salieron las seis tablas con **RLS enabled**.

**Bueno saber:** en el plan gratuito, si el proyecto pasa una semana sin usarse, Supabase lo pausa. Se reactiva desde su web con un botón y no se pierde nada. La app te avisará si pasa.

---

## Parte B · Clave de Google para el nivel 3 (unos 20 minutos)

No es Google Earth: es **Google Maps Platform**, el servicio de mapas para aplicaciones. El nivel 3 usa sus **Photorealistic 3D Tiles** (edificios y terreno en 3D de verdad).

### B1. Crear el proyecto

1. Entra en https://console.cloud.google.com con tu cuenta de Google y acepta las condiciones si te las pide.
2. Arriba, en el selector de proyectos → **New project**:
   - **Project name:** `rodillo-virtual`
   - Pulsa **Create** y, cuando termine, selecciónalo arriba.

### B2. Activar la facturación

Google pide una cuenta de facturación (con tarjeta) incluso para el uso gratuito, que es pequeño (ver el aviso de arriba). En B5 ponemos un tope para que nunca haya un cargo sorpresa.

1. Menú (☰) → **Billing** → **Link a billing account** (o **Create account**).
2. Rellena tus datos y la tarjeta. Si te ofrece una **prueba gratuita con crédito**, puedes aceptarla.
3. Comprueba que el proyecto `rodillo-virtual` queda enlazado a esa cuenta de facturación.

### B3. Activar la Map Tiles API

1. Menú (☰) → **APIs & Services → Library**.
2. Busca **Map Tiles API**, ábrela y pulsa **Enable**.

### B4. Crear la clave y limitarla

1. **APIs & Services → Credentials → Create credentials → API key**. Copia la clave que sale.
2. Pulsa en la clave (o **Edit API key**) para limitarla:
   - **Name:** `rodillo-virtual-web`
   - **Application restrictions:** **Websites** (HTTP referrers). **Add**, una por una:
     - `https://oierbidasoa21-stack.github.io/*`
     - `http://localhost:5173/*`
   - **API restrictions:** **Restrict key** → marca solo **Map Tiles API**.
   - **Save**.

Con estas limitaciones, la clave solo funciona desde la web de la app y desde `localhost`, y solo para los mapas 3D. Aunque alguien la viera, no podría usarla en otro sitio.

### B5. Poner un tope para que nunca haya cargos

1. Menú (☰) → **Billing → Budgets & alerts → Create budget**:
   - **Projects:** `rodillo-virtual`
   - **Amount:** un importe pequeño, por ejemplo **5 €**.
   - **Alerts:** deja las de 50 %, 90 % y 100 %, con aviso por correo.
   - **Finish**.
2. Menú (☰) → **APIs & Services → Map Tiles API → Quotas** (o **Quotas & System Limits**):
   - Busca las cuotas **por día** y bájalas a un número pequeño (por ejemplo, unas pocas centenas de peticiones al día). Así, aunque algo fallara, el uso se corta solo.
3. Mira en la página de precios de Google Maps Platform cuánto uso gratuito al mes tiene **Photorealistic 3D Tiles** y apúntamelo. Lo comprobamos juntos, porque Google cambia estas condiciones.

Ojo: el presupuesto (B5.1) solo **avisa**, no corta. Lo que corta de verdad son las cuotas (B5.2).

### Qué me pasas (Parte B)

- **La clave no.** Guárdala tú (en tu gestor de contraseñas). Cuando la Fase 12 esté hecha, la pegarás en **Ajustes** de la app y se quedará solo en tu navegador, nunca en el repo.
- Dime solo: que la tienes creada y limitada (B4), qué tope pusiste (B5) y el uso gratuito que viste en la página de precios.

---

## Resumen para tachar

- [ ] A1 Proyecto de Supabase creado (UE, Free)
- [ ] A2 URL y clave pública copiadas
- [ ] A3 Enlace mágico y direcciones configurados
- [ ] A4 Tablas creadas (solo si #136 está en `main`)
- [ ] A5 Variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en GitHub
- [ ] B1 Proyecto de Google Cloud creado
- [ ] B2 Facturación enlazada
- [ ] B3 Map Tiles API activada
- [ ] B4 Clave creada y limitada (webs y solo Map Tiles API)
- [ ] B5 Presupuesto con alertas y cuotas diarias bajas
- [ ] Pasarme lo de «Qué me pasas» de A y de B
