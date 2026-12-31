// The preview and Pages export must agree on which paths are public.
const root = new Set(['index.html','404.html','_redirects','_headers','_routes.json','release.json','robots.txt',
  'sitemap.xml','site.webmanifest','llms.txt','BingSiteAuth.xml','b9c9784671d52eafa2bb617973eef1bc.txt','favicon.ico','blog/feed.xml','pt-br/blog/feed.xml']);
// These nine downloads are constructed by Brand Studio at runtime. Keep archives
// and contact cards restricted to their reviewed paths.
export const downloads = ['parent', 'english', 'portuguese'].flatMap(school => [
  'assets/brand/downloads/ash-tra-' + school + '.zip',
  ...['en', 'pt-BR'].map(locale => 'assets/brand/cards/' + school + '-' + locale + '.vcf'),
]);
export function publishable(path) {
  if(downloads.includes(path)) return true;
  if(root.has(path)) return true;
  if(!/^[a-z0-9_]/i.test(path) || /(^|\/)\.|\\|(^|\/)(functions|scripts|supabase|docs|storage|screenshots|node_modules|tests)(\/|$)/i.test(path))return false;
  if(/^(assets|media|downloads)\//.test(path))
    return /\.(css|m?js|json|html|png|webp|avif|jpe?g|gif|svg|ico|woff2?|ttf|otf|pdf|mp4|webm|mp3|ogg|vtt|txt|webmanifest)$/i.test(path);
  return /^([a-z0-9-]+\/)+index\.html$/i.test(path);
}

// Preserve older media URLs without committing a second copy of each image.
// Use only sources shipped in the same build. The preview uses the same map.
export const mediaAliases = new Map([
  ['media/apple-touch-icon.png', 'assets/brand/apple-touch-icon.png'],
  ['media/favicon-32.png', 'assets/brand/favicon-32.png'],
  ['media/social-preview.png', 'assets/brand/social-preview.png'],
  ...['books', 'city', 'shore'].map(name => [
    'media/' + name + '-480.webp', 'assets/brand/illustrations/frames/testimonial-' + name + '.webp',
  ]),
]);

export const clarityScripts = ['assets/js/clarity-sdk.js', 'assets/js/clarity-sdk.mjs'];
