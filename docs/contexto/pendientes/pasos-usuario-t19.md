# T19 · Trampas que avisan · Lo que tienes que hacer tú

Las trampas (_canary tokens_) avisan por correo si alguien husmea en tu proyecto de Supabase con la clave pública de la web. En el repo solo está el **mecanismo** (la función `private.canary_hit`, en `supabase/migrations/20261209120000_canary.sql`). **El señuelo lo pones tú, en tu proyecto, y no va nunca al repo**: ni el nombre de la tabla, ni la etiqueta, ni la URL de aviso, ni las claves falsas. Quien lea el repo sabe que hay trampas, pero no dónde.

Todo se hace en el panel de tu proyecto, en **SQL Editor → New query**. En las plantillas, cambia lo que va entre `<…>` y no guardes el resultado en ningún archivo del repo.

## 1. Aplicar la migración (cuando el PR esté en `main`; te avisará el coordinador)

Pega el contenido de `supabase/migrations/20261209120000_canary.sql` y pulsa **Run**. Crea el esquema `private` (la API no lo expone), las tablas `canary_hits` y `canary_config` y la función. Activa también la extensión `pg_net` si no lo estaba.

## 2. Crear los tokens en canarytokens.org

En <https://canarytokens.org> (gratis, sin cuenta) crea dos tokens con **tu correo** para los avisos. Ese correo solo lo ve ese servicio.

1. **Web bug / URL token**: te da una URL. Si alguien la abre, te llega un correo. Es la **URL de aviso** de la base.
2. **AWS API key** (u otra clave falsa que ofrezca): te da una clave que no vale para nada. Si alguien la prueba, te llega un correo. Va **dentro** de la fila señuelo.

Guarda las dos fuera del repo, en tu gestor de contraseñas, por ejemplo.

## 3. Guardar la URL de aviso en tu proyecto

```sql
update private.canary_config set alert_url = '<URL del web bug>';
```

Sin URL, la trampa sigue apuntando los accesos, pero no avisa.

## 4. Crear el señuelo

Elige un **nombre atractivo** para la tabla, de los que un curioso abriría primero, y una **etiqueta** para reconocer el aviso. No los apuntes en el repo.

```sql
create table public.<nombre_que_elijas> (
  id int primary key,
  service text,
  access_key text,
  note text
);
alter table public.<nombre_que_elijas> enable row level security;
grant select on public.<nombre_que_elijas> to anon, authenticated;

-- true: la fila se ve (es el cebo). false: no se ve y solo queda el rastro.
create policy "read" on public.<nombre_que_elijas> for select to anon, authenticated
  using (private.canary_hit('<etiqueta>', true));

insert into public.<nombre_que_elijas> values
  (1, 'aws', '<clave falsa de canarytokens>', '<una nota creíble>');
```

**Por qué la fila se ve (`true`)**: cuando alguien lee por la API (un `GET`, que es lo que hace un escáner), Supabase lo hace en una transacción de **solo lectura**. Ahí la base no puede apuntar nada ni llamar a la URL de aviso. El aviso de una lectura llega cuando el curioso **prueba la clave falsa** que ha encontrado: canarytokens te escribe, sin depender de la base. Si prefieres que no se vea nada, pon `false`; entonces la lectura solo deja rastro en el registro (paso 6).

Las tablas de verdad no dan nada a la clave pública, así que el señuelo es lo único que vería alguien que la pruebe.

## 5. Probarlo una vez

1. **La clave falsa**: abre `https://<tu proyecto>.supabase.co/rest/v1/<nombre_que_elijas>?select=*` con la cabecera `apikey: <tu clave pública>` (por ejemplo con `curl`). Deberías ver la fila. Para probar el aviso, usa la página del token en canarytokens.org, que explica cómo dispararlo, o prueba la clave con la CLI de AWS (`aws sts get-caller-identity`). Te llega un correo.
2. **La URL de aviso**: en el SQL Editor, que sí puede escribir:

   ```sql
   select private.canary_hit('<etiqueta>');
   select hit_at, label, db_role, alerted from private.canary_hits order by hit_at desc limit 5;
   ```

   Sale una fila con `alerted = true` y te llega un correo del web bug. Repetirlo en menos de 10 minutos apunta el acceso, pero no vuelve a avisar.

3. Avisa al coordinador de que funciona: es el último paso de T19.

## 6. Dónde mirar

- **Correos de canarytokens**: los avisos.
- **Logs → Postgres**, buscando `canary_hit`: cada acceso al señuelo, también las lecturas por la API (`canary_hit label=<etiqueta> role=anon`).
- **`private.canary_hits`**: los accesos que se pudieron apuntar (escrituras, RPC y SQL), con el rol, el navegador y la IP que llegaron a la API.

## Lo que no detecta

- Quien haya leído el repo sabe que existen las trampas, aunque no cuál es la tabla.
- Una lectura por la API no avisa sola: solo deja la línea en el registro, y el aviso depende de que el curioso pruebe la clave falsa.
- Un `select` hecho con la clave `service_role` se salta RLS y no llama a la función. Para eso está la clave falsa dentro de la fila: si alguien la saca así y la prueba, avisa igual.

Es un aviso extra, no una defensa. La defensa sigue siendo RLS en todas las tablas y no usar nunca la `service_role`.

## Opcional: un token en un documento tuyo

canarytokens.org también da un **documento con aviso** (Word o PDF) o una URL para poner dentro de una nota tuya, por ejemplo la nota donde guardas el acceso a Supabase. Si alguien la abre, te avisa. Como todo lo demás, fuera del repo.
