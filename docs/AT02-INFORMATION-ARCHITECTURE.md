# AT02 — information architecture (candidate)

2026-12-18. The implemented review build is under `project002/`. See [Phase A](PHASE-A.md) and [the complete crosswalk](phase-a/inventory.md) for current status. Unpublished local work still needs comparison. Source: founder inventory in HQ, blob a861b046c6c1b96d0e37b451ddacb80a24e62833. All 235 IDs accounted for; classifications retained. Do not treat proposals as approved offers.

## Routing rules
English interface uses unprefixed paths; Brazilian Portuguese interface uses /pt-br/ followed by the same stable path (root becomes /pt-br/). School and locale are independent. The build follows this convention. Compare the unpushed checkout before combining any changes. Preserve all 79 legacy sitemap URLs in AT01; no redirects activated. Existing Portuguese routes /study/, /brazil/, /process/, /support/, /prices/, /faq/, /apply/, /consultation/, /payments/ and /blog/ remain accessible; new school navigation links to them rather than duplicating English content. Shared policies /privacy/, /terms/, /cookies/, /accessibility/ remain canonical. The 50 English articles link to PT-BR exercises with explicit labels and no translation metadata. Private states are not indexed.

## Navigation
Parent: Schools, About, Resources, Contact. English: Services (six), IELTS overview, About Ashlyn, Reviews, Pricing, FAQ, Resources, Enquire. Portuguese: Programmes, Curriculum, Brazil, Admissions, Support, Pricing, FAQ, Resources, Apply. Footer: school links, policies, contact, accessibility and sitemap. Preserve legacy mission and values routes. Shared school chooser and independent locale selector on every public template.

## Founder inventory destination pairs
| ID | English | PT-BR |
|---|---|---|
| A01 | / | /pt-br/ |
| A03 | /about/ | /pt-br/about/ |
| A17 | /contact/ | /pt-br/contact/ |
| A18 | /resources/ | /pt-br/resources/ |
| P01 | /portuguese/ | /pt-br/portuguese/ |
| P76 | /portuguese/resources/ | /pt-br/portuguese/resources/ |
| E001 | /english/ | /pt-br/english/ |
| E003 | /english/about-ashlyn/ | /pt-br/english/about-ashlyn/ |
| E011 | /english/ielts/ | /pt-br/english/ielts/ |
| E014 | /english/ielts-speaking/ | /pt-br/english/ielts-speaking/ |
| E019 | /english/ielts-writing/ | /pt-br/english/ielts-writing/ |
| E034 | /english/academic-writing/ | /pt-br/english/academic-writing/ |
| E048 | /english/university-applications/ | /pt-br/english/university-applications/ |
| E063 | /english/interview-preparation/ | /pt-br/english/interview-preparation/ |
| E075 | /english/advanced-communication/ | /pt-br/english/advanced-communication/ |
| E100 | /english/pricing/ | /pt-br/english/pricing/ |
| E103 | /english/faq/ | /pt-br/english/faq/ |
| E106 | /english/contact/ | /pt-br/english/contact/ |
| E109 | /english/resources/ | /pt-br/english/resources/ |

## Complete classification register
- Destination: 19
- Section: 102
- Link: 5
- Verify: 28
- Later: 9
- Protect: 16
- State: 6
- Guide: 42
- Action: 8

