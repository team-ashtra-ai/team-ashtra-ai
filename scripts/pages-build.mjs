// Output only tracked website files. Never copy the checkout or follow symlinks.
import {execFileSync} from 'node:child_process';
import {copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,renameSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import assert from 'node:assert/strict';
import {publishPrivateAssets} from './private-assets.mjs';
import {publishSocialMetadata} from './pages-social.mjs';

const root = new Set(['index.html','404.html','_redirects','_headers','_routes.json','release.json','robots.txt',
  'sitemap.xml','site.webmanifest','llms.txt','BingSiteAuth.xml','favicon.ico','blog/feed.xml','pt-br/blog/feed.xml']);
// These nine downloads are constructed by Brand Studio at runtime. Keep archives
// and contact cards restricted to their reviewed paths.
const downloads = ['parent', 'english', 'portuguese'].flatMap(school => [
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
if(process.argv.includes('--self-test')){
  for(const name of ['.env','assets/.env','functions/api/turnstile.js','functions/api/index.html','scripts/private.js','supabase/functions/a/index.html','docs/index.html','node_modules/a/index.html','assets/test.sql','assets/test.zip','assets/private.vcf','assets/brand/downloads/backup.zip','assets/../private.js','storage/index.html','package.json'])assert(!publishable(name),name);
  for(const name of [...downloads,'index.html','pt-br/book/index.html','assets/js/site.js','assets/js/school-admin.mjs','media/world/photo.avif','_headers'])assert(publishable(name),name);
  console.log('Public output policy checks passed.');
} else {
  const paths=execFileSync('git',['ls-files','-z'],{encoding:'utf8',maxBuffer:32000000}).split('\0').filter(publishable);
  if(existsSync('assets/js/clarity-sdk.js') && !paths.includes('assets/js/clarity-sdk.js')) paths.push('assets/js/clarity-sdk.js');
  for(const p of [...downloads,'index.html','pt-br/index.html','book/index.html','campus/index.html','_headers','_redirects','assets/js/site.js','release.json'])assert(paths.includes(p),p);
  const out=process.env.PAGES_DIST || '.pages-dist', marker=join(out,'.ashtra-output');
  if(existsSync(out)){
    assert(lstatSync(out).isDirectory() && existsSync(marker) && readFileSync(marker,'utf8')==='generated','Refusing to replace unmanaged directory');
  }
  const stage=mkdtempSync('.pages-build-');
  try{
    for(const p of paths){
      let current=p;
      while(current!=='.'){
        assert(!lstatSync(current).isSymbolicLink(),current);
        current=dirname(current);
      }
      mkdirSync(dirname(join(stage,p)),{recursive:true});
      copyFileSync(p,join(stage,p));
    }
    publishSocialMetadata(stage,paths);
    publishPrivateAssets(stage,paths);
    // Run the actual site validator against the exported files alone.
    execFileSync(process.execPath,[join(process.cwd(),'scripts/check.mjs')],{cwd:stage,stdio:'inherit'});
    writeFileSync(join(stage,'.ashtra-output'),'generated');
    if(existsSync(out))rmSync(out,{recursive:true});
    renameSync(stage,out);
    console.log('Prepared '+paths.length+' public files in '+out);
  } finally {rmSync(stage,{recursive:true,force:true})}
}
