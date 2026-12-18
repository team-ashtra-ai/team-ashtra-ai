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


def verify(edition):
    doc=html.document_fromstring(edition)
    script,=doc.xpath('//script/text()')
    subprocess.run(['node','--check'],input=script,text=True,check=True)
    pages=json.loads(script.split('const pages=')[1].split(';\nconst photos')[0])
    media=json.loads(script.split('const photos=')[1].split(';\nconst drafts')[0])
    require(len(pages)==208 and media and all(s.startswith('data:image/webp;base64,') for s in media.values()),'Incomplete edition')
    for key,(lang,school,title,body) in pages.items():
        parsed=html.fromstring(body)
        if key.endswith('/english/reviews/'):
            check_reviews(parsed,key,lang)
        require(all((lang,school,title)) and not parsed.xpath('//@src|//@srcset|//form/@action|//script'),key)
        require(all(a in media for a in parsed.xpath('//@data-photo')),key)
        for href in parsed.xpath('//a/@href'):
            require(href.startswith('#/') and urlsplit(href[1:]).path in pages,(key,href))
    print(f'Offline edition passed for {len(pages)} paths and {len(media)} embedded images.')


if __name__=='__main__':
    with TemporaryDirectory() as tmp:
        out=Path(tmp)/'site'
        routes=build(out)
        verify(pack(out,routes))
