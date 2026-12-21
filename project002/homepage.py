"""Render the parent institution homepage as an editorial gateway to both schools."""
from pathlib import Path
from lxml import html, etree

CONTENT={
'en':[
('ASH-TRA','Education. Culture. Discovery.','An independent education organisation with roots in Ireland and Brazil, home to two online language schools for adults.','Our schools'),
('Our schools','Two schools. One parent organisation.','Choose a school to explore its teaching, courses and ways to begin.',''),
('English Language School','Private online English lessons for adults, including professional and academic English and IELTS preparation.','/english/','Visit the English School'),
('Portuguese Language School','Private online Brazilian Portuguese lessons for adults, including language for everyday life in Brazil and CELPE-Bras preparation.','/portuguese/','Visit the Portuguese School'),
('About ASH-TRA','ASH-TRA is an independent education organisation bringing together two online language schools. Our work connects education, language and culture across Ireland and Brazil. Each school has its own language, curriculum and teaching identity; both are built around private tuition.','/about/','About the organisation'),
('Ashlyn','Founder & English Language Educator','Originally from Ireland, Ashlyn began teaching English in 2012 and later worked in student administration with international students. Brazil is home now, too. She leads ASH-TRA and teaches English online.','/school/teachers/ashlyn/','Meet Ashlyn'),
('Why we teach privately','In a classroom of fifteen students, fifteen people share an hour. In a private lesson, that hour belongs to one person. A teacher can stay with a difficult paragraph, return to a conversation from yesterday, or change direction when a useful question comes up. Deciding when to listen and when to correct is part of teaching.','/school/methodology/','Our educational philosophy'),
('/reviews/',),
('Letters from Brazil','A journal of language and everyday life. Read stories and observations about living, learning and communicating in Brazil.','/blog/','Visit the journal'),
('Get in touch','If you are interested in studying with us, write and tell us a little about your plans. If you have chosen a language, contact the relevant school directly.','/contact/','Contact ASH-TRA')],
'pt':[
('ASH-TRA','Educação. Cultura. Descoberta.','Uma organização independente de educação, com raízes na Irlanda e no Brasil e duas escolas de idiomas on-line para adultos.','Nossas escolas'),
('Nossas escolas','Duas escolas. Uma organização.','Escolha uma escola para conhecer o ensino, os cursos e como começar.',''),
('Escola de inglês','Aulas particulares de inglês on-line para adultos, com inglês acadêmico e profissional e preparação para o IELTS.','/pt-br/english/','Conheça a escola de inglês'),
('Escola de português','Aulas particulares de português brasileiro on-line para adultos, para o cotidiano no Brasil e preparação para o CELPE-Bras.','/pt-br/portuguese/','Conheça a escola de português'),
('Sobre a ASH-TRA','A ASH-TRA é uma organização independente de educação que reúne duas escolas de idiomas on-line. Nosso trabalho conecta educação, idioma e cultura entre a Irlanda e o Brasil. Cada escola tem seu idioma, currículo e identidade de ensino; as duas se dedicam às aulas particulares.','/pt-br/about/','Sobre a organização'),
('Ashlyn','Fundadora e professora de inglês','Nascida na Irlanda, Ashlyn começou a ensinar inglês em 2012 e depois trabalhou na administração estudantil com alunos internacionais. Hoje, o Brasil também é sua casa; ela dirige a ASH-TRA e dá aulas de inglês on-line.','/pt-br/school/teachers/ashlyn/','Conheça Ashlyn'),
('Por que ensinamos individualmente','Em uma turma de quinze alunos, quinze pessoas dividem uma hora. Em uma aula particular, aquela hora pertence a uma pessoa. O professor pode acompanhar um parágrafo difícil, retomar uma conversa de ontem ou mudar o rumo quando surge uma pergunta útil. Saber quando ouvir e quando corrigir também faz parte do ensino.','/pt-br/school/methodology/','Nossa filosofia educacional'),
('/pt-br/reviews/',),
('Cartas do Brasil','Um diário de idioma e cotidiano. Leia histórias e observações sobre viver, aprender e se comunicar no Brasil.','/pt-br/blog/','Visite o diário'),
('Fale com a gente','Se tem interesse em estudar conosco, escreva um pouco sobre seus planos. Se já escolheu o idioma, fale diretamente com a escola correspondente.','/pt-br/contact/','Fale com a ASH-TRA')]
}

