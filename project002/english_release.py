"""Audit the English publication separately from the previous bilingual baseline."""
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
import argparse
import json
from lxml import html
from atlas import PORTAL, file
from inventory228 import HERE, ROOT, SPEC, local, path, public
from prospectus import MOVED, SOURCE, family, info, key, private, route
from test_registry import verify
from build import ORIGIN

# A commercial description replaces the former lesson prompts. Some evidence
# still needs the school, an authorised account or an enabled provider.
REVIEW={
  4:'Individual experience only. No cohort claims.',
  14:'Issuer guidance linked. Individual credentials need independent confirmation.',
  15:'No institutional accreditation claimed.',
  16:'No authorised awards supplied.',
  17:'No public partners authorised.',
  18:'No confirmed vacancy or application portal.',
  19:'Permissioned comments and programme filter. Other platforms are outside the collection.',
  20:'Independent review platform links unavailable.',
  21:'Personal accounts only. No verified aggregate outcome.',
  22:'Illustrative cases explicitly labelled.',
  23:'Examples of scope only. No private student work reproduced.',
  26:'Impact reporting needs school evidence.',
  27:'No measured environmental data supplied.',
  31:'Formal teacher standards need institutional sign-off.',
  32:'No public teacher availability feed.',
  33:'Live scheduling and independent verification remain open.',
  40:'Group dates, fees and capacity by enquiry.',
  42:'No confirmed classroom venue.',
  61:'Team offering subject to agreement.',
  68:'Teacher-led assessment. No automated band estimate.',
  69:'Course enquiry and linked public practice replace lesson prompts.',
  70:'Exam overview and linked practice. No new lessons.',
  71:'Mock formats by agreement.',
  72:'No secure script upload available.',
  73:'Teacher availability by enquiry.',
  74:'Qualification-specific teaching subject to confirmation.',
  75:'Support subject to review of current test materials.',
  84:'No approved Portuguese School student endorsements or teacher profile supplied.',
  85:'Portuguese teaching credentials require confirmation.',
  96:'Official links retained. No licensed sample exam embedded.',
  100:'No inferred dates or authors for the legacy collection.',
  101:'Announcements summarised. No standalone news archive.',
  102:'Full attribution review pending for legacy articles.',
  107:'No new press photographs or downloadable brand kit.',
  108:'No confirmed events or registration feed.',
  109:'Newsletter sign-up disabled.',
  110:'No confirmed workshop dates or capacity.',
  111:'No confirmed webinar or authorised replay.',
  115:'Informal local check only.',
  117:'Rehearsals by arrangement.',
  120:'No school-wide results claimed.',
  122:'Staff verification only. No public lookup of school records.',
  126:'Staff approval and payment reconciliation required.',
  128:'Calendar shows possible weekdays only. No private event or holiday feed.',
  129:'Requests require staff confirmation.',
  130:'Private availability is not published.',
  132:'No standard instalment offer.',
  133:'No open scholarship.',
  134:'Appointment requests require staff confirmation.',
  135:'Duration and fee by agreement.',
  136:'No verified trial dates.',
  138:'Authorised issuance and status enquiries remain manual.',
  149:'Actual learner submission unverified.',
  150:'Actual private feedback unverified.',
  152:'Account support tested with intercepted services only.',
  162:'Voice playback depends on browser support.',
  165:'Voice playback depends on browser support.',
  167:'Available without subscription. No mailing-list backend.',
  169:'Short diagnostic only.',
  170:'No authorised public video collection.',
  177:'No live charges.',
  179:'Refunds require approval. No financial action.',
  216:'Screen-reader and assistive technology review pending.',
  225:'Static recovery destination. Live access controls separately enforced.',
  226:'Static recovery destination. No incident log integration.',
  227:'No maintenance feed.',
  228:'No live monitoring or incident archive.'
}
# Items now separately demonstrated in this release.
FIXED={19:{2},25:{1},33:{0},128:{1},135:{1},170:{0}}
# Additional cross-page features are dependent on these external systems.
for num in (25,125,135,141,153,154,155,156,157,158,172,173,174,175,176):
    REVIEW[num]=(REVIEW.get(num,'')+' Live intake disabled. Use the explicit email draft or authenticated support.').strip()
for num in (153,154,155,156):
    REVIEW[num]+=' Records and issue require staff review.'
for num in range(210,221):
    REVIEW.setdefault(num,'Institutional policy review pending.')

