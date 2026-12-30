// Only route identifiers belong in history. The server remains authoritative for roles.
export const hqViews=Object.freeze(['overview','launch','lessons','hours','staff','contacts','packages','operations','insights','email','security']);
export function hqLanguageURL(destination,current) {
  const url=new URL(destination,current);
  const section=readSection(current,hqViews);
  url.search='';
  url.hash='';
  if(section)url.searchParams.set('section',section);
  return url;
}
export function readSection(url, views) {
  const key = new URL(url).searchParams.get('section');
  return views.includes(key) ? key : undefined;
}
const learnerRoutes=Object.freeze({lessons:'lessons',schedule:'booking',packages:'payments',progress:'progress',materials:'homework',profile:'profile',settings:'profile',security:'profile',office:'lessons'});
const teacherRoutes=Object.freeze({lessons:'lessons',hours:'availability',progress:'students',materials:'lessons',office:'lessons',settings:'profile',security:'profile'});
const adminRoutes=Object.freeze({overview:'',launch:'launch',lessons:'lessons',hours:'settings',staff:'teachers',contacts:'learners',packages:'finance',operations:'settings',insights:'lessons',email:'settings',security:'settings'});
export function sectionURL(href, section, office, role, hq=false) {
  const url = new URL(href);
  if(role===undefined&&!hq){
    url.searchParams.set('section',section);
    if(section==='office'&&office)url.searchParams.set('pane',office);else url.searchParams.delete('pane');
    url.hash='';
    return url;
  }
  const portuguese=url.pathname.startsWith('/pt-br/')||url.searchParams.get('lang')==='pt';
  const table=hq?adminRoutes:role==='staff'?teacherRoutes:learnerRoutes;
  const root=hq?'admin':role==='staff'?'teacher':'learner';
  const path=table[section];
  if(path===undefined) return url;
  url.pathname='/'+root+(path?'/'+path:'')+'/';
  url.search='';
  if (section === 'office') {
    url.searchParams.set('section','office');
    if(office)url.searchParams.set('pane',office);
  }
  if (portuguese) url.pathname='/pt-br'+url.pathname;
  url.hash = '';
  return url;
}
export function routeSection(path, role, hq=false) {
  if(typeof path!=='string') return undefined;
  const parts=path.replace(/^\/pt-br\//,'/').split('/').filter(Boolean);
  const root=parts[0], sub=parts[1]||'';
  if(hq && root==='admin') return ({'':'overview',learners:'contacts',teachers:'staff',lessons:'lessons',finance:'packages',settings:'operations',launch:'launch'})[sub];
  if(!hq && role==='learner' && root==='learner') return ({'':'lessons',lessons:'lessons',booking:'schedule',classroom:'lessons',progress:'progress',homework:'materials',payments:'packages',profile:'profile'})[sub];
  if(!hq && role==='staff' && root==='teacher') return ({'':'lessons',lessons:'lessons',classroom:'lessons',students:'progress',calendar:'lessons',availability:'hours',earnings:'lessons',profile:'settings'})[sub];
  return undefined;
}
export function navigation(host, tabs, title, pt, hq, restore, role) {
  host.stopNavigation?.();
  const events = new AbortController();
  const initial = document.title;
  const toggle = document.createElement('button');
  toggle.className = 'sd-menu-toggle';
  toggle.type = 'button';
  toggle.textContent = pt ? 'Navegação' : 'Menu';
  tabs.id = 'workspace-navigation';
  toggle.setAttribute('aria-controls',tabs.id);
  tabs.before(toggle);
  const path = document.createElement('span');
  path.className = 'sd-path';
  title.parentElement.before(path);
  const mobile = matchMedia('(max-width: 48rem)');
  function expand(open) {
    tabs.dataset.expanded=String(open);
    toggle.setAttribute('aria-expanded',String(open));
  }
  toggle.onclick=()=>expand(toggle.getAttribute('aria-expanded')!=='true');
  function dismiss(event) {
    if (event.key!=='Escape' || !mobile.matches || tabs.dataset.expanded!=='true') return;
    event.preventDefault();
    expand(false);
    toggle.focus();
  }
  toggle.onkeydown=tabs.onkeydown=dismiss;
  mobile.addEventListener('change',()=>{
    const active=document.activeElement;
    expand(false);
    if (mobile.matches && tabs.contains(active)) toggle.focus();
    if (!mobile.matches && active===toggle) tabs.querySelector('[aria-current]')?.focus();
  },{signal:events.signal});
  const update=()=>{
    const selected=tabs.querySelector('[aria-pressed=true]');
    if (!selected) return;
    selected.setAttribute('aria-current','page');
    const name=hq?'ASH-TRA HQ':'Campus';
    path.textContent=name+' / '+selected.textContent;
    document.title=title.textContent+' · '+name;
    expand(false);
    if (hq || role) {
      const link=document.querySelector('.school-admin-language');
      const currentRole=typeof role==='function'?role():role;
      if (link) link.href=sectionURL(link.href,selected.dataset.view,undefined,currentRole,hq).href;
    }
  };
  const back=()=>{
    if (!host.contains(tabs)) return;
    const url=new URL(location.href);
    if (!hq && (url.searchParams.get('lang')==='pt')!==pt) {
      if (pt) url.searchParams.set('lang','pt');
      else url.searchParams.delete('lang');
      history.replaceState(history.state,'',url);
    }
    restore();
  };
  window.addEventListener('popstate',back,{signal:events.signal});
  host.stopNavigation=()=>{
    events.abort();
    document.title=initial;
    delete host.stopNavigation;
  };
  return update;
}
