"""Run on Atlantic-study.blend in background. Save variants as separate collections."""
import bpy as b, math
from math import sin,cos,pi
from pathlib import Path
assert b.app.background and Path(b.data.filepath).name=='Atlantic-study.blend'
out=Path(b.data.filepath).parent
s=b.context.scene
helpers=Path(__file__).with_name('atlantic.py').read_text(encoding='utf-8-sig')
exec(helpers[helpers.index('def group'):helpers.index('def source')])
for c in s.collection.children:
    if c.name.endswith('| Production'):c.hide_render=c.hide_viewport=True
for n in ['Pole','Portugal','Fly','Finial']:
    o=b.data.objects.get(n)
    if o:o.hide_render=o.hide_viewport=True
ink='103848';cream='FFF1C2';brass='F7AF3B'
def text(word,x,y,size,color,z=.087):
    d=b.data.curves.new(word,'FONT')
    d.body=word;d.align_x=d.align_y='CENTER'
    d.space_character=1.15;d.size=size;d.extrude=.003
    o=paint(obj(word,d,(x,y,z)),color);o.visible_shadow=False
    return o
def flag(x,y,free):
    drum('Foot',x,y,.25,.24,.3,brass)
    drum('Mast',x,y,.4,.061,4.2,'733820')
    drum('Crown',x,y,4.5,.139,.22,brass,8,.64)
    def pt(u,v,depth=0):
        wave=.16*sin(7*u)
        return (x+u*2.35,y+.79*(v-.5)+wave-depth,3.45+1.28*(v-.5)+.09*sin(8*u)+depth)
    def shape(n,coords,h,depth):
        o=mesh(n,[pt(a,c,depth) for a,c in coords],[tuple(range(len(coords)))],(0,0,0),h)
        o.visible_shadow=False
    def band(a,c,lo,hi,h):
        vs=[pt(u,v,.015 if h==brass else 0) for u in [a+(c-a)*j/20 for j in range(21)] for v in [lo,hi]]
        o=mesh('Silk',vs,[(j,j+2,j+3,j+1) for j in range(0,40,2)],(0,0,0),h)
        o.visible_shadow=False
    band(0 if free else .4,1,0,1,'FBEDD0' if free else 'E73222')
    if not free:band(0,.4,0,1,'008445')
    for a in (0,.96):band(0,1,a,a+.04,brass)
    def circle(u,v,r,h,t):
        shape('Insignia',[(u+r*cos(i*pi/20),v+r*1.59*sin(i*pi/20)) for i in range(40)],h,t)
    if free:
        circle(.5,.5,.21,ink,.018)
        circle(.5,.65,.044,cream,.04)
        circle(.5,.65,.021,ink,.06)
        shape('Anchor',[(.48,.61),(.52,.61),(.52,.53),(.59,.53),(.59,.49),(.52,.49),(.52,.36),(.59,.42),(.57,.43),(.64,.48),(.63,.36),(.61,.39),(.5,.27),(.39,.39),(.37,.36),(.36,.48),(.43,.43),(.41,.42),(.48,.36),(.48,.49),(.41,.49),(.41,.53),(.48,.53)],cream,.065)
    else:
        circle(.4,.5,.192,'FFCE36',.025)
        for r,h,t in [(.132,'C52F23',.045),(.097,'FFF3CF',.066)]:
            shape('Shield',[(.4-r,.5+r*1.31),(.4+r,.5+r*1.31),(.4+r,.5-r*.72),(.4,.5-r*1.7),(.4-r,.5-r*.72)],h,t)
        for i,j in [(0,0),(1,0),(-1,0),(0,1),(0,-1)]:circle(.4+.057*i,.5+.083*j,.018,'123E83',.085)
for o in s.objects:
    if o.name.startswith('Glint') and any(abs(o.location.x-x)<3.6 and abs(o.location.y-y)<1.15 for x,y in [(-7,-5),(7,-8.6)]):
        o.hide_render=o.hide_viewport=True
group('Shared | Yield')
for x,y,n in [(-7,2,'5'),(7,-1.5,'6')]:
    x+=.25;y-=3.55
    for r,z,color in [(.647,.29,ink),(.59,.39,brass),(.51,.49,cream)]:
        bevel(drum('Coin',x,y,z,r,.11,color,48),.032)
    text(n,x,y,.95,ink,.61)
group('A + C | Standards')
flags=col
flag(-11.42,1.42,False)
flag(3.2,-2.4,True)
s.render.resolution_x=1200;s.render.resolution_y=800;s.cycles.samples=9
s.camera.data.ortho_scale=29
s.camera.location.y-=.32
layers=[]
for mode in 'ABC':
    group(mode+' | Chart lettering')
    layers.append(col)
    for x,y,city,country in [(-7,-4.74,'LISBON','PORTUGAL'),(7,-8.24,'GOLD COAST','UNCLAIMED')]:
        word=city if mode=='A' else country
        size=.83 if mode=='A' else .87
        text(word,x,y-.044,size,'116678',.065)
        text(word,x,y,size,'A1DDE0' if mode=='B' else 'FFF4CD')
        if mode=='C':
            text(city,x,y-.88,.50,'CAFFFF')
            for side in [-1,1]:
                box('Rhombus',x+side*(len(city)*.19+.46),y-.88,.06,.123,.123,.02,brass,pi/4,0)
for mode,layer in zip('ABC',layers):
    flags.hide_render=flags.hide_viewport=mode=='B'
    for c in layers:c.hide_render=c.hide_viewport=c!=layer
    s.render.filepath='//identity-'+mode+'.png'
    if mode=='C':
        b.context.preferences.filepaths.save_version=0
        b.ops.wm.save_as_mainfile(filepath=str(out/'Atlantic-identity.blend'),compress=True)
    b.ops.render.render(write_still=True)

