-- T19, step 5: the traps mechanism (private.canary_hit). Run with `supabase test db`.
-- The decoy here is a made-up test table; the user's real decoy is never versioned.
begin;
select plan(21);

select has_schema('private', 'the private schema exists');
select has_function('private', 'canary_hit', array['text', 'boolean'], 'canary_hit exists');
select is(
  (select prosecdef from pg_proc where oid = 'private.canary_hit(text, boolean)'::regprocedure),
  true,
  'canary_hit is SECURITY DEFINER'
);
select ok(
  (select proconfig @> array['search_path=""'] from pg_proc
   where oid = 'private.canary_hit(text, boolean)'::regprocedure),
  'canary_hit has a fixed, empty search_path'
);
select is(
  (select alert_url from private.canary_config),
  null,
  'no alert URL in the repo'
);

-- A made-up decoy: one hidden row and one shown (bait) row, readable by the API roles.
create table public.test_decoy (id int primary key, note text);
alter table public.test_decoy enable row level security;
grant select on public.test_decoy to anon, authenticated;
-- Permissive policies add up (OR), so one policy decides row by row.
create policy "decoy" on public.test_decoy for select to anon, authenticated
  using (
    case id
      when 1 then private.canary_hit('test-hidden')
      when 2 then private.canary_hit('test-bait', true)
      else false
    end
  );
insert into public.test_decoy values (1, 'hidden'), (2, 'bait');

-- No alert URL: the hit is kept, nothing is called.
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(
  (select count(*)::int from public.test_decoy where id = 1),
  0,
  'anon does not see the hidden decoy row'
);
reset role;
select is(
  (select count(*)::int from private.canary_hits where label = 'test-hidden'),
  1,
  'the read is recorded'
);
select is(
  (select db_role from private.canary_hits where label = 'test-hidden'),
  'anon',
  'with the role that read it'
);
select is(
  (select count(*)::int from private.canary_hits where label = 'test-hidden' and alerted),
  0,
  'without an alert URL there is no alert'
);
select is((select count(*)::int from net.http_request_queue), 0, 'and nothing is called');

-- With an alert URL: one alert, then quiet for 10 minutes on that label.
update private.canary_config set alert_url = 'https://alert.example.test/token';
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is((select count(*)::int from public.test_decoy where id = 1), 0, 'authenticated does not see it either');
select is((select count(*)::int from public.test_decoy where id = 1), 0, 'a second read');
reset role;
select is(
  (select count(*)::int from private.canary_hits where label = 'test-hidden' and alerted),
  1,
  'two reads in a row give one alert'
);
select is(
  (select count(*)::int from net.http_request_queue where url = 'https://alert.example.test/token'),
  1,
  'pg_net queued exactly one call to the alert URL'
);
update private.canary_hits set hit_at = now() - interval '11 minutes' where label = 'test-hidden';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is((select count(*)::int from public.test_decoy where id = 1), 0, 'a read 11 minutes later');
reset role;
select is(
  (select count(*)::int from net.http_request_queue), 2, 'after the interval it alerts again'
);

-- The bait row is shown, and also recorded.
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is((select note from public.test_decoy where id = 2), 'bait', 'the bait row is shown');

-- Nobody but the owner reads or changes the private tables.
select throws_ok($$ select * from private.canary_hits $$, '42501', null, 'anon cannot read the hits');
set local role authenticated;
select throws_ok(
  $$ update private.canary_config set alert_url = null $$,
  '42501',
  null,
  'authenticated cannot change the settings'
);

-- A GET through the API is a read-only transaction: no error, nothing written.
reset role;
set local transaction_read_only = on;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(
  (select count(*)::int from public.test_decoy where id = 1),
  0,
  'in a read-only transaction the decoy still hides its row, without an error'
);
reset role;
select is(
  (select count(*)::int from private.canary_hits where label = 'test-hidden'),
  4,
  'and nothing is written there (only the Postgres log line)'
);

select * from finish();
rollback;
