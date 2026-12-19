"""Bilingual practice bank. Levels describe the exercise, never a learner's result."""
from html import escape
from inventory228 import HERE
BANK=[]
for row in (HERE/'practice.txt').read_text().splitlines():
    skill,stage,language,en,br,question,options,correct,solution,answer=row.split('|')
    options=options.split('~')
    assert 0<=int(correct)<len(options)==3
    BANK.append((int(skill),stage,language,(en,br),question,options,int(correct),(solution,answer)))
def activities(i,L,pt):
    if i not in (160,161,165,166,168):return ''
    skillnames={160:L('Grammar','Gramática'),161:L('Vocabulary','Vocabulário'),165:L('Listening','Escuta'),166:L('Reading','Leitura')}
    def selector(key,title,options):
        return f'<label>{title}<select data-key="{key}"><option value="">{L("All","Todos")}</option>'+''.join(f'<option value="{v}">{label}</option>' for v,label in options.items())+'</select></label>'
    controls=selector('skill',L('Skill','Habilidade'),skillnames) if i==168 else ''
    controls+=selector('stage',L('Practice level','Nível da atividade'),{v:v for v in ['A1','A2','B1','B2','C1']})
    controls+=selector('target',L('Language','Idioma'),{'en':'English','pt-BR':'Português'})
    controls+='<label>'+L('Topic','Tema')+'<input type="search"></label><button type="button">'+L('Clear','Limpar')+'</button>'
    markup=''
    for k,(skill,stage,language,topic,question,choices,correct,solution) in enumerate(BANK):
        if i!=168 and i!=skill:continue
        prompt=f'<p lang="{language}">{escape(question)}</p>'
        if skill==165:
            prompt='<div data-task="audio"><button type="button">'+L('Play','Ouvir')+'</button><details><summary>'+L('Transcript','Transcrição')+'</summary>'+prompt+'</details><output role="status"></output></div>'
        choices_html=''.join(f'<label lang="{language}"><input type="radio" name="practice-{k}" value="{j}">{escape(word)}</label>' for j,word in enumerate(choices))
        markup+=f"""<article data-stage="{stage}" data-target="{language}" data-skill="{skill}" data-correct="{correct}">
<small>{skillnames[skill]} · {stage} · {language}</small><h3>{escape(topic[int(pt)])}</h3>{prompt}
<fieldset><legend>{L('Choose an answer','Escolha uma resposta')}</legend>{choices_html}</fieldset>
<p role="status"></p><div class="solution" hidden><strong lang="{language}">{escape(choices[correct])}</strong><p>{escape(solution[int(pt)])}</p></div></article>"""
    return f"""<section class="practice"><h2>{L('Practice notebook','Caderno de atividades')}</h2>
<p>{L('The levels describe the tasks. Answers stay on this page. For listening, play the example or open the transcript.','Os níveis descrevem as tarefas. Suas respostas ficam nesta página. Para escuta, ouça o exemplo ou abra a transcrição.')}</p>
<div class="filters" hidden>{controls}</div><output aria-live="polite"></output><div class="exercises">{markup}</div></section>"""
