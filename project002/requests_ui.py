"""Student requests. Build with no remote transport unless explicitly configured."""
import json
import re
from pathlib import Path
HERE=Path(__file__).parent
PATHS={'english/contact/':'contact','portuguese/contact/':'contact','consultation/':'consultation','apply/':'application'}
def active_key():
    config=json.loads((HERE/'requests.json').read_text())
    if config['enableIntake'] is not True:return ''
    key=config['turnstileSiteKey']
    if not re.fullmatch('0x[A-Za-z0-9_-]{12,96}',key):raise ValueError('Supply a production Turnstile site key')
    return key

def export_request_assets(out):
    key=active_key()
    js=(HERE/'requests.js').read_text()
    if key:
        js=(HERE/'intake.js').read_text()+'\n'+js
        headers=out/'_headers'
        policy=headers.read_text()
        if "connect-src 'none'" not in policy:raise ValueError('Review the current CSP before enabling')
        headers.write_text(policy.replace("connect-src 'none'", "connect-src https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com"))
    (out/'requests.js').write_text(js)

def insert_request(s,path,root,T):
    if path not in PATHS:return s
    key=active_key()
    def option(values):
        return ''.join(f'<option value="{code}">{T(en,br)}</option>' for code,en,br in values)
    english=path.startswith('english/')
    intents=option([('contact','Ask a question','Tirar uma dúvida'),('consultation','Request a consultation','Solicitar uma conversa'),('lesson','Plan a lesson','Planejar uma aula'),('quote','Request a quote','Solicitar orçamento'),('application','Apply to study','Fazer uma inscrição'),('interest','Express interest in a course','Demonstrar interesse'),('support','Student support','Suporte ao aluno')])
    courses=option([('help','Help me choose','Preciso de orientação')]+([('ielts-speaking','IELTS Speaking','IELTS Speaking'),('ielts-writing','IELTS Writing','IELTS Writing'),('academic-writing','Academic writing','Escrita acadêmica'),('interview-preparation','Interviews','Entrevistas'),('university-applications','University applications','Candidaturas universitárias'),('advanced-communication','Advanced conversation','Conversação avançada')] if english else [('study','Intensive Portuguese','Português intensivo'),('combined','Study and cultural activities','Estudo e atividades culturais')]))
    units=T('Teaching hours','Horas de aula') if english else T('Number of weeks','Número de semanas')
    documents='' if english else f"""<label>{T('Will you need school records?','Vai precisar de documentos escolares?')}<select name="documents">{option([('unsure','Unsure','Não sei'),('yes','Yes','Sim'),('no','No','Não')])}</select></label>"""
    intro=T('Review your request before sending it to the school.','Revise sua solicitação antes de enviá-la à escola.') if key else T('Prepare an email here, then send it from your email app. Nothing is submitted on this page.','Prepare a mensagem aqui e envie pelo seu aplicativo de e-mail. Esta página não envia seus dados.')
    block=f"""
<section id="request-desk" data-key="{key}" data-intent="{PATHS[path]}" hidden>
<h2>{T('Your request','Sua solicitação')}</h2><p>{intro}</p>
<form id="study-request" method="post" autocomplete="on">
<fieldset><legend>{T('Study plans','Planos de estudo')}</legend>
<label>{T('How can we help?','Como podemos ajudar?')}<select name="intent">{intents}</select></label>
<label>{T('Area of study','Área de estudo')}<select name="service">{courses}</select></label>
<label hidden>{units}<input name="units" type="number" min="{1 if english else 12}" max="{100 if english else 50}" step="1"></label>
<output id="estimate"></output>{documents}
<label>{T('Your goals, current level or question','Seus objetivos, nível atual ou dúvida')}<textarea rows="4" name="goal" required minlength="3" maxlength="500" aria-describedby="request-help"></textarea></label>
<small id="request-help">{T('Please leave out personal documents, medical information and payment details.','Não inclua documentos pessoais, informações médicas ou dados de pagamento.')}</small>
</fieldset>
<fieldset id="preferences" hidden><legend>{T('Preferred time','Horário de preferência')}</legend>
<p>{T('Monday to Friday, 07:00–17:00 Brasília time. Staff will check the calendar before confirming.','De segunda a sexta, das 7h às 17h, horário de Brasília. A equipe verificará a agenda antes de confirmar.')}</p>
<label>{T('Preferred date','Data de preferência')}<input type="date" name="day"></label>
<label>{T('Start time in Brasília','Início em Brasília')}<input type="time" name="hour" min="07:00" max="16:59"></label>
<output id="local-time" aria-live="polite"></output>
<label>{T('Alternative times and time zone (optional)','Outros horários e fuso horário (opcional)')}<input name="alternative" maxlength="120"></label>
</fieldset>
<fieldset><legend>{T('Your details','Seus dados')}</legend>
<label>{T('Full name','Nome completo')}<input name="full" autocomplete="name" minlength="2" maxlength="100" required></label>
<label>{T('Email','E-mail')}<input type="email" name="email" autocomplete="email" maxlength="160" required></label>
<label class="check"><input name="privacy" type="checkbox" required><span>{T('I agree to the school using my details to respond to this request.','Concordo com o uso dos meus dados pela escola para responder a esta solicitação.')} <a href="{root}privacy/">{T('Privacy notice','Aviso de privacidade')}</a></span></label>
<label class="check" hidden><input name="accurate" type="checkbox">{T('I confirm that the application details are accurate.','Confirmo que os dados da inscrição estão corretos.')}</label></fieldset>
<div id="verification"></div>
<button type="submit">{T('Review request','Revisar solicitação')}</button>
</form>
<section hidden id="review-request"><h3 tabindex="-1">{T('Check your details','Confira seus dados')}</h3><p class="draft"></p>
<button type="button" id="edit-request">{T('Edit','Editar')}</button>
<button type="button" id="confirm-request"></button>
<p id="manual-send" hidden>{T('Send the message from your email app. If it did not open, copy the text above and email','Envie a mensagem pelo seu aplicativo de e-mail. Se ele não abrir, copie o texto acima e escreva para')} <a href="mailto:ashtra.hq@gmail.com">ashtra.hq@gmail.com</a>.</p></section>
<p id="request-result" role="status"></p></section>"""
    return s.replace('<section class="contact-guide">',block+'<section class="contact-guide">',1).replace('</head>','<script defer src="/requests.js"></script></head>')
