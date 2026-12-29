"""Bilingual review templates. No provider clients or automatic issuance."""
import json
import subprocess
from pathlib import Path
from html import escape
from catalog import tr, PROVIDER, INBOX

# Subject, actionable body. Insert only validated facts from the case.
from communications_copy import ADDITIONAL_MAIL as MAIL
from communications_layout import BRAND, layout, review_body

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
VERSION=BRAND['version']


def review_mail(key,subject,lines,school,lang,facts):
    payload=dict(id=key,subject=subject,text='\n\n'.join(lines),school=school,locale=lang,facts=facts)
    return subprocess.run(['node',str(Path(__file__).with_name('render-mail.mjs'))],
        input=json.dumps(payload),text=True,encoding='utf-8',capture_output=True,check=True).stdout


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
    details=[(tr(FIELDS[k],lang),str(facts[k])) for k in (content.split() if kind=='doc' else facts)]
    if kind=='mail':
        markup=review_mail('letter-'+str(number),lines[1],[lines[0],lines[2],lines[4],lines[3]],school,lang,details)
    else:
        main=review_body([lines[0],lines[2],lines[3]],details,True)
        markup=layout(lines[1],lang,school,main,True)
    return {'subject':lines[1],'text':'\n\n'.join(lines),'html':markup,'version':VERSION}
