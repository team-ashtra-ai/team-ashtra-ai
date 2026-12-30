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
export function sectionURL(href, section, office) {
  const url = new URL(href);
  url.searchParams.set('section', section);
  if (section === 'office' && office) url.searchParams.set('pane',office);
  else url.searchParams.delete('pane');
  url.hash = '';
  return url;
}
export function navigation(host, tabs, title, pt, hq, restore) {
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
    if (hq) {
      const link=document.querySelector('.school-admin-language');
      if (link) link.href=sectionURL(link.href,selected.dataset.view).href;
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
