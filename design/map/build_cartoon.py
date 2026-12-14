import pathlib
here = pathlib.Path(__file__).parent
INK = '#2b1d10'
def S(w=4): return f'stroke="{INK}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"'
def t(x,y,s,size,fill=INK,outline=None,anchor='middle'):
    o = f'stroke="{outline}" stroke-width="{size*0.26:.1f}" paint-order="stroke" stroke-linejoin="round"' if outline else ''
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="900" fill="{fill}" text-anchor="{anchor}" {o}>{s}</text>'

# name: (main, ground top, ground side)
R = {'Gold':('#FFC928','#FFE27A','#D99A1E'),'Silver':('#AEBBCB','#D5DEE8','#8492A6'),'Spice':('#E2492F','#F59A5B','#B4522A'),
     'Sugar':('#F276A9','#FFC4DA','#CE6690'),'Timber':('#2F8F3E','#7FCB58','#4F8A34')}

def pine(x,y,s=1):
    return (f'<g transform="translate({x},{y}) scale({s})"><rect x="-5" y="4" width="10" height="16" fill="#8a5a2b" {S(3)}/>'
            f'<path d="M0 -46 L20 -18 H11 L26 8 H-26 L-11 -18 H-20Z" fill="#2F8F3E" {S(3.5)}/></g>')
def art_timber():
    return (pine(-34,2,.95)+pine(34,0,.85)+pine(2,-6,1.15)+
            f'<g {S(3)}><rect x="-22" y="14" width="44" height="17" rx="8" fill="#b9793f"/><ellipse cx="22" cy="22.5" rx="7" ry="8.5" fill="#f2d29b"/></g>')
def bar(x,y): return f'<path d="M{x-17} {y+10} L{x-10} {y-6} H{x+10} L{x+17} {y+10}Z" fill="#FFC928" {S(3)}/><path d="M{x-7} {y-1} H{x+5}" stroke="#fff6c9" stroke-width="3" stroke-linecap="round"/>'
def spark(x,y,c='#fff'): return f'<path d="M{x} {y-10} Q{x+2} {y-2} {x+10} {y} Q{x+2} {y+2} {x} {y+10} Q{x-2} {y+2} {x-10} {y} Q{x-2} {y-2} {x} {y-10}Z" fill="{c}" {S(2)}/>'
def art_gold():
    return bar(-18,14)+bar(18,14)+bar(0,-4)+spark(-32,-18)+spark(28,-28)+spark(40,-4)
def art_silver():
    return (f'<path d="M-52 24 L-16 -40 L2 -12 L18 -30 L50 24Z" fill="#7C8AA0" {S(3.5)}/>'
            f'<path d="M-27 -20 L-16 -40 L-6 -23 L-14 -18 L-19 -25Z M9 -20 L18 -30 L27 -15 L18 -18Z" fill="#fff" {S(2.5)}/>'
            f'<g fill="#EEF3F9" {S(3)}><ellipse cx="14" cy="24" rx="14" ry="7"/><ellipse cx="14" cy="16" rx="14" ry="7"/><ellipse cx="38" cy="25" rx="13" ry="7"/></g>'+spark(34,-22))
def chili(x,y,r): return f'<g transform="translate({x},{y}) rotate({r})"><path d="M-6 -12 C-12 4 -2 20 14 22 C6 12 8 0 7 -12Z" fill="#E2492F" {S(3)}/><path d="M0 -12 Q0 -20 7 -23" fill="none" stroke="#2F6B2A" stroke-width="5" stroke-linecap="round"/></g>'
def art_spice():
    return (f'<g fill="#3E9A45" {S(3)}><circle cx="-30" cy="-6" r="20"/><circle cx="28" cy="-12" r="22"/></g>'
            +chili(-36,-4,20)+chili(30,-10,-10)+
            f'<path d="M-18 30 Q-26 6 -8 -4 H10 Q28 6 20 30Z" fill="#E7C086" {S(3.5)}/><path d="M-10 -4 Q1 -22 12 -4Z" fill="#B4321C" {S(3)}/>'+chili(1,9,0))
def cane(x,h):
    seg=''.join(f'<path d="M{x-5} {24-i*14} H{x+5}" stroke="{INK}" stroke-width="2.5"/>' for i in range(1,int(h/14)))
    return (f'<rect x="{x-5}" y="{24-h}" width="10" height="{h}" rx="3" fill="#B8DC4A" {S(3)}/>{seg}'
            f'<path d="M{x} {24-h} q-20 -12 -26 4 M{x} {24-h} q20 -14 28 0 M{x} {24-h} q2 -20 14 -22" fill="none" stroke="#2F8F3E" stroke-width="6" stroke-linecap="round"/>')
