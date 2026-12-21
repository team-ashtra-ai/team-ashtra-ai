'use strict';
const {brands,tagline,photos,films,icons,fonts}=collection;
const get=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let pt=params.get('lang')==='pt',school=Object.hasOwn(brands,params.get('school'))?params.get('school'):'parent';
const t=(en,br)=>pt?br:en;
const asset='/assets/brand/';
const link=(href,name)=>'<a href="'+href+'" download>'+name+'</a>';
const links=items=>'<div class="links">'+items.join('')+'</div>';
const preview=(src,title,cls='',more='')=>'<figure class="'+cls+'"><a download href="'+src+'"><img loading="lazy" src="'+src+'" alt="'+title+'"></a><figcaption>'+title+more+'</figcaption></figure>';
const group=items=>'<div class="grid">'+items.join('')+'</div>';
const section=(id,title,body)=>'<section id="'+id+'"><h2>'+title+'</h2>'+body+'</section>';
const photoCredit=meta=>' <a href="'+meta.provenance+'">'+meta.credit+'</a> · <a href="'+meta.rights+'">CC '+meta.rights.split('/licenses/')[1].replaceAll('/',' ').toUpperCase()+'</a>';
function paint(){
 const lang=pt?'pt-BR':'en',b=brands[school],prefix=pt?'/pt-br':'',key=school+(pt&&school!=='parent'?'-pt':''),file=school+'-'+lang;
 const s=asset+'symbols/'+school,l=asset+'logos/'+key;
 const root=document.documentElement;
 root.lang=lang;root.dataset.school=school;
 document.title=b.name[lang]+' · '+t('Brand library','Acervo da marca');
 get('home').href=prefix+b.route;
 document.querySelector('link[rel=icon]').href=s+'-tab.svg';
 get('locale').textContent=pt?'🇮🇪':'🇧🇷';
 get('locale').setAttribute('aria-label',pt?'Switch to English':'Mudar para português');
 get('teams').setAttribute('aria-label',t('Brand','Marca'));
 const names={parent:'ASH-TRA',english:t('English School','Escola de Inglês'),portuguese:t('Portuguese School','Escola de Português')};
 for(const button of get('teams').children){
   button.setAttribute('aria-pressed',String(button.dataset.brand===school));button.textContent=names[button.dataset.brand];
 }
 const headings={prints:t('Page and section artwork','Artes das páginas e seções'),marks:t('Logos and symbols','Logotipos e símbolos'),type:t('Type and colour','Tipografia e cores'),art:t('Illustrations and details','Ilustrações e detalhes'),film:t('Photography and film','Fotografia e vídeo'),posts:t('Social media','Redes sociais'),paper:t('Print and email','Impressos e e-mail')};
 const lead=asset+'illustrations/'+school+'.webp';
 const description={
   parent:t('Globe, compass and open notebook','Globo, bússola e caderno aberto'),
   english:t('Atlantic cove beneath slate headlands','Enseada atlântica entre falésias de ardósia'),
   portuguese:t('Morning in a hillside town','Manhã numa cidade entre as montanhas')
 }[school];
 const bundle=asset+'downloads/ash-tra-'+school+'.zip';
 let html='<div class="hero"><img src="'+lead+'" alt=""><div><div class="eyebrow">'+t('Brand library','Acervo da marca')+' · '+b.name[lang]+'</div><h1>'+b.theme[lang]+'</h1><p>'+b.description[lang]+'</p>'+
   '<a class="bundle" href="'+bundle+'" download>'+t('Download bilingual kit','Baixar kit bilíngue')+' <span>ZIP ↓</span></a></div></div>'+
   '<p class="note">'+link(lead,description)+' · '+t('AI-generated editorial illustration','Ilustração editorial gerada com IA')+'</p>';
 html+='<nav class="tabs" aria-label="'+t('Library sections','Seções da biblioteca')+'">'+Object.entries(headings).map(([id,name])=>'<a href="#'+id+'">'+name+'</a>').join('')+'</nav>';
 html+=section('prints',headings.prints,'<div class="press"></div>');
 const logoNames=[t('Horizontal','Horizontal'),t('Stacked','Vertical'),t('Symbol','Símbolo'),t('Seal','Selo'),t('Monogram','Monograma'),t('Wordmark','Nome')];
 html+=section('marks',headings.marks,group([l,l+'-stacked',s,s+'-seal',asset+'symbols/monogram',asset+'logos/wordmark'].map((base,i)=>preview(base+'-gold.svg',logoNames[i],i>1&&i<5?'small':'',links(['gold','ink','reverse'].map((tone,j)=>link(base+'-'+tone+'.svg',[t('Gold','Dourado'),t('Ink','Escuro'),t('Light','Claro')][j]))))))+links([link(asset+'ash-tra-logo.png',t('Original ASH-TRA logo','Logotipo original ASH-TRA')),link(s+'-tab.svg','Favicon'),link(asset+'cards/'+file+'.vcf',t('Contact card','Cartão de contato'))]));
 html+=section('type',headings.type,'<div class="samples"><p>Bodoni Moda · '+b.headline[lang][0]+'</p><p>Cormorant Garamond · '+b.headline[lang][1]+'</p><p>Source Sans 3 · '+tagline[lang]+'</p></div><div class="inks">'+['night','surface','accent','paper'].map(k=>'<div class="tone-'+k+'">'+b[k]+'</div>').join('')+'</div><details><summary>'+t('Font files and licences','Arquivos de fontes e licenças')+'</summary>'+links([...fonts,...['bodoni-moda','charis-sil','cormorant-garamond','pinyon-script','source-sans-3'].map(x=>x+'.txt')].map(name=>link('/media/edition/'+name,name)))+'</details>');
 const pieces={parent:['meridian','library'],english:['sound','quill'],portuguese:['portal','voice']}[school];
 const labels={meridian:t('Meridian','Meridiano'),library:t('Library','Biblioteca'),sound:t('Atlantic','Atlântico'),quill:t('Quill','Pena'),portal:t('Archway','Portal'),voice:t('Voice','Voz')};
 html+=section('art',headings.art,group([...pieces.map(x=>preview(asset+'illustrations/'+x+'.svg',labels[x])),preview(asset+'ornaments/'+school+'-rule.svg',t('Divider','Divisor')),preview(asset+'ornaments/'+school+'-corner.svg',t('Corner','Canto'),'small'),preview(asset+'patterns/'+school+'.svg',t('Pattern','Padrão'),'tile'),preview(asset+'textures/'+school+'.svg',t('Texture','Textura'),'tile')])+'<h3>'+t('Icons','Ícones')+'</h3><div class="icons">'+icons.map(x=>'<a download href="/assets/icons/'+x+'.svg"><img loading="lazy" alt="" src="/assets/icons/'+x+'.svg">'+x+'</a>').join('')+'</div>'+links([link('/assets/icons/LICENSE.txt',t('Licence','Licença'))]));
 const f=films[school],film=asset+'films/'+school;
 html+=section('film',headings.film,'<video class="film" controls muted playsinline preload="none" poster="'+film+'.webp" aria-label="'+f.alt[+pt]+'"><source src="'+film+'.webm" type="video/webm"><source src="'+film+'.mp4" type="video/mp4"></video><p class="note">'+f.place[+pt]+' · <a href="'+f.source+'">'+f.credit+'</a> · <a href="'+f.rights+'">'+f.licence+'</a> · '+t('edited excerpt','trecho editado')+'</p>'+links([link(film+'.mp4','MP4'),link(film+'.webm','WebM'),link(film+'.webp','WebP'),link(asset+'films/credits.json',t('Film credits','Créditos dos vídeos'))])+group(Object.values(photos).map(p=>preview(p.src,p.alt,'photo',' · '+photoCredit(p)+' · '+t('crop','recorte')))));
 html+=section('posts',headings.posts,group(['square','story','banner'].map((fmt,i)=>preview(asset+'social/'+file+'-'+fmt+'.jpg',['1080 × 1080','1080 × 1920','1200 × 630'][i],'',' · '+photoCredit(photos[b.social[fmt]])+' · '+t('crop and layout','recorte e composição')))));
 html+=section('paper',headings.paper,links(['letterhead','journal','certificate'].map((kind,i)=>link(asset+'print/'+file+'-'+kind+'.pdf',[t('Letterhead','Papel timbrado'),t('Learning journal','Diário de aprendizagem'),t('Certificate for review','Certificado para revisão')][i]+' · PDF')))+links([link(asset+'email/'+file+'.html',t('Email signature','Assinatura de e-mail')),link(asset+'cards/'+file+'.vcf',t('Contact card','Cartão de contato'))])+'<p class="note">'+t('For ASH-TRA use. Keep the source, author, changes and licence with each reused photograph and film. Certificate samples have no official validity.','Para uso da ASH-TRA. Ao reutilizar fotos e vídeos, mantenha a fonte, a autoria, as alterações e a licença. Os modelos de certificado não têm validade oficial.')+'</p>');
 html+=section('web',t('Web and editorial layouts','Web e composição editorial'),links([link(asset+'identity.css','CSS · '+t('artwork and motion','arte e movimento')),link(asset+'studio/tokens.css','CSS · '+t('type and colour','tipografia e cor')),link(key==='parent'?'/site.webmanifest':asset+'metadata/'+key+'.webmanifest','Web manifest'),link('/media/features/'+school+'-'+t('en','pt')+'.jpg','Open Graph')])+
   '<nav class="tabs" aria-label="'+t('Examples on the site','Exemplos no site')+'">'+[[b.route,t('School cover','Capa')],['/about/',t('Profile','Perfil')],['/blog/',t('Editorial','Editorial')],['/pricing/',t('Tuition','Valores')],['/contact/',t('Contact','Contato')]].map(([path,title])=>'<a href="'+prefix+path+'">'+title+'</a>').join('')+'</nav>');
 get('library').innerHTML=html;
 editionPress(get('prints').querySelector('.press'),school,pt);
}
function change(){
 const url=new URL(location.href);url.searchParams.set('school',school);url.searchParams.set('lang',pt?'pt':'en');history.replaceState(null,'',url);paint();
}
for(const k of Object.keys(brands)){
 const button=document.createElement('button');button.type='button';button.dataset.brand=k;
 button.onclick=()=>{school=k;change()};get('teams').append(button);
}
get('locale').onclick=()=>{pt=!pt;change()};
paint();
