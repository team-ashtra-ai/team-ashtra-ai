"""Public, read-only downloads. Keep private mail and records outside this catalogue."""
import json
from pathlib import Path
from press import photo
from communications_layout import BRAND
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
BASE=ROOT/'assets/brand'
def build():
    dest=BASE/'studio'
    dest.mkdir(exist_ok=True)
    edition=(HERE/'edition.css').read_text()
    font_rules=edition[:edition.index('/* Public editorial')]
    palette=edition.split('@media screen {',1)[1].split('body{font-size:',1)[0]
    (dest/'tokens.css').write_text(font_rules+palette)
    images=json.loads((HERE/'photography.json').read_text())
    for key,image in images.items():
        image.pop('pages',None)
        image['src']='/media/'+('edition/' if key in ['moher','lencois','mantiqueira','madeira'] else 'features/')+key+'.webp'
    for school,b in BRAND['schools'].items():
        b['social']={fmt:Path(photo(school,fmt)[0]).stem for fmt in ('square','story','banner')}
    js=dict(brands=BRAND['schools'],tagline=BRAND['tagline'],photos=images,films=json.loads((BASE/'films/credits.json').read_text()),
            icons=sorted(p.stem for p in (ROOT/'assets/icons').glob('*.svg')),
            fonts=sorted(p.name for p in (ROOT/'media/edition').glob('*.woff2')))
    (dest/'collection.js').write_text('const collection = '+json.dumps(js,ensure_ascii=False,indent=2)+';\n')
if __name__=='__main__':build()
