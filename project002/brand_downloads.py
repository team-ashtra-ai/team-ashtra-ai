"""Rebuild the bilingual, public-only archives from the studio's original files."""
import json
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from press import social, stationery
from studio import ROOT, BASE, build

DRAWINGS={'parent':('meridian','library'),'english':('sound','quill'),'portuguese':('portal','voice')}

def package(key,meta):
    b=meta['brands'][key]
    paths={BASE/'ash-tra-logo.png',BASE/'icon-192.png',BASE/'icon-512.png',BASE/'apple-touch-icon.png',
           BASE/'studio/tokens.css',BASE/'identity.css',BASE/'patterns'/f'{key}.svg',
           BASE/'textures'/f'{key}.svg', BASE/'illustrations'/f'{key}.webp',
           BASE/'email'/f'{key}.png', BASE/'films'/f'{key}.mp4',BASE/'films'/f'{key}.webp'}
    for folder,pattern in [('symbols',key+'-*'),('logos',key+'-*'),('logos','wordmark-*'),('symbols','monogram-*'),
                           ('ornaments',key+'-*'),('print',key+'-*.pdf'),('cards',key+'-*.vcf'),
                           ('social',key+'-*.jpg'),('email',key+'-*.html'),('metadata',key+'*.webmanifest')]:
        paths.update((BASE/folder).glob(pattern))
    if key=='parent':paths.add(ROOT/'site.webmanifest')
    for stem in DRAWINGS[key]:paths.add(BASE/'illustrations'/(stem+'.svg'))
    paths.update((ROOT/'assets/icons').glob('*.svg'))
    paths.add(ROOT/'assets/icons/LICENSE.txt')
    for suffix in ('*.txt','*.woff2'):paths.update((ROOT/'media/edition').glob(suffix))
    photos={k:meta['photos'][k] for k in b['social'].values()}
    for photo in photos.values():paths.add(ROOT/photo['src'].lstrip('/'))
    contents={p.relative_to(ROOT).as_posix():p.read_bytes() for p in paths}
    for lang in ('en','pt-BR'):
        for render,kinds in [(social,('square','story','banner')),(stationery,('letterhead','journal','certificate'))]:
            for kind in kinds:
                markup=render(key,lang,kind).replace('src="/','src="../').replace('url(/','url(../')
                contents[f'templates/{lang}-{kind}.html']=markup.encode()
    data={'identity':b,'tagline':meta['tagline'],'photos':photos,'film':meta['films'][key]}
    contents['identity.json']=json.dumps(data,ensure_ascii=False,indent=2).encode()
    credits=['ASH-TRA · '+b['theme']['en']+' / '+b['theme']['pt-BR'],
        'Use the editable HTML files in templates with the extracted folders together.',
        'Abra os modelos HTML na pasta templates após extrair todas as pastas.',
        'Certificate samples have no official validity. Os modelos de certificado não têm validade oficial.',
        'Email signature graphics load from ash-tra.com. As assinaturas carregam as imagens de ash-tra.com.',
        'The full-colour editorial illustration is AI-generated. A ilustração editorial em cores foi criada com IA.',
        'Keep author, source, modifications and licence with reused media. Preserve autoria, fonte, alterações e licença.',
        'See assets/icons/LICENSE.txt and media/edition/*.txt for icon and typeface licences.','']
    for fmt,stem in b['social'].items():
        photo=photos[stem]
        credits.extend([fmt+' · '+photo['alt']+' · '+photo['credit'],photo['provenance'],photo['rights'],
                        'Cropped and compressed with added typography. Recorte, compressão e aplicação de texto.',''])
    f=data['film']
    credits.extend([f['place'][0]+' · '+f['credit'],f['source'],f['licence']+' · '+f['rights'],f['edit']])
    contents['CREDITS.txt']='\n'.join(credits).encode()
    dest=BASE/'downloads'/f'ash-tra-{key}.zip'
    dest.parent.mkdir(exist_ok=True)
    with ZipFile(dest,'w') as archive:
        for name,body in sorted(contents.items()):
            entry=ZipInfo(name,(2026,12,20,0,0,0))
            entry.external_attr=0o100644<<16
            archive.writestr(entry,body,compress_type=ZIP_DEFLATED,compresslevel=6)
    print(dest.name,len(contents),dest.stat().st_size)

if __name__=='__main__':
    build()
    meta=json.loads((BASE/'studio/collection.js').read_text().split(' = ',1)[1].strip().rstrip(';'))
    for key in meta['brands']:package(key,meta)
