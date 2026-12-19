"""Placement-driven media selection for the isolated review build."""
import shutil
from pathlib import Path
from PIL import Image, ImageOps

ROOT=Path(__file__).resolve().parents[1]
# Historical names are unreliable. Subjects below were checked against pixels.
BOOKS='assets/media/blog/portuguese-museums-memory-heritage.png'
SHORE='assets/media/heroes/brazil-historic-street.png'
DUNES='assets/media/heroes/brazil-library.png'
CITY='assets/media/blog/eating-local-brazil-menus-markets.png'
SOURCES={BOOKS:'Library shelves and vaulted ceiling',SHORE:'Rocky islands and Atlantic shoreline',
         DUNES:'White sand dunes and water',CITY:'Historic urban street and colourful facades'}
PRIMARY={
 'english/':('english/english-home/english-home-hero-01',BOOKS),
 'portuguese/':('portuguese/home/home-hero-01',SHORE),
 'about/':('shared/about/about-hero-01',CITY),
 'brazil/':('portuguese/brazil/brazil-hero-01',CITY),
 'study/':('portuguese/study/study-hero-01',DUNES),
 'blog/':('portuguese/blog/blog-hero-01',CITY)
}
CHOICES={'english':('shared/home/home-choice-01',BOOKS),'portuguese':('shared/home/home-choice-02',SHORE)}
COPIES={'assets/brand/'+p:p for p in ['favicon-32.png','apple-touch-icon.png','social-preview.png']}
BRAND='assets/brand/ash-tra-logo.png'
WIDTHS=(480,960,1280)


def resolve(slot, fallback):
    replacement=ROOT/'assets'/(slot+'.webp')
    if replacement.is_symlink() or not replacement.resolve().is_relative_to(ROOT/'assets'):
        raise ValueError('Unsafe media path')
    return replacement if replacement.is_file() else ROOT/fallback


def export(out):
    out.mkdir()
    for source, name in COPIES.items():
        shutil.copyfile(ROOT/source,out/name)
    with Image.open(ROOT/BRAND) as logo:
        logo.thumbnail((160,160))
        logo.save(out/'brand.webp',lossless=True)
    seen={}
    for slot,fallback in [*PRIMARY.values(),*CHOICES.values()]:
        src=resolve(slot,fallback)
        name=src.stem if src!=ROOT/fallback else {BOOKS:'books',SHORE:'shore',CITY:'city',DUNES:'dunes'}[fallback]
        if src!=ROOT/fallback:name=slot.replace('/','-')
        if src in seen:continue
        seen[src]=name
        with Image.open(src) as raw:
            original=ImageOps.exif_transpose(raw).convert('RGB')
            if original.width<max(WIDTHS) or original.height<720:
                raise ValueError(f'Hero source below 1280×720: {src}')
            for size in WIDTHS:
                variant=ImageOps.fit(original,(size,size*9//16),centering=(.5,.5))
                dest=out/f'{name}-{size}.webp'
                for quality in (82,76,70,63):
                    variant.save(dest,quality=quality,method=4)
                    if dest.stat().st_size<={480:80000,960:230000,1280:370000}[size]:break
                else:raise ValueError(f'Image exceeds budget: {dest}')
    return {slot:seen[resolve(slot,f)] for slot,f in [*PRIMARY.values(),*CHOICES.values()]}


def picture(slot,names,priority=False):
    name=names[slot]
    srcset=', '.join(f'/media/{name}-{w}.webp {w}w' for w in WIDTHS)
    hint='fetchpriority="high"' if priority else 'loading="lazy"'
    return (f'<img {hint} class="photo" src="/media/{name}-960.webp" srcset="{srcset}" '
            'sizes="(max-width:760px) 92vw, (min-width:1300px) 580px, 45vw" '
            'width="960" height="540" decoding="async" alt="">')
