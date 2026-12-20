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
})();
