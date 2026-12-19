"""Art direction for the school signatures and paired editorial exercises."""
from html import escape

# Location, bilingual title, editorial observation, exercise, teacher's example.
NOTES={
'english/ielts-speaking/':('lake','Glendalough · Wicklow',
 'Give the listener a place to stand|Situe quem está ouvindo',
 'Start with the near hillside. Follow the slope towards the lake and finish where the valley narrows. The order helps the listener picture a place they cannot see.|Comece pela encosta mais próxima. Siga a inclinação até o lago e termine onde o vale se estreita. Essa sequência ajuda quem ouve a imaginar o lugar.',
 'Describe the view in three sentences without saying “beautiful”.|Descreva a vista em três frases sem usar “beautiful”.',
 'The hills fall away on either side. Below me, a narrow lake follows the valley floor. At the far end, the water almost disappears into the trees.'),
'english/ielts-writing/':('longroom','Long Room · Dublin',
 'Observation or inference?|Observação ou interpretação?',
 'A photograph shows the arrangement of the shelves. It cannot tell us which books readers consult most often. Look for the same distinction when interpreting a graph.|A foto mostra a disposição das estantes. Ela não revela quais livros são mais consultados. Faça essa mesma distinção ao interpretar um gráfico.',
 'Write a comparison that you can support with visible evidence.|Escreva uma comparação que a imagem permita comprovar.',
 'The shelving runs along both sides of the room, while the central aisle remains largely open.'),
'english/interview-preparation/':('longroom','Long Room · Dublin',
 'A useful answer has a sequence|Uma resposta com começo, meio e fim',
 'Imagine a visitor asks for a book and the catalogue gives two different locations. Think through what you would do before answering.|Imagine que alguém procure um livro e o catálogo indique dois lugares diferentes. Pense no que faria antes de responder.',
 'Explain how you would handle the uncertainty in two sentences.|Explique em duas frases como lidaria com a dúvida.',
 'I’d check the edition and shelf mark with the reader first. If the entries still conflicted, I’d ask a colleague to check the second location while I checked the first.'),
'brazil/':('paraty','Paraty · Rio de Janeiro',
 'Which way to the square?|Como chegar à praça?',
 'A visitor may know the street name and still miss the turn. In Portuguese, a landmark often makes a direction easier to follow.|Mesmo sabendo o nome da rua, é fácil passar da esquina. Uma referência visual pode ajudar mais do que o endereço.',
 'Give directions using the colourful windows as a landmark.|Use as janelas coloridas como ponto de referência.',
 'Siga em frente até a casa das janelas verdes. Vire à direita na esquina.'),
'portuguese/resources/':('gabinete','Real Gabinete Português de Leitura · Rio de Janeiro',
 'A question at the library|Uma pergunta na biblioteca',
 '“Consultar” can mean reading an item on site. “Levar emprestado” makes it clear that you want to take it home. Ask about the rules before assuming either is possible.|Consultar uma obra pode significar lê-la no local. Levar emprestado indica que você quer sair com o livro. Vale perguntar quais são as regras.',
 'Ask whether the book can leave the reading room.|Pergunte se o livro pode sair da sala de leitura.',
 'Posso levar este livro emprestado ou só posso consultá-lo aqui?'),
'mission/':('lake','Glendalough · Wicklow',
 'One view, two ways of looking|Uma paisagem, dois olhares',
 'A walker looks for the next bend. A painter notices the change in light. The words you need depend on what you came to do. That is where our lessons begin.|Quem caminha procura a próxima curva. Quem pinta repara na mudança da luz. As palavras de que você precisa dependem do que veio fazer. É daí que partem nossas aulas.',
 'Tell a walking companion what to look for beyond the bend.|Diga a quem caminha com você o que procurar depois da curva.',
 'Just around the bend, you’ll see the lake on your right.')}
def polish(s,brand,path,T,scene,sources,features):
    label={'english':T('English School','Escola de Inglês'),'portuguese':T('Portuguese School','Escola de Português'),'parent':T('Languages','Idiomas')}[brand]
    lockup=f'<span class="signature">ASH<span>-</span>TRA<small>{label}</small></span>'
    s=s.replace('<span>ASH-TRA</span></a>',lockup+'</a>',1)
    if path not in NOTES:return s
    photo,place,*copy=NOTES[path]
    title,body,question,answer=[escape(T(*x.split('|'))) if '|' in x else escape(x) for x in copy]
    sources[photo]=features[photo]
    visual=scene(photo,True).replace('/media/edition/','/media/features/')
    lang='pt-BR' if path in ('brazil/','portuguese/resources/') else 'en'
    feature=f"""<section class="field-study"><figure>{visual}<figcaption>{place} · © {features[photo][1]}</figcaption></figure>
<div><p class="eyebrow">{T("A closer look","Um olhar mais atento")}</p>
<h2>{title}</h2><p>{body}</p><p><strong>{question}</strong></p>
<details><summary>{T("Compare your answer","Compare sua resposta")}</summary>
<p lang="{lang}">{answer}</p></details></div></section>"""
    return s.replace('<div class="layout">',feature+'<div class="layout">',1)
