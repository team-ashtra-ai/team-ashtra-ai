// Copy the canonical shared shell into each public HTML document before release.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const source = readFileSync('partials/site/index.html', 'utf8');
const translations = JSON.parse(readFileSync('assets/data/pt-br.json', 'utf8'));
const header = source.slice(source.indexOf('<header class="at at-head">'), source.indexOf('</header>') + 9);
const footerStart = source.indexOf('<footer class="at at-foot">');
const footer = source.slice(footerStart, source.indexOf('</footer>', footerStart) + 9);
if (!header.startsWith('<header') || !footer.startsWith('<footer')) throw Error('Shared shell source is incomplete');

const escapeHtml = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function localize(markup, isPortuguese, languageLink) {
  markup = markup.replace(/<a\b(?=[^>]*class="[^"]*\bread-language\b)[^>]*>/, (tag) =>
    tag.replace(/\bhref="[^"]*"/, `href="${escapeHtml(languageLink.href)}"`)
      .replace(/\bhreflang="[^"]*"/, `hreflang="${escapeHtml(languageLink.hreflang)}"`),
  );
  const tokens = markup.match(/<!--[\s\S]*?-->|<![^>]*>|<[^>]+>|[^<]+/g) ?? [];
  const stack = [];
  return tokens.map((token) => {
    if (token.startsWith('</')) {
      const name = token.match(/^<\/([\w-]+)/)?.[1];
      const index = name ? stack.lastIndexOf(name) : -1;
      if (index >= 0) stack.length = index;
      return token;
    }
    if (token.startsWith('<')) {
      if (isPortuguese && /^<a\b/.test(token) && !/class="[^"]*\bread-language\b/.test(token)) {
        token = token.replace(/\bhref="(\/[^"#]*)"/, (_match, href) => {
          const target = new URL(href, 'https://ash-tra.com');
          if (/^\/(portal|campus)\//.test(target.pathname)) target.searchParams.set('lang', 'pt');
          else if (!target.pathname.startsWith('/assets/')) target.pathname = '/pt-br' + target.pathname;
          return `href="${escapeHtml(target.pathname + target.search + target.hash)}"`;
        });
      }
      if (isPortuguese) token = token.replace(/\b(aria-label|title)="([^"]*)"/g, (match, attr, value) =>
        Object.hasOwn(translations, value) ? `${attr}="${escapeHtml(translations[value])}"` : match,
      );
      const name = token.match(/^<([\w-]+)/)?.[1];
      if (name && !token.endsWith('/>') && !/^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(name)) stack.push(name);
      return token;
    }
    if (!isPortuguese || stack.includes('script') || stack.includes('style') || stack.includes('svg')) return token;
    const key = token.replaceAll('&amp;', '&').trim();
    if (!key || !Object.hasOwn(translations, key)) return token;
    const leading = token.match(/^\s*/)?.[0] ?? '';
    const trailing = token.match(/\s*$/)?.[0] ?? '';
    const replacement = stack.at(-1) === 'em' && stack.at(-2) === 'h2' && key === 'Schools' ? 'online' : translations[key];
    return leading + replacement.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') + trailing;
  }).join('');
}

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.html'], { encoding: 'utf8' }).split('\0').filter(Boolean)
  .filter((file) => !/^\.pages-dist(?:-[^/]+)?\//.test(file));
const checkOnly = process.argv.includes('--check');
let synced = 0;
const outOfDate = [];
for (const file of files) {
  if (!existsSync(file)) continue;
  if (file.startsWith('docs/') || file.startsWith('assets/brand/email/')) continue;
  const original = readFileSync(file, 'utf8');
  if (!/<html\b[^>]*\bdata-public\b/.test(original)) continue;
  if (/<html\b[^>]*\bdata-campus\b/.test(original)) continue;
  const oldHeader = original.match(/<header class="site-fallback">[\s\S]*?<\/header>/)?.[0]
    ?? original.match(/<header class="at at-head">[\s\S]*?<\/header>/)?.[0];
  const oldFooter = original.match(/<footer class="site-fallback">[\s\S]*?<\/footer>/)?.[0]
    ?? original.match(/<footer class="at at-foot">[\s\S]*?<\/footer>/)?.[0];
  if (!oldHeader || !oldFooter) throw Error(`${file}: public page is missing its shell synchronization points`);
  const languageAnchor = oldHeader.match(/<a\b(?=[^>]*class="[^"]*\bread-language\b)[^>]*>/)?.[0];
  const languageLink = languageAnchor?.match(/\bhref="([^"]+)"/) && languageAnchor.match(/\bhreflang="([^"]+)"/)
    ? [null, languageAnchor.match(/\bhref="([^"]+)"/)[1], languageAnchor.match(/\bhreflang="([^"]+)"/)[1]]
    : null;
  if (!languageLink) throw Error(`${file}: fallback language destination is missing`);
  const pt = /<html\b[^>]*\blang="pt-BR"/.test(original);
  const localizedHeader = localize(header, pt, { href: languageLink[1], hreflang: languageLink[2] });
  const localizedFooter = localize(footer, pt, { href: languageLink[1], hreflang: languageLink[2] });
  const updated = original.replace(oldHeader, localizedHeader).replace(oldFooter, localizedFooter)
    .replace(/^\s*<link rel="preload" href="\/partials\/site\/" as="fetch" crossorigin="anonymous">\n/m, '');
  if (updated !== original) {
    if (checkOnly) outOfDate.push(file);
    else writeFileSync(file, updated);
    synced++;
  }
}
if (outOfDate.length) throw Error(`Public shell is out of sync in ${outOfDate.length} pages:\n${outOfDate.join('\n')}`);
console.log(checkOnly ? 'Public HTML matches the shared shell source.' : `Synchronized the canonical public shell into ${synced} HTML pages.`);
