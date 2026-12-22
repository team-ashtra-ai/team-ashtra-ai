"""Build the institutional artwork. Run with fonttools[woff] and brotli."""
import json, math
from html import escape
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
BASE=ROOT/'assets/brand'
BRAND=json.loads((HERE/'communications_brand.json').read_text())
DISPLAY=TTFont(ROOT/'media/edition/bodoni-moda-latin-400-normal.woff2')
BODY=TTFont(ROOT/'media/edition/source-sans-3-latin-600-normal.woff2')
def put(file,data):
    path=BASE/file
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(data+'\n',encoding='utf-8')
def svg(title,w,h,content):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img"><title>{escape(title)}</title>{content}</svg>'
def path(d):return '<path d="'+d+'"/>'
def group(content,colour,width=1.7):
    return f'<g fill="none" stroke="{colour}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">{content}</g>'
def outline(text,font,x,y,width,colour,spacing=50):
    glyphs=font.getGlyphSet()
    names=[font.getBestCmap()[ord(c)] for c in text]
    scale=width/(sum(glyphs[n].width+spacing for n in names)-spacing)
    pen=SVGPathPen(glyphs,ntos=lambda n:str(round(n,2)))
    for n in names:
        glyphs[n].draw(TransformPen(pen,(scale,0,0,-scale,x,y)))
        x+=(glyphs[n].width+spacing)*scale
    return f'<path fill="{colour}" d="{pen.getCommands()}"/>'
def star(x,y,r):
    return f'<path transform="translate({x} {y}) scale({r/10})" fill="currentColor" stroke="none" d="M0-10Q.9-1 7 0Q.9 1 0 10Q-.9 1-7 0Q-.9-1 0-10Z"/>'
def drawing(school,c):
    # Three interpretations of the open page and the guiding star.
    d={
      'parent':'''M11 68Q29 63 50 79Q71 63 89 68M11 73Q30 70 50 85Q70 70 89 73M50 79V59
      M17 62A35 35 0 1 1 83 62M50 17C31 23 29 49 36 63M50 17C69 23 71 49 64 63M16 48H33M67 48H84
      M23 30Q33 35 40 35M60 35Q67 35 77 30M20 60Q33 56 39 57M61 57Q67 56 80 60''',
      'english':'''M16 63Q11 32 40 21Q61 13 77 31Q90 46 83 62
      M12 68C28 50 40 85 59 63C68 52 63 43 56 42C44 40 40 52 48 56C54 59 59 52 54 49
      M26 64C27 45 44 28 63 36C70 39 75 45 75 53
      M13 75C33 57 39 94 63 69C72 60 80 57 89 64
      M21 78C35 69 43 98 65 75Q76 64 86 70
      M66 82Q76 72 82 76M35 59Q35 48 43 42''',
      'portuguese':'''M17 71V48A33 33 0 0 1 83 48V71M24 66V48A26 26 0 0 1 76 48V66
      M10 75Q26 69 37 51Q48 37 57 60Q67 48 72 54L90 75
      M16 79Q36 73 44 55Q49 65 57 69L67 60Q75 74 84 79
      M23 83Q37 78 50 83Q63 88 77 83M31 89Q41 86 50 89Q59 92 69 89'''
    }[school]
    x,y,r={'parent':(50,46,19),'english':(48,20,13),'portuguese':(50,34,9)}[school]
    return f'<g color="{c}">'+group(path(' '.join(d.split())),c,2.55)+star(x,y,r)+'</g>'
def seal(k,c):
    ticks=''.join(f'<path transform="rotate({i*5} 64 64)" d="M64 5v{5 if i%3==0 else 2}"/>' for i in range(72))
    return group('<circle cx="64" cy="64" r="62"/><circle cx="64" cy="64" r="52"/>'+ticks,c,1)+f'<g transform="translate(14 14)">{drawing(k,c)}</g>'
