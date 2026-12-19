"""Shared, server-rendered design elements. All review text is escaped at output."""
import json
from html import escape
from pathlib import Path
import shutil

from catalog import PAGES, SERVICES, RATE, WEEK

HERE=Path(__file__).resolve().parent
DESIGN=HERE/'design'
ICONS=json.loads((DESIGN/'icons.json').read_text())
REVIEW_PATH='english/reviews/'


def export_design(out):
    for filename in ('display.woff','body.woff','strong.woff','manrope-OFL.txt','cormorant-garamond-OFL.txt','lucide-LICENSE.txt'):
        shutil.copyfile(DESIGN/filename,out/filename)


def icon(name,size=22):
    return (f'<svg class="icon" aria-hidden="true" focusable="false" width="{size}" height="{size}" '
            'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" '
            f'stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg>')


def directory(destinations,local,T,icons):
    rows=[]
    for name,path in zip(icons,destinations,strict=True):
        p=PAGES[path]
        rows.append(f'<a class="service" href="{local(path)}">{icon(name,26)}<span><strong>{T(p.title)}</strong>'
                    f'<span>{T(p.intro)}</span></span>{icon("ArrowUpRight",19)}</a>')
    return ''.join(rows)


def school_directory(school,local,T):
    if school=='english':
        paths=['english/'+slug+'/' for slug in SERVICES]
        symbols=['Mic','PencilLine','NotebookPen','GraduationCap','BriefcaseBusiness','MessagesSquare']
        label='What would you like to work on?|O que você quer praticar?'
    else:
        paths=['portuguese/learning-path/','study/','brazil/','process/','portuguese/documents/','portuguese/resources/']
        symbols=['Compass','BookOpenCheck','MapPin','CalendarDays','FileCheck2','MessagesSquare']
        label='Plan your studies in Brazil|Planeje seus estudos no Brasil'
    return '<section id="services"><h2>'+T(label)+'</h2><div class="services">'+directory(paths,local,T,symbols)+'</div></section>'


def quick_facts(school,T,link):
    if school=='english':
        entries=[('Clock3','60 minutes|60 minutos'),('Globe','Online worldwide|Online, de qualquer país'),
                 ('Calculator',f'US${RATE} per lesson|US${RATE} por aula')]
        path='english/pricing/'
    else:
        entries=[('BookOpen','Intensive plan|Plano intensivo'),('Clock3',f'{WEEK} hours a week|{WEEK} horas semanais'),
                 ('Calculator',f'US${RATE*WEEK} per week|US${RATE*WEEK} por semana')]
        path='prices/'
    labels=''.join('<li>'+icon(name,20)+T(label)+'</li>' for name,label in entries)
    return '<ul class="facts">'+labels+'<li>'+link(path,'Calculate tuition|Calcular o valor')+icon('ArrowRight',18)+'</li></ul>'


def lesson_example(slug,T):
    samples={
        'ielts-speaking':('Developing a short answer|Como desenvolver uma resposta curta',
            'I like my neighbourhood because it’s quiet.',
            'I live above a bakery. It’s quiet until six, when the first delivery arrives. I only notice it at weekends.',
            'Listen for the contrast. Pause after “six” and stress “weekends”. Now try with a detail from your street.|Perceba o contraste. Faça uma pausa depois de “six” e dê ênfase a “weekends”. Tente de novo com um detalhe da sua rua.'),
        'ielts-writing':('Give a reason the reader can test|Apresente uma justificativa concreta',
            'Libraries should open later because it would be better for people.',
            'Extending opening hours by two hours would give shift workers time to study. A trial on two evenings would help the library judge demand before hiring more staff.',
            'Name who benefits. The second sentence deals with cost without inventing figures. Try the same argument from a librarian’s point of view.|Diga quem se beneficia. A segunda frase considera o custo sem inventar dados. Reescreva o argumento do ponto de vista de quem administra a biblioteca.'),
        'academic-writing':('What does the evidence support?|O que os dados permitem afirmar?',
            'The survey proves that later classes improve performance.',
            'Eight of the ten volunteers preferred a later start. The survey measured preferences, so it cannot establish whether grades would change.',
            'Mark the population, the finding and the limit. Use your own source and citation when adapting this exercise for a dissertation.|Identifique o grupo, o resultado e a limitação. Para aplicar o exercício à sua dissertação, use e cite sua própria fonte.'),
        'university-applications':('Connect an experience to a course|Relacione uma experiência ao curso',
            'I have always been interested in public policy.',
            'When I mapped the trips students made to our library, I noticed a gap in the evening bus service. I want to learn how to assess whether a new route would help.',
            'This fictional applicant has a specific question. Which experience gave you yours? Check the course description before naming a module.|Neste exemplo fictício, a pessoa tem uma pergunta de pesquisa. Que experiência deu origem à sua? Confira a descrição do curso antes de mencionar uma disciplina.'),
        'interview-preparation':('Show your contribution|Mostre a sua contribuição',
            'We sorted out a difficult situation.',
            'Two colleagues had promised different delivery dates. I checked the schedule, called the customer and agreed on one date. I then added a confirmation step to our order form.',
            'What would you do differently now? Answer this follow-up without repeating the story. Change all the details to fit your own experience.|O que você faria diferente hoje? Responda sem repetir a história. Troque os detalhes pelos da sua própria experiência.'),
        'advanced-communication':('Make room for a reply|Abra espaço para a resposta',
            'We need to make a decision now.',
            'If we agree on the budget today, we can give the team until Friday to choose a supplier. Would that leave enough time?',
            'Say it again with the emphasis on “budget”, then on “today”. Which version would you use if cost were the issue?|Repita dando ênfase a “budget” e depois a “today”. Qual versão você usaria se o problema fosse o custo?')
    }
    heading,before,after,note=samples[slug]
    return (f'<section class="example"><p class="eyebrow">{T("Lesson example|Exemplo de aula")}</p><h2>{T(heading)}</h2>'
            f'<p lang="en">{escape(before)}</p><details><summary>{T("Compare a revision|Compare com a versão revisada")}</summary>'
            f'<blockquote lang="en">{escape(after)}</blockquote><p>{T(note)}</p></details></section>')
