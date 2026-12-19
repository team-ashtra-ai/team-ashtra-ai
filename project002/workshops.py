"""Page-specific controls. No storage of answers or submission data."""
from practice import activities
import json
from html import escape
from inventory228 import HERE
from urllib.parse import quote

MJ='https://www.gov.br/mj/pt-br/assuntos/seus-direitos/migracoes/naturalizacao/o-que-e-naturalizacao/naturalizacao-ordinaria/ter-capacidade-de-se-comunicar-em-lingua-portuguesa'
PF='https://www.gov.br/pf/pt-br/assuntos/carta-de-servicos/migracao/obter-autorizacao-de-residencia'
INEP='https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/celpe-bras'
ETS='https://www.ets.org/toefl/test-takers/ibt/about/content.html?version=after-jan-2026'
IELTS='https://ielts.org/take-a-test/test-types'
CAM='https://www.cambridgeenglish.org/exams-and-tests/'
reviews=json.loads((HERE/'english-reviews.json').read_text())
SEMINARS={}
for line in (HERE/'seminars.txt').read_text().splitlines():
    number,en,pt,first,one,second,two=line.split('|')
    SEMINARS[int(number)]=((en,first,second),(pt,one,two))

def widgets(i,L,a,url,pt):
    output=activities(i,L,pt)
    if i in SEMINARS:
        heading,first,second=map(escape,SEMINARS[i][int(pt)])
        output+=f'<section class="study-note"><div><h2>{heading}</h2></div><div><p>{first}</p><p>{second}</p></div></section>'
    destinations={
      3:[2],5:[25],6:[8],8:[135],9:['/english/contact/','/portuguese/contact/'],
      11:[39,72,135],13:[36],28:[32],32:['/english/contact/','/portuguese/contact/'],
      33:['/english/contact/?intent=lesson'],34:[134],35:[123],38:['/portuguese/contact/?intent=quote'],
      41:['/english/contact/?intent=application','/apply/'],44:[77],50:[135],
      62:['/english/contact/?intent=lesson'],63:[14,64,77,79],64:['/english/contact/?intent=lesson'],
      79:[81],84:['/portuguese/contact/?intent=lesson'],98:[122],99:[153],113:[115],124:[140],
      114:[48,43,47],123:['/english/contact/?intent=application'],126:[141],142:[163],143:[145,146],151:[216]}
    if i in destinations:
        def action(v):
            if not isinstance(v,str) or '?' not in v:
                return a(v)
            if 'application' in v:
                label=L('Apply for English lessons','Candidatar-se às aulas de inglês')
            elif 'quote' in v:
                label=L('Request a Portuguese plan','Solicitar plano de português')
            else:
                label=L('Request a lesson','Solicitar aula')
            return a(v,label)
        output+='<div class="tool-links">'+''.join(action(v) for v in destinations[i])+'</div>'
    def lab(title,content,key=''):
        return f'<section class="lab" data-task="{key}"><h2>{title}</h2>{content}</section>'
    if i in [1,19,21,33,62]:
        r=next(r for r in reviews if r['id']=={1:'ash-160',19:'ash-038',21:'ash-038',33:'ash-018',62:'ash-038'}[i])
        output+=lab(L('In a student’s words','Nas palavras de quem estudou'),'<blockquote lang="en">'+escape(r['text'])+'</blockquote><p>'+escape(r['name'])+' · '+a(20)+'</p>')
    if i in (12,131):
        output+=lab(L('Estimate tuition','Estime o valor'),'<label>'+L('Teaching hours','Horas de aula')+'<input type="number" min="1" max="750" step="1" value="4"></label><output aria-live="polite"></output>'+a('/english/pricing/')+' · '+a('/prices/'),'price')
    if i in (1,24):
        output+=lab(L('Practical questions','Dúvidas práticas'),f"""<details><summary>{L('What does an hour cost?','Quanto custa uma hora?')}</summary><p>US$25 · {a(12)}</p></details>
<details><summary>{L('Can I choose a time?','Posso escolher um horário?')}</summary><p>{L('Suggest two weekday times. The school confirms each appointment in writing.','Sugira dois horários em dias úteis. A escola confirma por escrito.')} {a(130)}</p></details>""")
    if i==103:
        output+=lab(L('Using the collection','Como usar o acervo'),'<p>'+L('The activities and readings are free to use without an account. In a graded notebook choose a level from A1 to C1. A reading in English opens a related Portuguese task when you switch languages.','As atividades e leituras são gratuitas e dispensam cadastro. Nos cadernos por nível, escolha de A1 a C1. Ao mudar de idioma, cada leitura em inglês abre uma atividade relacionada em português.')+'</p>')
    if i==24:output+='<div class="filters"><label>'+L('Filter questions','Filtrar perguntas')+'<input id="questions-filter" type="search"></label><label>'+L('Subject','Assunto')+'<select id="questions-topic"><option value="">'+L('All','Todos')+'</option><option value="study">'+L('Study plans','Plano de estudo')+'</option><option value="fees">'+L('Costs','Custos')+'</option><option value="records">'+L('Documents','Documentos')+'</option></select></label><output aria-live="polite"></output></div>'
    if i in [127,137]:
        steps=[('Check course and dates','Conferir curso e datas'),('Confirm required records','Confirmar documentos exigidos'),('Review agreement and payment terms','Revisar contrato e pagamento'),('Receive written confirmation','Receber confirmação escrita')] if i==127 else [('Open Campus','Abrir o Campus'),('Check the session time','Conferir o horário'),('Test the microphone','Testar o microfone'),('Find the first assignment','Localizar a primeira atividade')]
        output+=lab(L('My checklist','Minha lista'),''.join('<label><input type="checkbox">'+L(*x)+'</label>' for x in steps)+'<progress max="4" value="0" aria-label="'+L('Progress','Progresso')+'"></progress><output aria-live="polite"></output>','checklist')
    if i in (115,168,169):
        pool=[
        ('I have been here ___ May.',['since','for','during'],0,'May marks the start. Use “for” with a length of time.','Maio indica o início. Use “for” com uma duração.'),
        ('Could you tell me ___?',['when does it close','when it closes','when closes it'],1,'An indirect question keeps statement order.','A pergunta indireta mantém a ordem afirmativa.'),
        ('The meeting was put off until Friday. What happened?',['It ended.','It moved earlier.','It was postponed.'],2,'Put off means move to a later time.','Put off significa adiar.'),
        ('The trip went ahead ___ the rain.',['although','despite','even'],1,'Despite can take a noun phrase directly.','Apesar de introduzir uma ideia de contraste, despite aceita um substantivo diretamente.'),
        ('She rarely drives. Which paraphrase fits?',['She never drives.','She usually drives.','She seldom drives.'],2,'Rarely and seldom indicate low frequency.','Rarely e seldom indicam baixa frequência.'),
        ('Had I known, I ___ earlier.',['would have left','will leave','leave'],0,'The speaker imagines a different past.','A pessoa imagina um passado diferente.'),
        ('The café opens at nine except on Sundays. Does it open at nine on Sunday?',['Yes','No','Only in summer'],1,'Except removes Sunday from the rule.','Except exclui o domingo da regra.'),
        ('Some orders were late. Were all of them late?',['We cannot tell.','Definitely yes.','Definitely no.'],0,'The sentence does not report the status of every order.','A frase não especifica a situação de cada pedido.'),
        ('The event was brought forward from June to May. When is it now?',['July','June','May'],2,'Brought forward means moved earlier.','Brought forward indica antecipação.')]
        start={115:0,168:3,169:6}[i]
        fields=''
        for j,(question,answers,correct,en,br) in enumerate(pool[start:start+3]):
            fields+=f'<fieldset data-answer="{correct}"><legend lang="en">{question}</legend>'+''.join(f'<label lang="en"><input type="radio" name="item{j}" value="{k}">{x}</label>' for k,x in enumerate(answers))+f'<p hidden><b>{answers[correct]}</b> · {L(en,br)}</p></fieldset>'
        output+=lab(L('Check your answers','Confira as respostas'),fields+'<button>'+L('Check','Corrigir')+'</button><output role="status"></output><div hidden class="advice">'+a(54)+' · '+a(76)+'</div>','quiz')
    if i in (162,165,70,53):
        sentence={162:'Vest. Best. My best vest.',165:'The bus at eight fifteen has been cancelled. Please take the eight fifty bus instead.',70:'Book room thirteen for the lecture. Sorry, make that thirty. Thirteen is taken.',53:'I ordered two coffees. I ordered two teas.'}[i]
        output+=lab(L('Listen and repeat','Ouça e repita'),'<button>'+L('Play example','Ouvir exemplo')+'</button><details><summary>'+L('Transcript','Transcrição')+'</summary><p lang="en">'+sentence+'</p></details><output role="status"></output>','audio')
    if i in (106,143,167):
        filename=('handbook' if i==143 else 'worksheet')+L('-en','-pt')+'.txt'
        output+=f'<a class="button" download href="/media/{filename}">{L("Download","Baixar")} · TXT · {len(download(i,pt).encode())} bytes · 19/12/2026</a>'
    if i in (128,129,130,134):
        output+=lab(L('Propose a date','Sugerir uma data'),'<label>'+L('Weekday in Brasília','Dia útil em Brasília')+'<input type="date"></label><label>'+L('Start time','Início')+'<select>'+''.join(f'<option>{h:02}:00</option>' for h in range(7,17))+'</select></label><output role="status"></output>','date')
    if i in (25,128,129,130,134,136,175,176,141,172,173,174):
        intent='quote' if i==176 else 'lesson' if i in (128,129,130,134,136) else 'support' if i in (141,172,173,174) else 'contact'
        if i!=174:output+='<div class="tool-links">'+''.join(a('/'+school+'/contact/?intent='+intent,label,' class="planner"') for school,label in [('english',L('English enquiry','Consulta de inglês')),('portuguese',L('Portuguese enquiry','Consulta de português'))])+'</div>'
    if i==24:output+='<div class="tool-links">'+a('/english/faq/')+a(171)+a(141)+'</div>'
    if i in (213,223):
        output+=lab(L('Reading language','Idioma de leitura'),'<button data-save="en">English</button> <button data-save="pt-BR">Português</button> <button data-save="">'+L('Forget','Esquecer')+'</button><output role="status"></output><a href="/sitemap/">Site Atlas</a> · <a href="/pt-br/sitemap/">Atlas do site</a>','language')
    if i in (88,89,90,96,98,99,112,119,74,75) or i and 64<=i<=73:
        links={'IELTS':IELTS,'Inep · Celpe-Bras':INEP,'ETS · TOEFL':ETS,'Cambridge English':CAM} if i in (112,119) else {'Ministério da Justiça':MJ,'Inep · Celpe-Bras':INEP} if i==90 else {'Polícia Federal':PF} if i in (88,89) else {'Inep · Celpe-Bras':INEP} if i>=96 else {'ETS · TOEFL':ETS} if i==75 else {'Cambridge English':CAM} if i==74 else {'IELTS':IELTS}
        output+='<div class="tool-links">'+L('Official sources','Fontes oficiais')+' '+''.join(f'<a href="{u}">{n}</a>' for n,u in links.items())+'</div>'
    if i and (141<=i<=158 or i in [126,128,129,138,172,174,177,179,217]):
        view='tasks' if i in (149,150,146) else 'records' if i in (145,147,154,155,156,177) else 'schedule' if i in (128,129,157,158) else 'help'
        output+=f'<p><a class="button" href="/campus/?{L("","lang=pt&amp;")}view={view}">'+L('Open Campus','Abrir Campus')+'</a></p>'
    related={1:[36,33,123],2:[3,4,5,6,9],4:[7,8],12:[176,177],19:[67,68],25:[141,135],28:[29,30,32],36:[62,84],62:[63,64,76,78,83],64:[65,66,67,68,69,70,71,72,73],84:[85,86,88,90,96,99],100:[102,105],103:[159,160,161,162,163,164,165,166,168],112:[64,74,75,96],123:[124,125,126,127,139,140],141:[143,149,152,153,157,158],153:[138,154,155,156],171:[172,173,174],212:[213],221:[222,223]}
    if i in related:output+='<div class="tool-links">'+''.join(a(k) for k in related[i])+'</div>'
    if i==1:
        output+=lab(L('Teaching experience','Experiência docente'),'<p>'+L('Ashlyn Merrigan began teaching in Dublin in 2012. She holds the Cambridge English CELTA and teaches adults online from Brazil.','Ashlyn Merrigan começou a ensinar em Dublin em 2012. Tem o CELTA da Cambridge English e dá aulas online para adultos a partir do Brasil.')+'</p>'+a(14))
    if i==212:
        output+=lab(L('Optional language preference','Preferência opcional de idioma'),'<p>'+L('If you save a language, this browser keeps it in local storage until you clear it. Campus keeps an active session in memory and clears it when you leave.','Ao salvar um idioma, o navegador guarda sua escolha no armazenamento local até você apagá-la. O Campus mantém a sessão em memória e a encerra ao sair da página.')+'</p>')
    if i==210:
        output+=lab(L('Using Campus','Uso do Campus'),'<p>'+L('The school uses Supabase for sign-in and access to assigned study records, including coursework, attendance and support messages. Cloudflare serves the website. Contact the school about access, corrections, retention and processing locations before sharing sensitive information.','A escola usa Supabase para autenticação e acesso aos registros vinculados à conta, incluindo tarefas, frequência e mensagens de suporte. A Cloudflare distribui o site. Consulte a escola sobre acesso, correção, retenção e locais de tratamento antes de compartilhar dados sensíveis.')+'</p>'+a(217))
    if i==211:output+='<p>'+L('Information edition · 19 December 2026. Check the effective date in your signed agreement.','Edição informativa · 19 de dezembro de 2026. Confira a vigência no contrato assinado.')+'</p>'
    if i==216:output+='<p>'+L('We have not established full WCAG 2.2 AA conformance. Please tell us the page, device and action that caused difficulty.','A conformidade integral com as WCAG 2.2 AA ainda não foi estabelecida. Informe página, aparelho e ação que causou dificuldade.')+'</p>'
    return output

def download(i,pt):
    if i==143:
        return ('ASH-TRA · Manual do aluno · 19/12/2026\nConfira o horário antes de entrar. Avise a escola sobre faltas. Entregue seu próprio trabalho em Atividades no Campus. Peça autorização antes de gravar. Consulte o contrato sobre prazos e valores.\nhttps://ash-tra.com/pt-br/students/handbook/' if pt else 'ASH-TRA · Student handbook · 19/12/2026\nCheck your schedule before joining. Report absences promptly. Submit your own work through Campus Coursework. Ask before recording a class. Check your agreement for notice periods and charges.\nhttps://ash-tra.com/students/handbook/')+'\nashtra.hq@gmail.com\n'
    return 'ASH-TRA · 19/12/2026\n\n'+('\n\n'.join(['Título e data','Minha previsão','Duas frases que sustentam a ideia principal','Uma palavra nova em outra frase','Meu resumo sem consultar o texto','Segunda tentativa após uma semana'] if pt else ['Title and date','My prediction','Two lines supporting the main idea','One new word in a different sentence','My summary with the text closed','A second attempt one week later']))+'\n'
