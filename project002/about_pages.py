"""Bilingual editorial source for the organisation, people and school pages."""
import json
from pathlib import Path
from lxml import etree, html

HERE = Path(__file__).parent

# Each page has the same section count and purpose in both reading languages.
# A section is (heading, paragraphs, optional review id).
PAGES = {
    '/about/': {
        'en': ('About ASH-TRA', 'ASH-TRA grew from a question Ashlyn heard in education: when an important message arrives in another language, who can help you understand what comes next?', [
            ('The person behind the school', ['Ashlyn began teaching English in Ireland in 2012. Her work with international students showed her that life outside class often creates the most urgent language questions.']),
            ('Ireland and Brazil in one story', ['Working with people who were building a life in Brazil brought a different set of everyday conversations. Later, Ashlyn experienced the frustration of not being able to express her personality fully in another language.']),
            ('Two schools, distinct purposes', ['English with Ashlyn supports adults with IELTS, academic work and professional communication. The Brazilian Portuguese school focuses on the language people need for daily life, work and study in Brazil.']),
            ('Before you choose', ['Tell us what you need to do, when it matters and what kind of support you have in mind. You can ask who would teach you, what the work includes and what it costs before deciding.'])], 'Meet Ashlyn'),
        'pt': ('Sobre a ASH-TRA', 'A ASH-TRA nasceu de uma pergunta que Ashlyn ouvia no trabalho com educação: quando uma mensagem importante chega em outro idioma, com quem você pode conversar para entender o que vem depois?', [
            ('A pessoa por trás da escola', ['Ashlyn começou a ensinar inglês na Irlanda em 2012. O trabalho com estudantes internacionais mostrou que as dúvidas mais urgentes muitas vezes aparecem fora da sala de aula.']),
            ('Irlanda e Brasil em uma mesma história', ['O trabalho com pessoas que estavam construindo uma vida no Brasil trouxe outras conversas do cotidiano. Mais tarde, Ashlyn sentiu a frustração de não conseguir expressar plenamente sua personalidade em outro idioma.']),
            ('Duas escolas, objetivos diferentes', ['As aulas de inglês com Ashlyn apoiam adultos com IELTS, vida acadêmica e comunicação profissional. A escola de português brasileiro trabalha o idioma necessário para viver, trabalhar e estudar no Brasil.']),
            ('Antes de escolher', ['Conte o que precisa fazer, quando isso será importante e que tipo de apoio procura. Antes de decidir, você pode perguntar quem daria as aulas, o que o trabalho inclui e qual é o valor.'])], 'Conheça a Ashlyn')
    },
    '/about/story/': {
        'en': ('From Ireland to Brazil', 'ASH-TRA brings together the places that shaped Ashlyn as a teacher and the questions people face when they have to make themselves understood in another language.', [
            ('Teaching in Ireland', ['Ashlyn began teaching English in Ireland in 2012. Her work in student administration brought her close to the practical concerns of international students, from enrolment questions to the pressure of an exam deadline.']),
            ('Working with international students', ['People she met had left careers, families and familiar routines to pursue something new. They were not simply studying English; they were trying to build lives in unfamiliar surroundings. That experience taught Ashlyn to listen for the person behind the classroom task.']),
            ('Learning another language as an adult', ['Ashlyn knows the frustration of understanding a conversation but not being able to join it as herself. “I’m quite talkative in English, so suddenly finding myself unable to explain something, make a joke or contribute naturally was a strange experience.”']),
            ('A school takes shape', ['Ashlyn wanted to bring education, languages, culture and curiosity together, with room to teach at a pace that makes sense to each learner. ASH-TRA grew into two online schools for adults, shaped by experience in Ireland and Brazil.'])], 'Explore the two schools'),
        'pt': ('Da Irlanda ao Brasil', 'A ASH-TRA reúne os lugares que marcaram a trajetória de Ashlyn como professora e as situações que surgem quando precisamos nos expressar em outro idioma.', [
            ('O ensino na Irlanda', ['Ashlyn começou a ensinar inglês na Irlanda em 2012. O trabalho com administração estudantil a aproximou das questões práticas de estudantes internacionais, desde a matrícula até a pressão de um prazo de prova.']),
            ('O trabalho com estudantes internacionais', ['As pessoas que conheceu haviam deixado carreiras, famílias e rotinas conhecidas para tentar algo novo. Elas não estavam apenas estudando inglês; estavam construindo uma vida em um lugar desconhecido. Essa experiência ensinou Ashlyn a ouvir a pessoa por trás da tarefa.']),
            ('Aprender outro idioma na vida adulta', ['Ashlyn conhece a frustração de entender uma conversa e não conseguir participar como ela mesma. “Sou bastante falante em inglês; de repente, não conseguir explicar algo, fazer uma piada ou participar naturalmente foi uma experiência estranha.”']),
            ('A escola ganha forma', ['Ashlyn queria unir educação, idiomas, cultura e curiosidade, com liberdade para ensinar num ritmo que fizesse sentido para cada aluno. A ASH-TRA se tornou duas escolas on-line para adultos, construídas a partir de experiências na Irlanda e no Brasil.'])], 'Conheça as duas escolas')
    },
    '/about/mission/': {
        'en': ('Our mission', 'We help adults take part in the conversations, study and decisions that matter to them, with greater confidence and less reliance on someone else to speak for them.', [
            ('Language for participation', ['A useful lesson makes space for the next question, not just the sentence you planned. That might mean responding after a presentation, asking for clarification or explaining a decision at work.']),
            ('Start with the person', ['Your work, responsibilities and experience belong in the lesson. We begin with what you want to do and where the language makes that harder, rather than assuming a level tells the whole story.']),
            ('Honest help with real deadlines', ['We will discuss what can reasonably fit the time available, explain the limits of a service and help narrow the focus when a deadline is close. You can ask for a smaller commitment.']),
            ('Measure progress by independence', ['A good next step is one you can use without the teacher beside you. Compare an earlier attempt with a recent one, notice what changed and choose whether more support would help.'])], 'See how lessons work'),
        'pt': ('Nossa missão', 'Ajudamos adultos a participar das conversas, dos estudos e das decisões importantes para eles, com mais confiança e menos dependência de outra pessoa para falar em seu lugar.', [
            ('Idioma para participar', ['Uma aula útil deixa espaço para a pergunta que vem depois, não apenas para a frase ensaiada. Pode ser responder após uma apresentação, pedir esclarecimento ou explicar uma decisão no trabalho.']),
            ('Começar pela pessoa', ['Seu trabalho, suas responsabilidades e sua experiência também fazem parte da aula. Começamos pelo que você quer fazer e por aquilo que o idioma dificulta, sem presumir que um nível explique tudo.']),
            ('Ajuda honesta diante de prazos reais', ['Conversamos sobre o que cabe no tempo disponível, explicamos os limites do serviço e ajudamos a definir o foco quando o prazo está próximo. Você pode optar por um compromisso menor.']),
            ('Medir o progresso pela autonomia', ['Um próximo passo útil é aquele que você consegue usar sem o professor ao lado. Compare uma tentativa anterior com outra recente, observe o que mudou e decida se mais apoio seria útil.'])], 'Veja como funcionam as aulas')
    },
    '/about/vision/': {
        'en': ('A school you can come back to', 'The language you need for an application may change when you begin a course or a new job. We want the school to remain a familiar place to return to as your goals change.', [
            ('The goal changes', ['An admissions conversation can lead to seminar discussions. Settling into Brazil can bring different questions about work, services and everyday life. Each new stage asks for different language.']),
            ('Continuity without a fixed path', ['We want students to carry useful feedback forward and set a fresh objective without starting from zero. A course can pause, change direction or end when it has done what the student needed.']),
            ('What is available today', ['Adults can arrange individual tuition, use the open reading collection and ask about school records. Group provision depends on demand and teacher availability; we will confirm what is actually available before you make plans.']),
            ('Growth that protects personal attention', ['A larger catalogue is not a measure of success on its own. We want new services to keep the attention, clear communication and learner choice that make a small school useful.'])], 'Find a course'),
        'pt': ('Uma escola à qual você pode voltar', 'O idioma necessário para uma candidatura pode mudar quando você começa um curso ou um novo trabalho. Queremos que a escola continue sendo um lugar conhecido ao qual você possa voltar quando seus objetivos mudarem.', [
            ('O objetivo muda', ['Uma conversa de admissão pode dar lugar a debates em sala de aula. Adaptar-se ao Brasil pode trazer outras dúvidas sobre trabalho, serviços e cotidiano. Cada etapa pede uma linguagem diferente.']),
            ('Continuidade sem um caminho fixo', ['Queremos que os alunos aproveitem comentários anteriores e definam um novo objetivo sem precisar recomeçar do zero. Um curso pode ser pausado, mudar de direção ou terminar quando cumprir sua finalidade.']),
            ('O que está disponível hoje', ['Adultos podem contratar aulas individuais, usar o acervo aberto de leituras e consultar a escola sobre documentos. A oferta de turmas depende da procura e da disponibilidade docente; confirmaremos o que está disponível antes de você se programar.']),
            ('Crescer sem perder a atenção pessoal', ['Um catálogo maior, por si só, não mede o sucesso. Queremos que novos serviços mantenham a atenção, a comunicação clara e a escolha do aluno que tornam uma escola pequena útil.'])], 'Encontre um curso')
    },
    '/about/values/': {
        'en': ('How we treat one another', 'Speaking another language can make an experienced adult feel exposed. A good learning relationship makes room for patience, questions and mutual respect.', [
            ('Respect for the whole person', ['You deserve time to finish a thought. Your accent and professional experience are part of your history; you choose what you want to change and where being clearer would help.']),
            ('Candour about time and scope', ['Before you commit, ask what can reasonably change in the time available. We will explain what a lesson or review includes and help focus the work when a deadline leaves little room.']),
            ('Curiosity about the learner', ['Every student brings different knowledge, responsibilities and ways of thinking. We ask questions and adapt our explanations instead of treating one activity or pace as right for everyone.']),
            ('Privacy and authorship', ['You can decline a personal topic or use a fictional example. Keep your own voice in applications and assessed work, and follow the rules of the institution receiving it.'])], 'Talk about your goals'),
        'pt': ('Como tratamos uns aos outros', 'Falar outro idioma pode deixar um adulto experiente mais exposto. Uma boa relação de aprendizagem abre espaço para paciência, perguntas e respeito mútuo.', [
            ('Respeito pela pessoa inteira', ['Você merece tempo para concluir uma ideia. Seu sotaque e sua experiência profissional fazem parte da sua história; cabe a você escolher o que quer mudar e onde deseja ter mais clareza.']),
            ('Franqueza sobre tempo e escopo', ['Antes de assumir um compromisso, pergunte o que é possível mudar no tempo disponível. Explicaremos o que inclui a aula ou a revisão e ajudaremos a delimitar o trabalho se o prazo for curto.']),
            ('Curiosidade por quem aprende', ['Cada aluno traz conhecimentos, responsabilidades e formas de pensar diferentes. Fazemos perguntas e adaptamos as explicações, sem tratar uma atividade ou um ritmo como ideais para todos.']),
            ('Privacidade e autoria', ['Você pode recusar um assunto pessoal ou usar um exemplo fictício. Preserve sua voz em candidaturas e trabalhos avaliados e siga as regras da instituição que os receberá.'])], 'Converse sobre seus objetivos')
    },
    '/about/philosophy/': {
        'en': ('What we believe about learning', 'Knowing a lot about your work does not guarantee that you can explain it easily in another language. Your knowledge is the starting point; the lesson helps you make it understood.', [
            ('People are more than a level', ['A placement result can offer a broad starting point, but it cannot tell us what happens when you are interrupted, tired or speaking about a subject you know well. We need to hear you work.']),
            ('Listen before correcting', ['Correcting every hesitation can stop a promising conversation. A teacher can let you finish, return to a repeated difficulty and explain what the listener may have understood.']),
            ('Make room for courage', ['Speaking while you are still finding the words takes effort. We want students to have time to try, ask why a correction matters and choose the kind of feedback that helps them keep going.']),
            ('Connect practice to life', ['A language point matters when it helps you do something: explain a project, follow a seminar or ask a question in Brazil. The next practice task should have a clear reason to exist.'])], 'Discuss your preferred approach'),
        'pt': ('O que acreditamos sobre aprender', 'Conhecer bem o próprio trabalho não garante que seja fácil explicá-lo em outro idioma. Seu conhecimento é o ponto de partida; a aula ajuda a torná-lo compreensível.', [
            ('A pessoa é mais do que um nível', ['Um resultado de nivelamento pode indicar um ponto de partida geral, mas não revela o que acontece quando você é interrompido, está cansado ou fala sobre algo que conhece bem. Precisamos ouvir você nessa situação.']),
            ('Ouvir antes de corrigir', ['Corrigir cada hesitação pode interromper uma conversa promissora. O professor pode deixar você concluir, retomar uma dificuldade recorrente e explicar o que o interlocutor talvez tenha entendido.']),
            ('Dar espaço à coragem', ['Falar enquanto ainda procura as palavras exige esforço. Queremos que o aluno tenha tempo para tentar, perguntar por que uma correção importa e escolher o tipo de feedback que o ajuda a continuar.']),
            ('Ligar a prática à vida', ['Um ponto do idioma importa quando ajuda você a fazer algo: explicar um projeto, acompanhar uma aula ou perguntar sobre a vida no Brasil. Cada atividade precisa ter um motivo claro.'])], 'Converse sobre sua forma de aprender')
    },
    '/about/approach/': {
        'en': ('How lessons work', 'You do not need a six-month plan to start a conversation. Bring a situation you want to handle more comfortably and a sense of when it may come up.', [
            ('01 · Start with a real situation', ['We ask where you use the language, what feels manageable and where you still need another person to step in. A short sample can help if you are comfortable sharing one.']),
            ('02 · Agree one useful focus', ['Choose a priority, the time you can give it and a point to review. If the goal or deadline is unclear, talk that through before committing to a longer arrangement.']),
            ('03 · Practise with responsive feedback', ['During an individual lesson, the teacher can follow an unexpected question, leave room for your answer and adapt the material to your field and purpose.']),
            ('04 · Review and choose what comes next', ['Compare an early attempt with recent work. Decide what is easier, what still takes effort and whether another lesson, a pause or independent practice makes sense.'])], 'Start a conversation'),
        'pt': ('Como funcionam as aulas', 'Você não precisa de um plano para seis meses para começar uma conversa. Traga uma situação que gostaria de enfrentar com mais tranquilidade e uma ideia de quando ela pode acontecer.', [
            ('01 · Comece por uma situação real', ['Perguntamos onde você usa o idioma, o que já consegue fazer e em que momento ainda precisa que outra pessoa intervenha. Se você se sentir à vontade, uma amostra curta pode ajudar.']),
            ('02 · Defina um foco útil', ['Escolha uma prioridade, o tempo que pode dedicar e um momento para rever o plano. Se o objetivo ou o prazo ainda não estiver claro, conversem antes de assumir um compromisso mais longo.']),
            ('03 · Pratique com feedback atento', ['Numa aula individual, o professor pode acompanhar uma pergunta inesperada, dar espaço para sua resposta e adaptar o material à sua área e à sua finalidade.']),
            ('04 · Reveja e escolha o próximo passo', ['Compare uma tentativa inicial com um trabalho recente. Decida o que ficou mais fácil, o que ainda exige esforço e se faz sentido continuar, pausar ou praticar por conta própria.'])], 'Comece uma conversa')
    },
    '/about/team/': {
        'en': ('Who you will work with', 'The right teacher depends on the language, the work you want to do and the hours you can keep. We confirm a match with you before a course begins.', [
            ('English with Ashlyn', ['Ashlyn founded ASH-TRA and teaches adults preparing for IELTS, academic work and professional communication. Her experience in student administration also informs her work with international applicants.']),
            ('Brazilian Portuguese enquiries', ['Tell us where you hope to use Portuguese, what you can already do and what times could work. We will check who is available before proposing a teacher or a course.']),
            ('An introduction before you decide', ['You can ask about a teacher’s relevant experience, the proposed focus and the timetable. If the fit or availability is not confirmed, we will say so before you make plans.'])], 'Read Ashlyn’s profile'),
        'pt': ('Com quem você vai estudar', 'O professor ideal depende do idioma, do que você quer fazer e dos horários que consegue manter. Confirmamos a combinação com você antes do início do curso.', [
            ('Inglês com Ashlyn', ['Ashlyn fundou a ASH-TRA e ensina adultos que se preparam para o IELTS, os estudos acadêmicos e a comunicação profissional. Sua experiência com administração estudantil também orienta o trabalho com candidatos internacionais.']),
            ('Consultas sobre português brasileiro', ['Conte onde pretende usar o português, o que já consegue fazer e quais horários seriam possíveis. Verificaremos a disponibilidade antes de propor um professor ou curso.']),
            ('Uma apresentação antes da decisão', ['Você pode perguntar sobre a experiência relevante do professor, o foco proposto e os horários. Se a disponibilidade ou a combinação ainda não estiver confirmada, avisaremos antes de você se programar.'])], 'Conheça o perfil da Ashlyn')
    },
    '/about/leadership/': {
        'en': ('Who leads ASH-TRA?', 'Ashlyn founded the school and leads its English programme. Students can contact her about a teaching decision, a proposed arrangement or a concern that needs a direct review.', [
            ('A teacher at the head of the school', ['Ashlyn’s experience includes English teaching in Ireland, student administration and co-direction of an international programme in Brazil. That work keeps teaching and school decisions connected.']),
            ('Decisions that affect your course', ['If the timetable, teaching approach or scope differs from what you understood, write with the date and the point that needs attention. We will review the arrangement with you.']),
            ('Clear terms and records', ['Accurate prices, written confirmations and dependable school records are part of responsible leadership. Questions about a teacher’s credentials or a statement made by the school can be raised directly.'])], 'Contact ASH-TRA'),
        'pt': ('Quem lidera a ASH-TRA?', 'Ashlyn fundou a escola e lidera o programa de inglês. Alunos podem falar com ela sobre uma decisão de ensino, uma proposta de curso ou uma preocupação que precise de análise direta.', [
            ('Uma professora à frente da escola', ['A experiência de Ashlyn inclui o ensino de inglês na Irlanda, administração estudantil e a codireção de um programa internacional no Brasil. Assim, as decisões da escola continuam ligadas ao ensino.']),
            ('Decisões que afetam seu curso', ['Se os horários, a abordagem de ensino ou o escopo forem diferentes do que você entendeu, escreva informando a data e o ponto que precisa ser revisto. Analisaremos a proposta com você.']),
            ('Termos e registros claros', ['Preços corretos, confirmações por escrito e registros escolares confiáveis fazem parte de uma gestão responsável. Você pode perguntar diretamente sobre a formação de um professor ou uma informação divulgada pela escola.'])], 'Fale com a ASH-TRA')
    },
    '/school/teachers/': {
        'en': ('Find a teacher', 'Start with the work you want to bring to a lesson. A suitable match also depends on confirmed teaching availability and the time you can set aside.', [
            ('English with Ashlyn', ['Ashlyn is an Irish teacher who works online with adults preparing for IELTS, university work and professional interviews. Read her profile to understand her teaching experience and training.']),
            ('Brazilian Portuguese', ['For Portuguese, tell the school your current experience, purpose and possible lesson times. We will confirm which teacher, if any, is available for that request.']),
            ('What to confirm before booking', ['Ask about the teacher’s relevant background, the proposed focus, the cost and the timetable. A course is arranged after the school confirms those details with you.'])], 'Ask about teaching availability'),
        'pt': ('Encontre um professor', 'Comece pelo trabalho que gostaria de levar para a aula. A combinação também depende da disponibilidade docente confirmada e do tempo que você pode reservar.', [
            ('Inglês com Ashlyn', ['Ashlyn é uma professora irlandesa que trabalha on-line com adultos que se preparam para o IELTS, a universidade e entrevistas profissionais. Leia o perfil para conhecer sua experiência e formação.']),
            ('Português brasileiro', ['Para estudar português, conte à escola sua experiência, finalidade e possíveis horários. Confirmaremos se há um professor disponível para esse pedido.']),
            ('O que confirmar antes da matrícula', ['Pergunte sobre a experiência relevante do professor, o foco proposto, o valor e os horários. O curso é combinado depois que a escola confirma esses detalhes com você.'])], 'Consulte a disponibilidade docente')
    },
    '/school/teachers/ashlyn/': {
        'en': ('Meet Ashlyn', 'I’m an Irish teacher living in Brazil. I teach adults who need English for university, IELTS or professional conversations. Tell me what is coming up when you write.', [
            ('Ireland and Brazil', ['I began teaching English in Ireland in 2012. Working in student administration showed me how much can happen outside a classroom when someone is trying to study or build a life in a new country.']),
            ('Learning another language as an adult', ['I’m quite talkative in English, so suddenly finding myself unable to explain something, make a joke or contribute naturally was a strange experience. It gave me a much better understanding of what my students go through.']),
            ('How I teach', ['I want to know what happens after the lesson: an application, an IELTS test or a conversation with a recruiter. That changes how we use our hour. Teaching means listening carefully and finding an explanation that makes sense to the person in front of me.']),
            ('Training and study', ['My training includes the CELTA, a 168-hour Level 5 TEFL qualification and IDP IELTS teacher training. I also studied humanities and completed postgraduate study in human rights.']),
            ('Starting a conversation', ['Send me your goal, any deadline and two possible lesson times with your time zone. I will check availability and explain the next step before anything is booked.'])], 'Write to Ashlyn'),
        'pt': ('Conheça a Ashlyn', 'Sou uma professora irlandesa que vive no Brasil. Ensino adultos que precisam de inglês para a universidade, o IELTS ou conversas profissionais. Conte o que vem pela frente ao escrever.', [
            ('Irlanda e Brasil', ['Comecei a ensinar inglês na Irlanda em 2012. O trabalho com administração estudantil mostrou quanto pode acontecer fora da sala de aula quando alguém tenta estudar ou construir a vida em outro país.']),
            ('Aprender outro idioma na vida adulta', ['Sou bastante falante em inglês; de repente, não conseguir explicar algo, fazer uma piada ou participar naturalmente de uma conversa foi uma experiência estranha. Isso me deu uma compreensão muito melhor do que meus alunos vivem.']),
            ('Como ensino', ['Quero saber o que acontece depois da aula: uma candidatura, uma prova do IELTS ou uma conversa com um recrutador. Isso muda o que fazemos durante a hora. Ensinar é ouvir com atenção e encontrar uma explicação que faça sentido para quem está diante de mim.']),
            ('Formação e estudos', ['Minha formação inclui o CELTA, uma qualificação TEFL de nível 5 com 168 horas e preparação de professores para o IELTS pela IDP. Também estudei humanidades e fiz pós-graduação em direitos humanos.']),
            ('Para começar a conversa', ['Envie seu objetivo, o prazo, se houver, e dois horários possíveis com seu fuso. Vou conferir a disponibilidade e explicar o próximo passo antes de qualquer confirmação.'])], 'Escreva para a Ashlyn')
    },
    '/about/qualifications/': {
        'en': ('Teaching qualifications', 'Here is what Ashlyn’s training covers, how it relates to her teaching and what it cannot establish about an official exam result.', [
            ('English language teaching', ['Ashlyn holds the Certificate in Teaching English to Speakers of Other Languages (CELTA) and a 168-hour Level 5 Certificate in Teaching English as a Foreign Language (TEFL) from the London Teacher Training Academy.']),
            ('IELTS teacher training', ['She completed Preparation to Teach IELTS (Teacher Training Programme) with IDP IELTS Australia. This informs practice and feedback on speaking and writing; only the test provider can issue an official IELTS result.']),
            ('Academic background', ['Ashlyn studied humanities and completed postgraduate study in human rights. This background supports her work with adults who need to discuss complex ideas clearly in English.']),
            ('What credentials can verify', ['If an employer or academic office needs evidence, send the exact qualification name and requirements. We can identify the issuer and discuss a suitable verification route; we will not claim a credential proves more than it does.'])], 'Ask about a credential'),
        'pt': ('Formação docente', 'Veja o que a formação de Ashlyn abrange, como se relaciona ao ensino e o que ela não pode comprovar sobre o resultado oficial de uma prova.', [
            ('Ensino de inglês', ['Ashlyn tem o Certificate in Teaching English to Speakers of Other Languages (CELTA) e o Level 5 Certificate in Teaching English as a Foreign Language (TEFL), de 168 horas, da London Teacher Training Academy.']),
            ('Formação para ensinar IELTS', ['Ela concluiu Preparation to Teach IELTS (Teacher Training Programme) com a IDP IELTS Australia. Essa formação orienta a prática e o feedback de fala e escrita; somente a instituição examinadora emite o resultado oficial do IELTS.']),
            ('Formação acadêmica', ['Ashlyn estudou humanidades e concluiu uma pós-graduação em direitos humanos. Essa trajetória apoia seu trabalho com adultos que precisam discutir ideias complexas com clareza em inglês.']),
            ('O que uma credencial pode comprovar', ['Se uma empresa ou instituição acadêmica pedir comprovação, envie o nome exato da qualificação e os requisitos. Podemos identificar a instituição emissora e conversar sobre como verificar; não afirmaremos que a credencial comprova mais do que realmente comprova.'])], 'Pergunte sobre uma qualificação')
    },
    '/school/': {
        'en': ('Two schools, one place to start', 'Choose a language by the conversation you want to have. ASH-TRA offers individual online English and Brazilian Portuguese study for adults.', [
            ('English with Ashlyn', ['Work on IELTS, university communication, professional interviews or another clear English goal. Ashlyn teaches adults and agrees the focus with you.']),
            ('Brazilian Portuguese', ['Study for everyday conversations, professional communication or life and study in Brazil. Tell us your level and plans so the school can discuss an appropriate teacher and format.']),
            ('A lesson with a clear focus', ['Bring a question, draft or situation. You and the teacher choose one useful task, practise it and look at what made it easier or harder.']),
            ('Teacher and timetable', ['Ashlyn teaches English. Portuguese teaching depends on a confirmed teacher and available time. The school checks the proposed match and schedule with you before you book.']),
            ('Review and next steps', ['At a review point, compare earlier and recent work. Continue, change the focus or finish when the arrangement has served its purpose.'])], 'Explore the schools'),
        'pt': ('Duas escolas, um ponto de partida', 'Escolha o idioma pela conversa que quer ter. A ASH-TRA oferece aulas individuais on-line de inglês e português brasileiro para adultos.', [
            ('Inglês com Ashlyn', ['Trabalhe o IELTS, a comunicação acadêmica, entrevistas profissionais ou outro objetivo claro em inglês. Ashlyn ensina adultos e combina o foco com você.']),
            ('Português brasileiro', ['Estude para conversas do cotidiano, comunicação profissional ou para viver e estudar no Brasil. Conte seu nível e seus planos para a escola conversar com você sobre professor e formato.']),
            ('Uma aula com foco claro', ['Traga uma dúvida, um texto ou uma situação. Você e o professor escolhem uma tarefa útil, praticam e observam o que facilitou ou dificultou o trabalho.']),
            ('Professor e horário', ['Ashlyn ensina inglês. As aulas de português dependem de um professor e de um horário confirmados. A escola verifica a combinação e a agenda com você antes da matrícula.']),
            ('Revisão e próximos passos', ['Num momento de revisão, compare trabalhos anteriores e recentes. Continue, mude o foco ou encerre quando o combinado tiver cumprido sua finalidade.'])], 'Conheça as escolas')
    },
    '/school/methodology/': {
        'en': ('How teaching decisions are made', 'A level can describe your language broadly. A useful teaching plan also asks what you need to do and where the conversation tends to become difficult.', [
            ('01 · Notice the difficulty', ['A first conversation, short writing sample or existing result can show a gap between what you understand and what you can do under pressure. Share only material you are comfortable discussing.']),
            ('02 · Choose a priority', ['Agree which difficulty matters most right now. Someone leading meetings may need to handle interruptions before polishing a slide deck.']),
            ('03 · Work through it together', ['Try the task, pause at a useful point and look at the language, choices or assumptions involved. The balance of practice and discussion depends on your brief.']),
            ('04 · Compare and review', ['Look at similar work over time and note how much prompting you needed. Keep, change or retire the goal based on what the evidence shows.'])], 'Discuss your learning needs'),
        'pt': ('Como são tomadas as decisões de ensino', 'Um nível descreve seu idioma de forma geral. Um plano útil também pergunta o que você precisa fazer e em que momento a conversa costuma ficar difícil.', [
            ('01 · Identificar a dificuldade', ['Uma conversa inicial, uma amostra curta de escrita ou um resultado existente podem revelar a diferença entre o que você entende e o que consegue fazer sob pressão. Compartilhe apenas o que se sentir à vontade para discutir.']),
            ('02 · Escolher uma prioridade', ['Combinem qual dificuldade importa mais agora. Quem conduz reuniões talvez precise lidar com interrupções antes de aperfeiçoar uma apresentação.']),
            ('03 · Trabalhar juntos', ['Experimente a tarefa, faça uma pausa num momento útil e observe o idioma, as escolhas ou as ideias envolvidas. O equilíbrio entre prática e conversa depende do objetivo.']),
            ('04 · Comparar e rever', ['Compare trabalhos semelhantes ao longo do tempo e observe de quanta orientação precisou. Mantenha, altere ou encerre o objetivo de acordo com o que as evidências mostrarem.'])], 'Converse sobre suas necessidades de aprendizagem')
    },
    '/school/curriculum/': {
        'en': ('The curriculum', 'A course can concentrate on one skill or connect several parts of your working and academic life. Its content follows the responsibilities you want to take on.', [
            ('Establish a starting point', ['A recent result or a short placement conversation can help. Confidence on the phone may lag behind reading ability, so we look at the task as well as the level.']),
            ('Connect related tasks', ['An application statement can lead to interview preparation. A work presentation may lead to questions from a colleague. Each part has its own purpose and can be planned on its own.']),
            ('Describe independence', ['A useful objective names the audience, the task and the help you expect to need. This is more practical than a broad promise to “become fluent”.']),
            ('Review the work', ['Compare early and recent attempts and discuss where further support would help. Formal exam results are issued by the examination provider, not by a practice lesson.'])], 'Plan your course'),
        'pt': ('O currículo', 'Um curso pode aprofundar uma habilidade ou conectar várias partes da sua vida profissional e acadêmica. O conteúdo acompanha as responsabilidades que você quer assumir.', [
            ('Definir um ponto de partida', ['Um resultado recente ou uma conversa curta de nivelamento podem ajudar. A confiança ao telefone pode ficar atrás da leitura; por isso, observamos a tarefa e também o nível.']),
            ('Conectar tarefas relacionadas', ['Uma carta de candidatura pode levar à preparação para uma entrevista. Uma apresentação profissional pode levar a perguntas de colegas. Cada parte tem uma finalidade própria e pode ser planejada separadamente.']),
            ('Descrever autonomia', ['Um objetivo útil identifica o público, a tarefa e a ajuda de que você espera precisar. Isso é mais prático do que uma promessa ampla de “ficar fluente”.']),
            ('Rever o trabalho', ['Compare tentativas iniciais e recentes e converse sobre onde mais apoio seria útil. Resultados oficiais de provas são emitidos pela instituição examinadora, não por uma aula de prática.'])], 'Planeje seu curso')
    },
    '/school/standards/': {
        'en': ('Academic standards', 'You should be able to ask why a course was recommended, who will teach it and what evidence supports the teacher’s feedback.', [
            ('Confirm the teacher', ['Ask about the teacher’s relevant training and experience with your kind of work. A specialist request needs a conversation and a confirmed match before the school accepts it.']),
            ('Keep the brief current', ['If an exam specification or employer’s instructions change, bring the latest version. Check that the agreed focus still fits what you need to do.']),
            ('Explain a judgement', ['Ask which criteria were used and for an example from your work. A practice score is a teacher’s estimate; it is not an official examination result.']),
            ('Review a difference in expectations', ['Keep the original course outline and recent feedback. If the scope or assessment differs from what you agreed, ask the school to review it with you.'])], 'Read the assessment policy'),
        'pt': ('Critérios acadêmicos', 'Você deve poder perguntar por que um curso foi recomendado, quem vai ensinar e quais evidências apoiam o feedback do professor.', [
            ('Confirmar o professor', ['Pergunte sobre a formação relevante e a experiência do professor com o tipo de trabalho que você precisa fazer. Um pedido especializado exige conversa e confirmação da combinação antes de ser aceito.']),
            ('Manter o objetivo atualizado', ['Se as regras de uma prova ou as instruções de uma empresa mudarem, traga a versão mais recente. Confirme se o foco combinado continua adequado à sua necessidade.']),
            ('Explicar uma avaliação', ['Pergunte quais critérios foram usados e peça um exemplo no seu trabalho. Uma nota de prática é uma estimativa do professor, não um resultado oficial de exame.']),
            ('Rever uma diferença de expectativa', ['Guarde o plano inicial do curso e o feedback recente. Se o escopo ou a avaliação forem diferentes do combinado, peça à escola uma revisão.'])], 'Leia a política de avaliação')
    },
    '/school/environment/': {
        'en': ('Where we meet', 'Online lessons work best when you can hear the conversation clearly and see the work your teacher is referring to. A few small choices can make the session easier.', [
            ('A workable online space', ['Check the joining instructions in your confirmation. For writing, it can help to keep your draft and the teacher’s comments visible together.']),
            ('Privacy and access choices', ['Use headphones in a shared space if you can. Agree before recording, and tell the teacher if you need to keep your camera off or use a different format.']),
            ('A practical check', ['Open the agreed file and test your microphone before the lesson. If the connection fails, write with the session time and the error you saw so the school can help.'])], 'Prepare for an online lesson'),
        'pt': ('Onde nos encontramos', 'As aulas on-line funcionam melhor quando você consegue ouvir a conversa e ver o material a que o professor se refere. Algumas escolhas simples podem facilitar o encontro.', [
            ('Um espaço on-line adequado', ['Confira as instruções de acesso na confirmação. Para escrever, pode ser útil deixar o rascunho e os comentários do professor visíveis ao mesmo tempo.']),
            ('Privacidade e acessibilidade', ['Se puder, use fones em um ambiente compartilhado. Combine qualquer gravação antes e avise se precisar manter a câmera desligada ou usar outro formato.']),
            ('Uma verificação prática', ['Abra o arquivo combinado e teste o microfone antes da aula. Se a conexão falhar, escreva informando o horário do encontro e a mensagem de erro para que a escola possa ajudar.'])], 'Prepare-se para uma aula on-line')
    },
    '/school/international/': {
        'en': ('Studying from abroad', 'You can arrange online study before a move, while waiting for an academic decision or after arriving in Brazil. Start with the language task that matters most.', [
            ('Before a move', ['If your plans are uncertain, ask about a shorter initial arrangement. A regular weekly time may be easier to choose once your routine is clearer.']),
            ('Choose a language by the task', ['English tuition can support university applications and professional communication. Portuguese can begin with everyday conversations or a course of study in Brazil.']),
            ('Plan across time zones', ['Include your current time zone and the date you have in mind. Daylight-saving changes can shift the local time, so check the confirmed appointment carefully.']),
            ('Check documentation needs', ['Ask the receiving institution which study details it needs. The school can explain what its records may confirm before you commit to tuition.'])], 'Ask about study from abroad'),
        'pt': ('Estude a partir do exterior', 'Você pode organizar aulas on-line antes de uma mudança, enquanto aguarda uma decisão acadêmica ou depois de chegar ao Brasil. Comece pela tarefa mais importante.', [
            ('Antes de uma mudança', ['Se seus planos ainda forem incertos, pergunte sobre um período inicial mais curto. Talvez seja mais fácil escolher um horário semanal depois que a rotina estiver definida.']),
            ('Escolher o idioma pela tarefa', ['As aulas de inglês podem apoiar candidaturas universitárias e comunicação profissional. O português pode começar por conversas do cotidiano ou por um curso no Brasil.']),
            ('Planejar entre fusos horários', ['Informe seu fuso atual e a data que tem em mente. Mudanças de horário de verão podem alterar a hora local; confira com atenção o encontro confirmado.']),
            ('Conferir documentos necessários', ['Pergunte à instituição que receberá os documentos quais informações de estudo ela exige. Antes da matrícula, a escola pode explicar o que seus registros conseguem comprovar.'])], 'Consulte sobre estudar do exterior')
    },
    '/about/benefits/': {
        'en': ('Why study privately?', 'Individual tuition is useful when you need room to follow a question where it leads. It is one option, and the right choice depends on your goal, time and budget.', [
            ('Time for a second attempt', ['You can pause halfway through an interview answer, discuss why it felt awkward and try it again while the details are fresh.']),
            ('Direct access to the teacher', ['Ask about the teacher’s experience with your exam or professional setting before agreeing to a schedule. The lesson can then be planned around the work you actually need to do.']),
            ('Feedback you can examine', ['Look at student comments about pace, notes and feedback. Individual lessons do not guarantee a particular result; they give the teacher room to respond to your work.'])], 'Read student reviews'),
        'pt': ('Por que estudar individualmente?', 'A aula individual é útil quando você precisa de espaço para seguir uma dúvida até onde ela levar. É uma opção; a escolha certa depende do objetivo, do tempo e do orçamento.', [
            ('Tempo para tentar de novo', ['Você pode parar no meio de uma resposta de entrevista, conversar sobre o que ficou estranho e tentar outra vez enquanto os detalhes ainda estão recentes.']),
            ('Contato direto com o professor', ['Pergunte sobre a experiência do professor com sua prova ou contexto profissional antes de combinar os horários. Assim, a aula pode ser planejada para o trabalho que você realmente precisa fazer.']),
            ('Um feedback que você pode avaliar', ['Leia o que os alunos comentam sobre ritmo, anotações e feedback. A aula individual não garante um resultado específico; ela dá ao professor espaço para responder ao seu trabalho.'])], 'Leia as avaliações dos alunos')
    },
    '/reviews/': {
        'en': ('Reviews of English with Ashlyn', 'Read comments students have authorised us to share, in the languages and under the names they chose. Use the search and filters to find an experience relevant to you.', [
            ('Search by the experience you want to understand', ['Try a term such as IELTS, interview or feedback. Some students describe a first meeting; others look back on a longer period of study.']),
            ('Read each rating beside its comment', ['A rating belongs to the review shown with it. A student may have written more than once, so the number of entries is not a count of unique students.']),
            ('About this collection', ['These selected comments concern English lessons with Ashlyn. For a correction or a request to withdraw a particular entry, contact the school privately.'])], 'Ask Ashlyn about a lesson'),
        'pt': ('Avaliações das aulas de inglês com Ashlyn', 'Leia comentários que os alunos autorizaram a compartilhar, nos idiomas e com os nomes escolhidos por eles. Use a busca e os filtros para encontrar experiências relevantes.', [
            ('Busque a experiência que deseja conhecer', ['Tente termos como IELTS, entrevista ou feedback. Alguns alunos descrevem o primeiro encontro; outros falam de um período mais longo de estudo.']),
            ('Leia cada nota junto do comentário', ['A nota pertence à avaliação exibida ao lado. Um aluno pode ter escrito mais de uma vez; portanto, o número de entradas não representa a quantidade de pessoas diferentes.']),
            ('Sobre esta coleção', ['Estes comentários selecionados são sobre aulas de inglês com Ashlyn. Para pedir correção ou retirada de uma avaliação específica, fale com a escola em particular.'])], 'Fale com a Ashlyn sobre uma aula')
    },
    '/testimonials/': {
        'en': ('In our students’ words', 'These students agreed to share what it felt like to study with Ashlyn. Their comments describe individual experiences, not a typical or promised result.', [
            ('A first lesson', ['Beatriz describes feeling comfortable in a trial lesson and finding that the practice had already been shaped around her needs.'], 'ash-311'),
            ('Preparing for IELTS', ['Hasan wrote about the feedback he received before his Speaking test. His score is his own result; your preparation depends on your starting point and the time available.'], 'ash-162'),
            ('A conversation with room to think', ['Caignard describes talking about films, improvising and using questions to become more precise.'], 'ash-165')], 'Browse all reviews'),
        'pt': ('Na voz dos alunos', 'Estes alunos autorizaram o compartilhamento de suas experiências com Ashlyn. Os comentários são relatos individuais, não representam um resultado típico nem prometido.', [
            ('Uma primeira aula', ['Beatriz conta que se sentiu à vontade numa aula experimental e que a prática já havia sido preparada de acordo com suas necessidades.'], 'ash-311'),
            ('Preparação para o IELTS', ['Hasan escreveu sobre o feedback recebido antes da prova de Speaking. A nota é um resultado individual; sua preparação depende do ponto de partida e do tempo disponível.'], 'ash-162'),
            ('Uma conversa com espaço para pensar', ['Caignard conta que falou sobre filmes, improvisou e usou as perguntas da aula para ser mais preciso.'], 'ash-165')], 'Veja todas as avaliações')
    },
    '/success-stories/': {
        'en': ('What students say changed', 'A result can be a test score, a steadier conversation or the confidence to speak for longer. These are personal accounts; your own measure of progress should fit your goal.', [
            ('A learner’s own exam account', ['Hasan described feedback that helped him prepare for IELTS Speaking and reported his own score. One student’s experience cannot predict another student’s result.'], 'ash-162'),
            ('Confidence built through regular practice', ['Faezeh wrote that she felt more confident and motivated after class, and that the lessons were structured and useful. Small, repeatable changes can matter as much as a single milestone.'], 'ash-164'),
            ('Define a useful change for yourself', ['Name the moment you want to handle differently and choose a sensible date to review it. A test report may give one measure; a personal goal may need another.'], 'ash-005')], 'Discuss your own goal'),
        'pt': ('O que os alunos dizem que mudou', 'Um resultado pode ser uma nota de prova, uma conversa mais firme ou a confiança para falar por mais tempo. Estes são relatos pessoais; sua medida de progresso deve refletir seu objetivo.', [
            ('O relato de uma experiência com prova', ['Hasan descreveu o feedback que o ajudou a se preparar para o Speaking do IELTS e contou seu resultado pessoal. A experiência de um aluno não prevê a de outro.'], 'ash-162'),
            ('Confiança construída com a prática', ['Faezeh escreveu que se sentia mais confiante e motivada depois das aulas, que considerou bem estruturadas e úteis. Pequenas mudanças repetidas podem importar tanto quanto uma única meta.'], 'ash-164'),
            ('Defina uma mudança útil para você', ['Diga qual situação quer enfrentar de outro jeito e escolha uma data razoável para rever o progresso. Uma prova pode oferecer uma medida; um objetivo pessoal pode exigir outra.'], 'ash-005')], 'Converse sobre seu objetivo')
    },
    '/case-studies/': {
        'en': ('How a study plan takes shape', 'The two situations below are illustrative, not client stories. They show why a useful plan starts with the task and the time available, rather than a standard timetable.', [
            ('Two illustrative situations', ['One adult has nine days before a panel interview. Another has several months before beginning a public-facing role in Brazil. Their schedules call for different kinds of preparation.']),
            ('Where each needs support', ['The applicant can give a prepared answer but struggles after an interruption. The future resident can manage a planned presentation but finds a run of short calls tiring.']),
            ('Choose a fitting format', ['A focused rehearsal and review may suit the short deadline. Regular conversation practice may give the second learner time to try changes in daily work. These are examples, not prescriptions.']),
            ('Define a review point', ['The applicant wants to return to an argument after a follow-up question. The second learner wants to complete routine calls independently. Those observable tasks make a first review concrete.'])], 'Plan a course'),
        'pt': ('Como se organiza um plano de estudos', 'As duas situações a seguir são ilustrativas, não histórias de clientes. Elas mostram por que um plano útil começa pela tarefa e pelo tempo disponível, e não por um cronograma padrão.', [
            ('Duas situações ilustrativas', ['Um adulto tem nove dias antes de uma entrevista com banca. Outro tem alguns meses antes de começar uma função de atendimento ao público no Brasil. As agendas pedem preparações diferentes.']),
            ('Onde cada pessoa precisa de apoio', ['O candidato consegue dar uma resposta preparada, mas tem dificuldade quando é interrompido. O futuro residente faz uma apresentação planejada, mas se cansa com uma sequência de ligações curtas.']),
            ('Escolher um formato adequado', ['Um ensaio focado seguido de revisão pode servir ao prazo curto. A prática regular de conversação pode dar ao segundo aluno tempo para testar mudanças no trabalho cotidiano. São exemplos, não recomendações fixas.']),
            ('Definir um momento de revisão', ['O candidato quer retomar um argumento após uma pergunta complementar. O segundo aluno quer concluir ligações rotineiras sem ajuda de um colega. Essas tarefas observáveis tornam concreta a primeira revisão.'])], 'Planeje um curso')
    }
}

