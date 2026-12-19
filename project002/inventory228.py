"""Route and original requirement identifiers remain stable through editorial revisions."""
import re, json
from pathlib import Path
HERE=Path(__file__).parent
ROOT=HERE.parent
SPEC={}
for block in re.split('^### ',(HERE/'brief.md').read_text(),flags=re.M)[1:]:
    num,title=block.splitlines()[0].split('. ',1)
    path=block.split('`')[1]
    specs=re.findall(r'^- \*\*(.+?):\*\* (.+)$',block,re.M)
    SPEC[int(num)]=dict(title=title,requested=path,requirements={f'{num}.{k}':label+' — '+text for k,(label,text) in enumerate(specs)})
assert list(SPEC)==list(range(1,229)) and sum(len(p['requirements']) for p in SPEC.values())==1200
ALIAS={4:'mission',6:'values',20:'english/reviews',33:'english/about-ashlyn',67:'english/ielts-writing',68:'english/ielts-speaking',82:'english/interview-preparation',99:'portuguese/documents',210:'privacy',211:'terms',212:'cookies',216:'accessibility'}
def path(i):
    return '/'+ALIAS[i]+'/' if i in ALIAS else SPEC[i]['requested']
def local(url,pt):
    return '/pt-br'+url if pt else url
def public(i):
    return not (180<=i<=209 or i>=224)
def register(records):
    entries=[]
    for i,p in SPEC.items():
        row=dict(number=i,**p,canonical=path(i),ptBR=local(path(i),True),implemented={},editorial='pending',assets='pending',navigation=False,footer=False,function='pending',responsive=[],accessibility=[],seo=False,verified=False,blockers=['Content audit'],publication='unverified')
        row.update(records.get(i,{}))
        entries.append(row)
    total=sum(r['verified'] for r in entries)
    (HERE/'register.json').write_text('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False) for r in entries)+'\n]\n')
    text=['# ASH-TRA · delivery register','',f'{total}/228 signed off in this review ({total/2.28:.1f}%). 1,200 original requirements. See [individual evidence](register.json) and [original brief](brief.md). A mapped route alone earns no completion credit. The page count requires every section to have evidence and no recorded blocker. Individual mappings describe implementation, not necessarily an end-to-end test. See [release notes](RELEASE-ATLAS.md) for testing limits.','',
    '| ID | Brief | Destination | Editorial | Mapped | Verification gaps | Publication |','|---|---|---|---|---|---|---|']
    for r in entries:
        text.append(f"| {r['number']:03} | {r['title']} | {r['canonical']} | {r['editorial']} | {len(r['implemented'])}/{len(r['requirements'])} | {', '.join(r['blockers'])} | {r['publication']} |")
    text.insert(3,f"\n{sum(len(r['implemented']) for r in entries)} / 1,200 section requirements mapped to implementation. {sum(r['publication'] in ('live','redirect live') for r in entries)} / 228 destinations checked on the live domain. The status ‘redirect live’ verifies routing only.")
    (HERE/'PROGRESS.md').write_text('\n'.join(text)+'\n')
if __name__=='__main__':
    import sys
    if '--baseline' in sys.argv:register({})
    else:print(len(SPEC),'briefs')
