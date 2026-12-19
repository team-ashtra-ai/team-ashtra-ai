const toolsPanel=document.querySelector('#atlas-tools');
if(toolsPanel){
  toolsPanel.hidden=false;
  const [search,school,topic]=toolsPanel.querySelectorAll('input,select');
  const items=[...document.querySelectorAll('#atlas-list a')];
  const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function filterAtlas(){
    const term=normal(search.value.trim());
    let count=0;
    for(const item of items){
      item.hidden=!!((school.value && school.value!==item.dataset.schoolId)||(topic.value && topic.value!==item.dataset.topic)||!normal(item.textContent).includes(term));
      if(!item.hidden)count++;
    }
    toolsPanel.querySelector('output').textContent=count ? count+t(' pages',' páginas') : t('No matches. Try another word or clear the filters.', 'Nenhum resultado. Tente outra palavra ou limpe os filtros.');
    const url=new URL(location.href);
    for(const [key,field] of Object.entries({q:search,school,topic}))field.value?url.searchParams.set(key,field.value):url.searchParams.delete(key);
    history.replaceState(null,'',url);
  }
  search.value=query.get('q')||'';
  school.value=query.get('school')||'';
  topic.value=query.get('topic')||'';
  toolsPanel.addEventListener('input',filterAtlas);
  toolsPanel.querySelector('button').onclick=()=>{search.value=school.value=topic.value='';filterAtlas();search.focus()};
  filterAtlas();
}
const panel=document.querySelector('.edition-menu');
if(panel){
  const toggle=panel.querySelector('summary');
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open){panel.open=false;toggle.focus()}});
  panel.addEventListener('focusout',e=>{if(e.relatedTarget&&!panel.contains(e.relatedTarget))panel.open=false});
}
if(panel)panel.addEventListener('keydown',e=>{
  if(!panel.open||e.key!=='Tab')return;
  const first=panel.querySelector('summary'),last=panel.querySelector('nav a:last-child');
  if(e.shiftKey && e.target===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey && e.target===last){e.preventDefault();first.focus()}
});

const readingProgress=document.querySelector('#reading-progress');
if(readingProgress){
  const article=document.querySelector('main .copy');
  if(article){
    let pending=false;
    function measure(){
      pending=false;
      const rect=article.getBoundingClientRect();
      const distance=rect.height-innerHeight;
      readingProgress.hidden=distance<=0 || rect.top>0 || rect.bottom<0;
      if(!readingProgress.hidden)readingProgress.value=Math.min(100,Math.max(0,-100*rect.top/distance));
    }
    function schedule(){
      if(!pending){pending=true;requestAnimationFrame(measure)}
    }
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    measure();
  }
}
