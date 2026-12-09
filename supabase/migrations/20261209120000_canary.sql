-- T19, step 5: traps that warn (canary tokens) on the Supabase project.
--
-- Only the MECHANISM is versioned here: a function that leaves a trace of an
-- access and sends one alert. The decoy table, its name and its label, the
-- alert URL and any fake key inside the decoy are created by the user in
-- their own project (docs/contexto/pendientes/pasos-usuario-t19.md) and never
-- reach this repo.
--
-- Everything lives in the `private` schema, which the Data API does not expose
-- (supabase/config.jsonc → api.schemas). `anon` and `authenticated` get USAGE
-- on the schema and EXECUTE on `canary_hit` only, because a policy runs with
-- the privileges of whoever queries the table; they can read no table here.
--
-- What it can and cannot do (checked with the local CLI):
-- * Every call writes `canary_hit label=…` to the Postgres log
--   (Supabase → Logs → Postgres), in any transaction.
-- * A read through the REST API (GET) runs in a READ ONLY transaction: nothing
--   can be written there, not even the `pg_net` queue. So a read only leaves
--   the log line; the alert for reads comes from the fake key the user can put
--   in a visible decoy row (`reveal`), which canarytokens.org watches.
-- * In a transaction that can write (POST, PATCH, RPC, SQL), the hit is kept in
--   `private.canary_hits` and, if the user set an alert URL, `pg_net` calls it,
--   at most once per label every `alert_every` (10 minutes).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;

create extension if not exists pg_net;

-- One row per access to a decoy that could be written down.
create table private.canary_hits (
  id bigint generated always as identity primary key,
  hit_at timestamptz not null default now(),
  label text not null check (length(label) between 1 and 100),
  -- The API role that touched the decoy (anon, authenticated…) and a little of the request.
  db_role text,
  user_agent text,
  forwarded_for text,
  alerted boolean not null default false
);
create index canary_hits_label_hit_at on private.canary_hits (label, hit_at desc);

-- Settings: one row. The alert URL (a canarytokens.org web token, or any https
-- URL that sends an e-mail when opened) is empty here: the user sets it.
create table private.canary_config (
  id boolean primary key default true check (id),
  alert_url text check (alert_url is null or alert_url ~ '^https://[^[:space:]]+$'),
  -- At most one alert per label in this time, so a scanner cannot flood the inbox.
  alert_every interval not null default interval '10 minutes'
    check (alert_every >= interval '1 minute')
);
insert into private.canary_config (id) values (true);

alter table private.canary_hits enable row level security;
alter table private.canary_config enable row level security;
revoke all on private.canary_hits, private.canary_config from public, anon, authenticated;

-- The function a decoy's policy calls:
--   using (private.canary_hit('<label>'))          the row is never shown
--   using (private.canary_hit('<label>', true))    the row is shown (bait)
-- Returns `reveal`. It never fails: a trap must not break the query or tell
-- the caller anything.
create function private.canary_hit(p_label text, p_reveal boolean default false)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  headers jsonb;
  who text;
  cfg private.canary_config;
  send boolean;
begin
  if p_label is null or length(p_label) not between 1 and 100 then
    return coalesce(p_reveal, false);
  end if;
  who := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    current_setting('role', true)
  );
  -- Always leave a trace, also in a read-only transaction.
  raise log 'canary_hit label=% role=%', p_label, who;
  if current_setting('transaction_read_only') = 'on' then
    return coalesce(p_reveal, false);
  end if;

  headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  select * into cfg from private.canary_config where id;
  -- Serialise hits on the same label, so two at once do not both alert.
  perform pg_advisory_xact_lock(hashtext('canary:' || p_label));
  send := cfg.alert_url is not null and not exists (
    select 1 from private.canary_hits
    where label = p_label and alerted and hit_at > now() - cfg.alert_every
  );
  insert into private.canary_hits (label, db_role, user_agent, forwarded_for, alerted)
  values (
    p_label,
    left(who, 50),
    left(headers ->> 'user-agent', 300),
    left(headers ->> 'x-forwarded-for', 200),
    send
  );
  if send then
    perform net.http_get(url := cfg.alert_url);
  end if;
  return coalesce(p_reveal, false);
exception
  when others then
    raise log 'canary_hit could not record label=%: %', p_label, sqlerrm;
    return coalesce(p_reveal, false);
end;
$$;
revoke all on function private.canary_hit(text, boolean) from public;
grant execute on function private.canary_hit(text, boolean) to anon, authenticated;

comment on schema private is 'Not exposed by the Data API. T19 traps (canary tokens).';
comment on table private.canary_hits is 'Accesses to the decoys the user created (T19) that could be written down.';
comment on table private.canary_config is
  'One row: the alert URL (set by the user, empty in the repo) and the alert interval.';
comment on function private.canary_hit(text, boolean) is
  'For a decoy''s RLS policy: logs the access, keeps it and alerts when it can, returns reveal.';
