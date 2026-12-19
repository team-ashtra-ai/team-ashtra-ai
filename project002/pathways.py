"""Bilingual decision guides and academic pathways. No unconfirmed products."""
from catalog import page, SERVICES
from content import E, P, EN, PT, ORG, EC, PC, PRICE, WEEKLY, availability, boundary, fee_note

page('schools/', ORG, 'Compare the schools|Compare as escolas',
     'Start with the language you want to use. You can read either school’s information in English or Brazilian Portuguese.|Escolha o idioma que deseja estudar. Você pode ler as informações das duas escolas em inglês ou em português brasileiro.',
     ('English for a specific goal|Inglês para um objetivo específico',
      f'Already use English? Bring a task to a private online lesson. Choose exam practice, academic writing, an application, an interview or advanced conversation. The hourly rate is {PRICE}.|Se você já usa o inglês, leve uma tarefa para a aula individual online. Escolha entre preparação para prova, escrita acadêmica, candidatura, entrevista ou conversação avançada. A hora custa {PRICE}.'),
     ('Brazilian Portuguese for daily life|Português brasileiro para o dia a dia',
      f'Start with greetings or build on what you know. In the intensive plan, five three-hour classes come to {WEEKLY} per week in tuition. Check the available format, dates and any document fee before you choose.|Comece pelos cumprimentos ou aprofunde o que já sabe. Na proposta intensiva, cinco aulas de três horas somam {WEEKLY} por semana. Confira modalidade, datas e eventuais taxas de documentação antes de escolher.'),
     ('Can I study both?|Posso estudar os dois idiomas?',
      'Ask the Portuguese School about a combined plan. Say which skills matter most and how much time you have for each language. Confirm the hours and fees for each part in a written proposal.|Consulte a Escola de Português sobre um plano combinado. Diga quais habilidades são prioritárias e quanto tempo tem para cada idioma. Confirme a carga horária e os valores de cada parte na proposta escrita.'),
     links=(E,P,E+'pricing/','prices/',E+'faq/','faq/','contact/'))

page('questions/',ORG,'Getting started|Primeiros passos',
     'Tell us where you want to use the language. A meeting, a test and a move to Brazil each call for a different first lesson.|Conte onde você quer usar o idioma. Uma reunião, uma prova e uma mudança para o Brasil pedem primeiras aulas diferentes.',
     ('I need to speak at work. Where should I start?|Quero falar melhor no trabalho. Por onde começo?',
      'For English, choose advanced conversation if you lead calls or present ideas. For a selection process, try a mock interview. For Portuguese, describe your workplace and the kind of conversation you need to follow.|No inglês, escolha conversação avançada se você conduz reuniões ou apresenta ideias. Para um processo seletivo, experimente uma entrevista simulada. No português, descreva seu trabalho e as conversas que precisa acompanhar.'),
     ('Can I ask a question in Portuguese about English lessons?|Posso tirar dúvidas em português sobre as aulas de inglês?',
      'Yes. Open the English School and select Português. Choosing English on a Portuguese course page also keeps you on that course.|Sim. Entre na Escola de Inglês e selecione Português. Se escolher English na página de um curso de português, você também continua no mesmo curso.'),
     ('What should I prepare?|O que preciso preparar?',
      'Write down your main goal, what you can do on your own and when you are available. For exam preparation, add the test version and date if known. Avoid sending private documents at this stage.|Anote seu principal objetivo, o que já consegue fazer sem ajuda e os horários disponíveis. Se estiver se preparando para uma prova, inclua a versão e a data, se souber. Evite enviar documentos pessoais nesta etapa.'),
     ('Does an enquiry reserve a time?|O pedido já reserva um horário?',
      'Wait for the school to confirm the time and conditions in writing. Mention the time zone of any times you suggest.|Aguarde a confirmação do horário e das condições por escrito. Ao sugerir horários, informe também seu fuso.'),
     links=(E+'faq/','faq/','contact/','accessibility/'),kind='faq')

