"""Original line illustrations for the ASH-TRA edition, in a 480 × 240 field."""
from identity import BRAND,svg,put,path,group,star
from math import pi,sin,cos

def rays(x,y,r,reach,n):
    return ''.join(path('M%.2f %.2fL%.2f %.2f'%(x+r*cos(pi*i/n),y-r*sin(pi*i/n),x+(reach-i%2*12)*cos(pi*i/n),y-(reach-i%2*12)*sin(pi*i/n))) for i in range(n+1))

def observatory():
    rings='<circle cx="240" cy="110" r="79"/><circle cx="240" cy="110" r="84"/>'
    rings+=''.join(f'<ellipse cx="240" cy="110" rx="{r}" ry="79" transform="rotate(23 240 110)"/>' for r in [19,38,59])
    rings+=''.join(f'<ellipse cx="240" cy="110" rx="79" ry="{r}" transform="rotate(23 240 110)"/>' for r in [20,45])
    rings+=path('M100 120Q240 30 380 106T240 194Q120 197 78 139M240 211V184M32 217H448M139 221H341')
    rings+=star(150,59,14)+star(336,107,20)+star(98,102,8)+star(281,19,7)
    return rings+''.join(path(f'M{48+i*4} {149+i*7}Q141 {128+i*7} 240 {197+i*3}Q339 {128+i*7} {432-i*4} {149+i*7}') for i in range(5))

def sound():
    d=path('M14 153H468M15 151L97 129L129 120L152 105L172 102L189 79L204 83L220 54L236 37L248 52L256 49L278 70L290 68L317 107L340 118L356 139L421 151')
    d+=path('M110 150L169 119L198 102L236 37L217 98L193 142M245 56L251 95L270 147M257 56L287 108L290 135L330 150M207 147L231 114L239 69')
    d+=''.join(path(f'M{150+i*6} 149l{30-i*2} {-16-i*2}M{265+i*4} 150l{-10-i} {-42+i*3}') for i in range(13))
    d+='<circle cx="364" cy="85" r="28"/>'+rays(364,85,36,65,20)
    d+=''.join(path(f'M{16+j*4} {163+j*6}q22 -5 44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0t{44-j*7} 0') for j in range(9))
    return d+path('M50 65q13 -2 21 8q4 -10 19 -12M98 84q8 0 13 6q6 -10 14 -8')

def portal():
    d=path('M65 211H418M128 210V110A110 94 0 0 1 348 110V210M145 211V110A93 79 0 0 1 331 110V211M115 107H158M318 107H361M115 113H158M318 113H361M119 202H154M322 202H357')
    d+=''.join(path(f'M{x} 119V198') for x in [133,139,337,343])
    d+=path('M145 165Q161 128 186 140C212 145 206 94 234 103C250 107 250 137 270 129Q306 109 331 150M145 177Q190 133 231 157Q287 119 331 166M145 184Q180 162 232 170Q270 164 331 176')
    d+='<circle cx="269" cy="86" r="16"/>'+rays(269,86,22,40,12)
    for x,s in [(122,-1),(354,1)]:
        d+=f'<g transform="translate({x} 207) scale({s} 1)">'+path('M0 0Q57 -66 63 -143M0 0Q49 -32 103 -30')
        for j in range(7):d+=path(f'M{15+j*6} {-20-j*12}q{19-j} {-28+j} {60-j*5} -22Q{42-j*4} 6 0 0')
        d+='</g>'
    return d+path('M91 219H389M114 226H362')

def quill():
    return path('M58 208Q142 179 229 205T417 203M111 190Q177 172 233 194L378 36Q294 43 235 100L231 124L222 115Q199 145 202 183M213 180L356 53M226 169L274 151M253 143L303 120M277 117L327 94M305 87L350 70M233 161L249 104M268 131L285 75M299 95L321 57')+star(142,127,18)+star(175,96,8)

def library():
    return path('M35 210H448M55 203H411M81 201V62H116V201M84 75H116M84 82H116M84 175H116M126 201V35H180V201M126 54H180M126 63H180M126 182H180M126 169H180M153 86L168 117L153 148L138 117ZM190 201V74H218V201M190 92H218M190 174H218M226 201V48H274V201M226 80H274M226 171H274M251 100V150M283 61L319 49L378 186L340 200ZM297 90L332 78M326 166L363 152')+star(394,77,26)+star(427,53,8)

def voice():
    d=path('M12 120H468')
    for i in range(71):
        f=20+6.2*i
        y=6+abs(sin(i*.18))**1.3*(34+55*sin(i*.054)**2)
        d+=path(f'M{f:.2f} {120-y:.2f}V{120+y:.2f}')
    return d
for name,k,fn in [('meridian','parent',observatory),('sound','english',sound),('portal','portuguese',portal),('quill','english',quill),('library','parent',library),('voice','portuguese',voice)]:
    c=BRAND['schools'][k]['accent']
    put('illustrations/'+name+'.svg',svg(name,480,240,f'<g color="{c}">'+group(fn(),c,1.45)+'</g>'))
