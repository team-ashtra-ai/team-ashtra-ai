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

// Run the actual GA4 block in a fake browser, intercepting all external tags.
const googleBlock = browser.slice(browser.indexOf('  // GA4 is a separate opt-in'), browser.indexOf('  // Shared, progressive validation'));
function googleFixture({stored = null, excluded = false, hash = '', search = '', forms = [], portuguese = false, path = '/', pending = null} = {}) {
  const tags = [], listeners = {}, store = new Map(stored ? [['ashtra.ga4.consent', stored]] : []);
  const controls = {toggle: {checked:false}, status: {textContent:''}};
  const win = {};
  const session = new Map(pending ? [['ashtra.ga4.accepted-intent', JSON.stringify(pending)]] : []);
  let cleaned = false;
  let reloads = 0;
  const doc = {forms, cookie: '_ga=1; _ga_TEST=2', getElementById: id => tags.find(tag => tag.id === id),
    querySelector: sel => sel === '[data-ga4-consent]' ? controls.toggle : sel === '[data-ga4-status]' ? controls.status :
      {addEventListener: (_, fn) => {listeners.save = fn;}},
    addEventListener: (type, fn) => {listeners[type] = fn;}, createElement: () => ({}),
    head: {append: tag => tags.push(tag)}};
  class Element { closest() {return {href: origin + (portuguese ? '/pt-br' : '') + '/book/'};} }
  runInNewContext(googleBlock, {window: win, document: doc, localStorage: {getItem: k => store.get(k), setItem: (k,v) => store.set(k,v)},
    location: {origin, pathname: path, hash, search, href: origin + path + search, reload: () => reloads++},
    history: {replaceState: () => {cleaned = true;}}, sessionStorage: {getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},
    root: {dataset: {school:'english'}, hasAttribute:()=>false}, sensitiveAnalyticsPage: excluded,
    isPublic: true, campus: false, portuguese, Element, URL, URLSearchParams, analyticsRoute, privateAnalyticsRoute, analyticsIntent});
  return {tags, win, store, controls, listeners, click: () => listeners.click({target:new Element()}), reloads: () => reloads, cleaned:()=>cleaned, session};
}
for (const language of [false,true]) {
  const denied = googleFixture({portuguese:language});
  assert.equal(denied.tags.length, 0);
  assert.equal(denied.win.dataLayer, undefined);
  for (const options of [{excluded:true},{hash:'#token'},{forms:[{}]},{search:'?email=example.invalid'},{search:'?utm_source=google&utm_campaign=private-name'},{search:'?utm_source=google&utm_source=bing'}]) {
    const sensitive = googleFixture({stored:'yes', ...options, portuguese:language});
    assert.equal(sensitive.tags.length, 0);
    assert.equal(sensitive.win.dataLayer, undefined);
  }
  const allowed = googleFixture({stored:'yes', portuguese:language, path:language ? '/pt-br/' : '/'});
  assert.equal(allowed.tags.length, 1);
  assert.equal(allowed.tags[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-SQTQKJBKFK');
  const events = Array.from(allowed.win.dataLayer, a => Array.from(a));
  assert.equal(events[0][2].analytics_storage, 'denied');
  assert.equal(events[1][2].analytics_storage, 'granted');
  assert.equal(events[1][2].ad_storage, 'denied');
  assert.equal(events[1][2].ad_user_data, 'denied');
  assert.equal(events[1][2].ad_personalization, 'denied');
  assert.equal(events[3][2].send_page_view, false);
  assert.equal(events[3][2].allow_google_signals, false);
  assert.equal(events.filter(a => a[0] === 'event' && a[1] === 'page_view').length, 1);
  const campaign = googleFixture({stored:'yes', portuguese:language, path:language ? '/pt-br/pricing/' : '/pricing/', search:'?utm_source=google&utm_medium=organic&utm_campaign=launch'});
  assert(campaign.cleaned());
  assert.equal(campaign.tags.length,1);
  assert.equal(campaign.win.dataLayer[3][2].campaign_source,'google');
  assert.equal(campaign.win.dataLayer[3][2].campaign_name,'launch');
  assert(campaign.win.dataLayer.some(a=>a[1]==='view_pricing'));
  const lead=googleFixture({stored:'yes',pending:{at:Date.now()-1000}});
  assert(lead.win.dataLayer.some(a=>a[1]==='generate_lead'));
  assert.equal(lead.session.size,0);
  const expired=googleFixture({stored:'yes',pending:{at:Date.now()-1900000}});
  assert(!expired.win.dataLayer.some(a=>a[1]==='generate_lead'));
  allowed.click();
  assert.equal(allowed.win.dataLayer.at(-1)[1], 'conversion_booking_start');
  allowed.controls.toggle.checked = false;
  allowed.listeners.save();
  assert.equal(allowed.store.get('ashtra.ga4.consent'), 'no');
  assert.equal(allowed.win['ga-disable-G-SQTQKJBKFK'], true);
  assert.equal(allowed.reloads(), 1);
}
assert.match(readFileSync('_headers','utf8').split('\n')[6], /script-src[^;]*https:\/\/www\.googletagmanager\.com/);
console.log('GA4 separate consent, advertising denial, locale, one pageview, intent, exclusions and withdrawal checks passed.');
