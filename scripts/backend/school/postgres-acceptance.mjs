// STAGING-ONLY, local acceptance harness. Starts a disposable PostgreSQL 17
// container on loopback or a loopback-only local cluster with --native.
// No project credentials or existing database clusters are used.
import { createServer } from 'node:net';
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(root, '../../..');
const container = `ashtra-school-acceptance-${process.pid}`;
const password = crypto.randomUUID();
const psqlEnv = { PATH: process.env.PATH ?? '/usr/bin:/bin', PGPASSWORD: password };
const recoveryTemp = mkdtempSync(path.join(tmpdir(), 'ashtra-pg-recovery-'));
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

function queryDatabase(database, sql) {
  return checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', database,
    '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql
  ], { env: psqlEnv });
}

function relationSnapshot(database) {
  return checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', database,
    '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'
  ], { env: psqlEnv, input: `
    SELECT format(
      'SELECT %L || chr(9) || count(*)::text || chr(9) || md5(coalesce(string_agg(to_jsonb(t)::text, chr(10) ORDER BY to_jsonb(t)::text),'''')) FROM %I.%I t;',
      namespace.nspname || '.' || relation.relname, namespace.nspname, relation.relname)
      FROM pg_catalog.pg_class AS relation
      JOIN pg_catalog.pg_namespace AS namespace ON namespace.oid = relation.relnamespace
     WHERE relation.relkind IN ('r','p')
       AND namespace.nspname IN ('public','auth','storage','ashtra_private','ashtra_school','ashtra_rpc_private','cron')
     ORDER BY namespace.nspname, relation.relname;
    \\gexec
  ` });
}

