"""Build a resumable register from the final export and actual local and HTTP checks.
Usage: python project002/evidence.py browser-report.json production-report.json
"""
from atlas import TEXT,MEDIA,PORTAL,campus,file
from inventory228 import HERE,ROOT,SPEC,path,local,public,register
from test_registry import verify
from workshops import SEMINARS
from lxml import html
import json,sys,re
from pathlib import Path

GAPS={}
def needs(ids,issue):
    for i in ids:GAPS.setdefault(i,[]).append(issue)
needs([14,15,16,17,18,31,32,33,85],'Independent credentials, listings or policy evidence')
needs([33],'Approved founder photograph unavailable in tracked media')
needs([19,20,21,22,23,26,27,84,120],'Outcome, source or programme-specific evidence unavailable')
needs([25,125,135,141,153,154,155,156,157,158,172,173,174,175,176,206],'Live intake disabled pending Turnstile setup')
needs([40,42,61,74,75,96,108,110,111,132,133,136],'No confirmed listing or terms')
needs([68,69,70,71,72,73,74,75,96,117,169],'Full assessment or exam materials review')
needs([72],'Secure file upload unavailable')
needs([100,101,102,107,108,109,110,111,170],'Archive, filters, media or content depth')
needs([115],'Short practice only, no formal placement decision')
needs([122],'No public verification RPC, authorised check only')
needs([128,129,130,134,157,158,203],'Private calendar, staff scheduling only')
needs([126,138,153,154,155,156,194,195,205],'Staff review and controlled issuance')
needs([162,165],'Audio depends on browser voices, spoken output not verified')
needs([152],'Private workflow tested with intercepted provider only')
needs([149,150],'Live authenticated review unavailable')
needs([173,174],'Private escalation via support, no separate rating or complaints workflow')
needs([177,179,196,197,200,201,202],'Stripe testing disabled, no financial action')
needs(range(180,210),'Live signed-in workflow unverified')
needs([181,182,184,199,207],'Operator-managed identity, no self-service')
needs([109,208,209],'Newsletter subscription and consent backend unavailable')
needs([210,211,212,213,214,215,217,218,219,220],'Confirm institutional terms and privacy practices')
needs([225,226,227,228],'Static guidance only, no active incident or status feed')
needs([216],'Assistive technology review')
# Manually reconciled requirement order. Descriptions refer to specific content,
# independent of duplicated headings and translations.
REVIEW={
7:['Error as a diagnostic','May time expression','Continuing residence vs finished job','Rewrite with a different timeline','Teaching methodology'],
8:['Upcoming task','Two-minute project baseline','Shorter opening and a decision','Rehearse the interruption','Compare the two versions','Interview rehearsals'],
29:['Late delivery exercise','Record the first explanation','Choose the unclear detail','By vs on Thursday','Repeat with an earlier date','Lesson planner'],
39:['Individual tuition','Personal work sample','Use a new responsibility','Concrete CV revision','Hourly cost and recurring time','Request a lesson'],
43:['Keep a conversation going','Explain a missing word','Tin opener exchange','Delayed feedback','Reuse in another request','Conversation enquiry'],
48:['Delayed flight','Transfer, hotel and dinner','Ainda and já','Restaurant follow-up','Travel enquiry'],
49:['Appointment notice','Separate actions from documents','Digital or printed proof','Receiving authority decides','Relocation enquiry'],
53:['Spoken emphasis','Listener identifies the correction','Stressed beats','Quantity versus drink','Listener checks the correction','Pronunciation practice and enquiry'],
54:['Time reference','Own writing sample','Completed and continuing events','Lived vs have lived','Delayed recall check','Grammar practice and enquiry'],
55:['Lexical combinations','Appointments','Familiar and formal requests','Put off vs postpone','Recall from client email cue','Vocabulary practice and enquiry'],
56:['Notice and inference','Missing reopening date','Skim and scan','Question about Tuesday','Underline supporting evidence','Reading practice and enquiry'],
57:['Reader action','Unclear objective','Request before explanation','File review by Friday','Read aloud and remove repetition','Writing practice and enquiry'],
58:['Meeting update','One minute and headline','Decision first','Pause for listener response','Recall unresolved issue','Speaking practice and enquiry'],
80:['Student-authored statement','Changing interest','Action, question and skill','Review specific example','Retain authorship','University coaching'],
81:['Academic panel','Method and limitations','Motivation, method, selection','Follow-up on missing perspective','Test directness','Simulation enquiry'],
87:['Regional usage','Food names','Mandioca, macaxeira and aipim','Ask about local preference','Stress and repetition','Culture and lesson enquiry'],
88:['Immigration appointment','Read a notice','Scheduling and protocol','Authority decides','Federal Police link','School documents and enquiry'],
92:['Keeping a story going','Reaction while thinking','Travel experience','Missed bus exchange','Retornou vs voltou','Culture and enquiry'],
93:['Business meeting','Politeness and deadline','Negotiation and recap','Price and delivery exchange','Identify agreement','Course enquiry'],
97:['Open invitations','Cafe invitation','Regional responses','Confirm or propose a date','Interpret intention','Reading collection'],
106:['Offline worksheet','Text format and measured bytes','Edition date','Public material only','Download link'],
113:['Skill differences','Linked CEFR descriptors','Timetable tasks','CEFR and placement pathways','Self-assessment'],
127:['Checklist purpose','Private identity and study records','Terms checkbox','Local progress count','Orientation'],
137:['Prepare for class','Call and materials','Orientation checklist and handbook','Missing course guidance','Campus link'],
159:['Weekly recall','Everyday question','Two registers','Linked study guidance','Study guide'],
163:['Email model','Request, reason, alternative','Reader and date','Formal rewrite','Writing course'],
164:['Directions task','Unexpected interruption','Partner draws the route','Oral communication course','Speaking activity'],
221:['Site Atlas','Grouped footer and filters','Canonical index','XML equality check','Direct links'],
222:['Bilingual search','Search input','Title-weighted ordering','Query matching and more results','Clear or change query','Direct links'],
223:['Language selection','Both editions','Local storage preference','Equivalent links','Language controls'],
224:['Missing page','Search and Atlas','Generic error content','Home link']}
for row in (HERE/'review.txt').read_text().splitlines():
    number,*fields=row.split('|')
    assert int(number) not in REVIEW
    REVIEW[int(number)]=fields