def design(k,b):
    gold,ink,white=b['accent'],b['night'],b['paper']
    name=b['name']['en']
    for tone,c in [('gold',gold),('ink',ink),('reverse',white)]:
        mark=drawing(k,c)
        put(f'symbols/{k}-{tone}.svg',svg(name,100,100,mark))
        put(f'symbols/{k}-seal-{tone}.svg',svg(name,128,128,seal(k,c)))
        for lang,sub in b['name'].items():
            if k=='parent' and lang!='en':continue
            sub=sub.replace('ASH-TRA','').strip().upper()
            tag=k if lang=='en' else k+'-pt'
            line=outline('ASH-TRA',DISPLAY,114,65 if not sub else 56,235,c)
            if sub:line+=outline(sub,BODY,116,82,min(len(sub)*12,232),c,175)
            put(f'logos/{tag}-{tone}.svg',svg(b['name'][lang],360,100,mark+line))
            vert=f'<g transform="translate(75 0)">{mark}</g>'+outline('ASH-TRA',DISPLAY,17,148,216,c)
            if sub:
                w=min(len(sub)*10,204)
                vert+=outline(sub,BODY,125-w/2,175,w,c,140)
            put(f'logos/{tag}-stacked-{tone}.svg',svg(b['name'][lang],250,185 if sub else 160,vert))
    put(f'symbols/{k}-tab.svg',svg(name,100,100,f'<rect width="100" height="100" rx="21" fill="{ink}"/>'+drawing(k,white).replace('2.55','4.8')))
    mid=f'<g transform="translate(144 0) scale(.32)">{drawing(k,gold)}</g>'
    left={'parent':'M0 16H127l8-4 7 4-7 4-8-4M94 12H119M94 20H119','english':'M0 16H93c16 0 23-16 39-4q9 7 0 10q-8 2-8-5M78 21C98 21 108 7 120 16Q134 29 141 16','portuguese':'M0 16H78q16 0 24-6t16 0t16 0M78 20q16 0 24-6t16 0t22 0M107 20q8-6 16 0t13 0'}[k]
    put(f'ornaments/{k}-rule.svg',svg(name,320,32,mid+group(path(left)+'<g transform="translate(320 0) scale(-1 1)">'+path(left)+'</g>',gold,1)))
    motif={'parent':'M0 48Q48 48 48 0Q48 48 96 48Q48 48 48 96Q48 48 0 48M0 0L96 96M0 96L96 0','english':''.join(f'M0 {y} C24 {y-32} 24 {y+32} 48 {y}S72 {y-32} 96 {y}' for y in range(-24,145,24)),'portuguese':''.join(f'M{j} 96V48a{48-j} {48-j} 0 0 1 {96-2*j} 0v48' for j in range(0,44,9))}[k]
    put(f'patterns/{k}.svg',svg(name,96,96,group(path(motif),gold,.85)))
    put(f'ornaments/{k}-corner.svg',svg(name,120,120,group(path('M5 115V5H115M11 102V11H102M18 62V18H62'),gold,1)+f'<g transform="translate(18 18) scale(.53)">{drawing(k,gold)}</g>'))
    put(f'textures/{k}.svg',svg(name,240,240,f'<filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="{b["grain"]}" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="240" height="240" filter="url(#f)"/>'))
    for lang in ('en','pt-BR'):
        slug=k+('-pt' if lang!='en' else '')
        start=('/pt-br' if lang!='en' else '')+b['route']
        spec=dict(id=start,name=b['name'][lang],short_name='ASH-TRA',lang=lang,description=b['description'][lang],start_url=start,scope=start,display='standalone',background_color=ink,theme_color=ink,icons=[dict(src=f'/assets/brand/icon-{n}.png',sizes=f'{n}x{n}',type='image/png') for n in [192,512]]+[dict(src=f'/assets/brand/symbols/{k}-tab.svg',sizes='any',type='image/svg+xml')])
        if slug=='parent':(ROOT/'site.webmanifest').write_text(json.dumps(spec,ensure_ascii=False,indent=2)+'\n')
        else:put('metadata/'+slug+'.webmanifest',json.dumps(spec,ensure_ascii=False,indent=2))
if __name__=='__main__':
    for k,b in BRAND['schools'].items():design(k,b)
    for tone,c in [('ink','#17141C'),('gold','#C5A574'),('reverse','#F2EDE4')]:
        put(f'logos/wordmark-{tone}.svg',svg('ASH-TRA',300,68,outline('ASH-TRA',DISPLAY,5,57,290,c)))
        put(f'symbols/monogram-{tone}.svg',svg('ASH-TRA',100,100,group(path('M10 84H32M16 84L44 16L71 84H57M26 62H62M45 20H89V34M69 20V78M63 84H82'),c,3)+f'<g color="{c}">{star(69,50,14)}</g>'))
