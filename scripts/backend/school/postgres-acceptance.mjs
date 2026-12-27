// STAGING-ONLY, local acceptance harness. Starts a disposable PostgreSQL 17
// container on loopback or a loopback-only local cluster with --native.
// No project credentials or existing database clusters are used.
import { createServer } from 'node:net';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const container = `ashtra-school-acceptance-${process.pid}`;
const password = crypto.randomUUID();
const psqlEnv = { PATH: process.env.PATH ?? '/usr/bin:/bin', PGPASSWORD: password };
const run = (command, args, options = {}) => spawnSync(command, args, {
  cwd: root,
  encoding: 'utf8',
  ...options
});
const checked = (command, args, options = {}) => {
  const result = run(command, args, options);
  if (result.error || result.status !== 0) {
    throw new Error(`${command} failed: ${result.error?.message ?? result.stderr ?? result.stdout}`);
  }
  return result.stdout.trim();
};
let started = false;
let port;
const native = process.argv.includes('--native');
const host = '127.0.0.1';
const cluster = native ? mkdtempSync(path.join(tmpdir(), 'ashtra-pg-')) : '';
const data = path.join(cluster, 'data');
const connection = sql => checked('psql', [
  '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
  '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-c', sql
], { env: psqlEnv });

function query(sql) {
  return checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql
  ], { env: psqlEnv });
}

function concurrentPsql(sql) {
  return new Promise(resolve => {
    const child = spawn('psql', [
      '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
      '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql
    ], { cwd: root, env: psqlEnv });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    child.on('error', error => resolve({ code: 127, stdout, stderr: error.message }));
    child.on('close', code => resolve({ code, stdout: stdout.trim(), stderr: stderr.trim() }));
  });
}

