import base64, pathlib
here = pathlib.Path(__file__).parent
img = base64.b64encode((here/'ref.webp').read_bytes()).decode()

RES = {'Gold':'#F2B91D','Silver':'#C3CCD6','Spice':'#C8432B','Sugar':'#F08CB4','Timber':'#3F7F35'}
ICON = {
 'Gold':'<g fill="#fff3c4" stroke="#6b4a00" stroke-width="1.6"><path d="M-15 10 L-11 1 H-1 L3 10Z"/><path d="M-1 10 L3 1 H13 L17 10Z"/><path d="M-8 0 L-4 -9 H6 L10 0Z"/></g>',
 'Silver':'<g fill="#fff" stroke="#3c4a5a" stroke-width="1.6"><ellipse cx="-4" cy="6" rx="10" ry="5"/><ellipse cx="-4" cy="1" rx="10" ry="5"/><ellipse cx="6" cy="-6" rx="9" ry="9"/></g>',
 'Spice':'<g fill="#fff0e6" stroke="#5a1607" stroke-width="1.6"><path d="M-9 -4 C-8 9 2 15 13 11 C3 9 2 2 3 -5 Z"/><path d="M-3 -5 C-3 -11 2 -13 7 -12" fill="none" stroke="#fff0e6" stroke-width="3"/></g>',
 'Sugar':'<g fill="#fff" stroke="#7a2148" stroke-width="1.6"><path d="M-12 -3 L-3 -7 L6 -3 L6 8 L-3 12 L-12 8Z"/><path d="M-12 -3 L-3 1 L6 -3 M-3 1 V12" fill="none"/><path d="M5 -12 L13 -9 L13 0 L6 3 L6 -3 L1 -5 Z"/></g>',
 'Timber':'<g stroke="#2a1a08" stroke-width="1.6"><g fill="#b9834a"><rect x="-13" y="1" width="24" height="10" rx="4"/><rect x="-9" y="-9" width="24" height="10" rx="4"/></g><g fill="#f0d3a3"><ellipse cx="11" cy="6" rx="4" ry="5"/><ellipse cx="15" cy="-4" rx="4" ry="5"/></g></g>',
}
# id: (label, resource, dice, x, y, anchor_x, anchor_y, star)
N = {
 'virginia':('Virginia','Timber',10,262,272,288,292,False),
 'newfoundland':('Newfoundland','Timber',6,425,205,398,232,False),
 'caribbean':('Caribbean','Sugar',6,350,358,315,352,False),
 'mexico':('Mexico','Silver',8,172,368,222,378,False),
 'peru':('Peru','Gold',5,228,500,296,500,True),
 'potosi':('Potosí','Silver',9,362,570,338,540,False),
 'brazil':('Brazil','Timber',4,452,478,420,478,False),
 'goldcoast':('Gold Coast','Gold',6,578,462,610,440,False),
 'cape':('Cape of Good Hope',None,None,668,620,672,590,True),
 'malabar':('Malabar Coast','Spice',11,848,432,910,418,False),
 'ceylon':('Ceylon','Spice',9,905,525,930,447,False),
 'canton':('Canton','Spice',10,1098,335,1052,378,False),
 'java':('Java','Sugar',8,1028,548,1048,492,False),
 'spice':('Spice Islands','Spice',5,1158,455,1108,488,True),
}
# id: (label, nation, colour, bonus, x, y, anchor_x, anchor_y)
H = {
 'london':('London','England','#D9482F','Bank 3:1',568,185,598,222),
 'amsterdam':('Amsterdam','Netherlands','#2F7FD6','+1 Spice',690,150,645,214),
 'lisbon':('Lisbon','Portugal','#3C9A4E','Free first route',522,282,568,302),
 'seville':('Seville','Spain','#E8922A','+1 Gold',652,335,590,310),
}
P = {k:(v[3],v[4]) for k,v in N.items()}; P.update({k:(v[4],v[5]) for k,v in H.items()})
# lanes: (a, b, control point or None)
L = [('london','virginia',(420,150)),('london','lisbon',None),('london','amsterdam',None),('london','newfoundland',(500,155)),
 ('lisbon','seville',(585,335)),('lisbon','brazil',(470,370)),('lisbon','goldcoast',(515,390)),('lisbon','amsterdam',(625,235)),
 ('seville','caribbean',(505,405)),('virginia','caribbean',None),('virginia','newfoundland',(345,200)),('caribbean','mexico',(265,410)),
 ('caribbean','brazil',(430,385)),('mexico','peru',(150,460)),('peru','potosi',(270,580)),('brazil','potosi',None),
 ('brazil','cape',(520,610)),('goldcoast','cape',(575,570)),('cape','malabar',(810,600)),('malabar','ceylon',(850,500)),
 ('malabar','canton',(965,320)),('ceylon','java',(940,590)),('java','spice',(1125,545)),('canton','spice',(1180,385))]
assert len(L)==24

def t(x,y,s,size=13,fill='#2b1b08',w=700,extra=''):
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{fill}" text-anchor="middle" {extra}>{s}</text>'
def plate(x,y,s,sub=None):
    w = max(len(s)*7.6, len(sub or '')*6.2)+16
    h = 33 if sub else 19
    out = f'<rect x="{x-w/2}" y="{y}" width="{w}" height="{h}" rx="6" fill="#f6e7c4" stroke="#5a3d18" stroke-width="1.5"/>'+t(x,y+14,s)
    if sub: out += t(x,y+28,sub,11,'#6a4a20',600)
    return out
