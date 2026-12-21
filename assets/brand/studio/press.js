'use strict';
// Only the site's compiled public titles, illustrations and colour tokens are used.
// The browser renders exports locally. No sign-in, student fields or remote service.
const editionPress = (() => {
  const cache = new Map();
  let selected = '';
  function image(url){
    if(!cache.has(url)){
      const img = new Image();
      img.src = url;
      cache.set(url,img.decode().then(()=>img).catch(err=>{cache.delete(url);throw err}));
    }
    return cache.get(url);
  }
  function titleLines(ctx, words, width, height, max) {
    for (let size=max;size>=24;size-=2) {
      ctx.font='400 '+size+'px bodoni-moda,Georgia,serif';
      const lines=[];
      let line='';
      for(const word of words.split(/\s+/)){
        const trial=line?line+' '+word:word;
        if(line && ctx.measureText(trial).width>width){lines.push(line);line=word}
        else line=trial;
      }
      lines.push(line);
      if(lines.length*size*1.14<=height && lines.every(l=>ctx.measureText(l).width<=width))
        return {lines,step:size*1.14};
    }
    throw new Error('Title does not fit');
  }
  function stroke(ctx,colour,x,y,x2,y2) {
    ctx.strokeStyle=colour;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
  }
  function draw(canvas, brand, name, caption, format, sheet, tile, seal, parentTitle) {
    const tall=format==='portrait',square=format==='art';
    const w=canvas.width=square?512:tall?1080:1200,h=canvas.height=square?512:tall?1350:630;
    const ctx=canvas.getContext('2d',{alpha:false});
    ctx.imageSmoothingQuality='high';
    const frame=sheet.naturalWidth/3;
    const x=frame*(tile%3), y=Math.floor(tile/3)*frame;
    if(square){ctx.drawImage(sheet,x,y,frame,frame,0,0,w,h);return}
    ctx.fillStyle=brand.night;ctx.fillRect(0,0,w,h);
    const size=tall?564:500, px=tall?428:636, py=tall?74:65;
    ctx.fillStyle=brand.surface;ctx.fillRect(px-14,py+14,size,size);
    ctx.drawImage(sheet,x+6,y+6,frame-12,frame-12,px,py,size,size);
    ctx.strokeStyle=brand.accent;ctx.lineWidth=2;ctx.strokeRect(px+11,py+11,size-22,size-22);
    ctx.drawImage(seal,tall?72:60,tall?113:48,tall?160:85,tall?160:85);
    ctx.textBaseline='middle';ctx.fillStyle=brand.paper;
    ctx.font='400 '+(tall?57:45)+'px bodoni-moda,Georgia,serif';
    ctx.fillText('ASH-TRA',tall?74:166,tall?339:94);
    ctx.font='600 '+(tall?29:23)+'px source-sans-3,Arial,sans-serif';ctx.fillStyle=brand.accent;
    const school=name.replace(/^ASH-TRA\s*/,'');
    const slug=school||'ash-tra.com';
    ctx.fillText(slug,tall?76:63,tall?402:175,tall?322:496);
    const left=tall?78:62, top=tall?701:201, bottom=tall?1172:495;
    stroke(ctx,brand.accent,left,top,tall?1002:566,top);
    let headingTop=top;
    if(parentTitle){
      ctx.fillStyle=brand.accent;
      ctx.font='600 '+(tall?32:22)+'px source-sans-3,Arial,sans-serif';
      ctx.fillText(parentTitle,left,top+(tall?47:32),tall?915:505);
      headingTop+=tall?72:46;
    }
    const {lines,step}=titleLines(ctx,caption,tall?918:516,bottom-headingTop-15,tall?89:66);
    ctx.fillStyle=brand.paper;
    let baseline=(bottom+headingTop-(lines.length-1)*step)/2;
    for(const line of lines){ctx.fillText(line,left,baseline);baseline+=step}
    stroke(ctx,brand.accent,left,bottom+12,tall?1002:566,bottom+12);
    ctx.fillStyle=brand.paper;ctx.font='400 '+(tall?31:23)+'px source-sans-3,Arial,sans-serif';
    ctx.fillText(school?'ash-tra.com':(pt?'Educação, cultura e descoberta.':'Education, culture and discovery.'),left,tall?1250:552);
  }
  async function setup(container,brandKey,isPt){
    const say=(en,br)=>isPt?br:en;
    const language=isPt?'pt':'en';
    container.innerHTML='<div class="press-fields"><label>'+say('Page','Página')+'<select class="page"></select></label>'+
      '<label>'+say('Section','Seção')+'<select class="part"></select></label>'+
      '<label>'+say('Format','Formato')+'<select class="size">'+
      '<option value="landscape">'+say('Link preview','Prévia do link')+' · 1200 × 630</option>'+
      '<option value="portrait">'+say('Portrait','Vertical')+' · 1080 × 1350</option>'+
      '<option value="art">'+say('Illustration only','Só a ilustração')+' · 512 × 512</option></select></label>'+
      '<button class="save" type="button" disabled>'+say('Download PNG','Baixar PNG')+' ↓</button>'+
      '<a class="site">'+say('Visit the page','Ver a página')+'</a>'+
      '<p class="note">'+say('Illustrations created with AI for ASH-TRA.','Ilustrações criadas com IA para a ASH-TRA.')+'</p>'+
      '<p role="status"></p></div><canvas width="1200" height="630" role="img"></canvas>';
    const $=q=>container.querySelector(q),page=$('.page'),part=$('.part'),size=$('.size'),
      canvas=$('canvas'),save=$('.save'),site=$('.site'),status=$('[role=status]');
    const error=()=>{status.textContent=say('The artwork could not load. Please try again.','Não foi possível carregar a arte. Tente novamente.');save.disabled=true};
    const brand=brands[brandKey];
    const imageRoot='/assets/brand/';
    let revision=0,filename='';
    try {
      const response=await fetch(imageRoot+'studio/pages-'+language+'.json');
      if(!response.ok)throw Error();
      const {sheets,pages}=await response.json();
      if(!container.isConnected)return;
      const rows=pages.filter(p=>p.brand===brandKey).sort((a,b)=>a.title.localeCompare(b.title,language));
      for(const row of rows)page.add(new Option(row.title,row.path));
      page.value=rows.find(r=>r.path===selected)?.path||rows.find(r=>r.path===brand.route)?.path||rows[0].path;
      const tiles=new Map();
      for(const [key,items] of Object.entries(sheets))items.forEach((art,i)=>tiles.set(art,[key,i]));
      async function render(){
        const id=++revision;
        const row=rows[page.selectedIndex], section=row.sections[part.selectedIndex-1];
        const [title,art,fragment]=section||[row.title,row.art,''];
        const [sheet,tile]=tiles.get(art);
        site.href=(isPt?'/pt-br':'')+row.path+(fragment?'#'+fragment:'');
        save.disabled=true;canvas.setAttribute('aria-busy','true');
        status.textContent=say('Preparing artwork…','Preparando a arte…');
        try{
          const [source,seal]=await Promise.all([
            image(imageRoot+'illustrations/prints/'+sheet+'.webp'),image(imageRoot+'symbols/'+brandKey+'-gold.svg'),
            document.fonts.load('400 60px bodoni-moda'),document.fonts.load('600 28px source-sans-3'),
            document.fonts.load('400 24px source-sans-3')
          ]);
          if(id!==revision||!container.isConnected)return;
          draw(canvas,brand,brand.name[isPt?'pt-BR':'en'],title,size.value,source,tile,seal,section?row.title:'');
          canvas.setAttribute('aria-label',title);canvas.removeAttribute('aria-busy');
          filename=['ash-tra',language,row.path.split('/').filter(Boolean).join('-')||'home',part.selectedIndex,size.value].join('-')+'.png';
          status.textContent='';save.disabled=false;
        }catch{if(id===revision)error()}
      }
      function sections(){
        const row=rows[page.selectedIndex];selected=row.path;
        part.replaceChildren(new Option(say('Page cover','Capa da página')));
        row.sections.forEach(([label],n)=>part.add(new Option((n+1)+' · '+label)));
        render();
      }
      page.onchange=sections;part.onchange=size.onchange=render;
      save.onclick=()=>{
        const file=filename;
        canvas.toBlob(blob=>{
          if(!blob){error();return}
          const anchor=document.createElement('a');anchor.download=file;anchor.href=URL.createObjectURL(blob);
          anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),60000);
        },'image/png');
      };
      sections();
    }catch{error()}
  }
  return setup;
})();
