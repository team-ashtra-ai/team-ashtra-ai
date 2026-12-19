"""Check the offline edition has all content, internal targets and no external embeds."""
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from lxml import html
from check import check_reviews, require
from build import build
from offline import pack
from brand import guide, palette, embedded_styles


def verify(edition):
    doc=html.document_fromstring(edition)
    require(edition.count('data:font/woff;base64,')==3,'Missing local font')
    require('src:url("/media/' not in edition,'External CSS dependency')
    script,=doc.xpath('//script/text()')
    subprocess.run(['node','--check'],input=script,text=True,check=True)
    pages=json.loads(script.split('const pages=')[1].split(';\nconst photos')[0])
    media=json.loads(script.split('const photos=')[1].split(';\nconst drafts')[0])
    require(len(pages)==208 and media and all(s.startswith('data:image/webp;base64,') for s in media.values()),'Incomplete edition')
    for key,(lang,school,title,kind,body) in pages.items():
        parsed=html.fromstring(body)
        if key.endswith('/english/reviews/'):
            check_reviews(parsed,key,lang)
        require(all((lang,school,title)) and not parsed.xpath('//@src|//@srcset|//form/@action|//script'),key)
        require(all(a in media for a in parsed.xpath('//@data-photo')),key)
        for href in parsed.xpath('//a/@href'):
            require(href.startswith('#/') and urlsplit(href[1:]).path in pages,(key,href))
    print(f'Offline edition passed for {len(pages)} paths and {len(media)} embedded images.')


def check_design(out):
    doc=html.document_fromstring(guide(out))
    require(len(doc.xpath('//section[@data-school]'))==6,'Missing identity or edition')
    for name in ('letter','social','worksheet','example'):
        require(len(doc.xpath('//*[@class=$name]',name=name))==6, name)
    require(not doc.xpath('//script|//form|//img[not(starts-with(@src,"data:"))]'),'Unexpected external surface')
    colors=palette(embedded_styles(out))
    def luminance(color):
        values=[int(color[n:n+2],16)/255 for n in (1,3,5)]
        linear=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in values]
        return sum(c*w for c,w in zip(linear,(.2126,.7152,.0722)))
    pairs=[(colors[k],colors['paper']) for k in ('ink','pine','sea','accent')]
    pairs.extend((colors[k],colors['foil']) for k in ('ink','pine','sea'))
    pairs.extend((color,colors['paper']) for color in ('#536369','#32474d','#166247','#085e86','#905515'))
    ratios=[]
    for a,b in pairs:
        low,high=sorted((luminance(a),luminance(b)))
        ratio=(high+.05)/(low+.05)
        require(ratio>=4.5,(a,b,ratio))
        ratios.append(ratio)
    print(f'Six design editions, 24 channel layouts and {len(pairs)} text colour pairs passed. Minimum ratio {min(ratios):.2f}.')


if __name__=='__main__':
    with TemporaryDirectory() as tmp:
        out=Path(tmp)/'site'
        routes=build(out)
        verify(pack(out,routes))
        check_design(out)
