"""Bilingual review templates. No provider clients or automatic issuance."""
from html import escape
from catalog import tr, PROVIDER, INBOX

# Subject, actionable body. Insert only validated facts from the case.
MAIL = {
 1: ('Your enquiry|Sua solicitação','We saved your question. Please wait for a reply before making any arrangements.|Registramos sua dúvida. Aguarde nossa resposta antes de fazer planos.'),
 2: ('Your Portuguese study plans|Seus planos de estudar português','We received your Portuguese enquiry. We will review the dates and study goals you shared. Please keep identity documents private until we arrange a secure channel.|Recebemos seu pedido sobre português. Vamos avaliar as datas e os objetivos informados. Aguarde um canal seguro para enviar documentos de identidade.'),
 3: ('Your English lesson enquiry|Seu pedido de aula de inglês','We received your English learning goal. Ashlyn can review the focus and timing with you. A lesson still needs confirmation.|Recebemos seu objetivo de estudo de inglês. Ashlyn poderá conversar sobre o foco e o horário. A aula ainda depende de confirmação.'),
 5: ('A detail for your study plan|Um detalhe para seu plano','Please reply with the missing information listed below. Leave out identity documents and payment details.|Responda com os dados que faltam, indicados abaixo. Não inclua documentos pessoais ou dados de pagamento.'),
 7: ('A time to discuss your course|Um horário para conversar sobre o curso','Please reply with your preferred time and time zone. We will confirm a suitable time separately.|Responda com o horário de preferência e o fuso. Vamos confirmar o horário em outra mensagem.'),
 8: ('Consultation confirmed|Conversa confirmada','Check the agreed time below. To request a change, reply with two alternatives and your time zone.|Confira o horário abaixo. Para pedir uma alteração, envie duas alternativas e seu fuso horário.'),
 9: ('Your upcoming consultation|Lembrete da conversa','Have your preferred dates and questions about the course ready. Please let us know if you cannot attend.|Tenha em mãos as datas desejadas e suas dúvidas sobre o curso. Avise se não puder participar.'),
 16: ('Application received|Inscrição recebida','Your application is ready for review. Admission and the timetable depend on a written offer and the next steps in that offer.|Sua inscrição está pronta para análise. A admissão e os horários dependem de uma proposta escrita e do cumprimento das etapas indicadas nela.'),
 19: ('Requested school records|Documentos solicitados','Review the list in your secure student area. If you cannot access it, contact the school without attaching documents.|Confira a lista na área segura do aluno. Se não conseguir acessar, fale com a escola sem anexar documentos.'),
 26: ('Application under review|Inscrição em análise','Your application is being reviewed. We will contact you if we need more information. Please wait before making travel arrangements.|Sua inscrição está em análise. Avisaremos se precisarmos de informações complementares. Aguarde antes de organizar a viagem.'),
 28: ('Admission decision|Decisão de admissão','Your educational application was approved. Read the written conditions and deadlines carefully before accepting. The decision covers the course only.|Sua candidatura ao curso foi aprovada. Leia as condições e os prazos antes de aceitar. A decisão se limita ao curso.'),
 33: ('Enrolment confirmed|Matrícula confirmada','Check your course dates and attendance requirements in the agreed study plan. Write to us if anything differs from your agreement.|Confira as datas e a frequência exigida no plano de estudos. Avise se houver divergência em relação ao contrato.'),
 41: ('Preparing for your first lesson|Antes da primeira aula','Bring one task you want to practise and one question. Check the class time and connection details before you join.|Traga uma tarefa que queira praticar e uma pergunta. Confira o horário e os dados de acesso antes da aula.'),
 46: ('Your tuition estimate|Sua estimativa de valores','Review the hours and tuition below. Please confirm dates and any additional fees with us before making a payment.|Confira a carga horária e os valores abaixo. Confirme conosco as datas e eventuais taxas antes de pagar.'),
 47: ('Payment instructions for review|Orientações de pagamento','Check your invoice reference, due date and currency. Verify any change in payment instructions directly with the school.|Confira a referência, o vencimento e a moeda da cobrança. Confirme diretamente com a escola qualquer mudança nos dados de pagamento.'),
 54: ('Payment recorded|Pagamento registrado','Keep this confirmation with your invoice. If the amount differs from your records, please contact the school with the reference.|Guarde esta confirmação com a cobrança. Se houver divergência no valor, informe a referência à escola.'),
 63: ('Refund request recorded|Pedido de reembolso registrado','We will check the payment and terms of the agreement before confirming eligibility or an amount.|Vamos conferir o pagamento e as condições do contrato antes de confirmar se há direito ao reembolso e qual seria o valor.'),
 65: ('Refund recorded|Reembolso registrado','The refund reference and amount are below. Your provider may need time to show the credit.|Confira abaixo a referência e o valor do reembolso. O prazo para o crédito aparecer depende do meio de pagamento.'),
 71: ('Lesson request received|Pedido de aula recebido','Your preferred time is under review. Wait for a separate confirmation before adding the lesson to your calendar.|Seu horário de preferência está em análise. Aguarde uma confirmação antes de incluir a aula na agenda.'),
 72: ('Lesson confirmed|Aula confirmada','Check the confirmed time and time zone below. Please contact us if you need to discuss a change.|Confira o horário e o fuso abaixo. Fale conosco se precisar conversar sobre uma alteração.'),
 74: ('Upcoming lesson|Próxima aula','Review the task from your last session and bring one question to the next lesson.|Revise a atividade do último encontro e traga uma pergunta para a próxima aula.'),
 78: ('Lesson cancelled|Aula cancelada','The lesson listed below was cancelled. Please check your remaining schedule and contact us about the next available options.|A aula indicada abaixo foi cancelada. Confira os demais horários e fale conosco sobre as próximas opções.'),
 91: ('Lesson feedback|Comentários da aula','Review the example discussed in class. Try the task again and note what became easier.|Revise o exemplo trabalhado em aula. Repita a tarefa e anote o que ficou mais fácil.'),
 92: ('New practice task|Nova atividade','Read your task and the agreed deadline. Ask your teacher if the instructions are unclear.|Confira a atividade e o prazo combinado. Se tiver dúvidas sobre as instruções, fale com seu professor.'),
 96: ('Progress review|Acompanhamento do progresso','Compare the latest feedback with your initial goal and choose one priority for the next lesson.|Compare o feedback mais recente com seu objetivo inicial e escolha uma prioridade para a próxima aula.'),
 105: ('Document request received|Solicitação de documento recebida','We will verify the academic record and check which facts can be confirmed before preparing a document.|Vamos verificar os registros acadêmicos e conferir quais informações podem ser comprovadas antes de preparar o documento.'),
 117: ('Support request received|Pedido de apoio recebido','We recorded your support request. Please use the same reference when adding information and omit sensitive attachments.|Registramos seu pedido de apoio. Use a mesma referência ao complementar as informações e evite anexos sensíveis.'),
 166: ('Enquiry for review|Solicitação para análise','Check the school, language and requested next step in the staff queue. Confirm availability before offering any time.|Confira a escola, o idioma e o pedido na fila de atendimento. Verifique a disponibilidade antes de oferecer um horário.'),
 167: ('New application for review|Nova inscrição para análise','Review the application in the school queue. Verify the programme and capacity before preparing an offer.|Analise a inscrição na fila da escola. Confira o programa e as vagas antes de preparar uma proposta.')
}
# A document carries only its declared fields. All renderings retain a review watermark.
FIELDS = {
 'course':'Programme|Curso','dates':'Dates and time zone|Datas e fuso horário','hours':'Teaching hours|Horas de aula',
 'tuition':'Tuition (USD)|Valor das aulas (USD)','conditions':'Conditions and exclusions|Condições e exclusões',
 'next':'Next action|Próxima etapa','eligibility':'Verified requirements|Requisitos verificados',
 'goal':'Learning goal|Objetivo de aprendizagem','evidence':'Evidence reviewed|Evidências analisadas',
 'materials':'Materials and tasks|Materiais e atividades','attendance':'Attendance record|Registro de frequência',
 'result':'Assessment result|Resultado da avaliação','feedback':'Teacher feedback|Feedback do professor',
 'method':'Delivery and assessment|Modalidade e avaliação','terms':'Payment, changes and cancellation|Pagamento, alterações e cancelamento',
 'reference':'Transaction reference|Referência da transação','amount':'Amount and currency|Valor e moeda',
 'due':'Due date|Vencimento','reason':'Reason|Motivo','support':'Contact and support|Contato e apoio',
 'identifier':'Source record|Registro de origem','review':'Reviewer and review date|Responsável pela revisão e data'
}
DOCS = {
 1:('Tuition estimate|Estimativa de valores','course hours tuition conditions next'),
 2:('Teaching proposal|Proposta de ensino','course goal method dates hours tuition conditions next'),
 3:('Programme offer|Proposta de curso','course dates hours method tuition terms conditions next'),
 4:('Study agreement review|Revisão do contrato educacional','course dates hours tuition method terms conditions support review'),
 6:('Payment schedule|Plano de pagamento','course amount due terms reference'),
 11:('Application summary|Resumo de inscrição','course dates goal next'),
 12:('Conditional admission|Admissão condicional','course dates eligibility conditions next review'),
 13:('Admission decision|Decisão de admissão','course dates hours eligibility conditions review'),
 14:('Enrolment record|Registro de matrícula','course dates hours method identifier review'),
 16:('Programme overview|Apresentação do programa','course goal method hours materials support'),
 17:('Study plan|Plano de estudos','course goal dates materials method next'),
 18:('Class schedule|Horário de aulas','course dates hours method support'),
 19:('Educational declaration|Declaração escolar','course dates hours evidence identifier review'),
 22:('Student information|Informações ao aluno','course dates materials terms support next'),
 23:('Payment request|Solicitação de pagamento','course amount due reference terms'),
 25:('Commercial invoice · non-fiscal|Fatura comercial · sem valor fiscal','course hours amount due reference conditions'),
 26:('Payment record · non-fiscal|Registro de pagamento · sem valor fiscal','course dates amount reference review'),
 30:('Refund record|Registro de reembolso','course dates amount reference reason review'),
 35:('Learning plan|Plano de aprendizagem','goal materials dates feedback next'),
 36:('Placement review|Avaliação de nível','course evidence result feedback next'),
 38:('Progress report|Relatório de progresso','course dates goal evidence result feedback next'),
 39:('Attendance summary|Resumo de frequência','course dates hours attendance evidence'),
 41:('Lesson summary|Resumo da aula','course dates goal feedback materials next'),
 45:('Course completion certificate review|Revisão de certificado de conclusão','course dates hours attendance result evidence identifier review'),
 48:('Academic feedback|Feedback acadêmico','course goal evidence feedback next'),
 57:('Support summary|Resumo do atendimento','identifier reason next support')
}
DOCS.update({
 5:('Lesson package agreement|Contrato de pacote de aulas','course hours dates tuition terms conditions review'),
 7:('Proposed amendment|Proposta de aditivo','identifier reason terms dates review'),
 8:('Partnership proposal|Proposta de parceria','goal method dates conditions support next'),
 9:('Institutional agreement|Contrato institucional','identifier course method dates terms conditions review'),
 10:('Cancellation terms|Termos de cancelamento','identifier dates reason terms amount next review'),
 15:('Enrolment statement|Comprovante de matrícula','course dates hours identifier evidence review'),
 20:('Admission correction|Retificação da admissão','identifier reason evidence conditions review'),
 21:('Enrolment cancellation|Cancelamento de matrícula','identifier course dates reason terms next review'),
 24:('Pro forma invoice|Fatura pro forma','course hours amount reference due terms conditions'),
 27:('Tuition statement|Demonstrativo de mensalidades','course dates tuition amount reference review'),
 28:('Outstanding balance|Saldo em aberto','dates reference amount due terms support'),
 29:('Payment confirmation|Confirmação de pagamento','identifier dates reference amount review'),
 31:('Credit note|Nota de crédito','reference reason amount dates conditions review'),
 32:('Reconciliation report|Relatório de conciliação','dates identifier amount reference evidence result review'),
 33:('Expenses|Relatório de despesas','dates reason amount reference evidence review'),
 34:('Fiscal provider reference only|Referência da nota fiscal','identifier reference dates amount evidence review'),
 37:('Assessment report|Relatório de avaliação','course dates method evidence result feedback next'),
 40:('Attendance declaration|Declaração de frequência','course dates hours attendance evidence identifier review'),
 42:('Academic transcript|Histórico escolar','course dates hours attendance method result evidence identifier review'),
 43:('Completion record|Registro de conclusão','course dates hours result evidence identifier review'),
 44:('Attendance certificate|Certificado de frequência','course dates hours attendance evidence identifier review'),
 46:('Participation certificate|Certificado de participação','course dates hours evidence identifier review'),
 47:('Programme change|Alteração do curso','identifier course dates reason terms next review'),
 49:('Study interruption|Interrupção dos estudos','course dates reason conditions next review'),
 50:('Consent record|Registro de consentimento','identifier dates conditions evidence review'),
 51:('Privacy request acknowledgement|Recebimento de solicitação de privacidade','identifier dates next support'),
 52:('Data access response|Resposta ao pedido de acesso','identifier dates evidence result next support review'),
 53:('Correction history|Histórico de retificações','identifier dates reason evidence result review'),
 54:('Replacement record|Registro de substituição','identifier reason dates evidence reference review'),
 55:('Revocation record|Registro de revogação','identifier reason dates evidence next review'),
 56:('Approval record|Registro de aprovação','identifier dates evidence result review'),
 58:('Incident report|Relatório de incidente','identifier dates evidence result next review'),
 59:('Audit report|Relatório de auditoria','identifier dates method evidence result next review'),
 60:('Operations report|Relatório operacional','dates goal method result next review'),
 61:('Risk register|Registro de riscos','identifier reason result next review'),
 62:('Document verification|Verificação de documento','identifier dates evidence result review'),
 63:('Retention review|Revisão de retenção','identifier dates reason conditions next review')
})
MAIL.update({
 10:('Consultation cancelled|Conversa cancelada','The time below has been released. Reply with two alternatives and your time zone if you would like to meet another day.|Liberamos o horário abaixo. Para remarcar, envie duas opções e seu fuso horário.'),
 11:('New consultation time|Novo horário da conversa','Please replace the previous appointment with the time below. Let us know if the time zone is incorrect.|Substitua o compromisso anterior pelo horário abaixo. Avise se o fuso horário estiver incorreto.'),
 20:('Records received|Documentos recebidos','We received your records for review. We will contact you if a replacement is needed.|Recebemos a documentação para análise. Se for preciso substituir algum documento, entraremos em contato.'),
 27:('Conditional course offer|Proposta de curso com condições','Review the outstanding requirements and deadline below before accepting the offer. Please wait for written confirmation of enrolment.|Confira as pendências e o prazo abaixo antes de aceitar a proposta. Aguarde a confirmação da matrícula por escrito.'),
 29:('Application decision|Resultado da inscrição','We cannot offer a place on this occasion. You can reply to discuss the decision or ask about a different study period.|Desta vez não poderemos oferecer uma vaga. Responda para conversar sobre o resultado ou consultar outro período.'),
 32:('Application withdrawn|Inscrição retirada','We closed your application at your request. Please contact us if you did not ask for this change.|Encerramos sua inscrição a seu pedido. Se você não solicitou essa alteração, entre em contato.'),
 34:('Your study agreement|Seu contrato de ensino','Check the dates, hours, fees and cancellation terms before signing. Reply if a detail differs from your offer.|Confira as datas, a carga horária, os valores e as regras de cancelamento antes de assinar. Avise se algo estiver diferente da proposta.'),
 49:('Upcoming payment|Próximo vencimento','Please check the amount and date against your agreement. If you already paid, send only the transaction reference.|Confira o valor e a data no contrato. Se já pagou, envie apenas a referência da transação.'),
 76:('Updated lesson time|Novo horário da aula','Replace the previous lesson time in your calendar with the date and time below.|Atualize sua agenda com a nova data e o horário abaixo.'),
 89:('Your learning plan|Seu plano de aprendizagem','Read the first task and bring a question about your study goal to our next class.|Leia a primeira atividade e traga uma pergunta sobre seu objetivo para a próxima aula.'),
 95:('Practice material|Material de estudo','Use the material below before class. Mark one passage you would like to discuss.|Use o material abaixo antes da aula. Marque um trecho que queira discutir.'),
 100:('Programme update|Alteração no curso','Check the proposed change and reply before the date below. Your current arrangements remain in place until we agree in writing.|Confira a proposta de alteração e responda antes da data indicada. O combinado atual continua valendo até a confirmação por escrito.'),
 104:('Course completed|Curso concluído','Keep your final feedback for your next study plan. Reply if you need us to check your attendance record.|Guarde a avaliação final para planejar os próximos estudos. Se precisar conferir a frequência, responda a esta mensagem.'),
 119:('Update on your request|Atualização do atendimento','Read the update below and reply using the same reference if you need further help.|Confira a atualização abaixo. Se ainda precisar de ajuda, responda usando a mesma referência.'),
 121:('Support case closed|Atendimento encerrado','We closed the request after the action below. Reply if the issue continues.|Encerramos o atendimento após a providência abaixo. Responda se o problema persistir.'),
 137:('A question for your next class|Uma pergunta para a próxima aula','Choose a conversation you found difficult this week. Write down what you wanted to say and bring it to class. We can try two ways of saying it together.|Pense em uma conversa difícil desta semana. Anote o que queria dizer e leve para a aula. Vamos testar duas maneiras de dizer a mesma coisa.'),
 138:('Portuguese at the bakery|Português na padaria','Try “Tem pão saindo agora?” at a bakery. Listen for a time in the reply and check it with “Daqui a dez minutos?”.|Experimente perguntar “Tem pão saindo agora?” na padaria. Se a resposta indicar um prazo, confirme com “Daqui a dez minutos?”.'),
 139:('Ask for clarification in English|Como esclarecer uma dúvida em inglês','When someone says “next Friday”, try “Do you mean this Friday or the Friday after?” Confirm the date before adding it to your calendar.|Ao ouvir “next Friday”, pergunte “Do you mean this Friday or the Friday after?”. Confirme a data antes de anotar na agenda.'),
 161:('Privacy request received|Pedido de privacidade recebido','Keep the reference below. We will arrange a secure identity check if required. Please do not email identity documents.|Guarde a referência abaixo. Se necessário, combinaremos uma forma segura de confirmar sua identidade. Não envie documentos pessoais por e-mail.'),
 175:('Schedule conflict|Conflito de horário','Check both reservations and contact the people affected separately before offering a new time.|Verifique as duas reservas e fale separadamente com cada pessoa antes de oferecer outro horário.'),
 181:('Support review needed|Atendimento pendente','Review the case history and record the next action before contacting the student.|Confira o histórico do atendimento e registre a próxima providência antes de falar com o aluno.')
})
MAIL.update({
 4:('Choosing the right class|Escolha da aula','What do you already feel comfortable doing in the language? Tell us about one situation you still find difficult.|O que você já consegue fazer com tranquilidade no idioma? Conte uma situação em que ainda sente dificuldade.'),
 6:('A suggestion for your studies|Uma sugestão para seus estudos','Read the recommendation below. Does it match your main goal and the time you can set aside each week?|Confira a sugestão abaixo. Ela combina com seu objetivo principal e com o tempo que você tem por semana?'),
 14:('Enquiry closed|Atendimento encerrado','We have closed this enquiry. Reply with the reference below if you would like to revisit your plans.|Encerramos este atendimento. Para retomar a conversa, responda com a referência abaixo.'),
 21:('Replacement record needed|Precisamos de outro documento','We could not verify the item below. Check the reason and use the agreed secure channel for the replacement.|Não foi possível conferir o item abaixo. Veja o motivo e use o canal seguro combinado para enviar a nova versão.'),
 22:('A short assessment|Uma breve avaliação','Complete the task below without translation tools. We use your own work to choose a starting point for your classes.|Faça a atividade abaixo sem usar tradutores. Sua produção nos ajuda a escolher o ponto de partida das aulas.'),
 25:('Assessment feedback|Devolutiva da avaliação','Read the feedback and choose a skill you would like to practise first. We can discuss it at the next meeting.|Leia os comentários e escolha uma habilidade que gostaria de praticar primeiro. Podemos conversar sobre ela no próximo encontro.'),
 30:('Offer deadline approaching|Prazo da proposta','Check the deadline and outstanding conditions below. Ask us before the deadline if you need more time.|Confira o prazo e as pendências abaixo. Se precisar de mais tempo, entre em contato antes do vencimento.'),
 31:('Offer expired|Proposta vencida','The previous offer has expired. Ask for updated fees and dates before sending any payment.|A proposta anterior venceu. Solicite valores e datas atualizados antes de fazer qualquer pagamento.'),
 37:('Signed agreement received|Contrato assinado recebido','Keep your copy of the signed agreement. Check the first due date and the instructions for starting your course.|Guarde sua via do contrato assinado. Confira o primeiro vencimento e as instruções para iniciar o curso.'),
 52:('Payment not confirmed|Pagamento sem confirmação','Check your statement before trying again. If a charge appears, send us the transaction reference only.|Confira o extrato antes de tentar novamente. Se houver cobrança, envie apenas a referência da transação.'),
 55:('Partial payment recorded|Pagamento parcial registrado','We recorded the amount below. Check the remaining balance and due date against your payment schedule.|Registramos o valor abaixo. Confira o saldo e o vencimento no plano de pagamento.'),
 56:('Receipt available|Recibo disponível','Use the agreed secure channel to collect the receipt. Check your name, the payment date and the amount.|Acesse o recibo pelo canal seguro combinado. Confira seu nome, a data do pagamento e o valor.'),
 57:('Invoice available|Fatura disponível','Review the invoice and due date through the agreed channel. Verify any new payment instructions directly with us.|Confira a fatura e o vencimento pelo canal combinado. Confirme novas instruções de pagamento diretamente conosco.'),
 64:('Refund approved|Reembolso aprovado','We approved the amount below. We will confirm separately when the refund has been processed.|Aprovamos o valor abaixo. Enviaremos outra confirmação quando o reembolso for processado.'),
 77:('Request to change a lesson|Pedido de remarcação','We received your preferred times. Keep the original appointment in your calendar until we confirm a change.|Recebemos suas sugestões de horário. Mantenha o compromisso original na agenda até confirmarmos a alteração.'),
 79:('Teacher unavailable|Aula cancelada pela escola','The teacher cannot attend the lesson below. Please tell us which alternative time works for you.|O professor não poderá dar a aula indicada abaixo. Informe qual dos horários alternativos funciona para você.'),
 93:('Assignment reminder|Lembrete de atividade','Review the task and deadline below. If you are stuck, send us the part you have completed and your question.|Confira a atividade e o prazo abaixo. Se tiver dificuldade, envie a parte que conseguiu fazer e sua dúvida.'),
 97:('Attendance summary|Resumo de frequência','Check the listed dates against your calendar. Tell us which entry needs correction and why.|Compare as datas com sua agenda. Se houver erro, indique qual registro precisa de ajuste e o motivo.'),
 101:('Study break recorded|Pausa nos estudos registrada','Check the agreed break dates and the conditions for returning. Contact us before making new travel plans.|Confira as datas da pausa e as condições de retorno. Fale conosco antes de alterar seus planos de viagem.'),
 102:('Returning to class|Retorno às aulas','Check your first class date below. Bring your last study plan so we can review where to restart.|Confira a data da primeira aula após a pausa. Traga seu último plano de estudos para decidirmos de onde retomar.'),
 106:('School record details needed|Dados para o documento escolar','Please tell us the period the document must cover and who requested it. Do not email identity documents.|Informe o período que o documento precisa abranger e quem o solicitou. Não envie documentos de identidade por e-mail.'),
 109:('School record issued|Documento escolar emitido','Collect the document through the agreed secure channel. Check the spelling of your name and the dates before using it.|Retire o documento pelo canal seguro combinado. Confira a grafia do nome e as datas antes de usá-lo.'),
 112:('Correction request received|Pedido de correção recebido','We will check the original record and the detail you flagged. Please wait before using the disputed copy.|Vamos conferir o registro original e o dado indicado. Aguarde antes de usar a via em questão.'),
 124:('Complaint received|Reclamação recebida','We will review what happened and the resolution you requested. Keep the reference below for follow-up.|Vamos analisar o ocorrido e a solução solicitada. Guarde a referência abaixo para acompanhar o atendimento.'),
 128:('Last lesson in your package|Última aula do pacote','Our records show no remaining lessons in this package. Please check the attendance summary and tell us if a date is missing.|Não há mais aulas disponíveis neste pacote segundo nossos registros. Confira a frequência e avise se faltar alguma data.'),
 155:('Email preferences updated|Preferências de e-mail atualizadas','Your email choices were updated. Contact us if you did not request this change. Course administration messages are handled separately.|Atualizamos suas preferências de e-mail. Avise se não pediu a alteração. As mensagens administrativas do curso são tratadas separadamente.'),
 168:('Admission review needed|Inscrição para análise','Check eligibility, capacity and the evidence on file. Record your decision before preparing an offer.|Confira os requisitos, as vagas e os registros disponíveis. Registre a decisão antes de preparar a proposta.'),
 171:('Payment needs reconciliation|Pagamento para conferência','Match the invoice to the provider record before changing the balance or preparing a receipt.|Compare a fatura com o registro do provedor antes de alterar o saldo ou preparar um recibo.'),
 173:('Refund review needed|Pedido de reembolso para análise','Check the original transaction, signed terms and previous refunds. Record the eligible amount and decision.|Confira a transação original, o contrato e reembolsos anteriores. Registre o valor cabível e a decisão.'),
 179:('Document review needed|Documento para revisão','Check the source records, dates and recipient. Record authorisation before issuing anything.|Confira os registros de origem, as datas e o destinatário. Registre a autorização antes de emitir o documento.'),
 185:('Email returned|E-mail devolvido','Pause retries. Verify the address through an agreed contact channel before sending again.|Suspenda as tentativas. Confirme o endereço por um canal combinado antes de reenviar.'),
 186:('Email complaint|Reclamação de e-mail','Stop marketing to this address. Review consent history and the provider suppression record.|Suspenda o marketing para este endereço. Confira o histórico de consentimento e o bloqueio no provedor.')
})
VERSION='002.2'


