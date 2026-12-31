// Read-only checks against the same HTML, scripts and media that Pages serves.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const read = (path) => readFileSync(path, 'utf8');
const origin = 'https://ash-tra.com';
const redirects = new Map(
  read('_redirects')
    .split('\n')
    .filter((s) => s.startsWith('/'))
    .map((s) => s.split(' ')),
);
const pages = new Map();
const skip = new Set(['node_modules', 'docs', 'scripts', 'screenshots']);
function walk(dir = '') {
  for (const ent of readdirSync(dir || '.', { withFileTypes: true })) {
    if (ent.name.startsWith('.') || skip.has(ent.name)) continue;
    const file = dir + ent.name;
    if (ent.isDirectory()) walk(file + '/');
    else if (ent.name.endsWith('.html') && !file.startsWith('assets/brand/email/')) {
      pages.set('/' + file.replace(/index\.html$/, ''), read(file));
    }
  }
}
walk();
const failures = new Set();
function verify(source, ref) {
  const url = new URL(ref.replaceAll('&amp;', '&'), origin + source);
  if (url.origin !== origin) return;
  let path = decodeURIComponent(url.pathname);
  if (redirects.has(path)) path = new URL(redirects.get(path), origin).pathname;
  const file = path.slice(1);
  if (!pages.has(path) && !(existsSync(file) && statSync(file).isFile())) failures.add(source + ' → ' + path);
  if (
    url.hash &&
    pages.has(path) &&
    ![pages.get(path), pages.get('/partials/site/')].some((text) =>
      text.includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"'),
    )
  )
    failures.add(source + ' → ' + path + url.hash);
}
const indexed = new Set(
  [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname),
);
const release = JSON.parse(read('release.json'));
assert.equal(indexed.size, release.routes);
const price = JSON.parse(read('assets/data/pricing.json'));
assert.ok(
  price.currency === 'USD' &&
    price.lessonMinutes === 60 &&
    Number.isFinite(price.hourlyRate) &&
    price.hourlyRate > 0,
);
for (const route of indexed) {
  assert.ok(pages.has(route), route);
  assert.ok(!redirects.has(route), 'Sitemap entry must serve its own page: ' + route);
  assert.ok(pages.get(route).includes(`rel="canonical" href="${origin}${route}"`), 'Canonical mismatch: ' + route);
  assert.ok(indexed.has(route.startsWith('/pt-br/') ? route.slice(6) : '/pt-br' + route), route);
}
for (const [path, markup] of pages) {
  if (path !== '/partials/site/') {
    const lessonAvailability = markup.includes('/assets/js/lesson-availability.mjs');
    assert.equal(markup.match(/<script[^>]+src="/g)?.length, lessonAvailability ? 2 : 1, path);
    assert.equal(markup.match(/rel="stylesheet"/g)?.length, 1, path);
    assert.ok(markup.includes('/assets/css/site.css') && markup.includes('/assets/js/site.js'), path);
    assert.ok(!markup.includes('shellPending'), path + ' must not use the retired shell-pending state');
    assert.ok(markup.includes('<main') && markup.includes('</main>'), path);
    if (/<html\b[^>]*\bdata-public\b/.test(markup) && !/<html\b[^>]*\bdata-campus\b/.test(markup)) {
      assert.ok(markup.includes('<header class="at at-head">'), path + ' must include the shared header in initial HTML');
      assert.ok(markup.includes('<footer class="at at-foot">'), path + ' must include the shared footer in initial HTML');
      assert.ok(!markup.includes('site-fallback'), path + ' must not depend on replacement navigation');
      assert.ok(!markup.includes('href="/partials/site/"'), path + ' must not preload a runtime shell');
    }
    if (indexed.has(path)) {
      assert.ok(markup.includes('rel="canonical" href="' + origin + path + '"'), path);
      assert.ok(!markup.includes('content="noindex'), path);
      assert.match(markup.slice(0, markup.indexOf('</head>')), /<title>[^<]{8,}<\/title>/, path + ' needs a descriptive title');
      assert.match(markup.slice(0, markup.indexOf('</head>')), /<meta name="description" content="[^\"]{40,}"/, path + ' needs a useful description');
      assert.match(markup, /<html\b[^>]*\blang="(?:en|pt-BR)"/, path + ' needs a supported document language');
      assert.ok(markup.includes('property="og:url" content="' + origin + path + '"'), path + ' social URL must match canonical');
    }
    if (/^\/(pt-br\/)?pricing\/$/.test(path))
      assert.ok(markup.includes('data-hourly-rate="">US$' + price.hourlyRate + '<'), path);
  }
  for (const [, value] of markup.matchAll(/\s(?:src|href|poster)="([^"]+)"/g)) verify(path, value);
  for (const [, set] of markup.matchAll(/\s(?:image)?srcset="([^"]+)"/g))
    for (const item of set.split(',')) verify(path, item.trim().split(/\s/)[0]);
  for (const [, schema] of markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))
    JSON.parse(schema);
}
for (const [, asset] of read('assets/css/site.css').matchAll(/url\(["']?([^)"']+)/g))
  verify('/assets/css/site.css', asset);
for (const [from, to] of redirects) verify(from, to);
assert.ok(!redirects.has('/partials/*'));
if (failures.size) throw Error([...failures].join('\n'));
console.log(
  pages.size -
    1 +
    ' pages, shared navigation, local links, assets and ' +
    indexed.size +
    ' sitemap entries checked.',
);