def build(browser,live):
    assert not browser['errors'] and not browser['axe']
    photos=verify()
    assets={}
    for key,(place,author,src,lic) in MEDIA.items():
        version='3.0' if key=='paraty' else '4.0'
        assets[key]=dict(credit=author,alt=place,provenance='https://commons.wikimedia.org/wiki/File:'+src,rights='https://creativecommons.org/licenses/'+lic+'/'+version+'/',adaptation='responsive crops and WebP compression',pages=photos[key])
    assets['longroom']['pages'].append('/campus/')
    (HERE/'photography.json').write_text(json.dumps(assets,ensure_ascii=False,indent=1)+'\n')
    records={}
    for i,p in SPEC.items():
        u=path(i)
        urls=[local(u,pt) for pt in (False,True)]
        gate=180<=i<=209
        tested=['/campus/','/campus/?lang=pt'] if gate else urls
        widths=[w for w in browser['widths'] if all(w in browser['passed'].get(k,[]) for k in tested)]
        online=all(live.get(x)=='pass' for x in urls)
        if gate:online=online and live.get('/campus/')=='pass'
        if i==224:online=online and live.get('/ashtra-release-check-missing/')=='pass'
        gaps=GAPS.get(i,[]).copy()
        for note in REVIEW[i]:
            if note.startswith('!') and note[1:] not in gaps:gaps.append(note[1:])
        if not online:gaps.append('Verify production response')
        if len(widths)!=8:gaps.append('Pending viewport tests')
        assert len(REVIEW[i])==len(p['requirements']), i
        evidence={k:v for k,v in zip(p['requirements'],REVIEW[i]) if not v.startswith('!')}
        checked=i in REVIEW and not gaps
        if gate:
            component='Campus · '+PORTAL[i-180]
            source='campus/campus.js'
        elif i in TEXT:
            component='Original teaching example' if len(TEXT[i])==9 else 'Information and guidance'
            source='project002/'+('studio.txt' if len(TEXT[i])==9 else 'desk.txt')
        else:
            component='Retained bilingual export'
            source='project002/public_site.py'
        function={160:'Graded grammar',161:'Vocabulary exercises',165:'Synthetic playback and transcript',166:'Graded reading',118:'Exam and skill filters',103:'Filtered resource library',36:'Catalogue filters',115:'Local quiz',127:'Checklist',134:'Request planner',168:'Exercises',221:'Atlas search',222:'Ranked search',223:'Language storage',224:'404 and search'}.get(i,component)
        if i in (125,135):function='Email draft'
        if i in (12,131):function='Local tuition calculation'
        if i in (106,143,167):function='Text download'
        if i in (160,161,165,166,168):source+=' + project002/practice.txt'
        if i in SEMINARS:source+=' + project002/seminars.txt'
        evidence_by_id={k:('Pending · '+v[1:] if v.startswith('!') else v) for k,v in zip(p['requirements'],REVIEW[i])}
        records[i]=dict(canonical=campus(i,False) if gate else u,ptBR=campus(i,True) if gate else urls[1],
          implementationSource=source,implemented=evidence,sectionReview=evidence_by_id,
          editorial='reviewed' if checked else 'workflow' if gate else 'partial review',
          assets='Campus' if gate else [k for k,v in assets.items() if u in v['pages']] or 'typographic',
          navigation=public(i),footer=public(i),function=function,responsive=widths,
          accessibility=['Chromium + axe, desktop','viewport checks'] if widths else [],
          seo='canonical and index' if public(i) else 'private redirect' if gate else 'noindex',
          verified=checked,blockers=gaps,publication=('redirect live' if gate else 'live') if online else 'pending')
    register(records)
    print(sum(x['verified'] for x in records.values()),'reviewed to brief;',sum(x['publication']!='pending' for x in records.values()),'published destinations')
if __name__=='__main__':build(*(json.loads(Path(f).read_text()) for f in sys.argv[1:]))
