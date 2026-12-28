// Based on ASH-TRA's project002/communications_brand.json, version 002.3.
// Message text is always escaped; this renderer adds the approved brand shell.
const BRAND = {
  site: "https://ash-tra.com",
  tagline: { en: "Education. Culture. Discovery.", "pt-BR": "Educação. Cultura. Descoberta." },
  schools: {
    parent: { name: { en: "ASH-TRA", "pt-BR": "ASH-TRA" }, night: "#17141C", accent: "#C5A574", paper: "#F2EDE4", ink: "#292330" },
    english: { name: { en: "ASH-TRA English School", "pt-BR": "ASH-TRA Escola de Inglês" }, night: "#111D19", accent: "#BE9266", paper: "#EFEEE4", ink: "#1B3027" },
    portuguese: { name: { en: "ASH-TRA Portuguese School", "pt-BR": "ASH-TRA Escola de Português" }, night: "#101D27", accent: "#D4AE68", paper: "#F0E8D8", ink: "#193441" }
  }
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

export function brandedHtml(subject, text, metadata = {}) {
  const first = String(text).split(/\r?\n/, 1)[0].toLowerCase();
  const lang = metadata.locale === "pt-BR" || /escola de|português/.test(first) ? "pt-BR" : "en";
  const school = metadata.school === "english" || metadata.school === "portuguese" || metadata.school === "parent"
    ? metadata.school : /english school|escola de inglês/.test(first) ? "english"
    : /portuguese school|escola de português/.test(first) ? "portuguese" : "parent";
  const b = BRAND.schools[school];
  const paras = String(text).split(/\r?\n\s*\r?\n/).map(p =>
    '<p style="margin:0 0 16px;overflow-wrap:anywhere">' + p.split(/\r?\n/).map(line=>actionLine(line,lang,b)).join("<br>") + "</p>").join("");
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
    '<body style="margin:0;background:' + b.paper + ';color:' + b.ink + ';font:16px/1.6 Arial,sans-serif">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:' + b.paper + '"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff;color:' + b.ink + '">' +
    '<tr><td style="padding:24px 28px;background:' + b.night + ';color:' + b.paper + ';border-bottom:4px solid ' + b.accent + '">' +
    '<img src="' + BRAND.site + '/assets/brand/email/' + school + '.png" width="48" height="48" alt="" style="vertical-align:middle;object-fit:contain"> ' +
    '<strong style="font:normal 25px Georgia,serif">' + b.name[lang] + '</strong><p style="margin:12px 0 0;font-size:14px">' + BRAND.tagline[lang] + '</p></td></tr>' +
    '<tr><td style="padding:28px"><h1 style="font:normal 29px/1.2 Georgia,serif;margin:0 0 24px">' + escapeHtml(subject) + '</h1>' + paras + '</td></tr>' +
    '<tr><td style="border-top:1px solid ' + b.accent + ';padding:20px 28px;font:13px/1.6 Arial,sans-serif;color:' + b.ink + '">ASH-TRA · Londrina, Paraná, Brasil<br>' +
    '<a style="color:inherit" href="' + BRAND.site + '">ash-tra.com</a></td></tr></table></td></tr></table></body></html>';
}

// Reject arbitrary URLs in message text. Only entire, known first-party action
// lines may turn into buttons. The plain text part keeps the original links.
function actionLine(line, lang, brand) {
  if (line==='https://ash-tra.com/campus/' || line==='https://ash-tra.com/campus/?lang=pt')
    return '<a style="color:'+brand.night+'" href="'+escapeHtml(line)+'">'+
      (lang==='pt-BR'?'Entrar no Campus':'Sign in to Campus')+'</a>';
  if (line==='https://ash-tra.com/campus/?setup=code' || line==='https://ash-tra.com/campus/?setup=code&lang=pt')
    return '<a style="color:'+brand.night+'" href="'+escapeHtml(line)+'">'+
      (lang==='pt-BR'?'Confirmar e-mail no Campus':'Verify email in Campus')+'</a>';
  const action = /^https:\/\/ash-tra\.com\/campus\/(room\/|preferences\/)?(?:\?lang=pt)?#(join|claim|confirm|unsubscribe)=[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.exec(line);
  const routes = {join:'room/',claim:'',confirm:'preferences/',unsubscribe:'preferences/'};
  if(!action || routes[action[2]] !== (action[1] || ''))return escapeHtml(line);
  const labels={
    join:['Open classroom','Abrir sala de aula'],
    claim:['Link lesson to Campus','Vincular aula ao Campus'],
    confirm:['Confirm subscription','Confirmar inscrição'],
    unsubscribe:['Unsubscribe','Cancelar inscrição'],
  };
  return '<a style="display:inline-block;margin:12px 0;padding:13px 22px;border-radius:3px;background:'+brand.night+';color:#fff;font:bold 16px Arial,sans-serif;text-decoration:none" href="'+
     escapeHtml(line)+'">'+labels[action[2]][lang==='pt-BR'?1:0]+'</a>';
}

// No names, meeting proofs, address or other personal information in calendars.
// A stable UID and increasing sequence let a client recognise changes.
export function calendarAttachment(data, now=Date.now()){
  if(!data || !['invitation','moved','cancelled'].includes(data.kind))return null;
  if(!/^[a-f0-9]{8}-(?:[0-9a-f]{4}-){3}[a-f0-9]{12}$/i.test(data.school_lesson)||
     !Number.isSafeInteger(data.revision)||data.revision<1||
     !(Date.parse(data.ends_at)>Date.parse(data.starts_at)))return null;
  const stamp=d=>new Date(d).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  const cancel=data.kind==='cancelled';
  const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ASH-TRA//School//EN',
    'METHOD:'+(cancel?'CANCEL':'PUBLISH'),'BEGIN:VEVENT','UID:'+data.school_lesson+'@ash-tra.com',
    'SEQUENCE:'+data.revision,'DTSTAMP:'+stamp(now),'DTSTART:'+stamp(data.starts_at),
    'DTEND:'+stamp(data.ends_at),'SUMMARY:ASH-TRA','STATUS:'+(cancel?'CANCELLED':'CONFIRMED'),
    'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  return {filename:'ash-tra.ics',content:btoa(body),content_type:'text/calendar'};
}
