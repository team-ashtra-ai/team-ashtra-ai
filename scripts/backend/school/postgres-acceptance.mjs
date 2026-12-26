// STAGING-ONLY, local acceptance harness. Starts a disposable PostgreSQL 17
// container on loopback and deletes it on exit. No project credentials are read.
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const container = `ashtra-school-acceptance-${process.pid}`;
const password = 'local-only-synthetic-test';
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
const connection = sql => checked('psql', [
  '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', 'postgres',
  '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-c', sql
], { env: psqlEnv });

function query(sql) {
  return checked('psql', [
    '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql
  ], { env: psqlEnv });
}

function concurrentPsql(sql) {
  return new Promise(resolve => {
    const child = spawn('psql', [
      '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', 'postgres',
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
  checked('docker', ['run', '--rm', '-d', '--name', container,
    '-e', `POSTGRES_PASSWORD=${password}`,
    '-p', '127.0.0.1::5432', 'postgres:17.12-alpine']);
  started = true;
  const binding = checked('docker', ['port', container, '5432/tcp']);
  const match = binding.match(/^127\.0\.0\.1:(\d+)$/m);
  if (!match) throw new Error('Could not read loopback port for disposable PostgreSQL');
  port = Number(match[1]);

  const deadline = Date.now() + 30000;
  let ready = false;
  while (Date.now() < deadline) {
    const probe = run('psql', [
      '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', 'postgres', '-X', '-qAt', '-c', 'SELECT 1'
    ], { env: psqlEnv });
    if (probe.status === 0) { ready = true; break; }
    await delay(250);
  }
  if (!ready) throw new Error('Disposable PostgreSQL did not become ready within 30 seconds');

  checked('psql', [
    '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-c', `
      DO $roles$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
      END;
      $roles$;
      CREATE TABLE public.ashtra_leads (
        id uuid PRIMARY KEY,
        marker text NOT NULL DEFAULT 'synthetic-only'
      );`
  ], { env: psqlEnv });

  checked('psql', [
    '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, 'production-model.sql')
  ], { env: psqlEnv });
  checked('psql', [
    '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', 'postgres',
    '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-f', path.join(root, 'production-model.acceptance.sql')
  ], { env: psqlEnv });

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
        EXCEPTION WHEN exclusion_violation THEN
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

  console.log('PostgreSQL 17 acceptance passed: private grants/RLS, configurable schedule and exceptions, idempotency, expiry, confirmation, overlap constraints and 20-way race (1 winner).');
} finally {
  if (started) run('docker', ['rm', '-f', container]);
}
