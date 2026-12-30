// Browser interface for the disposable localhost pilot. Never load on the public site.
'use strict';
const $=q=>document.querySelector(q),main=$('main'),notice=$('#error');
let locale=localStorage.language==='pt-BR'?'pt-BR':'en',teacher=localStorage.teacher||'ashlyn';
let zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
let tab='book',data,busy=false;
const t=(en,pt)=>locale==='en'?en:pt;
const h=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const money=n=>'US$'+(n/100).toFixed(2);
const date=n=>new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:zone}).format(n);
const button=(op,title,id='')=>'<button data-op="'+op+'" data-id="'+h(id)+'">'+h(title)+'</button>';
const opt=(value,name,current)=>'<option value="'+h(value)+'"'+(current===value?' selected':'')+'>'+h(name)+'</option>';
const section=(name,body)=>'<section><h2>'+h(name)+'</h2>'+body+'</section>';
const labels={book:['Book a lesson','Agendar aula'],campus:['My lessons','Minhas aulas'],mail:['Test inbox','E-mails de teste'],teacher:['Teacher','Professor']};
async function post(op,fields={}){
  const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op,staff:tab==='teacher',teacher,...fields})});
  const r=await response.json();
  if(!response.ok)throw Error(r.error||'Request failed');
  return r;
}
function showError(error){notice.textContent=error.message}
function render(){
  const selected=data.roster.find(r=>r.id===teacher);
  const name=id=>data.roster.find(r=>r.id===id)?.name;
  const teachers=data.roster.map(r=>opt(r.id,(r.school==='english'?t('English','Inglês'):t('Portuguese','Português'))+' · '+r.name,teacher)).join('');
  const slots=data.slots.map(n=>opt(n,date(n))).join('');
  const times='<label>'+h(zone)+'<select id="slot">'+slots+'</select></label>';
  const intro='<nav>'+Object.keys(labels).map(k=>button('tab',t(...labels[k]),k)).join('')+button('lang',t('Português','English'))+'</nav>'+
    '<h1>'+t(...labels[tab])+'</h1><small>'+t('Synthetic student · Test payments only','Aluno fictício · Pagamentos de teste')+' · '+date(data.now)+'</small>'+
    '<label>'+t('School and teacher','Escola e professor')+'<select id="roster">'+teachers+'</select></label>';
  const checkout=data.orders.map(o=>section(t('Test checkout','Pagamento de teste'),'<p>'+o.price.count+' × '+money(o.price.unit)+' · '+money(o.price.total)+
    ' · '+t('Held until ','Até ')+date(o.until)+'</p>'+button('paid',t('Simulate payment','Simular pagamento'),o.id)+button('failed',t('Decline','Recusar'),o.id))).join('');
  let body='';
  if(tab==='book'){
    body=section(t('One private lesson · 60 min','Uma aula particular · 60 min'),'<label>'+t('Subject','Assunto')+
      '<select id="programme">'+selected.programmes.map(p=>opt(p,p.replaceAll('-',' '))).join('')+'</select></label>'+times+
      button('hold',t('Reserve for checkout','Ir para o pagamento')+' · '+money(selected.rate),1)+
      (data.offer.available?button('credit',t('Use one credit','Usar um crédito'),1):''));
    if(data.offer.prices.length>1)body+=section(t('Continue with ','Continue com ')+selected.name,
      data.offer.prices.slice(1).map(p=>button('hold',p.count+' × '+money(p.unit)+' · '+money(p.total),p.count)).join(''));
    body+=section(t('School news and offers','Novidades e ofertas'),data.subscribed?button('unsubscribe',t('Unsubscribe','Cancelar inscrição')):button('subscribe',t('Request a confirmation email','Receber e-mail de confirmação')));
  }
  if(tab==='campus'){
    body=section(t('Lesson credits','Créditos'),h(selected.name)+' · '+data.offer.available+' '+button('tab',t('Book again','Agendar outra aula'),'book'))+
      data.campus.lessons.map(l=>section(name(l.teacher)+' · '+date(l.start),h(l.state)+' · '+h(l.feedback)+
        (l.state==='confirmed'?button('student',t('Open invitation','Abrir convite'),l.id)+button('cancel',t('Cancel lesson','Cancelar aula'),l.id)+
          (l.teacher===teacher?'<label>'+t('New time','Novo horário')+'<select id="s'+l.id+'">'+slots+'</select></label>'+button('move',t('Reschedule','Remarcar'),l.id):''):'')+
        data.campus.documents.filter(d=>d.lesson===l.id).map(d=>'<article>'+h(d.title)+'<pre>'+h(d.body)+'</pre></article>').join(''))).join('')+
      section(t('Receipts','Comprovantes'),data.campus.receipts.map(r=>'<a href="/receipt/'+r.id+'" target="_blank">'+r.reference+' · '+money(r.price.total)+' · PDF</a>').join(''));
  }
  if(tab==='teacher'){
    body=section(t('Block one hour','Bloquear uma hora'),times+button('block',t('Block','Bloquear')))+
      data.diary.map(l=>{
        const ended=data.now>=l.start+3600000;
        const share='<label>'+t('Document title','Título')+'<input name="title"></label><textarea name="body"></textarea>'+button('share',t('Share with student','Compartilhar'),l.id);
        let tools='';
        if(l.state==='confirmed'&&!ended)tools=[1440,60,10,-60].filter(n=>data.now<l.start-n*60000).map(n=>button('jump',n<0?t('Finish lesson','Finalizar aula'):'−'+n+' min',l.id+'/'+n)).join('')+
          '<a target="_blank" href="/teacher/#'+teacher+'/'+l.id+'">'+t('Open classroom','Abrir sala')+'</a>';
        if(l.state==='confirmed'&&ended)tools='<select name="attendance">'+['completed','absent','incomplete'].map(v=>opt(v,v)).join('')+'</select>'+
          '<select name="result">'+['continue','alternative','review'].map(v=>opt(v,v)).join('')+'</select><label>'+t('Private assessment','Avaliação privada')+'<textarea name="notes"></textarea></label>'+
          '<label>'+t('Feedback for student','Comentário para o aluno')+'<textarea name="feedback"></textarea></label>'+button('report',t('Save assessment','Salvar avaliação'),l.id);
        return section(l.name+' · '+date(l.start),h(l.state)+'<p>'+h(l.privateReport?.notes)+'</p>'+tools+(['confirmed','completed'].includes(l.state)?share:''));
      }).join('');
  }
  if(tab==='mail'){
    body=data.inbox.map(m=>{
      const link=m.text.split('\n').pop();
      return section(m.subject,'<pre>'+h(m.text.split('\n').slice(0,-1).join('\n'))+'</pre><a href="'+h(link)+'" target="_blank">'+t('Open','Abrir')+'</a>'+
        m.attachments.map(a=>'<a download="'+h(a.name)+'" href="data:text/'+(a.name.endsWith('ics')?'calendar':'plain')+';charset=utf-8,'+encodeURIComponent(a.content)+'">'+h(a.name)+'</a>').join(''));
    }).join('');
  }
  document.documentElement.lang=locale;
  main.innerHTML=intro+checkout+body;
  $('#roster').onchange=e=>{localStorage.teacher=teacher=e.target.value;refresh()};
}
async function refresh(op='view',fields={}){
  data=await post(op,fields);render();
}
async function handle(b){
  const {op,id}=b.dataset;
  const val=n=>b.closest('section').querySelector('[name="'+n+'"]').value;
  const lesson=data?.campus.lessons.find(l=>l.id===id);
  if(op==='tab'){tab=id;return refresh()}
  if(op==='lang'){localStorage.language=locale=t('pt-BR','en');return refresh('settings',{locale,zone})}
  if(op==='hold'||op==='credit'){
    const count=Number(id),start=count===1?Number($('#slot').value):null;
    return refresh('hold',{key:crypto.randomUUID(),programme:$('#programme').value,start,count,credit:op==='credit'});
  }
  if(op==='jump'){const [key,n]=id.split('/');return refresh(op,{id:key,minutes:Number(n)})}
  if(op==='block')return refresh(op,{start:Number($('#slot').value)});
  if(op==='share')return refresh(op,{id,title:val('title'),body:val('body')});
  if(op==='report')return refresh(op,{id,attendance:val('attendance'),result:val('result'),notes:val('notes'),feedback:val('feedback')});
  if(op==='move'||op==='cancel')return refresh(op,{id,version:lesson.version,start:op==='move'?Number($('#s'+id).value):undefined});
  if(op==='student'){
    const m=data.inbox.find(m=>m.key.startsWith(id+'/'+lesson.version+'/')&&m.text.includes('/join/#'));
    if(!m)throw Error('No active invitation');
    window.open(m.text.split('\n').pop(),'_blank','noopener');return;
  }
  if(op==='confirm'){await post('confirm',{code:location.hash.slice(1)});main.textContent=t('Subscription confirmed','Inscrição confirmada');return}
  if(op==='paid')tab='campus';
  return refresh(op,{id});
}
main.addEventListener('click',async e=>{
  const b=e.target.closest('[data-op]');if(!b||busy)return;
  notice.textContent='';busy=b.disabled=true;
  try{await handle(b)}catch(err){showError(err)}finally{busy=b.disabled=false}
});
async function classroom(){
  const staff=location.pathname==='/teacher/';
  const [tid,id]=location.hash.slice(1).split('/');
  const auth=staff?{teacher:tid,id}:{token:tid};
  const access=await post('join',auth);
  if(!access.room){
    main.innerHTML=section(date(access.start),t('Opens fifteen minutes before class.','A sala abre quinze minutos antes da aula.'));
    setTimeout(()=>classroom().catch(showError),10000);return;
  }
  main.innerHTML='<h1>'+t('Classroom','Sala de aula')+'</h1><time></time><div class="grid"><video id="mine" autoplay muted playsinline></video><video id="peer" autoplay playsinline></video></div>'+
    '<button id="start">'+t('Connect','Conectar')+'</button><button id="mic">Mic</button><button id="cam">'+t('Camera','Câmera')+'</button><button id="screen">'+t('Share screen','Compartilhar tela')+'</button><button id="leave">'+t('Leave','Sair')+'</button>'+
    '<section><pre id="chat"></pre><textarea id="message" aria-label="Chat"></textarea><button id="send">'+t('Send','Enviar')+'</button></section>';
  let cursor=0,pc,stream,screen,started=false,closed=false;
  const sessionId=crypto.randomUUID();
  let activeSession=sessionId;
  const pending=[];
  const send=(message,session=activeSession)=>post('signal',{...auth,message:{...message,session}});
  const line=text=>$('#chat').textContent+=text+'\n';
  const close=(notify=true)=>{
    if(closed)return;
    if(notify)send({leave:true}).catch(()=>{});
    closed=true;pc?.close();
    for(const s of [stream,screen])s?.getTracks().forEach(track=>track.stop());
    main.textContent=t('Classroom closed','Sala encerrada');
  };
  const connectPeer=()=>{
    pc?.close();
    pending.length=0;
    $('#peer').srcObject=null;
    const session=activeSession;
    pc=new RTCPeerConnection();
    stream.getAudioTracks().forEach(track=>pc.addTrack(track,stream));
    const videoSource=screen?.active?screen:stream;
    videoSource.getVideoTracks().forEach(track=>pc.addTrack(track,videoSource));
    pc.ontrack=e=>$('#peer').srcObject=e.streams[0];
    pc.onicecandidate=e=>{if(e.candidate)send({candidate:e.candidate},session).catch(showError)};
  };
  $('#leave').onclick=close;
  $('#send').onclick=async()=>{const box=$('#message');if(box.value){await send({text:box.value});line(box.value);box.value=''}};
  $('#start').onclick=async()=>{
    if(started)return;
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:true,audio:true});
      $('#mine').srcObject=stream;
      connectPeer();
      started=true;$('#start').disabled=true;await send({ready:true});
    }catch(e){showError(e)}
  };
  for(const [button,kind] of [['#cam','video'],['#mic','audio']])$(button).onclick=()=>{
    const tr=stream?.getTracks().find(x=>x.kind===kind);
    if(tr){tr.enabled=!tr.enabled;$(button).setAttribute('aria-pressed',String(!tr.enabled));$(button).textContent=kind+(tr.enabled?' ✓':' ×')}
  };
  $('#screen').onclick=async()=>{
    if(!pc)return;
    try{
      if(screen?.active)return;
      screen=await navigator.mediaDevices.getDisplayMedia({video:true});
      const sender=pc.getSenders().find(s=>s.track.kind==='video');
      const tr=screen.getVideoTracks()[0];
      await sender.replaceTrack(tr);tr.onended=()=>{
        const active=pc?.getSenders().find(s=>s.track?.kind==='video');
        if(active)active.replaceTrack(stream.getVideoTracks()[0]).catch(showError);
      };
    }catch(e){showError(e)}
  };
  let offered=false,waiting=false;
  async function poll(){
    if(closed)return;
    try{
      const r=await post('signal',{...auth,cursor});cursor=r.cursor;
      if(closed)return;
      const left=Math.max(0,Math.ceil((access.start+3600000-access.now-(Date.now()-opened))/1000));
      $('time').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
      for(const {data:m} of r.messages){
        if(staff&&m.ready&&m.session){
          waiting=true;
          if(m.session!==activeSession){
            activeSession=m.session;
            offered=false;
            if(started)connectPeer();
            else pending.length=0;
          }
          continue;
        }
        if(m.session!==activeSession)continue;
        if(m.leave){close(false);break}
        if(m.text)line('› '+m.text);
        else if(m.ready)waiting=true;
        else pending.push(m);
      }
      if(closed)return;
      if(started&&waiting&&!offered&&staff){
        offered=true;const connection=pc,session=activeSession;
        await connection.setLocalDescription(await connection.createOffer());
        if(connection===pc&&session===activeSession&&!closed)await send({description:pc.localDescription},session);
      }
      if(started){
        for(const m of pending.splice(0)){
          if(m.description){
            await pc.setRemoteDescription(m.description);
            if(m.description.type==='offer'){const session=activeSession;await pc.setLocalDescription(await pc.createAnswer());await send({description:pc.localDescription},session)}
          }else if(m.candidate){
            if(pc.remoteDescription)await pc.addIceCandidate(m.candidate);else pending.push(m);
          }
        }
      }
      setTimeout(poll,850);
    }catch(e){close(false);showError(e)}
  }
  const opened=Date.now();poll();
}
if(location.pathname==='/confirm/')main.innerHTML=button('confirm',t('Confirm subscription','Confirmar inscrição'));
else if(['/join/','/teacher/'].includes(location.pathname))classroom().catch(showError);
else {if(location.pathname==='/campus/')tab='campus';refresh('settings',{locale,zone}).catch(showError)}
