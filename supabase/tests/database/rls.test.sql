-- Row Level Security of the synced tables (Datos en Supabase, #63).
-- Run with `supabase test db` (pgTAP). Two made-up users, A and B.
begin;
select plan(19);

-- Every table in public has RLS on: a new table without it fails here.
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0,
  'every table in public has Row Level Security enabled'
);
select tables_are(
  'public',
  array['workouts', 'sessions', 'recordings', 'settings', 'plans', 'routes'],
  'exactly the six synced tables'
);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

-- User A writes a row of each kind.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$ insert into public.workouts (id, data, modified_at) values ('w1', '{"name": "A"}', now()) $$,
  'A can insert a workout (user_id defaults to A)'
);
select is(
  (select user_id from public.workouts where id = 'w1'),
  '00000000-0000-0000-0000-00000000000a'::uuid,
  'the row belongs to A'
);
select lives_ok(
  $$ insert into public.sessions (id, data, modified_at) values ('s1', '{"rpe": 7}', now()) $$,
  'A can insert a session'
);
select lives_ok(
  $$ update public.workouts set data = '{"name": "A2"}', modified_at = now() where id = 'w1' $$,
  'A can update their workout'
);
select is((select data->>'name' from public.workouts where id = 'w1'), 'A2', 'the update is there');
select throws_ok(
  $$ insert into public.plans (user_id, id, data, modified_at)
     values ('00000000-0000-0000-0000-00000000000b', 'p1', '{}', now()) $$,
  '42501',
  null,
  'A cannot write a row in B''s name'
);

-- User B sees nothing of A, and cannot change or delete it.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select is((select count(*)::int from public.workouts), 0, 'B sees no workouts of A');
select is((select count(*)::int from public.sessions), 0, 'B sees no sessions of A');
select is_empty(
  $$ update public.workouts set data = '{"name": "B"}' where id = 'w1' returning id $$,
  'B cannot update A''s workout'
);
select is_empty($$ delete from public.workouts where id = 'w1' returning id $$, 'B cannot delete it');
select lives_ok(
  $$ insert into public.workouts (id, data, modified_at) values ('w1', '{"name": "mine"}', now()) $$,
  'B can use the same id for their own row'
);
select is((select count(*)::int from public.workouts), 1, 'B sees only their own workout');

-- Back to A: the row is untouched.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is((select data->>'name' from public.workouts where id = 'w1'), 'A2', 'A''s workout is untouched');

-- The server sets updated_at itself (the pull cursor), whatever the app sends.
select ok(
  (select updated_at > now() - interval '1 minute' from public.workouts where id = 'w1'),
  'updated_at is set by the server'
);

-- The public key (anon) reads and writes nothing.
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select * from public.workouts $$, '42501', null, 'anon cannot read');
select throws_ok(
  $$ insert into public.settings (id, data, modified_at) values ('app', '{}', now()) $$,
  '42501',
  null,
  'anon cannot write'
);

-- A row far too big is refused.
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select throws_ok(
  $$ insert into public.recordings (id, data, modified_at)
     values ('r-big', to_jsonb(repeat('x', 10000001)), now()) $$,
  '23514',
  null,
  'a recording over 10 MB is refused'
);

select * from finish();
rollback;