page(E+'getting-started/',EN,'Starting English lessons|Como começar as aulas de inglês',
     'What would you like to do more confidently by the end of your first lesson? Choose a task you can try twice.|O que você gostaria de fazer com mais segurança no fim da primeira aula? Escolha uma tarefa que possa repetir.',
     ('Check your starting point|Veja seu ponto de partida',
      'Describe your work or studies in English for one minute. Then explain a recent decision and answer a follow-up question. Where did you need help? This is a self-check for adults with some English, without a formal level or score.|Descreva seu trabalho ou seus estudos em inglês por um minuto. Depois, explique uma decisão recente e responda a uma pergunta sobre ela. Onde precisou de ajuda? Esta autoavaliação é para adultos que já têm alguma base e não atribui nota nem nível oficial.'),
     ('Decide on a focus|Defina o foco',
      'Describe what you want to achieve, what gets in the way and any deadline. For a general fluency goal, give an example of a conversation you want to follow. Ask for a consultation if several options fit.|Informe o objetivo, a situação que causa dificuldade e o prazo, se houver. Se quiser melhorar a fluência em geral, dê um exemplo de conversa que deseja acompanhar. Se várias opções servirem, peça uma conversa inicial.'),
     ('Plan the first hour|Planeje a primeira hora',
      f'Confirm the online meeting details, {PRICE} hourly rate, payment and rescheduling terms. Bring a short sample you may share. You can use a fictional scenario instead of exposing workplace or academic records.|Confirme o acesso à aula online, o valor de {PRICE} por hora e as condições de pagamento e remarcação. Traga um exemplo curto que possa compartilhar. Se preferir, crie uma situação fictícia para proteger dados acadêmicos ou do trabalho.'),
     ('Review the next attempt|Compare as tentativas',
      'For a meeting, the goal might be to summarise a disagreement and propose an action. Repeat the task after feedback. Ask a listener to identify the problem, the options and your next step. Practise the point they missed before the next lesson.|Em uma reunião, a meta pode ser resumir uma divergência e propor uma ação. Repita a tarefa depois do feedback. Peça a alguém que identifique o problema, as opções e o próximo passo. Pratique o ponto que faltou até a próxima aula.'),
     ('When to arrange a lesson|Quando marcar uma aula',availability),
     links=(EC+'?intent=consultation',EC+'?intent=lesson',EC+'?intent=application',E+'pricing/',E+'resources/',E+'faq/'))

page(E+'study-guide/',EN,'Independent English practice|Estudo autônomo de inglês',
     'Choose one exercise for the coming week. Keep the first version so you can compare it with your revision.|Escolha uma atividade para esta semana. Guarde a primeira versão para poder compará-la com a revisão.',
     ('Speaking practice in three parts|Prática oral em três partes',
      'First, say when you last used a public library. Next, describe a place where you work well and what makes it suitable. Finally, discuss whether councils should invest more in quiet study spaces. Give a reason and consider a counterexample.|Primeiro, conte em inglês quando usou uma biblioteca pública pela última vez. Depois, descreva um lugar onde você trabalha bem e explique por quê. Por fim, discuta se as prefeituras deveriam investir mais em espaços silenciosos de estudo. Justifique e considere um contraexemplo.'),
     ('Reading your practice feedback|Como interpretar o feedback',
      'Separate what the listener understood from what you intended. For speaking, review fluency, organisation, vocabulary, grammar and pronunciation. For writing, check coverage of the task, cohesion, vocabulary and grammatical control. Write a concrete change beside each comment. Keep official test results separate from tutor feedback.|Compare o que a pessoa entendeu com o que você quis dizer. Na fala, observe fluência, organização, vocabulário, gramática e pronúncia. Na escrita, avalie se atendeu à proposta, além de coesão, vocabulário e controle gramatical. Anote uma alteração concreta por comentário. Separe o feedback da professora dos resultados oficiais.'),
     ('Writing for a specific reader|Escrita para um leitor específico',
      'Try two versions of the same issue. In a letter, ask the library to extend evening hours and explain who would benefit. In an essay, weigh that proposal against paying for more weekend staff. Compare the opening lines. Which version needs a direct request?|Escreva em inglês sobre o mesmo problema de duas formas. Na carta, peça à biblioteca que estenda o horário à noite e explique quem se beneficiaria. Na redação, compare essa proposta com a contratação de mais funcionários para o fim de semana. Qual abertura precisa de um pedido direto?'),
     ('From source to short presentation|Da fonte à apresentação',
      'Read a paragraph from your field. Write a claim, cite the strongest evidence and add a limitation. Explain it in one minute to a non-specialist. Replace a vague verb such as “shows” with “estimates”, “reports” or “suggests” only if the source supports it.|Leia um parágrafo da sua área. Apresente uma afirmação, cite a evidência mais forte e aponte uma limitação. Explique em inglês em um minuto a alguém de outra área. Troque “shows” por “estimates”, “reports” ou “suggests” apenas quando a fonte justificar.'),
     ('From application to interview|Da candidatura à entrevista',
      'Choose one real experience from your application. Explain your contribution, then answer “What would you do differently now?” Make the link to the programme or job explicit. A listener should understand both what you did and what you learned.|Escolha uma experiência real da candidatura. Explique sua contribuição e responda a “What would you do differently now?” Relacione o episódio ao curso ou à vaga. Quem ouve precisa entender o que você fez e o que aprendeu.'),
     ('A debate for a remote team|Debate para uma equipe remota',
      'Should all meetings have written minutes? Argue both sides. A colleague says, “We need fewer forms.” Acknowledge the concern before proposing a change. Try “I agree that paperwork takes time. Could we record just the decision and the owner?” Repeat next week with a different topic.|Toda reunião precisa de ata? Defenda os dois lados em inglês. Um colega diz “We need fewer forms.” Reconheça a preocupação antes de sugerir uma mudança. Experimente “I agree that paperwork takes time. Could we record just the decision and the owner?” Repita na semana seguinte com outro assunto.'),
     links=tuple(E+s+'/' for s in SERVICES)+(E+'resources/',),kind='practice')