def audit(browser,production):
    verify()
    assert len(browser['passed'])>=594
    assert all(browser['passed'][u]==browser['widths'] for u in browser['passed'])
    assert production and all(status=='pass' for status in production.values())
    baseline=json.loads((HERE/'register.json').read_text())
    assets=json.loads((HERE/'original'/'asset-slots.json').read_text())['slots']
    sitemap={n.text.removeprefix(ORIGIN) for n in ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')}
    previous={r['number']:r for r in baseline}
    atlas=html.parse(file(ROOT,route(221)))
    entries=atlas.xpath('//*[@id="atlas-list"]/a/@href')
    assert len({i['url'] for i in assets})==len(assets)
    for j,img in enumerate(assets,1):
        assert img['number']==j and img['url'].endswith(f'-{j:04d}.svg')
        plate=ET.parse(ROOT/img['url'][1:]).getroot()
        assert int(plate.get('width'))==img['width'] and int(plate.get('height'))==img['height']
        assert plate[0].get('fill')=='#000'
    records=[]
    for number,p in SPEC.items():
        url=route(number)
        doc=html.parse(file(ROOT,url))
        text=info(number)
        assert doc.xpath('//main//h1')[0].text_content()==text[0],url
        assert doc.xpath('//meta[@name="description"]/@content')==[text[1]],url
        assert doc.xpath('//link[@rel="canonical"]/@href')==[ORIGIN+url],url
        headings=doc.xpath('//main//*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6]')
        assert all(int(b.tag[1])<=int(a.tag[1])+1 for a,b in zip(headings,headings[1:])),url
        assert (url in sitemap)==(url in entries)==public(number),url
        assert not any(urlsplit(a).path in MOVED for a in doc.xpath('//main//a/@href')),url
        slots=[a['url'] for a in assets if a['brief']==number]
        assert sorted(doc.xpath('//main//img/@src'))==sorted(slots),url
        old=previous[number]
        limit=REVIEW.get(number)
        if private(number):
            limit=' '.join(old['blockers']) or 'Sign-in and authorisation unverified live.'
        issues=[] if not limit else [limit]
        widths=browser['passed'][url]
        assert widths==[320,375,390,430,768,1024,1360,1920],url
        assert url not in [x[0] for x in browser['axe']],url
        live=production.get(url)=='pass' and all(production.get(slot)=='pass' for slot in slots)
        requirements={}
        for n,(rid,brief) in enumerate(p['requirements'].items()):
            last=n==len(p['requirements'])-1
            label='opening' if n==0 else 'action' if last else 'section.'+str(n)
            status='English copy'
            if private(number):
                evidence=text[0] if n==0 else old['implemented'].get(rid,'Sign-in or staff assistance')
                status='Protected entry' if n==0 else 'Provider or staff review'
                target='#gate' if n==0 else '/campus/campus.js'
            else:
                target=key(number)+label
                node=doc.xpath('//*[@data-content-id=$v]',v=target)
                assert len(node)==1,(url,target)
                entry=SOURCE[target]
                evidence=entry['heading']
                assert all(x in node[0].text_content() for x in [evidence,*entry['paragraphs']]),target
                if last:
                    assert node[0].xpath('./a/@href'),url
                    status='Action link'
                if rid not in old['implemented'] and n not in FIXED.get(number,set()) and limit:
                    status='Adapted with limits'
                elif 36<=number<=99 and not last and n:
                    status='Commercial scope'
            requirements[rid]=dict(brief=brief,reference=target,heading=evidence,status=status)
        controls=sorted(set(doc.xpath('//main//*[@data-task]/@data-task'))-{''})
        for name in ('calendar','study-request','gate','atlas-tools','faq-main','review-filters','policy-main'):
            if doc.xpath('//*[@id=$name]',name=name):controls.append(name)
        for name in ('finder','practice','planner'):
            if doc.xpath('//main//*[@class=$name]',name=name):controls.append(name)
        row=dict(number=number,brief=p['title'],title=text[0],requested=p['requested'],canonical=url,
                 ptBR=local(path(number),True),layout='Campus' if private(number) else family(number),
                 sections=requirements,editorial='Individual entry' if private(number) else 'English copy checked against HTML',
                 placeholders=slots,navigation='Public directory' if public(number) else 'Workflow or recovery',
                 footer=public(number),atlas=public(number),controls=controls,
                 function=PORTAL[number-180] if private(number) else 'Interactive' if controls else 'Information and linked action',
                 seo='canonical and indexed' if public(number) else 'canonical and noindex',
                 responsive=widths,accessibility='Chromium axe WCAG A and AA tags at 1920px',
                 publication='Verified live' if live else 'Unverified',blockers=issues,
                 signedOff=bool(live and not issues))
        records.append(row)
    assert sum(len(r['sections']) for r in records)==1200
    return records

def write(rows):
    (HERE/'english-register.json').write_text('[\n'+',\n'.join(json.dumps(row,ensure_ascii=False,separators=(',',':')) for row in rows)+'\n]\n')
    complete=sum(r['signedOff'] for r in rows)
    live=sum(r['publication']=='Verified live' for r in rows)
    lines=['# English edition · 20 December 2026','',
        'Production release [28e070b](https://github.com/team-ashtra-ai/team-ashtra-ai/commit/28e070bdeed7116705858ad4d522da859e24d63b) · ashtra-english-20261220-1 · [delivery plan](ENGLISH-PLAN.md)','',
        '## Published English content','',
        '198 public and recovery pages now have a distinct opening, 669 editorial sections and 198 closing actions. A further 30 protected addresses have individual titles and sign-in or recovery guidance. These counts concern the English publication. Existing translated editions, public articles and additional enrolment paths remain available.','',

        f'{live} of 228 English destinations verified on ash-tra.com. {complete} of 228 ({complete/2.28:.1f}%) passed the scoped release checks with no remaining recorded blocker. This is a conservative operational count. It excludes pages which depend on external evidence, staff processes or unverified provider features. It does not certify legal or accessibility compliance.','',
        'The [section register](english-register.json) maps all 1,200 original requirements to the rendered copy, a linked action or a protected workflow. A section reference identifies where a decision is addressed. A reference alone does not establish fulfilment of every original feature. Review the limits column alongside it. The latest commercial scope replaces new lesson prompts. Existing practice and articles remain available.','',
        'The 193 public destinations appear in search, the Atlas, the sitemap and each public footer. There are 30 protected or transactional entry routes and five system destinations. Twelve older English addresses retain a noindex copy and a canonical link. The teacher template resolves to Ashlyn. The 12 existing Portuguese counterparts changed only their references to English addresses.','',
        'English copy is in [english.json](english.json). The [slot list](original/asset-slots.json) records dimensions, future subjects and all black placeholders. Existing photos on archive pages and existing social metadata were retained. No further translation or photography is included.','',
        'Local checks cover deterministic generation, internal links, assets, headings, identifiers, metadata, intercepted Campus and request flows, menus, calendar, review filters, and eight Chromium widths. Provider contracts use intercepted calls. A signed-in live transaction, a sent email, a certificate, and a real booking are outside this evidence.','',
        '## What remains','',
        '- Configure the public Turnstile key and validate an authorised submission before enabling intake. Requests currently use clearly labelled drafts. The protected Resend contract was tested without sending messages.',
        '- Confirm any new claim about staffing, awards, partnerships, events, accreditation, programme availability or outcomes. The cases in brief 022 are illustrative. The registered provider and approved reviews use existing school material.',
        '- Check the signed-in Campus flows with authorised accounts. Keep scheduling, verification and issuance with school staff. Leave charging, refunds and official document issue under the existing approvals.',
        '- Verify the institutional policies, assistive technology experience, and incident and subscription services separately. Approved photography and any further language editions are deferred by request.','',
        '## Verification evidence','',
        'The [release check summary](english-checks.json) records the command groups and coverage. The [register generator](english_release.py) reads browser and production check outputs. Run from the repository root with Chromium, Playwright and axe-core available.','',
        '```sh','npm run public:check','npm run check','npm run test:forms','python3 project002/test_registry.py','python3 project002/test_interactions.py','python3 project002/test_atlas.py --axe "$AXE_PATH" --output /tmp/ashtra-browser.json','python3 project002/verify_live.py /tmp/ashtra-production.json','python3 project002/english_release.py /tmp/ashtra-browser.json /tmp/ashtra-production.json','```','',
        '## Page decisions','',
        '| Brief | Destination | Layout | Live | Remaining limits |','|---|---|---|---|---|']
    for r in rows:
        limits=' '.join(r['blockers']) or '—'
        lines.append(f"| {r['number']:03} | [{r['title']}](https://ash-tra.com{r['canonical']}) | {r['layout']} | {r['publication']} | {limits} |")
    (HERE/'ENGLISH-RELEASE.md').write_text('\n'.join(lines)+'\n')
    print(complete, "with no open limits", live, "live")

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('browser',type=Path)
    parser.add_argument('production',type=Path)
    args=parser.parse_args()
    report=json.loads(args.browser.read_text())
    assert not report['errors'] and not report['axe']
    production=json.loads(args.production.read_text())
    rows=audit(report,production)
    write(rows)
    checks=dict(release=json.loads((ROOT/'release.json').read_text())['release'],
                date='2026-12-20',commit='28e070bdeed7116705858ad4d522da859e24d63b',
                liveRequests=len(production),liveIssues=[url for url,result in production.items() if result!='pass'],
                routes=len(report['passed']),viewports=report['widths'],viewportChecks=sum(map(len,report['passed'].values())),
                axeWidth=1920,axeIssues=report['axe'],layoutIssues=report['errors'],
                publicationChecks=['public:build','public:check','check','test:forms','phase-e:check','test_registry.py',
                                   'test_interactions.py','test_requests.py','test_campus.py','test_edge.cjs','test_atlas.py','verify_live.py'],
                interceptedOnly=dict(intakeVariants=28,approvedEmailCases=56,campusRoles=2,schoolRequestCases=56),
                caveat='Authenticated production sessions, live intake, email delivery, financial activity and document issuance were not exercised.')
    (HERE/'english-checks.json').write_text(json.dumps(checks,indent=2)+'\n')