def render(kind, number, lang, name, ref, facts, school="parent"):
    if kind not in ('mail','doc') or not name.strip() or not ref.strip():
        raise ValueError('Missing identity or record')
    title, content=(MAIL if kind=='mail' else DOCS)[number]
    if kind=='doc' and (set(content.split())!=set(facts) or not all(type(v) in (str,int) and str(v).strip() for v in facts.values())):
        raise ValueError('Document evidence incomplete')
    pairs=[tr(FIELDS[k],lang)+' · '+str(facts[k]) for k in (content.split() if kind=='doc' else facts)]
    greeting=tr('Hello|Olá',lang)+' '+name+','
    lines=[tr('REVIEW ONLY · no official validity|PARA REVISÃO · sem validade oficial',lang),
           tr(title,lang), greeting if kind=='mail' else name, ref+' · v'+VERSION]
    if kind=='mail':lines.append(tr(content,lang))
    lines.extend(pairs+[PROVIDER, INBOX])
    color={'english':'#123f35','portuguese':'#103f61','parent':'#894921'}[school]
    brand={'english':'ASH-TRA English School','portuguese':'ASH-TRA Portuguese School','parent':'ASH-TRA'}[school]
    markup=(f'<html lang="{lang}"><meta charset="utf-8"><title>{escape(lines[1])}</title>'
            f'<body style="max-width:42rem;margin:2rem auto;font:17px/1.55 sans-serif;color:{color}">'
            f'<header style="background:{color};color:white;padding:20px;font:24px Georgia">{brand}</header>'+''.join('<p>'+escape(x)+'</p>' for x in lines)+'</body></html>')
    return {'subject':lines[1],'text':'\n\n'.join(lines),'html':markup,'version':VERSION}
