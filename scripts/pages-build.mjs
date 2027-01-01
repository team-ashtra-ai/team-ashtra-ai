// Output only tracked website files. Never copy the checkout or follow symlinks.
import {execFileSync} from 'node:child_process';
import {copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,renameSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import assert from 'node:assert/strict';
import {publishPrivateAssets} from './private-assets.mjs';
import {publishSocialMetadata} from './pages-social.mjs';

import {publishable, downloads, mediaAliases, clarityScripts} from './public-files.mjs';

if(process.argv.includes('--self-test')){
  for(const name of ['.env','assets/.env','functions/api/turnstile.js','supabase/functions/send-approved-email/brand.json','.pages-dist-release28-review/index.html','functions/api/index.html','scripts/private.js','supabase/functions/a/index.html','docs/index.html','node_modules/a/index.html','assets/test.sql','assets/test.zip','assets/private.vcf','assets/brand/downloads/backup.zip','assets/../private.js','unreviewed-key.txt','storage/index.html','package.json'])assert(!publishable(name),name);
  for(const name of [...downloads,'index.html','pt-br/book/index.html','assets/js/site.js','assets/js/school-admin.mjs','media/world/photo.avif','_headers','b9c9784671d52eafa2bb617973eef1bc.txt'])assert(publishable(name),name);
  console.log('Public output policy checks passed.');
} else {
  const paths=execFileSync('git',['ls-files','-z'],{encoding:'utf8',maxBuffer:32000000}).split('\0').filter(publishable);
  for (const file of clarityScripts) {
    assert(existsSync(file), 'Run npm run clarity:build before exporting');
    if (!paths.includes(file)) paths.push(file);
  }
  for(const p of [...downloads,'index.html','pt-br/index.html','book/index.html','campus/index.html','_headers','_redirects','assets/js/site.js','release.json','b9c9784671d52eafa2bb617973eef1bc.txt'])assert(paths.includes(p),p);
  // Cloudflare serves .pages-dist. Leave the local legacy review directory alone.
  const out=process.env.PAGES_DIST || (process.env.CF_PAGES === '1' ? '.pages-dist' : '.pages-dist-current'), marker=join(out,'.ashtra-output');
  // Keep the canonical destination on the checkout filesystem so promotion is atomic.
  assert(!out.startsWith('/') && !out.split(/[\\/]/).includes('..'), 'PAGES_DIST must be a safe path inside the checkout');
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
    for (const [alias, source] of mediaAliases) {
      assert(publishable(alias) && paths.includes(source) && !paths.includes(alias), alias);
      copyFileSync(join(stage,source), join(stage,alias));
      paths.push(alias);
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
