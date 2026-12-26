import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {mailTypes,renderEmail} from './delivery.mjs';
import {brandedHtml} from '../../../supabase/functions/send-approved-email/template.mjs';

const locales=['en','pt-BR'];
const previewNow=Date.UTC(2035,4,14,15,0,0);
const base='https://example.invalid';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const lessonTestPreviewType='lesson-confirmation-test';
export const previewTypes=[...mailTypes,lessonTestPreviewType];

function renderLessonTestConfirmation(locale){
  const student={name:'Ana <Example>',email:'ana@example.invalid'};
  const subject=locale==='pt-BR'
    ? '[SOMENTE TESTE] Prévia de checkout da aula | ASH-TRA'
    : '[TEST ONLY] Lesson checkout preview | ASH-TRA';
  const text=locale==='pt-BR'
    ? `Olá, ${student.name}.\n\nMODO DE TESTE: esta é apenas uma prévia. Nenhuma aula real foi reservada e nenhum pagamento foi cobrado.\n\nProfessor(a): Ashlyn (preview)\nPrograma: Preparação para o IELTS\nHorário local: 2035-05-16 02:00 Pacific/Kiritimati\nHorário da escola: 2035-05-15 09:00 America/Sao_Paulo\nDuração: 60 minutos\nValor simulado: USD 25.00\n\nEsta mensagem permanece como rascunho e não foi enviada.\nASH-TRA`
    : `Hello, ${student.name}.\n\nTEST MODE: this is a preview only. No real lesson was reserved and no payment was collected.\n\nTeacher: Ashlyn (preview)\nProgramme: IELTS preparation\nStudent local time: 2035-05-16 02:00 Pacific/Kiritimati\nSchool time: 2035-05-15 09:00 America/Sao_Paulo\nDuration: 60 minutes\nSimulated amount: USD 25.00\n\nThis message remains a draft and has not been sent.\nASH-TRA`;
  return {to:student.email,subject,text,html:brandedHtml(subject,text,{school:'english',locale}),attachments:[]};
}

export function renderPreview(type,locale){
  if(!locales.includes(locale))throw new RangeError('Unknown email locale');
  if(type===lessonTestPreviewType)return renderLessonTestConfirmation(locale);
  if(!mailTypes.includes(type))throw new RangeError('Unknown email template');

  const studentId='student-preview';
  const lessonId='lesson-preview';
  const receiptId='receipt-preview';
  const consentId='consent-preview';
  const orderId='order-preview';
  const teacherId='teacher-preview';
  const active=['invitation','moved','reminder'].includes(type);
  const start=type==='feedback'?previewNow-86400000:previewNow+86400000;
  const lesson={id:lessonId,student:studentId,teacher:teacherId,access:'pass-preview',
    start,state:type==='cancelled'?'cancelled':type==='feedback'?'completed':'confirmed',version:3};
  const receipt={id:receiptId,student:studentId,reference:'ASH-PREVIEW-2035',locale,
    price:{count:1,unit:2500,total:2500},at:previewNow,teacher:'Ashlyn (preview)'};
  const consent={id:consentId,student:studentId,state:'pending',requested:previewNow,
    topics:['English learning updates'],code:'synthetic-confirmation-code'};
  const order={id:orderId,student:studentId,teacher:teacherId,programme:'ielts',school:'english',
    start:previewNow+86400000,price:{count:1,unit:2500,total:2500,currency:'usd'},
    state:type==='payment-failed'?'failed':'expired'};
  const student={id:studentId,name:'Ana <Example>',email:'ana@example.invalid',locale,zone:'America/Sao_Paulo'};
  const records=new Map([
    ['students:'+studentId,student],['teachers:'+teacherId,{id:teacherId,name:'Ashlyn (preview)'}],
    ['lessons:'+lessonId,lesson],['receipts:'+receiptId,receipt],['consent:'+consentId,consent],['orders:'+orderId,order],
    ['passes:pass-preview',{id:'pass-preview',token:'synthetic-classroom-token'}]
  ]);
  const tx={get:(kind,id)=>records.get(kind+':'+id)};
  const ref=type==='receipt'||type==='refunded'?receiptId:type==='opt-in'?consentId:
    type==='payment-failed'||type==='checkout-expired'?orderId:lessonId;
  const id=active?lessonId+'/'+lesson.version+'/'+type:'preview/'+type;
  const message=renderEmail(tx,{id,type,ref},previewNow,base);
  if(!message)throw new Error('The template could not be rendered from preview fixtures');
  return message;
}