try {
  if (native) {
    if (!/^postgres \(PostgreSQL\) 17\./.test(checked('postgres', ['--version'])))
      throw new Error('PostgreSQL 17 is required');
    const passwordFile = path.join(cluster, 'password');
    writeFileSync(passwordFile, password + '\n', {mode:0o600});
    checked('initdb', ['-D', data, '-U', 'postgres', '--locale=C', '--encoding=UTF8',
      '--auth=scram-sha-256', '--pwfile=' + passwordFile], {env:psqlEnv});
    rmSync(passwordFile);
    port = await new Promise((resolve, reject) => {
      const server = createServer();
      server.once('error', reject).listen(0, host, () => {
        const {port} = server.address();
        server.close(() => resolve(port));
      });
    });
    checked('pg_ctl', ['-D', data, '-l', path.join(cluster, 'server.log'), '-w',
      '-o', `-p ${port} -h ${host} -c unix_socket_directories='' -c jit=off`, 'start'], {env:psqlEnv});
    started = true;
  } else {
    checked('docker', ['run', '--rm', '-d', '--name', container,
      '-e', `POSTGRES_PASSWORD=${password}`,
      '-p', '127.0.0.1::5432', 'postgres:17.12-alpine']);
    started = true;
    const binding = checked('docker', ['port', container, '5432/tcp']);
    const match = binding.match(/^127\.0\.0\.1:(\d+)$/m);
    if (!match) throw new Error('Could not read loopback port for disposable PostgreSQL');
    port = Number(match[1]);
  }

  const deadline = Date.now() + 30000;
  let ready = false;
  while (Date.now() < deadline) {
    const probe = run('psql', [
      '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres', '-X', '-qAt', '-c', 'SELECT 1'
    ], { env: psqlEnv });
    if (probe.status === 0) { ready = true; break; }
    await delay(250);
  }
  if (!ready) throw new Error('Disposable PostgreSQL did not become ready within 30 seconds');

  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-c', `
      DO $roles$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
      END;
      $roles$;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
      CREATE FUNCTION auth.role() RETURNS text
        LANGUAGE sql STABLE
        AS $$ SELECT nullif(pg_catalog.current_setting('request.jwt.claim.role', true), '') $$;
      CREATE FUNCTION auth.uid() RETURNS uuid
        LANGUAGE sql STABLE
        AS $$ SELECT coalesce(
          nullif(pg_catalog.current_setting('request.jwt.claim.sub', true), ''),
          nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
        )::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb
        LANGUAGE sql STABLE
        AS $$ SELECT coalesce(
          nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb,
          '{}'::jsonb
        ) $$;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
      GRANT EXECUTE ON FUNCTION auth.role() TO anon, authenticated, service_role;
      GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
      GRANT EXECUTE ON FUNCTION auth.jwt() TO anon, authenticated, service_role;
      CREATE TABLE public.ashtra_leads (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        external_submission_id uuid NOT NULL UNIQUE,
        source text NOT NULL CHECK (source IN ('contact','consultation','application','interest','whatsapp')),
        full_name text CHECK (full_name IS NULL OR char_length(full_name) BETWEEN 2 AND 200),
        email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
        whatsapp text,
        consent_privacy boolean NOT NULL DEFAULT false CHECK (consent_privacy),
        consent_marketing boolean NOT NULL DEFAULT false,
        privacy_notice_version text NOT NULL DEFAULT '2026-11-22',
        status text NOT NULL DEFAULT 'new',
        data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object'),
        source_url text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE SCHEMA ashtra_private;
      CREATE TABLE ashtra_private.calendar (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        lead_id uuid REFERENCES public.ashtra_leads(id),
        kind text NOT NULL CHECK (kind IN ('lesson','consultation','block')),
        starts_at timestamptz NOT NULL,
        ends_at timestamptz NOT NULL,
        staff text NOT NULL,
        cancelled_at timestamptz,
        CHECK (ends_at > starts_at)
      );
      CREATE TABLE public.ashtra_sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        starts_at timestamptz NOT NULL,
        ends_at timestamptz NOT NULL,
        status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','completed','cancelled')),
        CHECK (ends_at > starts_at)
      );
      CREATE TABLE public.ashtra_messages (
        id uuid PRIMARY KEY,
        lead_id uuid REFERENCES public.ashtra_leads(id) ON DELETE RESTRICT,
        channel text NOT NULL CHECK (channel IN ('email','whatsapp')),
        category text NOT NULL CHECK (category IN ('transactional','marketing')),
        recipient text NOT NULL,
        template_key text NOT NULL,
        payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
        status text NOT NULL CHECK (status IN ('draft','approved','sending','sent','failed','cancelled')),
        approved_by text,
        approved_at timestamptz,
        provider_message_id text,
        sent_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CHECK (status NOT IN ('approved','sending','sent') OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
      );
      ALTER TABLE public.ashtra_messages ENABLE ROW LEVEL SECURITY;`
  ], { env: psqlEnv });

  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261226210643_ashtra_school_booking_intake.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261226212515_ashtra_public_lesson_availability.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261226221442_ashtra_lesson_checkout_integration.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261226224219_lesson_test_isolation.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261226230244_ashtra_lesson_confirmation_drafts.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261226230843_ashtra_schedule_lesson_hold_expiry.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261227003505_school_admin_access.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261227003950_school_admin_self_check_rls.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261227010106_school_admin_teacher_management.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, '../../../supabase/migrations/20261227010752_school_admin_invoker_rls.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, 'production-model.acceptance.sql')
  ], { env: psqlEnv });

  connection(`
    SET ROLE authenticated;
    DO $school_admin_rls$
    DECLARE
      admin_id constant uuid := '90000000-0000-4000-8000-000000000001';
      denied boolean := false;
    BEGIN
      PERFORM pg_catalog.set_config('request.jwt.claim.sub', admin_id::text, false);
      PERFORM pg_catalog.set_config('request.jwt.claims',
        pg_catalog.jsonb_build_object('sub', admin_id, 'iat', 1000)::text, false);
      IF NOT public.ashtra_school_is_admin()
         OR pg_catalog.jsonb_array_length(
              public.ashtra_school_admin('list', '{}'::jsonb)->'teachers') < 1
         OR (SELECT count(*) FROM ashtra_school.teachers) < 1
         OR (SELECT count(*) FROM ashtra_school.school_admins) <> 1 THEN
        RAISE EXCEPTION 'The mapped admin could not read its own grant or teacher configuration';
      END IF;
      PERFORM pg_catalog.set_config('request.jwt.claim.sub',
        '90000000-0000-4000-8000-000000000002', false);
      PERFORM pg_catalog.set_config('request.jwt.claims',
        '{"sub":"90000000-0000-4000-8000-000000000002","iat":1000}', false);
      IF public.ashtra_school_is_admin()
         OR (SELECT count(*) FROM ashtra_school.school_admins) <> 0
         OR (SELECT count(*) FROM ashtra_school.teachers) <> 0 THEN
        RAISE EXCEPTION 'An unmapped account read another user’s admin grant';
      END IF;
      BEGIN
        PERFORM public.ashtra_school_admin('list', '{}'::jsonb);
      EXCEPTION WHEN insufficient_privilege THEN
        denied := true;
      END;
      IF NOT denied THEN
        RAISE EXCEPTION 'An unmapped signed-in user accessed school administration';
      END IF;
    END;
    $school_admin_rls$;
    RESET ROLE;
  `);

  // Existing Campus identities stand in for the separately installed private schema.
  connection(`
    alter table auth.users add column email_confirmed_at timestamptz;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated;
    grant select,insert on storage.objects to authenticated;
    create table ashtra_private.members(uid uuid primary key, role text not null,
      learner uuid unique, enabled boolean not null default true,
      since_epoch bigint not null default extract(epoch from now())::bigint);
    create function public.ashtra_billing(uuid,text,uuid,integer,uuid) returns jsonb language sql as $$ select '{}'::jsonb $$;
    create function public.ashtra_campus(text,uuid,jsonb,uuid) returns jsonb language sql as $$ select '{}'::jsonb $$;
  `);
  for(const file of [
    '../../../supabase/migrations/20261227013436_school_private_rpc_boundaries.sql',
    '../../../supabase/migrations/20261227121643_school_desk_operations.sql',
    '../../../supabase/migrations/20261227122648_school_room_and_reminders.sql',
    '../../../supabase/migrations/20261227123538_school_materials_and_preferences.sql',
    'desk.acceptance.sql'
  ]) checked('psql',['-h',host,'-p',String(port),'-U','postgres','-d','postgres',
        '-X','-q','-v','ON_ERROR_STOP=1','-f',path.join(root,file)],{env:psqlEnv});

  const raceSlot = query(`
    SELECT ((local_today + offset_days + time '16:00') AT TIME ZONE 'America/Sao_Paulo')::text
      FROM (SELECT (pg_catalog.clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date AS local_today) today
      CROSS JOIN pg_catalog.generate_series(1, 14) AS offsets(offset_days)
     WHERE pg_catalog.date_part('isodow', local_today + offset_days) IN (1, 2, 4, 5)
     ORDER BY offset_days LIMIT 1
  `);
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}[+-]\d{2}(?::\d{2})?$/.test(raceSlot)) {
    throw new Error('Could not calculate a synthetic race-test slot');
  }
  const calls = Array.from({ length: 20 }, (_, index) => {
    const suffix = String(index + 10).padStart(12, '0');
    const request = `30000000-0000-4000-8000-${suffix}`;
    const student = `20000000-0000-4000-8000-${suffix}`;
    return concurrentPsql(`
      CREATE TEMP TABLE race_outcome (result text NOT NULL);
      DO $race$
      DECLARE outcome text;
      BEGIN
        BEGIN
          PERFORM ashtra_school.reserve_lesson(
            '${request}', '${student}', '10000000-0000-4000-8000-000000000001',
            'synthetic-general', '${raceSlot}'::timestamptz);
          outcome := 'booked';
        EXCEPTION WHEN exclusion_violation OR unique_violation THEN
          outcome := 'excluded';
        END;
        INSERT INTO pg_temp.race_outcome (result) VALUES (outcome);
      END;
      $race$;
      SELECT result FROM pg_temp.race_outcome;
    `);
  });
  const outcomes = await Promise.all(calls);
  const winners = outcomes.filter(result => result.code === 0 && result.stdout === 'booked');
  const losers = outcomes.filter(result => result.code === 0 && result.stdout === 'excluded');
  const unexpected = outcomes.filter(result =>
    result.code !== 0 || !['booked', 'excluded'].includes(result.stdout));
  if (winners.length !== 1 || losers.length !== 19 || unexpected.length) {
    const details = unexpected.map(result =>
      `code=${result.code}; stdout=${result.stdout}; stderr=${result.stderr}`
    ).join('\n');
    throw new Error(`Twenty-way overlap check failed: ${winners.length} booked, ${losers.length} exclusion-rejected; unexpected outcomes=${unexpected.length}${details ? `\n${details}` : ''}`);
  }
  const count = query(`SELECT count(*) FROM ashtra_school.lesson_reservations
    WHERE teacher_id = '10000000-0000-4000-8000-000000000001'
      AND starts_at = '${raceSlot}'::timestamptz AND status IN ('held', 'confirmed')`);
  if (count !== '1') throw new Error(`Race slot contains ${count} active reservations, expected one`);

  console.log('PostgreSQL 17 acceptance passed: private grants/RLS, live availability, configurable schedules, checkout idempotency, expiry, isolated test confirmation drafts, overlap constraints and 20-way race (1 winner).');
} finally {
  if (native) {
    if (started) checked('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop'], {env:psqlEnv});
    rmSync(cluster, {recursive:true, force:true});
  } else if (started) run('docker', ['rm', '-f', container]);
}