def cube(x,y): return f'<g transform="translate({x},{y})" {S(3)}><path d="M-12 -6 L0 -12 L12 -6 V8 L0 14 L-12 8Z" fill="#fff"/><path d="M-12 -6 L0 0 L12 -6 M0 0 V14" fill="none"/></g>'
def art_sugar():
    return cane(-30,54)+cane(-12,66)+cane(32,48)+cube(4,16)+cube(27,20)+cube(17,2)
ART = {'Timber':art_timber,'Gold':art_gold,'Silver':art_silver,'Spice':art_spice,'Sugar':art_sugar}

def island(top,side):
    blob='M-92 4 C-96 -30 -60 -50 -20 -46 C10 -62 62 -52 80 -28 C102 -12 98 26 68 36 C44 56 -4 46 -26 50 C-66 52 -90 34 -92 4Z'
    return (f'<g transform="translate(0,14) scale(1.14)"><path d="{blob}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="7"/></g>'
            f'<path d="{blob}" transform="translate(0,20)" fill="{side}" {S(4)}/><path d="{blob}" transform="translate(0,6)" fill="{top}" {S(4)}/>')
def ribbon(y,name,sub,col):
    w=max(len(name)*11.5,len(sub)*8)+26
    return (f'<rect x="{-w/2}" y="{y}" width="{w}" height="47" rx="12" fill="#FFF1CC" {S(3.5)}/>'
            f'<rect x="{-w/2+4}" y="{y+25}" width="{w-8}" height="18" rx="7" fill="{col}"/>'
            +t(0,y+21,name,19)+t(0,y+39,sub,13,'#fff',INK))
def die(n):
    c=6-abs(7-n); hot=c==5
    dots=''.join(f'<circle cx="{(i-(c-1)/2)*7}" cy="13" r="2.8" fill="{"#C41E0A" if hot else INK}"/>' for i in range(c))
    return f'<g transform="translate(70,-42)"><circle r="27" fill="#FFF8E4" {S(4)}/>'+t(0,5,n,28,'#C41E0A' if hot else INK)+dots+'</g>'
def star():
    return (f'<g transform="translate(-72,-42)"><path d="M0 -28 L8 -9 L28 -8 L13 6 L18 26 L0 15 L-18 26 L-13 6 L-28 -8 L-8 -9Z" fill="#FFD83D" {S(4)}/>'+t(0,6,'+1',14)+'</g>')

N={'newfoundland':('Newfoundland','Timber',6,478,150,False),'virginia':('Virginia','Timber',10,195,190,False),
 'caribbean':('Caribbean','Sugar',6,400,348,False),'mexico':('Mexico','Silver',8,150,400,False),
 'peru':('Peru','Gold',5,150,640,True),'potosi':('Potosí','Silver',9,345,765,False),'brazil':('Brazil','Timber',4,500,565,False),
 'goldcoast':('Gold Coast','Gold',6,835,600,False),'cape':('Cape of Good Hope',None,None,848,785,True),
 'malabar':('Malabar Coast','Spice',11,1165,585,False),'ceylon':('Ceylon','Spice',9,1190,785,False),
 'canton':('Canton','Spice',10,1220,235,False),'java':('Java','Sugar',8,1445,710,False),'spice':('Spice Islands','Spice',5,1440,420,True)}
H={'london':('London','England · Bank 3:1','#E2492F',740,165),'amsterdam':('Amsterdam','Netherlands · +1 Spice','#2E86E0',955,165),
   'lisbon':('Lisbon','Portugal · Free route','#2F9E55',740,340),'seville':('Seville','Spain · +1 Gold','#F29422',955,340)}
P={k:(v[3],v[4]) for k,v in N.items()}; P.update({k:(v[3],v[4]) for k,v in H.items()})
L=[('london','virginia',(470,330)),('london','amsterdam',None),('london','lisbon',None),('london','newfoundland',(610,100)),
 ('lisbon','seville',(848,385)),('lisbon','brazil',None),('lisbon','goldcoast',None),('lisbon','amsterdam',None),
 ('seville','caribbean',(680,585)),('virginia','caribbean',None),('virginia','newfoundland',(330,110)),('caribbean','mexico',(275,430)),
 ('caribbean','brazil',None),('mexico','peru',(80,520)),('peru','potosi',(200,780)),('brazil','potosi',None),
 ('brazil','cape',(590,790)),('goldcoast','cape',(920,690)),('cape','malabar',(1040,760)),('malabar','ceylon',(1100,690)),
 ('malabar','canton',(1090,390)),('ceylon','java',(1320,830)),('java','spice',(1520,580)),('canton','spice',(1420,250))]
assert len(L)==24 and len(P)==18

