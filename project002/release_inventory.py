"""Run after npm run public:build. Include brief dispositions and both public routes."""
import csv
from collections import Counter
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from lxml import html
from student_release import HERE,ROOT,URL,MOVED,ORIGIN,STORIES,file,ids,ALIAS

def inventory():
    pages=[n.text.removeprefix(ORIGIN) for n in ET.parse(ROOT/'sitemap.xml').findall('.//{*}loc')]
    links=Counter()
    rows=[]
    for u in pages:
        el=html.fromstring(file(ROOT,u).read_text())
        lang=el.get('lang')
        base=u.removeprefix('/pt-br')
        for dest in set(urlsplit(x).path for x in el.xpath('//a/@href') if x.startswith('/')):
            if dest!=u and dest.startswith('/pt-br/')==u.startswith('/pt-br/'):
                links[dest]+=1
        kind='article' if base in STORIES else 'category' if base.startswith('/blog/category/') else 'enquiry' if base.endswith('/contact/') else 'page'
        rows.append((ids.get(base,''),lang,u,kind,el.xpath('string(//title)'),el.xpath('string(//h1)'),el.xpath('string(//link[@hreflang=$other]/@href)',other='en' if lang=='pt-BR' else 'pt-BR')))
    assert set(pages)<=set(links)
    with (HERE/'public-routes.csv').open('w') as f:
        out=csv.writer(f,lineterminator='\n')
        out.writerow(['brief','language','path','kind','title','heading','equivalent','same_language_linking_pages'])
        for row in rows:out.writerow([*row,links[row[2]]])
    with (HERE/'brief-decisions.csv').open('w') as f:
        out=csv.writer(f,lineterminator='\n')
        out.writerow(['brief','requested','decision','destination','previous_alias'])
        for i,u in URL.items():
            decision=('reserve for private study' if 159<=i<=170 else 'retire and redirect' if i==223 else 'redirect' if u in MOVED else
                      'protected account or transaction' if 180<=i<=209 else 'non-indexed system' if i>=224 and i!=228 else
                      'reposition as service information' if i in (53,54,55,56,57,58,59,103,115,116,117,118,148,149) else 'retain and localise')
            out.writerow([i,u,decision,MOVED.get(u,u),'/'+ALIAS[i]+'/' if i in ALIAS else ''])
if __name__=='__main__':inventory()