function page(){
  const cards=[];
  for(const locale of locales){
    for(const type of previewTypes){
      const message=renderPreview(type,locale);
      const query=new URLSearchParams({type,locale});
      cards.push(`<article><header><span>${esc(locale)}</span><h2>${esc(message.subject)}</h2><code>${esc(type)}</code></header><iframe sandbox title="${esc(locale+' '+message.subject)}" loading="lazy" src="/email?${query}"></iframe></article>`);
    }
  }
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ASH-TRA local email previews</title><style>
    :root{color-scheme:light;--ink:#183a34;--gold:#aa8844;--paper:#f4f0e6}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 system-ui,sans-serif}main{max-width:1440px;margin:auto;padding:clamp(1rem,3vw,3rem)}h1{font:400 clamp(2rem,4vw,3.4rem)/1.1 Georgia,serif;margin:0}p{max-width:62ch}.notice{border-left:3px solid var(--gold);padding:.7rem 1rem;margin:1.5rem 0;background:#fff9}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:1rem}article{min-width:0;background:#fff;border:1px solid #d8d0bf;box-shadow:0 8px 26px #183a3412}header{display:grid;grid-template-columns:1fr auto;align-items:center;gap:.2rem .8rem;padding:1rem;border-bottom:1px solid #e5dfd2}header span{color:var(--gold);font-size:.82rem;text-transform:uppercase;letter-spacing:.12em}h2{font:500 1.2rem/1.25 Georgia,serif;margin:0}code{grid-column:1/-1;color:#66736e;font-size:.78rem}iframe{display:block;width:100%;height:420px;border:0;background:#faf6ec}@media(max-width:420px){iframe{height:460px}}
    </style><body><main><h1>Local email preview</h1><p>Every card uses synthetic data and the school pilot’s real message template. The test-only checkout confirmation uses the protected sender’s branded HTML renderer. This page only renders previews on this computer; it has no mail delivery connection.</p><div class="notice"><strong>Preview fixtures only.</strong> The links and recipient use reserved <code>.invalid</code> addresses and domains. The checkout confirmation is a test-only draft and cannot be sent from this preview.</div><section>${cards.join('')}</section></main></body></html>`;
}

const headers={
  'Content-Type':'text/html; charset=utf-8',
  'Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff'
};
const loopback=address=>address==='127.0.0.1'||address==='::1'||address==='::ffff:127.0.0.1';

export function createPreviewServer(){
  return createServer((req,res)=>{
    if(!loopback(req.socket.remoteAddress)){res.writeHead(403,headers);res.end('Loopback only');return}
    if(req.method!=='GET'){res.writeHead(405,{...headers,'Allow':'GET'});res.end('GET only');return}
    const url=new URL(req.url||'/',base);
    if(url.pathname==='/'){
      res.writeHead(200,headers);res.end(page());return;
    }
    if(url.pathname==='/email'){
      try{
        const message=renderPreview(url.searchParams.get('type'),url.searchParams.get('locale'));
        res.writeHead(200,headers);res.end(message.html);
      }catch{
        res.writeHead(404,headers);res.end('Preview not found');
      }
      return;
    }
    res.writeHead(404,headers);res.end('Not found');
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const requested=Number(process.argv[2]||8401);
  if(!Number.isInteger(requested)||requested<1024||requested>65535)throw new RangeError('Port must be an integer from 1024 to 65535');
  const server=createPreviewServer();
  server.listen(requested,'127.0.0.1',()=>console.log(`Synthetic previews only · http://127.0.0.1:${requested}`));
  const stop=()=>server.close(()=>process.exit(0));
  process.on('SIGINT',stop);
  process.on('SIGTERM',stop);
}