o=['<rect width="1600" height="900" fill="#123F63"/>']
zones=[(16,16,610,868,'#2FA7C9','NEW WORLD'),(640,16,415,436,'#6C86D9','EUROPE · HOME'),(640,466,415,418,'#D9A441','AFRICA'),(1070,16,514,868,'#22B39A','THE EAST')]
for x,y,w,h,c,name in zones:
    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="46" fill="{c}" {S(6)}/><rect x="{x+10}" y="{y+10}" width="{w-20}" height="{h-20}" rx="38" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>')
    for i in range(int(w*h/22000)):
        wx=x+40+(i*173)%(w-90); wy=y+90+(i*241)%(h-130)
        o.append(f'<path d="M{wx} {wy} q8 -8 16 0 t16 0" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3.5" stroke-linecap="round"/>')
for a,b,c in L:
    (x1,y1),(x2,y2)=P[a],P[b]
    d=f'M{x1} {y1} Q{c[0]} {c[1]} {x2} {y2}' if c else f'M{x1} {y1} L{x2} {y2}'
    o.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="13" stroke-linecap="round"/><path d="{d}" fill="none" stroke="#FFF3C4" stroke-width="6" stroke-dasharray="14 12" stroke-linecap="round"/>')
for x,y,w,h,c,name in zones:
    bw=len(name)*17+44; cx=x+w/2
    if name=='NEW WORLD': cx=x+150
    o.append(f'<rect x="{cx-bw/2}" y="{y+14}" width="{bw}" height="42" rx="21" fill="{INK}"/>'+t(cx,y+44,name,24,'#FFF1CC'))
for k,(name,res,num,x,y,st) in N.items():
    g=[f'<g transform="translate({x},{y})">']
    if res:
        main,top,side=R[res]; g.append(island(top,side)+f'<g transform="translate(0,-6)">{ART[res]()}</g>'+ribbon(36,name,res.upper(),main)+die(num))
    else:
        g.append(island('#C9C2B5','#8d8577')+f'<g {S(3.5)}><path d="M-16 24 L-10 -34 H10 L16 24Z" fill="#fff"/><path d="M-13 -8 H13 L14 6 H-14Z" fill="#E2492F"/><rect x="-13" y="-48" width="26" height="14" fill="#FFD83D"/><path d="M-17 -48 L0 -64 L17 -48Z" fill="#E2492F"/></g>'+ribbon(36,name,'NO YIELD · STOPOVER','#8d8577'))
    if st: g.append(star())
    o.append(''.join(g)+'</g>')
for k,(name,sub,col,x,y) in H.items():
    o.append(f'<g transform="translate({x},{y}) scale(.9)">'+island('#F1DDB0','#B8925A')+
      f'<g {S(3.5)}><path d="M-44 24 V-22 H-32 V-14 H-24 V-22 H-12 V24Z M12 24 V-22 H24 V-14 H32 V-22 H44 V24Z" fill="#FFF8E4"/><rect x="-16" y="-6" width="32" height="30" fill="#FFF8E4"/>'
      f'<path d="M-8 24 V12 Q0 2 8 12 V24Z" fill="#6b4a2a"/><path d="M0 -6 V-52" fill="none"/><path d="M0 -52 L34 -43 L0 -32Z" fill="{col}"/></g>'
      +ribbon(36,name,sub,col)+'</g>')
# legend
o.append(f'<rect y="900" width="1600" height="120" fill="{INK}"/>')
use={'Gold':'Colony, Attack','Silver':'Route, Port, Attack','Spice':'Port','Sugar':'Port, Colony','Timber':'Route, Port'}
for i,(r,(main,top,side)) in enumerate(R.items()):
    x=55+i*218
    o.append(f'<g transform="translate({x},960)"><circle r="42" fill="{top}" {S(4)}/><g transform="scale(.68)">{ART[r]()}</g></g>'+t(x+52,955,r,26,main,None,'start')+t(x+50,980,use[r],13,'#FFF1CC',None,'start'))
for i,(a,b) in enumerate([('ROUTE','1 Timber + 1 Silver'),('PORT','Timber + Silver + Sugar + Spice'),('COLONY','3 Gold + 2 Sugar'),('ATTACK','2 Silver + 1 Gold')]):
    o.append(t(1110,933+i*23,a,16,'#FFD83D',None,'start')+t(1200,933+i*23,b,16,'#FFF1CC',None,'start'))
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1020" font-family="Trebuchet MS, Segoe UI, sans-serif">{"".join(o)}</svg>'
(here/'map-cartoon.html').write_text('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Cartoon map</title><style>body{margin:0;background:#2b1d10}svg{display:block;width:100%;height:auto;max-height:100vh}</style></head><body>'+svg+'</body></html>',encoding='utf-8')
print('ok')
