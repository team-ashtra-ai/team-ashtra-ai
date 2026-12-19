"""Build a local HQ advisory handover. No project writes, credentials or agent dispatch."""
import argparse
import csv
import json
import subprocess
from pathlib import Path
from acceptance import create, digest, require
from catalog import INBOX
from build import ROOT

WORK={
    '01':('technical-auditor','Verify intake in staging, including expired challenges, retries and confirmed receipts.'),
    '02':('privacy-officer','Check retention, consent evidence, school copies and withdrawal of consent.'),
    '03':('devops-engineer','Verify sender domain, challenge keys and operator configuration privately.'),
    '04':('frontend-engineer','Compare the published build configuration to the candidate file manifest.'),
    '05':('learning-designer','Review teaching hours, offer terms, bilingual activities, media rights and approvals.'),
    '06':('customer-ops','Verify invitation expiry, case isolation, assignments, support and finance with sandbox records.'),
    '07':('qa-reviewer','Run browser, keyboard, screen reader and mobile acceptance and inspect failed routes.'),
    '08':('frontend-engineer','Compare asset budgets and rehearse cutover and rollback with a known good deployment.'),
    '09':('data-analyst','Review sitemap coverage, opt-in measurement and Core Web Vitals after authorised release.'),
    '10':('software-architect','Reconcile local-only changes and compare the gateway baseline to the approved commit.'),
    '11':('devops-engineer','Review RLS, backups, recovery evidence and operational alerts before activation.')
}


def verify_hq(hq):
    folder=hq/'integrations/ashtra'
    source=folder/'project.json'
    config=json.loads(source.read_text())
    require(config['project']['domain']=='ash-tra.com' and
            config['source']['github_repository']=='https://github.com/team-ashtra-ai/team-ashtra-ai','Wrong project')
    connections=config['connections']
    require(connections['email']['provider']=='resend' and connections['email']['contact_address']==INBOX,'Email drift')
    require(connections['supabase']['project_ref']=='girhytnjqizlklfpynkk','School project mismatch')
    existing={r['idempotency_key']:r for r in config['tasks']}
    reviews=[]
    for number,(role,task) in WORK.items():
        key='ashtra-onboard-20261217-'+number+'-v1'
        require(existing.get(key,{}).get('role_key')==role,('Check HQ task and owner',key))
        reviews.append(dict(existing_task=key,role_key=role,review=task))
    def inventory(path):
        with path.open(encoding='utf-8-sig') as f:
            return [(r[0],r[1],r[2]) for r in list(csv.reader(f))[1:]]
    pack=folder/'founder-pack'
    records=inventory(pack/'05-email-register.csv')+inventory(pack/'06-document-register.csv')
    require(len(records)==254 and records==inventory(ROOT/'project002/commercial-register.csv'),'Founder register drift')
    subprocess.run(['node',str(ROOT/'project002/test_edge.cjs'),str(hq)],check=True)
    return {'project_sha256':digest(source.read_bytes()),'advisory_reviews':reviews,'register_entries':len(records)}


def run(hq,output):
    checks=verify_hq(hq)
    result=create(output)
    sha=result['review_sha256']
    note=dict(title='ASH-TRA Project 002 · Phase E review',
              source_ref='hq://ashtra/project002/review/'+sha,
              body=f"Checked {result['routes']} review pages and restored the static review archive. "
                   "Browser and production acceptance remain open. See docs/PHASE-E.md. No release approval.")
    evidence=dict(project=2,domain='ash-tra.com',dispatch=False,knowledge=[note],
                  candidate=result,hq=checks)
    (output/'hq-review.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--hq',type=Path,required=True)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    run(args.hq.resolve(strict=True),args.output)
