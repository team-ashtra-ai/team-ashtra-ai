// Preview only files served by the website. Never expose tools, private settings or Git.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { extname } from 'node:path';
import { publishable, mediaAliases } from './public-files.mjs';

const { values } = parseArgs({
  options: { port: { type: 'string', default: '8081' }, host: { type: 'string', default: '127.0.0.1' } },
});
const types = {
  html: 'text/html',
  js: 'text/javascript',
  mjs: 'text/javascript',
  css: 'text/css',
  txt: 'text/plain',
  xml: 'application/xml',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  pdf: 'application/pdf',
  zip: 'application/zip',
  mp4: 'video/mp4',
  webm: 'video/webm',
  woff2: 'font/woff2',
  woff: 'font/woff',
  vcf: 'text/vcard',
  ico: 'image/x-icon',
};
createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (
      path.includes('//') ||
      !/^\/[\w./-]*$/.test(path) ||
      path.includes('/.')
    )
      throw Error();
    let file = path.slice(1);
    if (!file || file.endsWith('/')) file += 'index.html';
    else if (!extname(file))
      return res.writeHead(308, { Location: path + '/' + new URL(req.url, 'http://localhost').search }).end();
    if (!publishable(file)) throw Error();
    file = mediaAliases.get(file) ?? file;
    const mime = types[extname(file).slice(1)];
    if (!mime) throw Error();
    const data = await readFile(file);
    res
      .writeHead(200, {
        'Content-Type': mime,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      })
      .end(data);
  } catch {
    res
      .writeHead(404, { 'Content-Type': 'text/html' })
      .end(await readFile('404.html').catch(() => 'Page unavailable'));
  }
}).listen(Number(values.port), values.host, () =>
  console.log('ASH-TRA preview at http://' + values.host + ':' + values.port),
);
