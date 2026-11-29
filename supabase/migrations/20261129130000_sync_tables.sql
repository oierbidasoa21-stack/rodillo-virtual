-- Datos en Supabase (#63), step 1: the tables the app syncs with Dexie.
--
-- One table per kind of data, all with the same shape: the object exactly as
-- Dexie keeps it (`data`), its owner, when the app last changed it
-- (`modified_at`, for «last write wins»), when the server last received it
-- (`updated_at`, the cursor for pulling changes) and whether it was deleted
-- (deletions sync too). Landscapes, map tiles and the session in progress are
-- never uploaded.
--
-- Security is Row Level Security on every table: each user only sees and
-- writes their own rows. The public (anon) key that goes in the web app can
-- read nothing. Tests in supabase/tests/database.

create function public.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['workouts', 'sessions', 'recordings', 'settings', 'plans', 'routes']
  loop
    execute format($f$
      create table public.%1$I (
        user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
        id text not null check (length(id) between 1 and 200),
        data jsonb not null,
        modified_at timestamptz not null,
        updated_at timestamptz not null default now(),
        deleted boolean not null default false,
        primary key (user_id, id),
        -- A recording of four hours is about 2 MB; anything far bigger is a mistake.
        constraint %1$s_data_size check (octet_length(data::text) < 10000000)
      );
      create index %1$s_user_updated on public.%1$I (user_id, updated_at);
      create trigger %1$s_touch before insert or update on public.%1$I
        for each row execute function public.touch_updated_at();

      alter table public.%1$I enable row level security;
      revoke all on public.%1$I from anon;
      grant select, insert, update, delete on public.%1$I to authenticated;

      create policy "%1$s: owner reads" on public.%1$I
        for select to authenticated using ((select auth.uid()) = user_id);
      create policy "%1$s: owner inserts" on public.%1$I
        for insert to authenticated with check ((select auth.uid()) = user_id);
      create policy "%1$s: owner updates" on public.%1$I
        for update to authenticated
        using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
      create policy "%1$s: owner deletes" on public.%1$I
        for delete to authenticated using ((select auth.uid()) = user_id);
    $f$, t);
  end loop;
end;
$$;

comment on table public.workouts is 'Custom workouts (Dexie: workouts).';
comment on table public.sessions is 'History: session summaries (Dexie: history).';
comment on table public.recordings is '1 Hz samples of each saved session (Dexie: recordings).';
comment on table public.settings is 'App settings with the athlete and zones; one row, id = ''app'' (Dexie: settings).';
comment on table public.plans is 'Weekly plans from the coaching agent (Dexie: plans).';
comment on table public.routes is 'Imported GPX routes (Dexie: routes).';
