// Use a single cache key for the private entry point and its complete module graph.
// A change to any dependency also changes the parent URL, even on a same-release rebuild.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

export const privateAssets = ['assets/css/site.css','assets/js/site.js',
  ...['account','edition','workspace-summary','student-planner','private-navigation','school-admin','school-desk','lesson-room','lesson-availability'].map(name=>'assets/js/'+name+'.mjs')];

export function privateVersion(read) {
  const hash=createHash('sha256');
  for(const file of privateAssets) hash.update(file).update('\0').update(read(file)).update('\0');
  return '?v='+hash.digest('hex').slice(0,16);
}

export function versionSource(source,version) {
  return source.replace(/(\b(?:import\(\s*|from\s+)['"])(?:\.\/|\/assets\/js\/)([\w-]+\.mjs)(?=['"])/g,
    (specifier,_,file)=>privateAssets.includes('assets/js/'+file)?specifier+version:specifier);
}

export function versionPage(html,version) {
  if (!/<html\b[^>]*\bdata-(?:campus|school-admin|preferences|lesson-room)\b/.test(html)) return html;
  return html.replace(/((?:href|src)="\/assets\/(?:css\/site\.css|js\/site\.js))"/g,'$1'+version+'"');
}

export function publishPrivateAssets(stage,paths) {
  const read=file=>readFileSync(join(stage,file),'utf8');
  const version=privateVersion(read);
  for (const file of paths) {
    const html=file.endsWith('.html');
    if (!html && !privateAssets.includes(file)) continue;
    const before=read(file);
    const after=html?versionPage(before,version):versionSource(before,version);
    if(after!==before) writeFileSync(join(stage,file),after);
  }
}
