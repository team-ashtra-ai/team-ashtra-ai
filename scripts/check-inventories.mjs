// CSV keys and the machine-checked columns come first. Free text may contain commas.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {mediaAliases, publishable} from './public-files.mjs';

const read = path => readFileSync(path, 'utf8');
const files = execFileSync('git', ['ls-files', '-z'], {encoding: 'utf8'}).split('\0').filter(Boolean);
const publicFiles = files.filter(publishable);
const readRows = file => {
  const [header, ...lines] = read(file).trimEnd().split(/\r?\n/);
  const rows = new Map(lines.map(line => [line.split(',', 1)[0], line]));
  assert.equal(rows.size, lines.length, 'Duplicate entry in ' + file);
  return {header, rows};
};
const checkKeys = (rows, expected, file) => {
  const missing = [...expected].filter(key => !rows.has(key));
  const stale = [...rows.keys()].filter(key => !expected.has(key));
  assert(!missing.length && !stale.length, file + ' missing [' + missing + '] obsolete [' + stale + ']');
};

assert(!files.some(p => /^\.pages-(dist|build)(?:[-/]|$)/.test(p) || p.startsWith('screenshots/')),
  'Keep local builds and screenshots out of Git');

const rules = new Map(read('_redirects').split(/\r?\n/).filter(line => line.startsWith('/')).map(line => {
  const [path, target, status] = line.split(/\s+/);
  return [path, [status, target]];
}));
const sitemap = new Set([...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname));
const routes = new Set([...rules.keys(), ...JSON.parse(read('_routes.json')).include]);
for (const file of publicFiles) {
  if (file.endsWith('.html')) {
    const route = '/' + file.replace(/index\.html$/, '');
    routes.add(route);
    if (route.endsWith('.html')) routes.add(route.slice(0, -5));
  } else if (!file.startsWith('_') && (!file.includes('/') || file.endsWith('/feed.xml'))) {
    routes.add('/' + file);
  }
}
const {rows} = readRows('docs/ROUTES.csv');
checkKeys(rows, routes, 'docs/ROUTES.csv');
for (const [path, line] of rows) {
  const [, , , source, rule, target, indexed] = line.split(',', 7);
  assert.deepEqual([rule, target], rules.get(path) ?? ['', path.endsWith('.html') ? path.slice(0, -5) : ''], 'Routing changed for ' + path);
  assert.equal(indexed, sitemap.has(path) ? 'yes' : '', 'Indexing changed for ' + path);
  if (source) assert(files.includes(source), 'Missing source for ' + path);
}

const media = /\.(avif|webp|png|jpe?g|gif|ico|svg|woff2?|otf|ttf|pdf|mp4|webm|mp3|ogg|vtt|zip|vcf|docx|wav|mov|webmanifest)$/i;
const assets = new Set(files.filter(p => media.test(p) ||
  (/^(assets\/(brand|icons)|media)\//.test(p) && /\.(json|txt|css|html)$/.test(p) && !p.endsWith('/index.html'))));
for (const alias of mediaAliases.keys()) assets.add(alias);
const register = readRows('docs/ASSETS.csv');
checkKeys(register.rows, assets, 'docs/ASSETS.csv');
const refresh = process.argv.includes('--refresh');
for (const [path, line] of register.rows) {
  const bytes = readFileSync(mediaAliases.get(path) ?? path);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const current = line.replace(/^[^,]+,[^,]*,[^,]*,/, path + ',' + bytes.length + ',' + hash + ',');
  if (refresh) register.rows.set(path, current);
  else assert(current === line, 'Review changed asset ' + path + ' and refresh docs/ASSETS.csv');
}
if (refresh) writeFileSync('docs/ASSETS.csv', [register.header, ...register.rows.values(), ''].join('\n'));
console.log(routes.size + ' route entries and ' + assets.size + ' asset records checked.');