QUOTES = {
    'ash-311': 'She is very nice! I felt very comfortable talking to her! It was a trial lesson and she already brought a practice based on my needs.',
    'ash-162': "Ash's class was super helpful in boosting my IELTS Speaking score to an 8.5. She provided key feedback that made all the difference on test day.",
    'ash-165': 'Ashlyn prepared some questions about the films to lead the class. It was great because I talked a lot. I also improvised a lot and the questions pushed me to be more precise.',
    'ash-164': 'Ashlyn is friendly, professional, and very supportive. The lessons are well-structured, and I always learn something useful. I feel more confident and motivated after each class.',
    'ash-005': 'What I love about working with her is the ease with which she adapts to your needs and how thoughtfully she provides feedback.'
}
REVIEWS = {row['id']: row for row in json.loads((HERE / 'english-reviews.json').read_text())}


def _replace(node, value):
    for child in list(node):
        node.remove(child)
    node.text = value


def _quote(parent, review_id, pt):
    row = REVIEWS[review_id]
    figure = etree.SubElement(parent, 'figure', {'class': 'voice'})
    block = etree.SubElement(figure, 'blockquote')
    block.text = QUOTES[review_id]
    caption = etree.SubElement(figure, 'figcaption')
    caption.text = row['name'] + ' · '
    link = etree.SubElement(caption, 'a', href=('/pt-br' if pt else '') + '/reviews/')
    link.text = 'Avaliações de alunos de inglês' if pt else 'English student reviews'


