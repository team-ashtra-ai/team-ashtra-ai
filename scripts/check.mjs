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
// On Pages each rule after the first wildcard consumes the dynamic rule budget.
let dynamic = false;
for (const source of redirects.keys()) {
  if (/[:*]/.test(source)) dynamic = true;
  else assert.ok(!dynamic, 'Move exact redirect before wildcard rules: ' + source);
}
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
const sitemapUrls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const indexed = new Set(sitemapUrls.map(url => new URL(url).pathname));
assert.equal(indexed.size, sitemapUrls.length, 'Sitemap must not contain duplicate URLs');
for (const url of sitemapUrls) {
  assert.equal(new URL(url).origin, origin, 'Sitemap must use the canonical HTTPS host');
  assert.equal(new URL(url).search + new URL(url).hash, '', 'Sitemap must not contain query strings or fragments');
}
assert.ok(read('robots.txt').split(/\r?\n/).includes('Sitemap: ' + origin + '/sitemap.xml'));
assert.equal(read('b9c9784671d52eafa2bb617973eef1bc.txt').trim(), 'b9c9784671d52eafa2bb617973eef1bc', 'IndexNow public verification file must match its filename');
const seoTitles = new Map();
const seoDescriptions = new Map();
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
      const head = markup.slice(0, markup.indexOf('</head>'));
      const en = path.startsWith('/pt-br/') ? path.slice(6) : path;
      const pt = '/pt-br' + en;
      const expectedLang = path.startsWith('/pt-br/') ? 'pt-BR' : 'en';
      assert.match(head, new RegExp('<html\\b[^>]*\\blang="' + expectedLang + '"'), path + ' document language must match route');
      for (const [locale, target] of [['en', en], ['pt-BR', pt], ['x-default', en]]) {
        assert.ok(head.includes('hreflang="' + locale + '" href="' + origin + target + '"'), path + ' incorrect ' + locale + ' alternate');
      }
      assert.equal((head.match(/hreflang="/g) || []).length, 3, path + ' duplicate or missing hreflang');
      assert.equal((head.match(/rel="canonical"/g) || []).length, 1, path + ' duplicate or missing canonical');
      for (const [value, seen, label] of [
        [head.match(/<title>([^<]+)<\/title>/)[1], seoTitles, 'title'],
        [head.match(/<meta name="description" content="([^"]+)"/)[1], seoDescriptions, 'description'],
      ]) {
        const key = value.trim();
        assert.ok(!seen.has(key), path + ' duplicate ' + label + ' from ' + seen.get(key));
        seen.set(key, path);
      }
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

// Check the public action itself so that a valid but unrelated route cannot replace it.
for (const base of ['/', '/pt-br/']) {
  const content = slug => pages.get(base + slug + '/').match(/<main\b[\s\S]*?<\/main>/)[0];
  for (const [slug, programme] of Object.entries({
    interviews: 'professional-english', speaking: 'english-conversation', intensive: 'study',
    grammar: 'english-conversation', university: 'academic-english', writing: 'academic-english',
  })) {
    const opening = content('courses/' + slug).split('<div class="chapters">')[0];
    assert.ok(opening.includes('programme=' + programme + '&amp;focus=' + slug), base + slug);
  }
  for (const slug of ['apply', 'request-quote', 'contact', 'request-information']) {
    const form = content(slug);
    assert.ok(form.includes('name="school" required') && ['english','portuguese'].every(key =>
      form.includes('data-choices="' + key + '"')), base + slug);
  }
  const faq = content('faq');
  assert.equal(faq.match(/<summary>/g).length, 12);
  assert.ok(faq.includes('questions-topic') && faq.includes('questions-filter'));
  assert.ok(content('students/library').split('id="chapter-1"')[0].includes('/portal/materials/'));
}
for (const base of ['/', '/pt-br/']) {
  for (const slug of ['celpe-bras','everyday','professional','residency','naturalisation','immigration']) {
    const course = pages.get(base + 'portuguese/' + slug + '/');
    const key = slug === 'celpe-bras' ? 'celpe' : slug === 'professional' ? slug : 'everyday';
    assert.ok(course.includes(base + 'portuguese/contact/?intent=contact&amp;programme=' + key + '&amp;focus=' + slug));
    assert.ok(course.includes(base + 'book/?school=portuguese&amp;programme=' + key + '&amp;focus=' + slug));
  }
}