INTERVIEW={
'en':[
('What brought you to Brazil?','I suppose I\'ve always been curious about the world beyond Ireland. Working with international students introduced me to so many different cultures, and Brazil eventually became a very important part of my own story. What began as an international experience became a life here. I still feel very connected to Ireland, but Brazil is home now, too.'),
('What surprised you about learning another language as an adult?','How frustrating it can be when you can\'t express your personality properly. I\'m quite talkative in English, so suddenly finding myself unable to explain something, make a joke or contribute naturally to a conversation was a strange experience. It gave me a much better understanding of what my students go through. There\'s a lot of courage involved in speaking another language, particularly when you\'re an adult and you\'re accustomed to being independent.'),
('What did working with international students teach you?','That there\'s always much more going on in someone\'s life than what you see in the classroom. I met people who had left established careers, families and comfortable lives behind to pursue something new. They weren\'t simply learning English; they were trying to build lives in unfamiliar places. Working with them taught me to listen, to be adaptable and to take an interest in the person sitting in front of me.'),
('Why did you establish ASH-TRA?','I wanted to create something of my own that brought together the things I\'ve always loved: education, languages, culture and discovering how other people experience the world. I also wanted the freedom to teach in a way that felt right to me, without having to rush through material simply because a syllabus said it was time to move on. ASH-TRA has grown out of my experiences in Ireland and Brazil, both as a teacher and as someone who has had to find her own way in another language.'),
('What do you wish people understood about language teachers?','Probably how much thought goes into a good lesson. Teaching isn\'t simply explaining grammar or correcting someone\'s mistakes. It\'s about understanding how someone thinks, recognising where they\'re struggling and finding a way to explain something that makes sense to them. Sometimes we\'ll spend half a lesson exploring one small detail because it\'s genuinely useful to them. Every student is different, and that\'s what keeps teaching interesting for me, even after all these years. I still learn something from the people I teach.')],
'pt':[
('O que trouxe você ao Brasil?','Acho que sempre tive curiosidade sobre o mundo além da Irlanda. O trabalho com estudantes internacionais me apresentou a tantas culturas diferentes, e o Brasil acabou se tornando uma parte muito importante da minha própria história. O que começou como uma experiência internacional se transformou em uma vida aqui. Ainda me sinto muito ligada à Irlanda, mas o Brasil também é minha casa agora.'),
('O que surpreendeu você ao aprender outro idioma na vida adulta?','Como pode ser frustrante não conseguir expressar a própria personalidade. Sou bastante falante em inglês e, de repente, não conseguir explicar algo, fazer uma piada ou participar naturalmente de uma conversa foi uma experiência estranha. Isso me deu uma compreensão muito melhor do que meus alunos vivem. Há muita coragem envolvida em falar outro idioma, especialmente na vida adulta, quando já se está acostumado a ser independente.'),
('O que trabalhar com estudantes internacionais ensinou a você?','Que sempre há muito mais acontecendo na vida de uma pessoa do que aquilo que vemos na sala de aula. Conheci pessoas que deixaram carreiras consolidadas, famílias e vidas confortáveis para trás em busca de algo novo. Elas não estavam simplesmente aprendendo inglês; estavam tentando construir uma vida em lugares desconhecidos. Trabalhar com elas me ensinou a ouvir, a me adaptar e a me interessar pela pessoa que está diante de mim.'),
('Por que você fundou a ASH-TRA?','Eu queria criar algo meu que reunisse as coisas de que sempre gostei: educação, idiomas, cultura e descobrir como outras pessoas vivenciam o mundo. Também queria ter liberdade para ensinar de um jeito que fizesse sentido para mim, sem precisar correr pelo conteúdo só porque o programa dizia que era hora de seguir adiante. A ASH-TRA nasceu das minhas experiências na Irlanda e no Brasil, tanto como professora quanto como alguém que precisou encontrar seu próprio caminho em outro idioma.'),
('O que você gostaria que as pessoas entendessem sobre professores de idiomas?','Talvez o quanto se pensa para preparar uma boa aula. Ensinar não é simplesmente explicar gramática ou corrigir os erros de alguém. É entender como uma pessoa pensa, perceber onde ela está tendo dificuldade e encontrar uma forma de explicar algo que faça sentido para ela. Às vezes, passamos metade de uma aula explorando um pequeno detalhe porque isso realmente é útil para aquela pessoa. Cada aluno é diferente, e é isso que continua tornando o ensino interessante para mim, mesmo depois de tantos anos. Ainda aprendo algo com as pessoas que ensino.')]
}