page(P+'learning-path/',PT,'Where to start in Portuguese|Por onde começar no português',
     'Find a starting point by looking at what you can already do. Bring one example to your course discussion.|Observe o que já consegue fazer para escolher um ponto de partida. Leve um exemplo para a conversa com a escola.',
     ('First words|Primeiras palavras',
      'Listen to a short introduction and ask someone to repeat a name. Try “Pode soletrar, por favor?” Write the letters and check them aloud. A simple class directory gives you several chances to practise.|Ouça uma apresentação curta e peça que a pessoa repita o nome. Experimente “Pode soletrar, por favor?” Anote as letras e confirme em voz alta. Pratique com uma lista fictícia de colegas.'),
     ('Everyday exchanges|Conversas do cotidiano',
      'Compare two rental listings. Read the monthly amounts, ask which bills are included and leave a short message requesting a viewing. Practise the difference between “fica perto” and “fica longe”.|Compare dois anúncios de aluguel. Leia os valores mensais, pergunte quais contas estão incluídas e deixe uma mensagem curta pedindo uma visita. Pratique a diferença entre “fica perto” e “fica longe”.'),
     ('Explaining a problem|Como explicar um problema',
      'Tell a service desk what happened, what you have tried and what you need next. Compare “eu costumava receber” with “ontem recebi”. Write a short follow-up that includes a date and a clear question.|Explique ao atendimento o que aconteceu, o que já tentou e o que ainda precisa. Compare “eu costumava receber” e “ontem recebi”. Escreva uma mensagem curta com uma data e uma pergunta clara.'),
     ('Beyond everyday exchanges|Além das conversas do dia a dia',
      'If you already manage familiar tasks, compare two accounts of a local event. Summarise both, identify a difference in emphasis and defend your interpretation. Ask which extension units fit your needs before committing.|Se já lida bem com situações conhecidas, compare dois relatos de um evento local. Resuma as duas versões, identifique uma diferença de enfoque e defenda sua interpretação. Pergunte quais unidades de extensão atendem ao seu objetivo antes de contratar.'),
     ('Portfolio and feedback|Portfólio e feedback',
      'Keep a first attempt, a corrected version and a note on the change. Use a menu, map, timetable or short recording that you have permission to use. Review what you understood, how you responded and what to try next.|Guarde a primeira tentativa, a versão corrigida e uma nota sobre a mudança. Use um cardápio, mapa, horário ou áudio que tenha autorização para usar. Reveja o que entendeu, como respondeu e o que quer tentar na próxima vez.'),
     links=('study/',P+'resources/','consultation/','process/'))

page(P+'documents/',PT,'School documents and attendance|Documentos escolares e frequência',
     'Ask which records are available for your course and when the school can prepare them.|Consulte quais registros estão disponíveis para o seu curso e quando a escola poderá prepará-los.',
     ('Before enrolment|Antes da matrícula',
      'Who needs the document, which dates should it cover and when is it due? Confirm the proposed course dates, teaching hours and format first. Wait for a secure channel before sending identification.|Informe quais dados o destinatário solicita, o prazo e o período de estudos. Confirme primeiro as datas, a carga horária e a modalidade propostas. Aguarde um canal seguro antes de enviar documentos pessoais.'),
     ('What a school can confirm|O que a escola pode confirmar',boundary),
     ('Attendance and completion|Frequência e conclusão',
      'Check class and assessment records regularly. If an entry looks wrong, identify the session and ask the school to review it. Completion documents depend on the agreed course conditions and verified records. A quotation alone is insufficient.|Confira regularmente os registros de aula e avaliação. Se houver uma divergência, identifique a aula e peça a revisão. A emissão de documentos de conclusão depende das condições acordadas e da verificação dos registros. Um orçamento, por si só, não comprova matrícula.'),
     ('Administration costs|Custos administrativos',fee_note),
     links=(PC,'prices/','terms/','support/'))
