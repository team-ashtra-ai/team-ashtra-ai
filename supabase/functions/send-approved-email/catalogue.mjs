// A catalogue entry is copy, never permission to send. Only the existing
// server-side dispatcher can redeem a real message. Numbers retain kit IDs.
import letters from './letters.json' with {type:'json'};
export const families = {
  personal:['Correspondence','Correspondência'], security:['Account security','Segurança da conta'],
  money:['Payments and credits','Pagamentos e créditos'], booking:['Lesson diary','Agenda de aulas'],
  study:['Learning','Aprendizagem'], editorial:['Letters from ASH-TRA','Cartas da ASH-TRA'],
  operations:['School operations','Gestão da escola'],
};
export const local = (pair,pt) => pair[pt ? 1 : 0];
export const catalogue = new Map();
function entry(id,family,rule,subject,body) {
  catalogue.set(id,{id,family,rule,subject:subject.split('|'),body:body.split('|')});
}
for(const [key,[subject,body]] of Object.entries(letters)){
  const n=Number(key);
  const family=n>=166?'operations':n>=155?'security':n>=136?'editorial':n>=117?'personal':
    n>=88?'study':n>=71?'booking':n>=46?'money':n>=41?'study':'personal';
  entry('letter-'+key,family,'library',subject,body);
}
// Format: key / family / existing rule or provider / paired subjects / paired leads.
entry('setup','security','code','Your Campus verification code|Seu código de confirmação do Campus',
  'Enter this one-time code in Campus with the email address you used to register.|Digite este código de uso único no Campus com o e-mail que você usou no cadastro.');
entry('verify','security','auth','Confirm your email for Campus|Confirme seu e-mail para acessar o Campus',
  'Confirm this address to finish setting up your account. Open the link in the browser where you started.|Confirme este endereço para concluir o cadastro. Abra o link no navegador em que você começou.');
entry('recovery','security','auth','Choose a new password|Escolha uma nova senha',
  'We received a request to reset your password. Use the link in the browser where you made the request.|Recebemos um pedido para redefinir sua senha. Abra o link no navegador em que fez a solicitação.');
entry('magic','security','auth','Your private sign-in link|Seu link de acesso',
  'Use this link once to sign in. Keep it to yourself, even if someone asks for it.|Use este link uma única vez para entrar. Não o compartilhe, mesmo que alguém peça.');
entry('email_change','security','auth','Confirm your change of email|Confirme a troca de e-mail',
  'You requested a change to the email address on your account. Confirm only if you made this request.|Recebemos um pedido de alteração do e-mail da sua conta. Confirme apenas se foi você quem fez o pedido.');
entry('invite','security','auth','An invitation to ASH-TRA|Um convite da ASH-TRA',
  'Use the address shown here to register in Campus. Choose “Register or resend verification”, then open the new email in the same browser to set your password. Finish one account before starting another.|Use o e-mail indicado aqui para se cadastrar no Campus. Escolha “Cadastrar ou reenviar verificação” e abra o novo e-mail no mesmo navegador para criar a senha. Conclua uma conta antes de começar outra.');
entry('reauthentication','security','auth','Confirm it’s you|Confirme sua identidade',
  'Enter this code in the window where you requested the change.|Digite este código na janela em que solicitou a alteração.');
entry('password_changed','security','auth','Your password has changed|Sua senha foi alterada',
  'If you made this change, you’re all set. Otherwise, recover your account and contact the school straight away.|Se você alterou a senha, está tudo certo. Caso contrário, recupere o acesso e avise a escola imediatamente.');
entry('teacher','personal','invite','Your invitation to teach at ASH-TRA|Seu convite para lecionar na ASH-TRA',
  'Welcome to our teaching team. Register with this email address, verify it and choose a password. Your invitation is valid for seven days.|Boas-vindas à equipe docente. Cadastre-se com este e-mail, confirme o endereço e escolha uma senha. O convite vale por sete dias.');
entry('welcome','study','welcome','A first look at your Campus|Seus primeiros passos no Campus',
  'Your learning goals are saved. Start with Credits to see your options. Before choosing a time, check the time zone in your profile.|Seus objetivos de estudo foram salvos. Abra Créditos para ver as opções de aula. Antes de escolher um horário, confira o fuso no seu perfil.');
entry('enquiry','personal','draft','Thank you for writing to us|Recebemos sua mensagem',
  'We’ll read your enquiry and reply by email. If you have a date in mind, reply with your time zone. We’ll confirm any appointment or enrolment separately.|Vamos ler sua mensagem e responder por e-mail. Se já tiver uma data em mente, envie também seu fuso horário. A confirmação de horário ou matrícula virá em outra mensagem.');
