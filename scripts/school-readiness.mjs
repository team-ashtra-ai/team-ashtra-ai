// Run locally with Node 24. This command never uploads configuration.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { verificationConfigured } from '../supabase/functions/_shared/turnstile.mjs';
import { serviceKey } from '../supabase/functions/_shared/credentials.mjs';

const project = 'girhytnjqizlklfpynkk';
const hosted = process.argv.includes('--hosted');
const file = 'supabase/functions/.env.local';
const keys = new Set();
if (hosted) {
  const help = spawnSync('supabase', ['secrets','list','--help'], {encoding:'utf8',timeout:10000});
  const target = help.stdout?.includes('--remote') ? '--remote='+project : '--project-ref='+project;
  const result = spawnSync('supabase', ['secrets','list',target,'--output','json'],
    {encoding:'utf8',timeout:30000});
  if (result.status !== 0) {
    console.error('Unable to list hosted names. Check the Supabase CLI installation and login.');
    process.exit(2);
  }
  for (const item of JSON.parse(result.stdout)) keys.add(item.name);
  console.log('Hosted names only. Values, provider acceptance and the booking flag are unverified.');
} else {
  if (existsSync(file)) process.loadEnvFile(file);
  console.log('Local process and ignored Edge settings only. No provider calls.');
}
const env = process.env;
function report(label,ok) {
  console.log((ok ? 'OK       ' : 'MISSING  ') + label);
  if(!ok) process.exitCode=1;
}
function check(name,pattern) {
  report(name,hosted ? keys.has(name) : pattern.test(env[name]?.trim() || ''));
}
if (!hosted) {
  report('Supabase URL',/^https:\/\/girhytnjqizlklfpynkk\.supabase\.co\/?$|^http:\/\/(localhost|127\.0\.0\.1):\d+\/?$/.test(env.SUPABASE_URL || ''));
  report('Server database credential', /^(sb_secret_|eyJ)/.test(serviceKey(name=>env[name])));
} else {
  console.log('Hosted database credentials are supplied by the Edge runtime and may be omitted from the list.');
}
if (hosted && !keys.has('TURNSTILE_SECRET_KEY')) {
  report('Cloudflare Pages Turnstile binding (presence only)', await verificationConfigured('https://' + project + '.supabase.co'));
} else check('TURNSTILE_SECRET_KEY',/^\S{16,}$/);
if (process.argv.includes('--live')) {
  check('ASHTRA_STRIPE_LIVE_KEY',/^sk_live_\S+$/);
  check('ASHTRA_STRIPE_LIVE_SIGNING_SECRET',/^whsec_\S+$/);
  if (!hosted) report('Distinct webhook secrets',Boolean(env.ASHTRA_STRIPE_LIVE_SIGNING_SECRET &&
    env.ASHTRA_STRIPE_LIVE_SIGNING_SECRET !== env.ASHTRA_STRIPE_TEST_SIGNING_SECRET));
  console.log('Verify offers, enabled state and webhook delivery independently.');
}
check('ASHTRA_STRIPE_TEST_KEY',/^sk_test_\S+$/);
check('ASHTRA_STRIPE_TEST_SIGNING_SECRET',/^whsec_\S+$/);
if(!hosted) console.log(env.ASHTRA_STRIPE_TEST_BOOKING_ENABLED==='true' ? 'Test booking flag on' : 'Test booking flag off');
if(process.argv.includes('--mail')){
  check('ASHTRA_AUTOMATION_TOKEN',/^.{32,}$/);
  check('RESEND_API_KEY',/^re_\S+$/);
  check('ASHTRA_RESEND_FROM',/@/);
}