def apply(doc, route, pt):
    """Replace generic source copy with the complete, matched bilingual page."""
    if route not in PAGES:
        return False
    language = 'pt' if pt else 'en'
    title, lead, sections, action = PAGES[route][language]
    main = doc.xpath('//main')[0]
    main.classes.add('about-editorial')
    heading = main.xpath('.//h1')[0]
    _replace(heading, title)
    lead_node = main.xpath('./div[@class="front"]//div[@class="lead"]/p[1] | ./section[contains(@class,"hero")]//p[@class="intro"] | ./div[@class="front"]//p[@class="intro"]')
    if lead_node:
        _replace(lead_node[0], lead)

    head = doc.find('head')
    seo_title = title + ' · ASH-TRA'
    if route == '/school/teachers/ashlyn/':
        seo_title = ('Meet Ashlyn, English teacher and IELTS tutor · ASH-TRA' if not pt else 'Conheça Ashlyn, professora de inglês e IELTS · ASH-TRA')
    elif route == '/reviews/':
        seo_title = ('English lesson reviews with Ashlyn · ASH-TRA' if not pt else 'Avaliações de inglês com Ashlyn · ASH-TRA')
    head.find('title').text = seo_title
    for meta in head.xpath('//meta[@name="description" or @property="og:description" or @name="twitter:description"]'):
        meta.set('content', lead)
    for meta in head.xpath('//meta[@property="og:title" or @name="twitter:title"]'):
        meta.set('content', seo_title)
    for script in head.xpath('.//script[@type="application/ld+json"]'):
        try:
            graph = json.loads(script.text or '{}')
        except json.JSONDecodeError:
            continue
        for item in graph.get('@graph', []):
            if item.get('@id', '').endswith('#page') or item.get('@type') in ('AboutPage', 'ProfilePage'):
                item['name'] = title
                item['description'] = lead
            if item.get('@type') == 'BreadcrumbList' and item.get('itemListElement'):
                item['itemListElement'][-1]['name'] = title
        script.text = json.dumps(graph, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')

    current = main.xpath('./nav[contains(@class,"trail")]/*[@aria-current="page"]')
    if current:
        _replace(current[-1], title)

    chapters = main.xpath('./div[@class="chapters"] | ./div[@class="editorial-note"]')
    if chapters:
        container = chapters[0]
        container.set('class', 'chapters')
        for child in list(container):
            container.remove(child)
    else:
        container = html.Element('div', {'class': 'chapters'})
        finish = main.xpath('./div[@class="finish"]')
        main.insert(main.index(finish[0]) if finish else len(main), container)

    brief = doc.get('data-brief', main.get('data-brief', '0'))
    for number, item in enumerate(sections, 1):
        section_title, paragraphs, *optional_quote = item
        section = etree.SubElement(container, 'section', {
            'class': 'chapter', 'id': f'chapter-{number}',
            'data-content-id': f'page.{int(brief):03d}.section.{number}',
            'data-about-section': str(number)
        })
        folio = etree.SubElement(section, 'span', {'class': 'folio', 'aria-hidden': 'true'})
        folio.text = f'{number:02d}'
        etree.SubElement(section, 'h2').text = section_title
        prose = etree.SubElement(section, 'div', {'class': 'prose'})
        for paragraph in paragraphs:
            etree.SubElement(prose, 'p').text = paragraph
        if optional_quote:
            _quote(prose, optional_quote[0], pt)

    for link in main.xpath('./div[@class="finish"]//a[contains(concat(" ",normalize-space(@class)," ")," destination ")] | ./div[@class="front"]//a[contains(concat(" ",normalize-space(@class)," ")," invitation ")]'):
        _replace(link, action)
    for link in main.xpath('./div[@class="finish"]//nav[contains(@class,"connections")]//a'):
        target = link.get('href', '').split('?', 1)[0]
        if target.startswith('/pt-br/'):
            target = target[6:]
        if target in PAGES:
            _replace(link, PAGES[target][language][0])
    return True
