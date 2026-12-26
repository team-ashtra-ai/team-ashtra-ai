// Check the current bilingual public intake, its protected adapter and receipt.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (path) => fs.readFileSync(path, 'utf8');
const endpoint = 'https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake';
const site = read('assets/js/site.js');
assert.ok(site.includes('https://challenges.cloudflare.com/turnstile/'));
assert.doesNotMatch(site, /api\.resend\.com|__INBOX__|service_role/i);
assert.match(site, /sitekey: '[^']+'/);
for (const language of ['', 'pt-br/']) {
  for (const page of ['english/contact', 'portuguese/contact', 'consultation', 'apply']) {
    const markup = read(language + page + '/index.html');
    assert.equal(markup.match(/src="\/assets\/js\/site\.js"/g)?.length, 1);
    assert.match(markup, /<form id="study-request"[^>]*method="post"/);
    assert.match(markup, /id="request-desk"[^>]*hidden/);
    assert.doesNotMatch(markup, /value="consultation"/);
    assert.match(markup, /id="verification"/);
    assert.match(markup, /id="request-result" role="status"/);
    assert.match(markup, /name="privacy"[^>]*required/);
    assert.doesNotMatch(markup, /<form[^>]*action=/i);
  }
}

// Run the actual browser adapter against an isolated, offline transport.
const config = site.match(/const config = \{[^}]+\};/)[0];
const adapter = site.match(/async function submitToSchool\([\s\S]*?\n  \}/)[0];
const calls = [];
let status = 503,
  ok = true;
const context = {
  AbortSignal,
  fetch: async (url, request) => {
    assert.equal(url, endpoint);
    calls.push(JSON.parse(request.body));
    return { status, json: async () => ({ ok }) };
  },
};
vm.runInNewContext(config + '\n' + adapter, context);
const data = {
  id: 'form-test-id',
  intent: 'lesson',
  service: 'celpe',
  name: 'Test Student',
  email: 'student@example.invalid',
  goal: 'CELPE-Bras preparation',
  privacy: true,
  locale: 'pt-BR',
};
(async () => {
  await assert.rejects(context.submitToSchool('portuguese', data, ''));
  await assert.rejects(context.submitToSchool('portuguese', data, 'verified-test'));
  assert.equal(calls[0].submission_id, data.id);
  assert.equal(calls[0].fields['consent-marketing'], undefined);
  assert.equal(calls[0].turnstile_token, 'verified-test');
  status = 202;
  ok = false;
  await assert.rejects(context.submitToSchool('english', data, 'verified-test'));
  ok = true;
  assert.equal(await context.submitToSchool('portuguese', data, 'verified-test'), 202);
  console.log('Bilingual intake markup, verification, privacy and affirmative receipt checks passed.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
