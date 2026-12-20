"""Operator-only, one-lead draft preparation. No approval or delivery operation."""
import argparse
import json
import os
import re
import uuid
from urllib.request import Request, build_opener, HTTPRedirectHandler
from catalog import INBOX, INTENTS, LANGS, SCHOOLS, SERVICES, PROGRAMMES, tr, estimate, RATE, WEEK
from correspondence import MAIL, VERSION, render
from communications_layout import identity

BASE='https://girhytnjqizlklfpynkk.supabase.co/rest/v1/'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None


def routing(lead):
    data=lead['data']
    # Preserve the raw answers. Standardise only the receipt and estimate routing.
    original={'original-contact-form':'contact','original-apply-form':'application',
              'original-consultation-form':'consultation','original-quote-form':'quote'}
    if data.get('source') in original:
        data=dict(data,programme=SCHOOLS['portuguese']+'/study',topic=original[data['source']])
        data['meeting-language']='pt-BR' if data.get('meeting-language')=='Portuguese' else 'en'
    return data


def drafts(lead):
    lead_id=uuid.UUID(lead['id'])
    reference=str(uuid.UUID(lead['external_submission_id']))
    data=routing(lead)
    school,service=data['programme'].split('/')
    locale=data['meeting-language']
    intent=data['topic']
    target={'application':'application','consultation':'consultation'}.get(intent,'contact')
    if (lead['status']!='new' or lead['source']!=target or intent not in INTENTS
        or locale not in LANGS or lead['consent_privacy'] is not True
        or data.get('privacy-consent')!='Yes' or data.get('consent-marketing')
        or (target=='application' and data.get('accurate-information')!='Yes')
        or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',lead['email'])
        or school not in SCHOOLS.values()
        or service not in (PROGRAMMES if school==SCHOOLS['portuguese'] else SERVICES+('help',))):
        raise ValueError('Review lead manually')
    number={'application':16,'lesson':71,'support':117,'quote':1,'consultation':1,'interest':1}.get(
        intent,3 if school==SCHOOLS['english'] else 2)
    rows=[]
    for audience,num,recipient in [('learner',number,lead['email']),('staff',167 if number==16 else 166,INBOX)]:
        title,body=MAIL[num]
        lang='en' if audience=='staff' else locale
        school_key='english' if school==SCHOOLS['english'] else 'portuguese'
        brand=identity(school_key,lang)['name']
        lines=[brand,tr('Hello,|Olá,',lang),tr(body,lang),tr('Request reference|Referência do pedido',lang)+' · '+reference,tr('Kind regards,\nASH-TRA|Atenciosamente,\nASH-TRA',lang),INBOX]
        if audience=='staff':lines.insert(1,intent+' · '+service+' · '+locale)
        # Stable per lead and audience. Never replace an approved, edited or sent message.
        rows.append(dict(id=str(uuid.uuid5(lead_id,'project002-receipt-'+audience)),lead_id=str(lead_id),
                         channel='email',category='transactional',recipient=recipient,
                         template_key='lead_received',status='draft',
                         payload={'subject':tr(title,lang)+' · ASH-TRA','text':'\n\n'.join(lines),
                                  'version':VERSION,'school':school_key,'locale':lang,'template':f'EM-{num:03}','audience':audience}))
    return rows


def tuition_draft(lead,units):
    drafts(lead)  # Validate intake source, school, permission and address first.
    data=routing(lead)
    lang=data['meeting-language']
    programme,service=data['programme'].split('/')
    school='english' if programme==SCHOOLS['english'] else 'portuguese'
    if service=='combined':
        raise ValueError('Review both study loads separately')
    costs=estimate(school,units)
    course='ASH-TRA English School' if school=='english' else 'ASH-TRA Portuguese School'
    if school=='portuguese':
        course+=f' · {units} '+tr('weeks|semanas',lang)+f' × {WEEK} h'
    elif service!='help':
        course+=' · '+service.replace('-',' ').replace('ielts','IELTS')
    terms=tr('Tuition only. Dates, other fees, cancellation and refund conditions require a written offer. No place is reserved.|Somente aulas. Datas, taxas adicionais e condições de cancelamento e reembolso dependem de proposta escrita. A vaga ainda não está reservada.',lang)
    if school=='portuguese':
        terms+=' '+tr('Educational documents are excluded.|A documentação escolar é cobrada à parte, se aplicável.',lang)
    facts=dict(course=course,hours=costs['hours'],tuition=f"USD {costs['tuition']} (USD {RATE}/h)",
               conditions=terms,next=INBOX)
    return render('doc',1,lang,tr('Prospective student|Interessado',lang),
                  'DOC-001 · '+lead['external_submission_id'],facts,school)


def prepare(lead_id,secret,request,write=False,units=None):
    if not secret:raise ValueError('Missing operator credential')
    key=str(uuid.UUID(lead_id))
    headers={'apikey':secret,'Accept':'application/json'}
    url=BASE+'ashtra_leads?id=eq.'+key+'&select=id,external_submission_id,data,status,source,consent_privacy,email'
    with request(Request(url,headers=headers),timeout=10) as response:
        rows=json.load(response)
    if len(rows)!=1 or rows[0]['id']!=key:raise ValueError('Expected one lead')
    if units is not None:
        if write:raise ValueError('Choose one operation')
        return tuition_draft(rows[0],units)
    messages=drafts(rows[0])
    if write:
        headers.update({'Content-Type':'application/json','Prefer':'resolution=ignore-duplicates,return=representation'})
        with request(Request(BASE+'ashtra_messages?on_conflict=id&select=id',headers=headers,
                             data=json.dumps(messages).encode()),timeout=10) as response:
            inserted=json.load(response)
        return len(inserted)
    return len(messages)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('lead_id')
    parser.add_argument('--write-drafts',action='store_true')
    parser.add_argument('--estimate',type=int,help='Print a review draft. English hours or Portuguese weeks.')
    args=parser.parse_args()
    try:
        count=prepare(args.lead_id,os.environ.get('ASHTRA_SUPABASE_SECRET_KEY'),
                      build_opener(NoRedirect()).open,args.write_drafts,args.estimate)
    except Exception:
        raise SystemExit('Check the lead and message queue before retrying. No delivery attempted.')
    if args.estimate is not None:
        print(count['text'])
        raise SystemExit(0)
    print(count,'new drafts inserted' if args.write_drafts else 'drafts eligible, no changes')