entry('staff_enquiry','operations','draft','A new enquiry needs a reply|Uma nova solicitação aguarda resposta',
  'Review the request in HQ before replying. No appointment or enrolment has been confirmed.|Confira a solicitação no painel da escola antes de responder. Ainda não há horário nem matrícula confirmados.');
entry('subscription','personal','draft','Would you like letters from ASH-TRA?|Quer receber as cartas da ASH-TRA?',
  'Confirm within 48 hours to receive school news. If you didn’t ask to subscribe, simply leave this message unanswered.|Confirme em até 48 horas para receber novidades da escola. Se não pediu a inscrição, basta ignorar esta mensagem.');
entry('payment','money','payment','Payment received for your lessons|Recebemos o pagamento das suas aulas',
  'Your lesson credits are in Campus. Choose a time that suits you and check the time zone before booking.|Os créditos já estão no Campus. Escolha um horário e confira o fuso antes de agendar.');
entry('refund','money','refund','An update on your refund|Atualização do seu reembolso',
  'The amount below is the total refunded for this purchase so far. Your bank determines when it appears on your statement. Reply if your credit balance needs a review.|O valor abaixo é o total reembolsado até agora nesta compra. O prazo para aparecer no extrato depende do banco. Se precisar conferir o saldo de aulas, responda a este e-mail.');
entry('balance','money','balance','A note about your lesson credits|Sobre seu saldo de aulas',
  'You have two or fewer credits left with this teacher. You can check your balance and upcoming lessons in Campus.|Você tem no máximo dois créditos com este professor. Consulte seu saldo e as próximas aulas no Campus.');
entry('expiry','money','expiry','Your lesson credits have an expiry date|Seus créditos de aulas têm uma data de vencimento',
  'Use your remaining credits before the date below. If the school prevented you from booking or you need an exception, reply to this message.|Use seus créditos restantes antes da data abaixo. Se a escola impediu o agendamento ou se precisar de uma exceção, responda a esta mensagem.');
entry('invitation','booking','booking','Your lesson is booked|Sua aula está marcada',
  'Set aside an hour for your lesson. The Campus classroom opens ten minutes before the start. Keep your access links private.|Reserve uma hora para a aula. A sala do Campus abre dez minutos antes do início. Guarde os links de acesso só para você.');
entry('teacher_invitation','booking','booking','A new lesson in your diary|Nova aula na sua agenda',
  'Open your teaching diary to see the learner’s goals and prepare your materials. Join from your teacher account.|Abra a agenda docente para consultar os objetivos do aluno e preparar o material. Entre pela sua conta de professor.');
entry('moved','booking','booking','Your new lesson time|Novo horário da aula',
  'Please use the time below in place of the original booking. Check the time zone when you update your diary.|O horário abaixo substitui o agendamento anterior. Confira o fuso ao atualizar sua agenda.');
entry('cancelled','booking','booking','Your lesson has been cancelled|A aula foi cancelada',
  'The time below has been released. Please remove it from your diary. Reply if you need help with the change.|O horário abaixo foi liberado. Retire a aula da sua agenda. Se precisar de ajuda com a mudança, responda a este e-mail.');
entry('day','booking','day','Your lesson is tomorrow|Sua aula é amanhã',
  'What would you like to leave the lesson knowing how to say? Bring one question or a short example.|O que você gostaria de saber dizer ao fim da aula? Traga uma pergunta ou um exemplo curto.');
entry('hour','booking','hour','One hour until your lesson|Falta uma hora para a aula',
  'Have your notes nearby and check your microphone. The Campus room opens ten minutes before the lesson.|Separe suas anotações e teste o microfone. A sala do Campus abre dez minutos antes da aula.');
entry('ten','booking','ten','Your classroom is open|A sala já está aberta',
  'You can join now. If your connection is slow, choose audio only in Campus.|Já pode entrar. Se a conexão estiver lenta, escolha a opção de usar só o áudio no Campus.');
for (const key of ['day','hour','ten','moved','cancelled']) {
  const source=catalogue.get(key);
  const advice={day:'Review your notes and choose an example for the learner to practise.|Revise suas anotações e escolha um exemplo para o aluno praticar.',
    hour:'Check the materials in your teaching diary before the lesson.|Confira os materiais na agenda docente antes da aula.',
    ten:'Sign in with your teacher account and open the room from your diary.|Entre com sua conta de professor e abra a sala pela agenda.'};
  entry('teacher_'+key,'booking',source.rule,source.subject.join('|'),advice[key]||source.body.join('|'));
}
entry('feedback','study','feedback','Your teacher’s notes are ready|O feedback da aula já está disponível',
  'Read your feedback in Campus. Choose one correction to try in a sentence of your own before the next lesson.|Leia o feedback no Campus. Escolha uma correção e experimente usá-la em uma frase sua antes da próxima aula.');
