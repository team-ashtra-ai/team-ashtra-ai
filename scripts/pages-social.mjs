// Derive sizes from the actual public preview assets in the staged Pages build.
// Unsupported formats fail the build so an old, hardcoded size cannot slip out.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

function imageSize(bytes) {
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = bytes.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
    if (chunk === 'VP8 ') return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
    if (chunk === 'VP8L') {
      const size = bytes.readUInt32LE(21);
      return [1 + (size & 0x3fff), 1 + ((size >>> 14) & 0x3fff)];
    }
  }
  if (bytes.readUInt16BE(0) === 0xffd8) {
    // Skip length-prefixed segments up to baseline or progressive JPEG SOF.
    for (let pos = 2; pos + 9 < bytes.length && bytes[pos] === 0xff;) {
      const marker = bytes[pos + 1];
      if ([0xc0, 0xc1, 0xc2].includes(marker))
        return [bytes.readUInt16BE(pos + 7), bytes.readUInt16BE(pos + 5)];
      if (marker === 0xda || marker === 0xd9) break;
      pos += 2 + bytes.readUInt16BE(pos + 2);
    }
  }
  if (bytes.toString('ascii', 1, 4) === 'PNG' && bytes.toString('ascii', 12, 16) === 'IHDR')
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  throw new Error('Unsupported or malformed social preview image');
}

export function publishSocialMetadata(stage, paths) {
  const available = new Set(paths);
  const dimensions = new Map();
  let count = 0;
  for (const file of paths.filter(name => /(^|\/)index\.html$/.test(name))) {
    const path = join(stage, file);
    const original = readFileSync(path, 'utf8');
    const image = original.match(/<meta property="og:image" content="https:\/\/ash-tra\.com\/([^"]+)">/)?.[1];
    if (!image) continue;
    assert(available.has(image), file + ' missing preview image ' + image);
    if (!dimensions.has(image)) dimensions.set(image, imageSize(readFileSync(join(stage, image))));
    const [width, height] = dimensions.get(image);
    assert(width > 0 && height > 0, image);
    const seen = new Set();
    const result = original.replace(/<head>[\s\S]*?<\/head>/, head => head
      .replace(/^ +<meta property="og:image:(?:width|height)" content="\d+">\r?\n/gm, '')
      .replace(/^ +<(?:link rel="icon" href="\/assets\/brand\/masthead\.webp"|meta (?:property="og:image:alt"|name="twitter:image:alt") content="[^"]*")>\r?\n/gm, line => {
        const key = line.split(' content=')[0];
        if (seen.has(key)) return '';
        seen.add(key);
        return line;
      })
      .replace(/<meta property="og:image" content="[^"]+">/, tag =>
        tag + '\n    <meta property="og:image:width" content="' + width +
        '">\n    <meta property="og:image:height" content="' + height + '">'));
    for (const key of ['width','height','alt']) {
      assert.equal(result.split('property="og:image:' + key + '"').length, 2, file + ' ' + key);
    }
    assert.equal(result.split('rel="icon" href="/assets/brand/masthead.webp"').length, 2, file);
    assert.equal(result.split('</head>')[1], original.split('</head>')[1], file);
    writeFileSync(path, result);
    count++;
  }
  console.log(count + ' social previews sized from ' + dimensions.size + ' images.');
}