def star(x,y):
    return (f'<g transform="translate({x},{y})"><circle r="13" fill="#2b1b08"/>'
            '<path d="M0 -10 L2.9 -3.1 L10 -2.6 L4.6 2.1 L6.2 9 L0 5.3 L-6.2 9 L-4.6 2.1 L-10 -2.6 L-2.9 -3.1Z" fill="#ffd84a"/></g>')
def pips(n):
    c = 6-abs(7-n)
    return ''.join(f'<circle cx="{(i-(c-1)/2)*4.4}" cy="6.5" r="1.7" fill="{"#b3240f" if c==5 else "#2b1b08"}"/>' for i in range(c))

o=[]
for k,v in list(N.items()):
    o.append(f'<line x1="{v[3]}" y1="{v[4]}" x2="{v[5]}" y2="{v[6]}" stroke="#fff" stroke-width="2"/><circle cx="{v[5]}" cy="{v[6]}" r="4" fill="#fff" stroke="#2b1b08"/>')
for k,v in H.items():
    o.append(f'<line x1="{v[4]}" y1="{v[5]}" x2="{v[6]}" y2="{v[7]}" stroke="#fff" stroke-width="2"/><circle cx="{v[6]}" cy="{v[7]}" r="4" fill="#fff" stroke="#2b1b08"/>')
for a,b,c in L:
    (x1,y1),(x2,y2)=P[a],P[b]
    d = f'M{x1} {y1} Q{c[0]} {c[1]} {x2} {y2}' if c else f'M{x1} {y1} L{x2} {y2}'
    o.append(f'<path d="{d}" fill="none" stroke="#10333f" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/><path d="{d}" fill="none" stroke="#fff6da" stroke-width="3" stroke-dasharray="9 7" stroke-linecap="round"/>')
for k,(label,res,num,x,y,ax,ay,st) in N.items():
    g=[f'<g transform="translate({x},{y})">']
    g.append(f'<circle r="29" fill="{RES.get(res,"#8d8577")}" stroke="#fff" stroke-width="3"/><circle r="31.5" fill="none" stroke="#2b1b08" stroke-width="2"/>')
    g.append(ICON[res] if res else t(0,8,'⚓',26,'#fff'))
    g.append('</g>')
    if num:
        g.append(f'<g transform="translate({x+27},{y-20})"><circle r="15" fill="#fbf0d2" stroke="#2b1b08" stroke-width="2"/>'+t(0,2,num,15,'#b3240f' if num in(6,8) else '#2b1b08',800)+pips(num)+'</g>')
    if st: g.append(star(x-27,y-21))
    g.append(plate(x,y+34,label, res if res else 'No yield'))
    o.append(''.join(g))
for k,(label,nation,col,bonus,x,y,ax,ay) in H.items():
    o.append(f'<g transform="translate({x},{y})"><path d="M-23 -25 H23 V6 Q23 22 0 30 Q-23 22 -23 6Z" fill="{col}" stroke="#fff" stroke-width="3"/>'
             '<path d="M-10 8 V-6 H-13 L0 -17 L13 -6 H10 V8 H3 V0 H-3 V8Z" fill="#fff"/></g>')
    if k in ('london','amsterdam'):
        o.append(plate(x,y-61,label,bonus))
    else:
        o.append(plate(x,y+32,label,bonus))

# legend
leg=['<rect x="0" y="756" width="1344" height="110" fill="#2a1a0c"/>']
use={'Gold':'Colony · Attack','Silver':'Route · Port · Attack','Spice':'Port','Sugar':'Port · Colony','Timber':'Route · Port'}
for i,(r,c) in enumerate(RES.items()):
    x=50+i*176
    leg.append(f'<g transform="translate({x},791)"><circle r="23" fill="{c}" stroke="#fff" stroke-width="2"/>{ICON[r]}</g>'
      f'<text x="{x+32}" y="787" font-size="17" font-weight="800" fill="#f6e7c4">{r}</text><text x="{x+32}" y="805" font-size="11.5" fill="#d8c093">{use[r]}</text>')
leg.append(star(50,840)+'<text x="72" y="845" font-size="13" fill="#f6e7c4">Discovery: first port here gets +1 VP</text>')
leg.append('<text x="360" y="845" font-size="13" fill="#f6e7c4">Dots under a number = how often it rolls (more dots, more often)</text>')
costs=[('Route','1 Timber + 1 Silver'),('Port','Timber + Silver + Sugar + Spice'),('Colony','3 Gold + 2 Sugar'),('Attack','2 Silver + 1 Gold')]
for i,(a,b) in enumerate(costs):
    leg.append(f'<text x="935" y="{781+i*21}" font-size="13" font-weight="800" fill="#ffd84a">{a}</text><text x="1000" y="{781+i*21}" font-size="13" fill="#f6e7c4">{b}</text>')

svg=(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1344 866" font-family="Segoe UI, system-ui, sans-serif">'
     f'<image href="data:image/webp;base64,{img}" width="1344" height="756"/>{"".join(o)}{"".join(leg)}</svg>')
(here/'map-mockup.html').write_text('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Map mockup</title><style>body{margin:0;background:#1d130a}svg{display:block;width:100%;height:auto;max-height:100vh}</style></head><body>'+svg+'</body></html>',encoding='utf-8')
print('ok')