entry('submission','study','submission','Homework is ready for review|Há uma tarefa para revisar',
  'A learner has submitted an answer. Sign in to your teaching diary to read it privately.|Um aluno entregou uma tarefa. Entre na agenda docente para ler a resposta em particular.');
for (const [id,family,title,body] of [
 ['english','study','Welcome to the English School|Boas-vindas à Escola de Inglês','Bring a question you find difficult to answer in English. We can start with your own words.|Traga uma pergunta que você acha difícil responder em inglês. Podemos começar com as suas palavras.'],
 ['portuguese','study','Welcome to the Portuguese School|Boas-vindas à Escola de Português','Think of a conversation you would like to have in Brazil. Bring the first sentence you might use.|Pense em uma conversa que gostaria de ter no Brasil. Traga a primeira frase que usaria.'],
 ['device','study','Before we meet online|Antes da nossa aula on-line','Test your microphone and headphones. If the room disconnects, reopen the lesson from Campus.|Teste o microfone e os fones. Se a conexão cair, abra a aula novamente pelo Campus.'],
 ['teacher_start','study','Your teaching diary|Sua agenda docente','Check your time zone, availability and assigned lessons. Keep private notes separate from the feedback you publish.|Confira o fuso, a disponibilidade e as aulas atribuídas a você. Separe as notas privadas do feedback que publicar.'],
 ['pending','money','Your payment is being checked|Estamos conferindo seu pagamento','Please check Credits before trying again. If your bank shows a charge, reply with the order reference only.|Confira a área de créditos antes de tentar novamente. Se houver cobrança, envie apenas a referência do pedido.'],
 ['report','operations','Attendance is still open|Falta registrar a presença','Open the past lesson in your diary and record what happened. Only mark it complete if it took place.|Abra a aula na agenda e registre o que aconteceu. Marque a aula como concluída apenas se ela ocorreu.'],
 ['calendar_error','operations','Calendar sync needs a check|Confira a sincronização da agenda','Compare the current lesson time with Google Calendar before sending another invitation.|Compare o horário atual da aula com o Google Agenda antes de enviar outro convite.'],
 ['room_error','operations','A classroom connection needs attention|Verifique a conexão da sala','Check the connection record for both participants. Ask whether they could hear each other before recording attendance.|Confira a conexão dos dois participantes. Pergunte se conseguiram se ouvir antes de registrar a presença.'],
 ['unsubscribed','personal','School news is switched off|O envio de novidades foi desativado','Your lessons and account messages are unchanged. You can still contact us by replying here.|Os avisos de aulas e da conta continuam os mesmos. Se precisar de ajuda, responda a este e-mail.'],
 ['newsletter','editorial','The words we use for home|As palavras que usamos para falar de casa','Imagine giving directions to the place where you grew up. Which landmark would you mention first? Write three lines without a street name and ask someone to draw the route.|Imagine explicar o caminho até a casa onde você cresceu. Qual ponto de referência viria primeiro? Escreva três linhas sem citar ruas e peça a alguém que desenhe o trajeto.'],
]) entry(id,family,'library',title,body);
// Supabase sends security notices only when enabled separately in Auth.
for (const [id,subject,what] of [
  ['email_changed','Your sign-in email has changed|Seu e-mail de acesso mudou','Your account now uses a different email address.|Sua conta passou a usar outro endereço de e-mail.'],
  ['phone_changed','Your account phone number has changed|Seu telefone foi alterado','The phone number on your account has been updated.|O número de telefone da sua conta foi atualizado.'],
  ['identity_linked','A new way to sign in|Novo acesso à sua conta','Another sign-in method has been linked to your account.|Uma nova forma de acesso foi vinculada à sua conta.'],
  ['identity_unlinked','A sign-in method was removed|Uma forma de acesso foi removida','A sign-in method has been disconnected from your account.|Uma das formas de entrar na sua conta foi desvinculada.'],
  ['mfa_factor_enrolled','New verification method|Novo método de verificação','Another verification method is now available for your account.|Agora sua conta tem mais uma opção de verificação.'],
  ['mfa_factor_unenrolled','A verification method was removed|Um método de verificação foi removido','One of your account verification methods is no longer active.|Um dos métodos de verificação da sua conta foi desativado.'],
]) {
  const [en,pt]=what.split('|');
  entry(id,'security','auth',subject,en+' If you didn’t make this change, contact the school immediately. Keep your codes private.|'+
    pt+' Se não foi você, avise a escola imediatamente. Não compartilhe seus códigos.');
}