function securitySnapshot(database) {
  return queryDatabase(database, `
    WITH roles(role_name) AS (VALUES ('anon'),('authenticated'),('service_role')),
    schemas AS (
      SELECT oid, nspname FROM pg_catalog.pg_namespace
       WHERE nspname IN ('public','auth','storage','ashtra_private','ashtra_school','ashtra_rpc_private','cron')
    ), tables AS (
      SELECT c.oid, n.nspname, c.relname
        FROM pg_catalog.pg_class AS c
        JOIN pg_catalog.pg_namespace AS n ON n.oid=c.relnamespace
       WHERE c.relkind IN ('r','p')
         AND n.nspname IN ('public','auth','storage','ashtra_private','ashtra_school','ashtra_rpc_private','cron')
    ), sequences AS (
      SELECT c.oid, n.nspname, c.relname
        FROM pg_catalog.pg_class AS c
        JOIN pg_catalog.pg_namespace AS n ON n.oid=c.relnamespace
       WHERE c.relkind='S'
         AND n.nspname IN ('public','auth','storage','ashtra_private','ashtra_school','ashtra_rpc_private','cron')
    ), routines AS (
      SELECT p.oid, n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid) AS args
        FROM pg_catalog.pg_proc AS p
        JOIN pg_catalog.pg_namespace AS n ON n.oid=p.pronamespace
       WHERE n.nspname IN ('public','auth','storage','ashtra_private','ashtra_school','ashtra_rpc_private','cron')
    )
    SELECT pg_catalog.jsonb_build_object(
      'schema_usage', (SELECT coalesce(pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_array(s.nspname,r.role_name,pg_catalog.has_schema_privilege(r.role_name,s.oid,'USAGE'))
        ORDER BY s.nspname,r.role_name),'[]'::jsonb) FROM schemas s CROSS JOIN roles r),
      'table_privileges', (SELECT coalesce(pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_array(t.nspname,t.relname,r.role_name,p.privilege,pg_catalog.has_table_privilege(r.role_name,t.oid,p.privilege))
        ORDER BY t.nspname,t.relname,r.role_name,p.privilege),'[]'::jsonb)
        FROM tables t CROSS JOIN roles r CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(privilege)),
      'sequence_privileges', (SELECT coalesce(pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_array(s.nspname,s.relname,r.role_name,p.privilege,pg_catalog.has_sequence_privilege(r.role_name,s.oid,p.privilege))
        ORDER BY s.nspname,s.relname,r.role_name,p.privilege),'[]'::jsonb)
        FROM sequences s CROSS JOIN roles r CROSS JOIN (VALUES ('SELECT'),('UPDATE'),('USAGE')) p(privilege)),
      'function_execute', (SELECT coalesce(pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_array(f.nspname,f.proname,f.args,r.role_name,pg_catalog.has_function_privilege(r.role_name,f.oid,'EXECUTE'))
        ORDER BY f.nspname,f.proname,f.args,r.role_name),'[]'::jsonb) FROM routines f CROSS JOIN roles r)
    )::text
  `);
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
      CREATE SCHEMA extensions;
      CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
      CREATE EXTENSION "uuid-ossp" WITH SCHEMA extensions;
      -- Supabase provides this event trigger helper. Only its ACL is used here.
      CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger LANGUAGE plpgsql AS $$ BEGIN END $$;
      ALTER TABLE auth.users ADD COLUMN email_confirmed_at timestamptz,
        ADD COLUMN deleted_at timestamptz, ADD COLUMN banned_until timestamptz,
        ADD COLUMN last_sign_in_at timestamptz, ADD COLUMN is_sso_user boolean;
      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      CREATE TABLE storage.objects(bucket_id text,name text,primary key(bucket_id,name));
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA storage TO authenticated;
      GRANT SELECT,INSERT ON storage.objects TO authenticated;`
  ], { env: psqlEnv });

  const migrate = path.resolve(root, '../../../supabase/migrations');
  const files = readdirSync(migrate).filter(f => /^\d{14}_\w+\.sql$/.test(f)).sort();
  const apply = filename => checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', filename
  ], { env: psqlEnv });
  // Verify the historical public RPC grants before the subsequent move into
  // ashtra_rpc_private, then exercise the current schema with the same data.
  const split = files.indexOf('20261227013436_school_private_rpc_boundaries.sql');
  if (split < 1) throw new Error('Missing RPC migration checkpoint');
  for (const file of files.slice(0, split)) apply(path.join(migrate, file));
  apply(path.join(root, 'production-model.acceptance.sql'));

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

  for (const file of files.slice(split)) {
    if (file.endsWith('_monitor_accepted_mail_and_staff_language.sql')) {
      // Local PostgreSQL has neither hosted Auth metadata nor pg_cron.
      // Record the schedule for assertions, without ever executing its job.
      connection(`
        ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS raw_user_meta_data jsonb;
        CREATE SCHEMA cron;
        CREATE TABLE cron.job(jobname text PRIMARY KEY, schedule text, command text);
        CREATE FUNCTION cron.schedule(text,text,text) RETURNS bigint LANGUAGE sql AS $$
          INSERT INTO cron.job VALUES ($1,$2,$3) RETURNING 1::bigint
        $$;
      `);
    }
    apply(path.join(migrate, file));
  }
  apply(path.join(root, 'learner-setup.acceptance.sql'));
  apply(path.join(root, 'desk.acceptance.sql'));
  console.log('Replayed ' + files.length + ' migrations, including the original calendar, Campus and billing schemas.');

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
  connection(`
    INSERT INTO public.ashtra_leads
      (id, external_submission_id, source, full_name, email, consent_privacy)
    VALUES
      ('20000000-0000-4000-8000-000000000041',
       '40000000-0000-4000-8000-000000000041',
       'contact', 'Synthetic Cross-School Student', 'cross-school@example.invalid', true);
  `);
  const portugueseConfig = query(`
    SELECT count(*) FROM ashtra_school.teachers AS teacher
     WHERE teacher.school = 'portuguese'
       AND teacher.slug = 'portuguese-1'
       AND NOT teacher.active
       AND teacher.timezone = 'America/Sao_Paulo'
       AND teacher.rate_currency = 'USD'
       AND teacher.rate_cents = 2500
       AND (SELECT array_agg(programme.programme_key ORDER BY programme.programme_key)
              FROM ashtra_school.teacher_programmes AS programme
             WHERE programme.teacher_id = teacher.id)
           = ARRAY['celpe', 'everyday', 'professional', 'study']
       AND (SELECT count(*) FROM ashtra_school.teacher_weekly_availability AS hours
             WHERE hours.teacher_id = teacher.id
               AND hours.weekday BETWEEN 1 AND 5
               AND hours.opens_at = time '07:00'
               AND hours.closes_at = time '17:00') = 5
       AND (SELECT count(*) FROM ashtra_school.teacher_weekly_availability AS hours
             WHERE hours.teacher_id = teacher.id) = 5
  `);
  if (portugueseConfig !== '1') {
    throw new Error('The approved Portuguese programmes, schedule, price or inactive state were not preserved');
  }
  connection(`
    DO $teacher_signin$
    DECLARE uid uuid := gen_random_uuid();
            teacher uuid := '10000000-0000-4000-8000-000000000003';
    BEGIN
      BEGIN
        UPDATE ashtra_school.teachers SET active=true WHERE id=teacher;
        RAISE EXCEPTION 'Missing teacher account accepted';
      EXCEPTION WHEN invalid_parameter_value THEN NULL;
      END;
      INSERT INTO auth.users (id, email, email_confirmed_at, last_sign_in_at)
        VALUES (uid, 'synthetic-teacher@example.invalid', now() - interval '2 days', now() - interval '1 day');
      INSERT INTO ashtra_private.members(uid, role, since_epoch) VALUES (uid, 'staff', 1);
      INSERT INTO ashtra_school.teacher_accounts (teacher_id, account) VALUES (teacher, uid);
      BEGIN
        UPDATE ashtra_school.teachers SET active=true WHERE id=teacher;
        RAISE EXCEPTION 'Old sign-in accepted';
      EXCEPTION WHEN invalid_parameter_value THEN NULL;
      END;
      UPDATE auth.users SET last_sign_in_at=clock_timestamp() WHERE id=uid;
    END
    $teacher_signin$;
    UPDATE ashtra_school.teachers
       SET active = true
     WHERE id = '10000000-0000-4000-8000-000000000003';
  `);
  const crossSchoolSlot = query(`
    SELECT count(*) FROM public.ashtra_lesson_availability(
      'portuguese',
      ('${raceSlot}'::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date,
      1
    ) WHERE starts_at = '${raceSlot}'::timestamptz
      AND programme_key = 'everyday'
  `);
  if (crossSchoolSlot !== '1') {
    throw new Error(`Portuguese cross-school test slot was not initially available: ${crossSchoolSlot}`);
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

  const hiddenCrossSchoolSlot = query(`
    SELECT count(*) FROM public.ashtra_lesson_availability(
      'portuguese',
      ('${raceSlot}'::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date,
      1
    ) WHERE starts_at = '${raceSlot}'::timestamptz
      AND programme_key = 'everyday'
  `);
  if (hiddenCrossSchoolSlot !== '0') {
    throw new Error(`An English hold remained bookable from the Portuguese school: ${hiddenCrossSchoolSlot}`);
  }
  connection(`
    DO $cross_school$
    DECLARE rejected boolean := false;
    BEGIN
      BEGIN
        PERFORM ashtra_school.reserve_lesson(
          '30000000-0000-4000-8000-000000000050',
          '20000000-0000-4000-8000-000000000041',
          '10000000-0000-4000-8000-000000000003',
          'everyday',
          '${raceSlot}'::timestamptz
        );
      EXCEPTION WHEN exclusion_violation THEN
        rejected := true;
      END;
      IF NOT rejected THEN
        RAISE EXCEPTION 'A conflicting Portuguese reservation was accepted';
      END IF;
    END;
    $cross_school$;
  `);

  const serverMajor = Math.floor(Number(query('SHOW server_version_num')) / 10000);
  const dumpMajor = Number(checked('pg_dump', ['--version']).match(/\(PostgreSQL\) (\d+)\./)?.[1]);
  const restoreMajor = Number(checked('pg_restore', ['--version']).match(/\(PostgreSQL\) (\d+)\./)?.[1]);
  if (!serverMajor || !dumpMajor || !restoreMajor || dumpMajor < serverMajor || restoreMajor < serverMajor) {
    throw new Error(`PostgreSQL dump/restore clients must be at least as new as the disposable server (server ${serverMajor}, dump ${dumpMajor}, restore ${restoreMajor})`);
  }
  const restoreDatabase = 'ashtra_recovery_acceptance';
  const verification = path.join(root, 'verify-isolated-recovery.sql');
  const sourceRows = relationSnapshot('postgres');
  const sourceSecurity = securitySnapshot('postgres');
  const sourceVerification = checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', verification
  ], {env:psqlEnv});
  const gpgHome = path.join(recoveryTemp, 'gnupg');
  const backupDirectory = path.join(recoveryTemp, 'encrypted-backups');
  mkdirSync(gpgHome, {mode:0o700});
  mkdirSync(backupDirectory, {mode:0o700});
  chmodSync(gpgHome, 0o700);
  chmodSync(backupDirectory, 0o700);
  const syntheticUid = `ASH-TRA synthetic database backup ${process.pid} <synthetic-backup-${process.pid}@example.invalid>`;
  checked('gpg', [
    '--batch', '--homedir', gpgHome, '--pinentry-mode', 'loopback', '--passphrase', '',
    '--quick-generate-key', syntheticUid, 'rsa2048', 'encr', '1d'
  ], {env:psqlEnv});
  const recipient = checked('gpg', [
    '--batch', '--homedir', gpgHome, '--with-colons', '--list-keys', syntheticUid
  ], {env:psqlEnv}).split('\n').find(line => line.startsWith('fpr:'))?.split(':')[9];
  if (!recipient) throw new Error('Could not create an isolated synthetic GPG recipient');
  const serviceFile = path.join(recoveryTemp, 'pg_service.conf');
  writeFileSync(serviceFile,
    `[synthetic]\nhost=${host}\nport=${port}\nuser=postgres\ndbname=postgres\nsslmode=disable\n`,
    {mode:0o600});
  const backupEnv = {
    ...psqlEnv,
    PGSERVICE: 'synthetic',
    PGSERVICEFILE: serviceFile,
    GNUPGHOME: gpgHome,
    BACKUP_DIR: backupDirectory,
    BACKUP_GPG_RECIPIENT: recipient
  };
  const backupOutput = checked(path.join(repositoryRoot, 'scripts/backup-school-postgres.sh'), [], {env:backupEnv});
  const backupPath = backupOutput.split('\n').at(-1).replace(/^Encrypted database backup created: /, '');
  const publicBackupDirectory = path.join(recoveryTemp, 'public-backups');
  mkdirSync(publicBackupDirectory, {mode:0o755});
  chmodSync(publicBackupDirectory, 0o755);
  const unsafeDestination = run(path.join(repositoryRoot, 'scripts/backup-school-postgres.sh'), [], {
    env:{...backupEnv,BACKUP_DIR:publicBackupDirectory}
  });
  if (unsafeDestination.status === 0 || !unsafeDestination.stderr.includes('must not grant group or other access')) {
    throw new Error('Encrypted backup accepted a group/other-accessible destination');
  }
  const archive = path.join(backupPath, 'school-database.pgdump.gpg');
  const manifest = readFileSync(path.join(backupPath, 'manifest.txt'), 'utf8');
  const archiveDigest = createHash('sha256').update(readFileSync(archive)).digest('hex');
  if (!manifest.includes(`sha256=${archiveDigest}\n`) ||
      !manifest.includes('global_role_definitions=not-included\n') ||
      !manifest.includes('storage_object_bytes=not-included\n') ||
      !manifest.includes('provider_environment_configuration=not-included\n')) {
    throw new Error('Encrypted synthetic backup manifest did not describe its checksum and coverage boundary');
  }
  checked('createdb', [
    '-h', host, '-p', String(port), '-U', 'postgres', restoreDatabase
  ], {env:psqlEnv});
  checked('bash', [
    '-o', 'pipefail', '-c',
    'gpg --batch --homedir "$GNUPGHOME" --decrypt "$1" | pg_restore --exit-on-error --dbname "host=$PGHOST port=$PGPORT user=$PGUSER dbname=$RESTORE_DB"',
    'encrypted synthetic restore', archive
  ], {env:{...backupEnv,PGHOST:host,PGPORT:String(port),PGUSER:'postgres',RESTORE_DB:restoreDatabase}});
  const restoredRows = relationSnapshot(restoreDatabase);
  if (restoredRows !== sourceRows) throw new Error('Synthetic PostgreSQL restore changed application table rows or row values');
  const restoredSecurity = securitySnapshot(restoreDatabase);
  if (restoredSecurity !== sourceSecurity) throw new Error('Synthetic PostgreSQL restore changed API-role schema, table, sequence or function privileges');
  const restoredVerification = checked('psql', [
    '-h', host, '-p', String(port), '-U', 'postgres', '-d', restoreDatabase,
    '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', verification
  ], {env:psqlEnv});
  if (restoredVerification !== sourceVerification) {
    throw new Error('Synthetic PostgreSQL restore changed the isolated recovery record, policy, RLS or foreign-key verification output');
  }

  console.log('PostgreSQL 17 acceptance passed: private grants/RLS, availability, Portuguese configuration, checkout idempotency, expiry, isolated test confirmation drafts, cross-school overlap protection, 20-way race (1 winner), and synthetic custom-format backup/restore with exact table-row digests and matching API-role privileges, policies, RLS and foreign-key checks.');
} finally {
  if (native) {
    if (started) checked('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop'], {env:psqlEnv});
    rmSync(cluster, {recursive:true, force:true});
  } else if (started) run('docker', ['rm', '-f', container]);
  const gpgHome = path.join(recoveryTemp, 'gnupg');
  if (run('gpgconf', ['--homedir', gpgHome, '--kill', 'gpg-agent'], {env:psqlEnv}).status !== 0) {
    // No agent is started until the encrypted backup branch runs.
  }
  rmSync(recoveryTemp, {recursive:true, force:true});
}