def render(root):
    root=Path(root)
    for path,lang in [('index.html','en'),('pt-br/index.html','pt')]:
        file=root/path; doc=html.parse(str(file)); main=doc.xpath('//main')[0]
        main.set('data-layout','parent-home')
        for child in list(main):main.remove(child)
        c=CONTENT[lang]; pt=lang=='pt'
        cover,schools_intro,english_card,portuguese_card,org_info,founder_info,essay_info,review_info,journal_info,contact_info=c
        lead=html.Element('section',{'class':'home-cover hero'})
        etree.SubElement(lead,'img',{'class':'plate','src':'/media/features/longroom.webp','alt':'','width':'1520','height':'1148','srcset':'/media/features/longroom-m.webp 720w, /media/features/longroom.webp 1520w','sizes':'100vw','fetchpriority':'high','decoding':'async','aria-hidden':'true'})
        box=etree.SubElement(lead,'div',{'class':'home-cover-copy'})
        etree.SubElement(box,'h1').text=cover[0]; etree.SubElement(box,'p',{'class':'home-slogan'}).text=cover[1]; etree.SubElement(box,'p').text=cover[2]
        a=etree.SubElement(box,'a',href='#home-schools',**{'class':'home-text-link'});a.text=cover[3]+' ↓';main.append(lead)
        credit=etree.SubElement(lead,'p',**{'class':'home-photo-credit'})
        credit.text='Photograph: '
        a=etree.SubElement(credit,'a',href='https://commons.wikimedia.org/wiki/File:Long_Room_Interior,_Trinity_College_Dublin,_Ireland_-_Diliff.jpg',rel='noopener',target='_blank');a.text='Diliff';a.tail=' · '
        a=etree.SubElement(credit,'a',href='https://creativecommons.org/licenses/by-sa/4.0/',rel='license noopener',target='_blank');a.text='CC BY-SA 4.0'
        schools=etree.SubElement(main,'section',id='home-schools',**{'class':'home-schools'})
        etree.SubElement(schools,'h2').text=schools_intro[1];etree.SubElement(schools,'p').text=schools_intro[2]
        pair=etree.SubElement(schools,'div',**{'class':'home-school-pair'})
        school_cards=(
            ((english_card[0],english_card[1],english_card[2],english_card[3],'/assets/brand/logos/english-stacked-reverse.svg'),('Michael Candelori','https://commons.wikimedia.org/wiki/File:Cliffs_of_Moher_seen_from_water.jpg','https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')),
            ((portuguese_card[0],portuguese_card[1],portuguese_card[2],portuguese_card[3],'/assets/brand/logos/portuguese-stacked-reverse.svg'),('Silvio Serrano','https://commons.wikimedia.org/wiki/File:Montanhas_da_Serra_da_mantiqueira.jpg','https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')))
        for (title,copy,url,label,logo),(creator,source,license_url,license_name) in school_cards:
            feature=etree.SubElement(pair,'div',**{'class':'home-school-feature'})
            card=etree.SubElement(feature,'a',href=url,**{'class':'home-school'})
            etree.SubElement(card,'img',src=logo,alt='',width='250',height='185',loading='lazy',decoding='async',**{'aria-hidden':'true'})
            etree.SubElement(card,'h3').text=title;etree.SubElement(card,'p').text=copy;etree.SubElement(card,'span').text=label+' →'
            caption=etree.SubElement(feature,'p',**{'class':'home-school-credit'})
            caption.text=('Foto de ' if pt else 'Photograph by ')
            a=etree.SubElement(caption,'a',href=source,rel='noopener',target='_blank');a.text=creator;a.tail=' · '
            a=etree.SubElement(caption,'a',href=license_url,rel='license noopener',target='_blank');a.text=license_name
        org=etree.SubElement(main,'section',**{'class':'home-organisation'})
        etree.SubElement(org,'h2').text=org_info[0];etree.SubElement(org,'p').text=org_info[1]
        a=etree.SubElement(org,'a',href=org_info[2],**{'class':'home-text-link'});a.text=org_info[3]+' →'
        figure=etree.SubElement(org,'figure',**{'class':'home-organisation-photo'})
        etree.SubElement(figure,'img',src='/media/features/gabinete.webp',srcset='/media/features/gabinete-m.webp 720w, /media/features/gabinete.webp 1520w',sizes='(max-width: 700px) 88vw, (max-width: 860px) 42vw, 25vw',alt=('Fachada de uma biblioteca histórica no Brasil' if pt else 'Facade of a historic library in Brazil'),width='1520',height='1015',loading='lazy',decoding='async')
        caption=etree.SubElement(figure,'figcaption')
        caption.text=('Biblioteca no Brasil · foto de ' if pt else 'A library in Brazil · photograph by ')
        a=etree.SubElement(caption,'a',href='https://commons.wikimedia.org/wiki/File:Real_Gabinete_Portugu%C3%AAs_de_Leitura_07.jpg',rel='noopener',target='_blank');a.text='Donatas Dabravolskas';a.tail=' · '
        a=etree.SubElement(caption,'a',href='https://creativecommons.org/licenses/by-sa/4.0/',rel='license noopener',target='_blank');a.text='CC BY-SA 4.0'
        founder=etree.SubElement(main,'section',id='home-founder',**{'class':'home-founder'})
        etree.SubElement(founder,'img',src='/media/features/ashlyn-about.webp',srcset='/media/features/ashlyn-about-m.webp 480w, /media/features/ashlyn-about.webp 960w',sizes='(max-width: 700px) 88vw, 40vw',alt=('Ashlyn, fundadora da ASH-TRA' if pt else 'Ashlyn, founder of ASH-TRA'),loading='lazy',decoding='async',width='960',height='1200')
        bio=etree.SubElement(founder,'div',**{'class':'home-founder-copy'})
        etree.SubElement(bio,'h2').text=founder_info[0];etree.SubElement(bio,'p',**{'class':'home-role'}).text=founder_info[1];etree.SubElement(bio,'p').text=founder_info[2]
        interview=etree.SubElement(bio,'div',**{'class':'home-interview'})
        etree.SubElement(interview,'h3',**{'class':'home-interview-heading'}).text='A conversation with Ashlyn' if not pt else 'Uma conversa com Ashlyn'
        for question,answer in INTERVIEW[lang]:
            exchange=etree.SubElement(interview,'details',**{'class':'home-interview-exchange'})
            etree.SubElement(exchange,'summary').text=question
            etree.SubElement(exchange,'p').text=answer
        a=etree.SubElement(bio,'a',href=founder_info[3],**{'class':'home-text-link'});a.text=founder_info[4]+' →'
        essay=etree.SubElement(main,'section',**{'class':'home-essay'})
        etree.SubElement(essay,'h2').text=essay_info[0];etree.SubElement(essay,'p').text=essay_info[1];a=etree.SubElement(essay,'a',href=essay_info[2],**{'class':'home-text-link'});a.text=essay_info[3]+' →'
        figure=etree.SubElement(essay,'figure',**{'class':'home-teaching-photo'})
        etree.SubElement(figure,'img',src='/media/features/ashlyn-teaching.webp',srcset='/media/features/ashlyn-teaching-m.webp 480w, /media/features/ashlyn-teaching.webp 960w',sizes='(max-width: 700px) 88vw, 25vw',alt=('Ashlyn preparando uma aula' if pt else 'Ashlyn preparing a lesson'),width='960',height='1200',loading='lazy',decoding='async')
        quote=etree.SubElement(main,'section',**{'class':'home-review'})
        review_head=etree.SubElement(quote,'div',**{'class':'home-review-heading'})
        etree.SubElement(review_head,'h2').text='A experiência dos alunos com a ASH-TRA' if pt else 'Students on their experience with ASH-TRA'
        etree.SubElement(review_head,'p').text='Relatos de aulas de inglês com Ashlyn.' if pt else 'Selected feedback from English lessons with Ashlyn.'
        a=etree.SubElement(review_head,'a',href=review_info[0],**{'class':'home-text-link'});a.text=('Leia os relatos dos alunos' if pt else 'Read student experiences')+' →'
        review_grid=etree.SubElement(quote,'div',**{'class':'home-review-grid'})
        reviews=(
            ('“Ashlyn has been incredibly helpful with English learning, essay reviews, and so on! She is always optimistic and will cheer you on if you face any difficulties :D”','Roman'),
            ('“Ash’s class was super helpful in boosting my IELTS Speaking score to an 8.5. She provided key feedback that made all the difference on test day.”','Hasan'),
            ('“…what I love about working with her is the ease with which she adapts to your needs and how thoughtfully she provides feedback.”','Anna Soboleva')
        )
        for index,(words,name) in enumerate(reviews):
            item=etree.SubElement(review_grid,'article',**{'class':'home-review-item'+(' home-review-featured' if index==0 else '')})
            etree.SubElement(item,'blockquote').text=words
            byline=etree.SubElement(item,'p',**{'class':'home-review-byline'})
            etree.SubElement(byline,'cite').text=name
            etree.SubElement(byline,'span').text='Aulas de inglês' if pt else 'English lessons'
        journal=etree.SubElement(main,'section',**{'class':'home-journal'})
        intro=etree.SubElement(journal,'div',**{'class':'home-journal-intro'})
        etree.SubElement(intro,'h2').text=journal_info[0];etree.SubElement(intro,'p').text=journal_info[1];a=etree.SubElement(intro,'a',href=journal_info[2],**{'class':'home-text-link'});a.text=journal_info[3]+' →'
        story=etree.SubElement(journal,'article',**{'class':'home-journal-lead'})
        figure=etree.SubElement(story,'figure')
        etree.SubElement(figure,'img',src='/media/features/paraty.webp',alt=('Rua enfeitada para uma festa no Brasil' if pt else 'A street decorated for a celebration in Brazil'),width='1520',height='1013',loading='lazy',decoding='async')
        caption=etree.SubElement(figure,'figcaption');a=etree.SubElement(caption,'a',href='https://commons.wikimedia.org/wiki/File:Ruas_de_Paraty.jpg',rel='noopener',target='_blank');a.text='Kamila Penha Pereira de Novaes';a.tail=' · '
        a=etree.SubElement(caption,'a',href='https://creativecommons.org/licenses/by-sa/3.0/',rel='license noopener',target='_blank');a.text='CC BY-SA 3.0'
        storycopy=etree.SubElement(story,'div',**{'class':'home-journal-story-copy'})
        category='CONVIVÊNCIA E IDIOMA' if pt else 'LANGUAGE IMMERSION'
        etree.SubElement(storycopy,'p',**{'class':'home-kicker'}).text=category
        story_title='A outra programação da festa' if pt else 'The story behind a celebration'
        a=etree.SubElement(storycopy,'a',href=('/pt-br/blog/learning-portuguese-culture-community-conversation/' if pt else '/blog/learning-portuguese-culture-community-conversation/'),**{'class':'home-journal-title'});etree.SubElement(a,'h3').text=story_title
        etree.SubElement(storycopy,'p').text=('Existe a programação oficial da festa e existe a da família.' if pt else 'There’s an official programme for the celebration and then there’s the family version.')
        byline=etree.SubElement(storycopy,'p',**{'class':'home-journal-byline'});byline.text='ASH-TRA · '+('Cartas do Brasil' if pt else 'Letters from Brazil')
        a=etree.SubElement(storycopy,'a',href=('/pt-br/blog/learning-portuguese-culture-community-conversation/' if pt else '/blog/learning-portuguese-culture-community-conversation/'),**{'class':'home-text-link'});a.text=('Leia a história →' if pt else 'Read the story →')
        listbox=etree.SubElement(journal,'div',**{'class':'home-journal-list'})
        journal_stories=((('HISTÓRIA E PATRIMÔNIO','A marca de um polegar','/pt-br/blog/portuguese-museums-memory-heritage/'),('COMIDA E COTIDIANO','Saudade do fundo da panela','/pt-br/blog/brazilian-food-language-belonging/')) if pt else (('HISTORY & HERITAGE','The worn edge of a museum piece','/blog/portuguese-museums-memory-heritage/'),('FOOD & EVERYDAY LIFE','The dish that brings you home','/blog/brazilian-food-language-belonging/')))
        for category,title,url in journal_stories:
            item=etree.SubElement(listbox,'article');etree.SubElement(item,'p',**{'class':'home-kicker'}).text=category
            a=etree.SubElement(item,'a',href=url,**{'class':'home-journal-title'});etree.SubElement(a,'h3').text=title
            etree.SubElement(item,'p',**{'class':'home-journal-byline'}).text='ASH-TRA · '+('Cartas do Brasil' if pt else 'Letters from Brazil')
        contact=etree.SubElement(main,'section',**{'class':'home-contact'})
        contactcopy=etree.SubElement(contact,'div',**{'class':'home-contact-copy'});etree.SubElement(contactcopy,'h2').text=contact_info[0];etree.SubElement(contactcopy,'p').text=contact_info[1]
        links=etree.SubElement(contact,'nav',**{'class':'home-contact-links','aria-label':'ASH-TRA contact'})
        for label,url in ((('Contato geral','/pt-br/contact/'),('Escola de inglês','/pt-br/english/contact/'),('Escola de português','/pt-br/portuguese/contact/'),('Valores','/pt-br/pricing/')) if pt else (('General enquiries','/contact/'),('English School','/english/contact/'),('Portuguese School','/portuguese/contact/'),('Tuition and fees','/pricing/'))):
            a=etree.SubElement(links,'a',href=url,**{'class':'home-text-link'});a.text=label+' →'
        head=doc.find('head');title=('ASH-TRA · Educação, Cultura e Descoberta' if pt else 'ASH-TRA · Education, Culture and Discovery')
        head.find('title').text=title
        for n in doc.xpath('//meta[@name="description" or @property="og:description" or @name="twitter:description"]'):n.set('content',cover[2])
        for n in doc.xpath('//meta[@property="og:title" or @name="twitter:title"]'):n.set('content',title)
        for n in doc.xpath('//meta[@property="og:image" or @name="twitter:image"]'):n.set('content','https://ash-tra.com/media/features/longroom.webp')
        for n in doc.xpath('//meta[@property="og:image:width"]'):n.set('content','1520')
        for n in doc.xpath('//meta[@property="og:image:height"]'):n.set('content','1148')
        image_alt='Sala de leitura com teto abobadado' if pt else 'A vaulted reading room lined with books'
        for n in doc.xpath('//meta[@property="og:image:alt" or @name="twitter:image:alt"]'):n.set('content',image_alt)
        for node in doc.xpath('//script[@type="application/ld+json"]'):
            import json
            data=json.loads(node.text)
            for item in data.get('@graph',[]):
                if item.get('@type')=='WebPage':item.update(name=cover[0],description=cover[2],image='https://ash-tra.com/media/features/longroom.webp')
                if item.get('@id','').endswith('#school'):
                    item.get('address',{}).pop('addressLocality',None)
                    item.get('address',{}).pop('addressRegion',None)
            node.text=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
        file.write_text(html.tostring(doc,encoding='unicode',doctype='<!doctype html>'))
