# Datos en Supabase · Lo que tienes que hacer tú

Plan de la fase en [`fases/datos-supabase.md`](../fases/datos-supabase.md) (issue [#63](https://github.com/oierbidasoa21-stack/rodillo-virtual/issues/63)). Estos pasos solo los puedes hacer tú, con tu cuenta: los agentes no tienen acceso. Son unos 20 minutos. Los nombres de los menús están en inglés porque así sale Supabase.

**Nunca compartas** la clave `service_role` (ni en el chat, ni en GitHub, ni en ningún archivo): la app no la necesita. Lo único que se comparte son la URL del proyecto y la clave pública, que están pensadas para ir en la web.

---

## 1. Crear el proyecto (cuando quieras; la fase avanza sin él hasta el paso 3 del plan)

1. Entra en https://supabase.com y crea una cuenta (con tu correo o con GitHub).
2. **New project**:
   - **Name:** `rodillo-virtual`;
   - **Database password:** genera una y guárdala en tu gestor de contraseñas (la app no la usa);
   - **Region:** una de la UE, por ejemplo **Central EU (Frankfurt)**;
   - **Plan:** Free.
3. Cuando termine de crearse, ve a **Project Settings → API** (o **Data API**) y copia:
   - **Project URL** (algo como `https://abcdefgh.supabase.co`);
   - la clave **anon / public** (o **publishable**).
4. Pásale esas dos cosas al coordinador. Son públicas: no pasa nada por escribirlas en el chat. **La `service_role` no.**
5. Mira en **Organization → Billing / Usage** los límites del plan gratuito (tamaño de la base y cuándo se pausa un proyecto sin uso) y díselos al coordinador para anotarlos.

## 2. Enlace mágico (cuando esté el proyecto)

1. **Authentication → Sign In / Providers → Email**: deja activado **Email** y el inicio de sesión sin contraseña (enlace mágico).
2. **Authentication → URL Configuration**:
   - **Site URL:** `https://oierbidasoa21-stack.github.io/rodillo-virtual/`;
   - **Redirect URLs:** añade la misma dirección y `http://localhost:5173/rodillo-virtual/` (para probar en local).

## 3. Crear las tablas (cuando el PR de las migraciones esté en `main`; te avisará el coordinador)

1. **SQL Editor → New query**.
2. Pega el contenido de cada archivo de `supabase/migrations/` del repo, en orden, y pulsa **Run**.
3. En **Table Editor** tienen que salir las tablas, cada una con el candado de **RLS enabled**.

## 4. Variables en GitHub (cuando esté el proyecto)

1. En https://github.com/oierbidasoa21-stack/rodillo-virtual ve a **Settings → Secrets and variables → Actions → Variables** (la pestaña **Variables**, no **Secrets**).
2. **New repository variable**, dos veces:
   - `VITE_SUPABASE_URL` = la Project URL;
   - `VITE_SUPABASE_ANON_KEY` = la clave pública.

## 5. Entrar y cerrar la puerta (cuando la app tenga «Cuenta y sincronización»)

1. En la app publicada, **Ajustes → Cuenta y sincronización**, escribe tu correo y pulsa el enlace que te llega.
2. Después, en Supabase, **Authentication → Sign In / Providers**, desactiva **Allow new users to sign up**. Así nadie más puede crear una cuenta en tu proyecto, aunque la clave pública esté en la web.
