// Build the signed-in directory from the same route groups as the public shell.
// Portal links switch views in place so the in-memory session is retained.
(() => {
  const groups = __GROUPS__;
  const panel = document.createElement('details');
  const title = document.createElement('summary');
  title.textContent = 'ASH-TRA · Student directory';
  panel.append(title);
  for (const [name, entries] of Object.entries(groups)) {
    const section = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = name;
    section.append(summary);
    for (const [label,[url,pane]] of Object.entries(entries)) {
      const a = document.createElement('a');
      a.textContent = label;
      a.href = url;
      if (pane) a.onclick = event => {
        if (!token || !record || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        panel.open = false;
        tab = pane;
        render();
        el('view').focus();
      };
      else {a.target = '_blank';a.rel = 'noopener';}
      const p = document.createElement('p');
      p.append(a);section.append(p);
    }
    if(name === 'Account'){
      const out = document.createElement('button');
      out.textContent = 'Logout';
      out.onclick = () => el('logout').click();
      section.append(out);
    }
    panel.append(section);
  }
  el('desk').prepend(panel);

  // Translate the shared chrome and private directory in place. Never replace
  // the login form, its session, or a draft when switching reading language.
  const labels=__CAMPUS_LABELS__;
  const translations=[];
  const links=[];
  for(const root of [document.querySelector('header.at'),document.querySelector('footer.at'),panel]){
    if(!root)continue;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const node=walker.currentNode,key=node.data.trim();
      if(Object.hasOwn(labels,key) && !node.parentElement.closest('#language,#logout,.at-toggle'))
        translations.push([node,node.data,node.data.replace(key,labels[key])]);
    }
    for(const a of root.querySelectorAll('a[href^="/"]')){
      if(a.matches('.at-logo'))continue;
      const en=new URL(a.href),br=new URL(a.href);
      if(/^\/(?:portal|campus)\//.test(br.pathname))br.searchParams.set('lang','pt');
      else if(!br.pathname.startsWith('/assets/') && !br.pathname.startsWith('/pt-br/'))br.pathname='/pt-br'+br.pathname;
      links.push([a,en.href,br.href]);
    }
  }
  function localise(){
    for(const [node,en,br] of translations)node.data=pt?br:en;
    for(const [a,en,br] of links)a.href=pt?br:en;
    for(const logo of document.querySelectorAll('.at-logo'))logo.href=pt?'/pt-br/':'/';
    for(const item of document.querySelectorAll('.at-panel,.at-util,.at-head,.at-accountbar,.at-base,.at-dir,.at-alert,.at-alert button')){
      const key=item.dataset.originalLabel||item.getAttribute('aria-label');
      if(!key||!Object.hasOwn(labels,key))continue;
      item.dataset.originalLabel=key;
      item.setAttribute('aria-label',pt?labels[key]:key);
    }
  }
  document.addEventListener('campus-language',localise);
  localise();
})();