| ID | English title | PT-BR title | Disposition / owner |
|---|---|---|---|
| A01 | Home | Início | Destination · parent home |
| A02 | Our Schools | Nossas escolas | Section · school comparison on Home |
| A03 | About ASH-TRA | Sobre a ASH-TRA | Destination · institutional About |
| A04 | Meet Ashlyn | Conheça Ashlyn | Link · About Ashlyn E003 |
| A05 | Our Story | Nossa história | Section · About A03 |
| A06 | Mission, Vision & Values | Missão, visão e valores | Section · About A03 |
| A07 | Our Learning Approach | Nossa abordagem de ensino | Section · About A03 |
| A08 | Why Choose ASH-TRA? | Por que escolher a ASH-TRA? | Section · About A03 |
| A09 | Student Reviews | Avaliações de alunos | Section · reviews filtered by school |
| A10 | Student Experiences | Experiências de alunos | Verify · consent for student stories |
| A11 | Find Your Learning Path | Encontre seu caminho de aprendizagem | Section · school comparison on Home |
| A12 | Compare Our Schools | Compare nossas escolas | Section · school comparison on Home |
| A13 | Pricing & Learning Options | Preços e opções de estudo | Section · compare rates and link to P67 and E100 |
| A14 | Educational Partnerships | Parcerias educacionais | Later · partnership demand |
| A15 | Educational Coordinators | Coordenadores educacionais | Later · partnership demand |
| A16 | Frequently Asked Questions | Perguntas frequentes | Section · direct to school FAQs |
| A17 | Contact ASH-TRA | Fale com a ASH-TRA | Destination · choose one of two forms |
| A18 | Resources & Insights | Recursos e artigos | Destination · shared resource directory |
| A19 | Privacy Policy | Política de privacidade | Protect · institutional policy |
| A20 | Terms of Service | Termos de serviço | Protect · institutional policy |
| A21 | Cookie Policy | Política de cookies | Protect · institutional policy |
| A22 | Payment Policy | Política de pagamentos | Verify · relevant terms by school |
| A23 | Cancellation & Rescheduling Policy | Política de cancelamento e remarcação | Verify · relevant terms by school |
| A24 | Refund Policy | Política de reembolso | Verify · relevant terms by school |
| A25 | Accessibility Statement | Declaração de acessibilidade | Protect · institutional policy |
| A26 | Website Sitemap | Mapa do site | Verify · existing navigation need |
| A27 | Thank You | Agradecimento | State · school-specific receipt |
| A28 | Page Not Found | Página não encontrada | State · recovery and navigation |
| P01 | Brazilian Portuguese School | Escola de português brasileiro | Destination · Portuguese home |
| P02 | About Our Portuguese School | Sobre nossa escola de português | Section · Portuguese home |
| P03 | Why Learn Brazilian Portuguese? | Por que aprender português brasileiro? | Section · Portuguese home |
| P04 | Why Study With ASH-TRA? | Por que estudar com a ASH-TRA? | Section · Portuguese home |
| P05 | Our Portuguese Teaching Approach | Como ensinamos português | Section · Portuguese home |
| P06 | Portuguese Student Reviews | Avaliações de alunos de português | Verify · cleared Portuguese reviews |
| P07 | Who Our Programmes Are For | Para quem são nossos programas | Section · Portuguese home |
| P08 | Your Portuguese Learning Journey | Sua jornada de aprendizagem de português | Section · Portuguese home |
| P09 | Portuguese Programmes | Programas de português | Protect · programme overview |
| P10 | Portuguese for Beginners | Português para iniciantes | Section · verified levels P23 |
| P11 | Elementary Portuguese | Português básico | Section · verified levels P23 |
| P12 | Intermediate Portuguese | Português intermediário | Section · verified levels P23 |
| P13 | Advanced Portuguese | Português avançado | Section · verified levels P23 |
| P14 | Intensive Portuguese | Português intensivo | Verify · intensive timetable |
| P15 | Regular Portuguese Programmes | Cursos regulares de português | Verify · approved delivery format |
| P16 | Individual Portuguese Lessons | Aulas individuais de português | Verify · approved delivery format |
| P17 | Online Portuguese Lessons | Aulas de português online | Verify · approved delivery format |
| P18 | Portuguese Immersion | Imersão em português | Verify · approved delivery format |
| P19 | Compare Study Options | Compare as opções de estudo | Section · programme options P09 |
| P20 | Programme Duration & Study Hours | Duração e carga horária | Verify · timetable and teaching hours |
| P21 | Programme Calendar | Calendário do programa | Verify · timetable and teaching hours |
| P22 | Portuguese Curriculum | Conteúdo programático de português | Protect · curriculum |
| P23 | Portuguese Language Levels | Níveis de proficiência em português | Section · curriculum P22 |
| P24 | Portuguese Speaking Skills | Expressão oral em português | Section · curriculum P22 |
| P25 | Portuguese Listening Skills | Compreensão oral em português | Section · curriculum P22 |
| P26 | Portuguese Reading Skills | Leitura em português | Section · curriculum P22 |
| P27 | Portuguese Writing Skills | Escrita em português | Section · curriculum P22 |
| P28 | Portuguese Grammar & Vocabulary | Gramática e vocabulário em português | Section · curriculum P22 |
| P29 | Brazilian Pronunciation | Pronúncia do português brasileiro | Section · curriculum P22 |
| P30 | Assessment & Learning Progress | Avaliação e acompanhamento da aprendizagem | Section · curriculum P22 |
| P31 | Learning Materials | Materiais didáticos | Section · curriculum P22 |
| P32 | Portuguese Placement Assessment | Teste de nivelamento de português | Verify · existing assessment |
| P33 | Portuguese for Life in Brazil | Português para viver no Brasil | Section · audience and goals P01 |
| P34 | Portuguese for Foreigners | Português para estrangeiros | Section · audience and goals P01 |
| P35 | Portuguese for Relocation | Português para quem vai se mudar para o Brasil | Section · audience and goals P01 |
| P36 | Portuguese for Everyday Communication | Português para o dia a dia | Guide · practical Portuguese |
| P37 | Portuguese for International Students | Português para estudantes internacionais | Section · audience and goals P01 |
| P38 | Portuguese for Professionals | Português para profissionais | Section · audience and goals P01 |
| P39 | Portuguese for Brazilian Families & Partners | Português para quem tem família ou parceiro no Brasil | Section · audience and goals P01 |
| P40 | Portuguese for Cultural Integration | Português para integração cultural | Guide · practical Portuguese |
| P41 | Portuguese for Travel | Português para viagens | Guide · practical Portuguese |
| P42 | Portuguese for Long-Term Residents | Português para quem já mora no Brasil | Section · audience and goals P01 |
| P43 | Study Portuguese in Brazil | Estude português no Brasil | Link · Portuguese home P01 |
| P44 | International Student Guide | Guia do estudante internacional | Protect · student support |
| P45 | Studying in Brazil: Requirements | Requisitos para estudar no Brasil | Verify · school documents and limits |
| P46 | Student Visa Information | Informações sobre o visto de estudante | Verify · school documents and limits |
| P47 | Student Visa & Portuguese Programmes | Visto de estudante e cursos de português | Verify · school documents and limits |
| P48 | Enrolment Documentation | Documentos de matrícula | Verify · school documents and limits |
| P49 | Admission Requirements | Requisitos de admissão | Protect · admissions process |
| P50 | How to Apply | Como se inscrever | Protect · admissions process |
| P51 | Preparing for Your Arrival | Prepare-se para chegar ao Brasil | Section · orientation and support |
| P52 | Student Responsibilities | Responsabilidades do estudante | Verify · programme conditions |
| P53 | Attendance & Academic Requirements | Frequência e requisitos acadêmicos | Verify · programme conditions |
| P54 | Certificates & Course Completion | Certificados e conclusão do curso | Verify · programme conditions |
| P55 | Living in Brazil | Viver no Brasil | Protect · Brazil and cultural learning |
| P56 | Brazilian Culture | Cultura brasileira | Protect · Brazil and cultural learning |
| P57 | Brazilian Customs & Etiquette | Costumes e etiqueta no Brasil | Guide · match existing Brazil blog first |
| P58 | Brazilian Food & Everyday Life | Alimentação e cotidiano no Brasil | Guide · match existing Brazil blog first |
| P59 | Understanding Brazilian Communication | Como os brasileiros se comunicam | Guide · match existing Brazil blog first |
| P60 | Regional Brazilian Portuguese | Variações regionais do português brasileiro | Guide · match existing Brazil blog first |
| P61 | Brazilian Expressions & Slang | Expressões e gírias brasileiras | Guide · match existing Brazil blog first |
| P62 | Cost of Living in Brazil | Custo de vida no Brasil | Guide · check current sources |
| P63 | Accommodation in Brazil | Moradia no Brasil | Guide · check current sources |
| P64 | Transportation in Brazil | Transporte no Brasil | Guide · check current sources |
| P65 | Preparing to Move to Brazil | Prepare-se para morar no Brasil | Guide · match existing Brazil blog first |
| P66 | Brazilian Cultural Calendar | Calendário cultural brasileiro | Guide · match existing Brazil blog first |
| P67 | Portuguese Tuition & Fees | Valores e taxas dos cursos de português | Protect · tuition and conditions |
| P68 | Tuition Calculator | Calculadora de custos do curso | Protect · tuition calculator |
| P69 | Payment Options | Opções de pagamento | Protect · payment process |
| P70 | Portuguese School FAQ | Perguntas frequentes sobre a escola de português | Protect · Portuguese FAQ |
| P71 | Apply to Study Portuguese | Inscreva-se para estudar português | Action · existing application |
| P72 | Portuguese Programme Enquiry | Fale com a escola de português | Action · Portuguese enquiry |
| P73 | Book a Portuguese Lesson | Agende uma aula de português | Verify · availability of individual tuition |
| P74 | Portuguese Student Onboarding | Orientações para novos alunos de português | State · private onboarding |
| P75 | Application Confirmation | Confirmação de inscrição | State · application receipt |
| P76 | Portuguese Learning Resources | Recursos para aprender português | Destination · Portuguese resources |
| P77 | Portuguese Learning Guides | Guias de estudo de português | Section · resources P76 |
| P78 | Portuguese Vocabulary Resources | Vocabulário em português | Section · resources P76 |
| P79 | Portuguese Grammar Resources | Gramática do português | Section · resources P76 |
| P80 | Portuguese Pronunciation Resources | Recursos para praticar a pronúncia em português | Section · resources P76 |
| P81 | Practical Portuguese Exercises | Exercícios práticos de português | Section · resources P76 |
| P82 | Brazilian Culture Articles | Artigos sobre cultura brasileira | Section · resources P76 |
| P83 | Portuguese Learning Blog | Blog de português | Protect · Brazil Study Blog |
| P84 | Free Portuguese Learning Materials | Materiais gratuitos para aprender português | Verify · rights to learning materials |
| E001 | English with Ashlyn | English with Ashlyn | Destination · English home |
| E002 | About the English School | Sobre a escola de inglês | Section · English home |
| E003 | Meet Your English Tutor | Conheça sua professora de inglês | Destination · About Ashlyn |
| E004 | Why Learn English With Ashlyn? | Por que aprender inglês com Ashlyn? | Section · English home |
| E005 | Our English Teaching Approach | Como ensinamos inglês | Section · English home |
| E006 | English Student Reviews | Avaliações de alunos de inglês | Verify · cleared review collection |
| E007 | Who Our English Lessons Are For | Para quem são as aulas de inglês | Section · English home |
| E008 | Your English Learning Journey | Sua jornada de aprendizagem de inglês | Section · English home |
| E009 | Explore English Services | Conheça as opções de aulas de inglês | Section · six-service chooser |
| E010 | How Online English Lessons Work | Como funcionam as aulas de inglês online | Section · English home |
| E011 | IELTS Preparation | Preparação para o IELTS | Destination · IELTS overview |
| E012 | IELTS Academic Preparation | Preparação para o IELTS Academic | Section · IELTS overview |
| E013 | IELTS General Training Preparation | Preparação para o IELTS General Training | Section · IELTS overview |
| E014 | IELTS Speaking Preparation | Preparação para o IELTS Speaking | Destination · IELTS Speaking |
| E015 | IELTS Speaking Mock Tests | Simulados do IELTS Speaking | Section · mock practice E014 |
| E016 | IELTS Speaking Part 1 | IELTS Speaking – Parte 1 | Guide · IELTS Speaking |
| E017 | IELTS Speaking Part 2 | IELTS Speaking – Parte 2 | Guide · IELTS Speaking |
| E018 | IELTS Speaking Part 3 | IELTS Speaking – Parte 3 | Guide · IELTS Speaking |
| E019 | IELTS Writing Preparation | Preparação para o IELTS Writing | Destination · IELTS Writing |
| E020 | IELTS Academic Writing Task 1 | IELTS Academic Writing – Tarefa 1 | Guide · IELTS Writing |
| E021 | IELTS General Writing Task 1 | IELTS General Training Writing – Tarefa 1 | Guide · IELTS Writing |
| E022 | IELTS Writing Task 2 | IELTS Writing – Tarefa 2 | Guide · IELTS Writing |
| E023 | IELTS Writing Feedback | Correção comentada do IELTS Writing | Section · annotated revision E019 |
| E024 | IELTS Speaking Feedback | Feedback sobre o IELTS Speaking | Section · feedback and retry E014 |
| E025 | Understanding IELTS Band Scores | Entenda as notas do IELTS | Guide · IELTS resources |
| E026 | IELTS Speaking Assessment Criteria | Critérios de avaliação do IELTS Speaking | Guide · IELTS resources |
| E027 | IELTS Writing Assessment Criteria | Critérios de avaliação do IELTS Writing | Guide · IELTS resources |
| E028 | IELTS Academic vs General Training | IELTS Academic ou General Training? | Section · IELTS overview |
| E029 | IELTS Study Planning | Plano de estudos para o IELTS | Guide · IELTS resources |
| E030 | IELTS Common Mistakes | Erros comuns no IELTS | Guide · IELTS resources |
| E031 | IELTS Preparation FAQ | Perguntas frequentes sobre a preparação para o IELTS | Section · IELTS overview |
| E032 | Book IELTS Preparation | Agende uma aula de preparação para o IELTS | Action · English form with IELTS selected |
| E033 | Academic English | Inglês acadêmico | Section · academic goals |
| E034 | Academic Writing | Escrita acadêmica em inglês | Destination · Academic Writing |
| E035 | Academic Essay Development | Como desenvolver um ensaio acadêmico | Guide · academic skills |
| E036 | Academic Writing Feedback | Feedback sobre textos acadêmicos | Section · Academic Writing E034 |
| E037 | Essay Structure & Organisation | Estrutura e organização de ensaios | Guide · academic skills |
| E038 | Argumentation & Critical Thinking | Argumentação e pensamento crítico | Guide · academic skills |
| E039 | Academic Vocabulary | Vocabulário acadêmico | Guide · academic skills |
| E040 | Academic Communication | Comunicação acadêmica | Guide · academic skills |
| E041 | Academic Presentation Skills | Apresentações acadêmicas em inglês | Guide · academic skills |
| E042 | Research Writing Skills | Redação de textos de pesquisa | Guide · academic skills |
| E043 | Academic English for Undergraduate Students | Inglês acadêmico para alunos de graduação | Section · Academic Writing E034 |
| E044 | Academic English for Postgraduate Students | Inglês acadêmico para alunos de pós-graduação | Section · Academic Writing E034 |
| E045 | Academic English for International Students | Inglês acadêmico para estudantes internacionais | Section · Academic Writing E034 |
| E046 | Academic Integrity & Responsible AI Use | Integridade acadêmica e uso responsável da IA | Section · Academic Writing E034 |
| E047 | Book Academic English Support | Solicite orientação em inglês acadêmico | Action · English form for academic support |
| E048 | University Application Support | Orientação para candidaturas a universidades | Destination · University Applications |
| E049 | Personal Statement Support | Orientação para o personal statement | Section · application examples E048 |
| E050 | Motivation Letter Support | Orientação para cartas de motivação | Section · application examples E048 |
| E051 | Statement of Purpose Support | Orientação para o statement of purpose | Section · application examples E048 |
| E052 | University Application Essays | Redações para processos seletivos universitários | Section · application examples E048 |
| E053 | Scholarship Application Writing | Redações para bolsas de estudo | Section · application examples E048 |
| E054 | University Interview Preparation | Preparação para entrevistas de admissão | Link · Interview Preparation E063 |
| E055 | Undergraduate Application Support | Candidaturas à graduação | Section · applications E048 |
| E056 | Master's Application Support | Candidaturas ao mestrado | Section · applications E048 |
| E057 | PhD Application Communication Support | Comunicação em candidaturas ao doutorado | Section · applications E048 |
| E058 | International University Preparation | Preparação para estudar em uma universidade no exterior | Guide · university preparation |
| E059 | Application Writing FAQ | Perguntas frequentes sobre textos de candidatura | Section · applications E048 |
| E060 | Book University Application Support | Solicite orientação para sua candidatura | Action · English form for applications |
| E061 | Professional English | Inglês profissional | Section · career goals |
| E062 | English for International Careers | Inglês para carreiras internacionais | Guide · international careers |
| E063 | Job Interview Preparation | Preparação para entrevistas de emprego | Destination · Interview Preparation |
| E064 | English Mock Interviews | Simulações de entrevistas em inglês | Section · interview practice E063 |
| E065 | Behavioural Interview Preparation | Preparação para entrevistas comportamentais | Section · interview practice E063 |
| E066 | Professional Communication | Comunicação profissional | Section · communication E075 |
| E067 | English for Meetings | Inglês para reuniões | Section · communication E075 |
| E068 | English for Presentations | Inglês para apresentações | Section · communication E075 |
| E069 | Workplace Conversation | Conversação no trabalho | Section · communication E075 |
| E070 | Business English Communication | Comunicação empresarial em inglês | Verify · scope within E075 |
| E071 | English for Remote Professionals | Inglês para quem trabalha remotamente | Guide · workplace communication |
| E072 | English for International Job Seekers | Inglês para quem procura emprego no exterior | Guide · workplace communication |
| E073 | Professional English FAQ | Perguntas frequentes sobre inglês profissional | Section · service FAQs |
| E074 | Book Professional English Lessons | Agende uma aula de inglês profissional | Action · English form with career goal |
| E075 | Advanced English Conversation | Conversação avançada em inglês | Destination · Advanced English Communication |
| E076 | English Fluency Development | Desenvolvimento da fluência em inglês | Section · communication E075 |
| E077 | Speaking Confidence | Confiança para falar inglês | Section · communication E075 |
| E078 | Natural English Communication | Comunicação natural em inglês | Section · communication E075 |
| E079 | Vocabulary Development | Ampliação de vocabulário | Section · communication E075 |
| E080 | Pronunciation & Speaking Feedback | Feedback sobre pronúncia e expressão oral | Section · communication E075 |
| E081 | English Discussion & Debate | Discussões e debates em inglês | Guide · conversation practice |
| E082 | English for International Communication | Inglês para comunicação internacional | Section · communication E075 |
| E083 | Personalised English Conversation | Conversação personalizada em inglês | Section · communication E075 |
| E084 | Maintaining Your English Fluency | Como manter a fluência em inglês | Guide · conversation practice |
| E085 | Book English Conversation Lessons | Agende uma aula de conversação em inglês | Action · English form for conversation |
| E086 | Personalised English Learning | Aprendizagem personalizada de inglês | Section · how lessons work |
| E087 | English Learning Objectives | Objetivos de aprendizagem de inglês | Section · how lessons work |
| E088 | English Learning Needs Assessment | Avaliação das necessidades de aprendizagem | Verify · needs discussion or formal assessment |
| E089 | Personalised Learning Plans | Planos de estudo personalizados | Section · how lessons work |
| E090 | Constructive Feedback & Progress | Feedback construtivo e acompanhamento do progresso | Section · how lessons work |
| E091 | Understanding Your English Level | Entenda seu nível de inglês | Guide · preparing for a lesson |
| E092 | Preparing for Your English Lesson | Prepare-se para sua aula de inglês | Guide · preparing for a lesson |
| E093 | English Lesson Expectations | O que esperar da aula de inglês | Section · how lessons work |
| E094 | English for Educational Coordinators | Soluções de inglês para coordenadores educacionais | Later · coordinator and institutional demand |
| E095 | Academic Support Partnerships | Parcerias de apoio acadêmico | Later · coordinator and institutional demand |
| E096 | English for Education Agencies | Inglês para agências de educação internacional | Later · coordinator and institutional demand |
| E097 | Coordinated Student Support | Acompanhamento coordenado de alunos | Later · coordinator and institutional demand |
| E098 | Institutional English Enquiries | Contato institucional com a escola de inglês | Later · coordinator and institutional demand |
| E099 | Become an Educational Partner | Seja um parceiro educacional | Later · coordinator and institutional demand |
| E100 | English Lesson Pricing | Valores das aulas de inglês | Destination · hourly pricing and availability |
| E101 | English Lesson Packages | Pacotes de aulas de inglês | Later · packages need approved terms |
| E102 | English Payment Options | Opções de pagamento das aulas de inglês | Verify · payment methods and terms |
| E103 | English School FAQ | Perguntas frequentes sobre a escola de inglês | Destination · English FAQ |
| E104 | Find Your English Learning Path | Encontre a aula de inglês certa para você | Link · service chooser E009 |
| E105 | Book an English Lesson | Agende uma aula de inglês | Action · request via E106 |
| E106 | English Learning Enquiry | Fale com a escola de inglês | Destination · English enquiry form |
| E107 | English Student Onboarding | Orientações para novos alunos de inglês | State · private onboarding |
| E108 | English Booking Confirmation | Confirmação da reserva da aula de inglês | State · confirmed appointment only |
| E109 | English Learning Resources | Recursos para aprender inglês | Destination · English resources and blog |
| E110 | IELTS Resource Centre | Central de recursos para o IELTS | Section · IELTS topic collection |
| E111 | IELTS Speaking Practice Questions | Perguntas para praticar o IELTS Speaking | Guide · original practice and feedback |
| E112 | IELTS Writing Practice Questions | Propostas para praticar o IELTS Writing | Guide · original practice and feedback |
| E113 | IELTS Sample Answers & Analysis | Respostas comentadas do IELTS | Guide · original practice and feedback |
| E114 | Academic English Resources | Recursos de inglês acadêmico | Section · topic collections in E109 |
| E115 | Academic Writing Guides | Guias de escrita acadêmica | Section · topic collections in E109 |
| E116 | University Application Guides | Guias de candidatura a universidades | Section · topic collections in E109 |
| E117 | Personal Statement Resources | Recursos para escrever um personal statement | Section · topic collections in E109 |
| E118 | Interview Preparation Resources | Recursos para se preparar para entrevistas | Section · topic collections in E109 |
| E119 | Professional English Resources | Recursos de inglês profissional | Section · topic collections in E109 |
| E120 | English Conversation Topics | Temas de conversação em inglês | Section · topic collections in E109 |
| E121 | English Vocabulary Resources | Recursos de vocabulário em inglês | Section · topic collections in E109 |
| E122 | English Learning Blog | Blog de inglês | Link · English editorial collection E109 |
| E123 | Free English Learning Materials | Materiais gratuitos para aprender inglês | Verify · cleared free resources |

## Implementation evidence

See [the route list](phase-a/routes.md) for all pages, including protected and additional routes. The original 19 destination IDs describe a subset. [The complete register](phase-a/inventory.md) distinguishes implemented content, unapproved offers, private operations and permission holds.
