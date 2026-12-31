import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {onRequestGet} from '../functions/api/clarity-config.js';

const browser = readFileSync('assets/js/site.js', 'utf8');
const routes = JSON.parse(readFileSync('_routes.json', 'utf8'));
const absent = await onRequestGet({env: {}});
assert.deepEqual(await absent.json(), {enabled: false});
assert.equal(absent.headers.get('cache-control'), 'no-store');
const configured = await onRequestGet({env: {CLARITY_PROJECT_ID: 'zznotgh3to'}});
assert.deepEqual(await configured.json(), {enabled: true, projectId: 'zznotgh3to'});
assert(routes.include.includes('/api/clarity-config'));
assert.match(browser, /consentv2/);
assert.match(browser, /analytics_Storage: 'granted'/);
assert.match(browser, /analytics_Storage: 'denied'/);
assert.match(browser, /data-page'\) === 'form'/);
assert.match(browser, /location\.search\.length > 0/);
assert.doesNotMatch(browser, /\.identify\s*\(/);
assert.doesNotMatch(browser, /clarity\.ms\/tag\/zznotgh3to/);
// Exercise the exact locale-aware helpers embedded in the classic browser entry point.
const helpers = browser.slice(browser.indexOf('  function analyticsRoute('), browser.indexOf('  const clarityPath'));
const {analyticsRoute, privateAnalyticsRoute, analyticsIntent} = runInNewContext(
  helpers + '\n({analyticsRoute, privateAnalyticsRoute, analyticsIntent})'
);
const origin = 'https://ash-tra.com';
for (const path of ['/campus/', '/portal/register/', '/school-admin/', '/admin/', '/learner/', '/teacher/', '/booking/confirmation/',
  '/payment/success/', '/newsletter/unsubscribe/', '/students/support/', '/report/',
  '/legal/cookie-preferences/', '/search/']) {
  assert.equal(privateAnalyticsRoute(path), true, path);
  assert.equal(privateAnalyticsRoute('/pt-br' + path), true, '/pt-br' + path);
}
assert.equal(analyticsRoute('/pt-br/'), '/');
assert.equal(analyticsRoute('/pt-br-other/'), '/pt-br-other');
for (const path of ['/', '/english/', '/portuguese/', '/payment-information/']) {
  assert.equal(privateAnalyticsRoute(path), false, path);
  assert.equal(privateAnalyticsRoute('/pt-br' + path), false, '/pt-br' + path);
}
for (const [path, name] of [['/book/', 'booking'], ['/request-quote/', 'quote'],
  ['/request-information/', 'information'], ['/contact/', 'contact'],
  ['/availability/', 'availability'], ['/enrolment/', 'enrolment'], ['/portal/register/', 'registration']]) {
  for (const locale of ['', '/pt-br']) {
    assert.equal(analyticsIntent(new URL(origin + locale + path), origin), 'conversion_' + name + '_start');
  }
}
for (const url of ['https://example.com/book/', origin + '/book/?email=example', origin + '/book/#secret',
  origin + '/pt-br/payment/success/', origin + '/campus/']) {
  assert.equal(analyticsIntent(new URL(url), origin), undefined, url);
}
assert.match(browser, /privateAnalyticsRoute\(clarityPath\)/);
assert.match(browser, /!clarityEnabled \|\| clarityReady/);
console.log('Clarity configuration, Consent V2, route privacy and anonymous tracking checks passed.');