// Reference copy for teams to review before any new workflow is enabled.
for(const [id,family,subject,lead] of [
 ['repeat','money','Your next lessons are in Campus|Seu novo pacote já está no Campus','We added the credits from this purchase to your balance. Your booked lessons and earlier feedback are still in Campus.|Somamos os créditos desta compra ao seu saldo. Seus agendamentos e os comentários das aulas anteriores continuam no Campus.'],
 ['partial_refund','money','A partial refund for your lessons|Reembolso parcial das suas aulas','Part of your payment has been refunded. Check the amount against the original purchase. Your bank can tell you when the credit will appear.|Parte do pagamento foi reembolsada. Confira o valor em relação à compra original. Seu banco pode informar quando o crédito aparecerá.'],
 ['failed_payment','money','Payment wasn’t completed|O pagamento não foi concluído','No credits were issued for this attempt. If your bank shows a charge, send us the order reference before trying again. Please leave out card details.|Esta tentativa não gerou créditos. Se houver uma cobrança no banco, envie a referência do pedido antes de tentar de novo. Não inclua dados do cartão.'],
 ['expired_checkout','money','Your temporary lesson hold expired|Sua reserva temporária expirou','The checkout session ended before we could confirm payment. Check your purchase history before you choose another time.|A sessão de pagamento terminou sem confirmação. Confira o histórico de compras antes de escolher outro horário.'],
 ['expiry','money','Some lesson credits will expire soon|Há créditos perto do vencimento','Check the dates in your agreement and compare them with the lessons in your diary. If you need help finding a time, reply with your availability.|Confira as datas do contrato e compare com as aulas na agenda. Se precisar de ajuda para encontrar um horário, responda com sua disponibilidade.'],
 ['handbook','study','A guide to your lessons|Guia das suas aulas','Before your first class, read the sections on changing a booking and joining the classroom. Save the school contact in case you need help connecting.|Antes da primeira aula, leia como remarcar e como entrar na sala. Salve o contato da escola para o caso de precisar de ajuda com a conexão.'],
 ['introduction','study','Meet your teacher|Conheça quem vai dar sua aula','In your first conversation, tell your teacher where you hope to use the language. Bring a real example, such as a question you’d like to answer more comfortably.|Na primeira conversa, conte em que situação quer usar o idioma. Traga um exemplo real, como uma pergunta que gostaria de responder com mais tranquilidade.'],
 ['assigned_student','operations','A learner has joined your teaching diary|Há um novo aluno na sua agenda','Read the learner’s goals in Campus before the first class. Choose an opening question that gives them room to explain what they need.|Leia os objetivos do aluno no Campus antes da primeira aula. Comece com uma pergunta que dê espaço para ele explicar o que precisa.'],
 ['certificate','study','Your certificate is ready to review|Seu certificado está disponível para conferência','Check your name, the programme title and the dates before sharing your certificate. Reply if a detail needs correcting.|Confira seu nome, o curso e as datas antes de compartilhar o certificado. Se algum dado precisar de correção, responda a este e-mail.'],
 ['exam','study','A closer look at your exam practice|Um olhar sobre o seu simulado','Read the comments on your latest practice task. Choose one change to try under timed conditions and bring both versions to class.|Leia os comentários sobre o último exercício. Escolha uma mudança para testar com tempo marcado e leve as duas versões à aula.'],
 ['admin_invite','security','Your school administration invitation|Convite para a administração da escola','Confirm the invitation with the school before signing in. Use your own account and never share a password or verification code.|Confirme o convite com a escola antes de entrar. Use sua própria conta e nunca compartilhe senhas nem códigos de verificação.'],
 ['new_student','operations','A new Campus registration|Novo cadastro no Campus','Check the account’s verification status before assigning a teacher. Registration alone does not confirm a purchase or a lesson.|Confira se a conta foi verificada antes de atribuir um professor. O cadastro por si só não confirma uma compra nem uma aula.'],
 ['new_payment','operations','A purchase is ready to reconcile|Nova compra para conciliação','Match the order with the provider event and the credit entry. Record any difference before making a manual adjustment.|Compare o pedido, o evento do provedor e o lançamento de créditos. Registre qualquer diferença antes de fazer um ajuste manual.'],
 ['announcement','editorial','A note from the school|Um recado da escola','When you next open Campus, take a moment to check your email preferences. You can choose which optional reminders help you prepare for class.|Na próxima vez que entrar no Campus, confira suas preferências de e-mail. Escolha os lembretes que ajudam você a se preparar para a aula.'],
])entry(id,family,'library',subject,lead);
