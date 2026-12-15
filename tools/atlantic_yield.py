"""Render an alternative to identity C from the unmodified Atlantic study."""
from pathlib import Path
from math import radians
identity=Path(__file__).with_name('atlantic_identity.py').read_text(encoding='utf-8-sig')
setup=identity.split("group('Shared | Yield')")[0]
# Keep the entire hoist on the pole and increase the fly.
setup=setup.replace('u*2.35','u*2.78').replace('+.79*(v-.5)', '+.84*min(1,u*5)*(v-.5)').replace('3.45+1.28','3.8+1.62').replace('4.2,','4.65,').replace('4.5,.139','4.97,.139')
exec(setup)
s.name='Atlantic | Resource tiles'
group('Standards | Ownership')
flag(-11.5,1.134,False)
flag(2.5,-2.366,True)
for o in list(s.objects):
    x,y,z=o.location
    if (o.name.startswith('Gold ore') or
        (o.name.startswith('surv_rock-b') and abs(x-9.42)<.1) or
        (o.name.startswith('Cobble') and y< (0.54 if x<0 else -2.96)) or
        (o.name.startswith(('Survey stake','Paint')) and abs(x-7.96)<.1 and abs(y+4.61)<.1)):
        o.hide_render=o.hide_viewport=True
    if o.name=='chest pivot':o.location=(7.84,-1.85,.46)
    if o.name=='character-female-a pivot':o.location=(6.16,-2.7,.46)
    if o.name.startswith(('surv_rock','pirate_palm','surv_tree')) and min(math.dist((x,y),p) for p in [(-11.5,1.134),(2.5,-2.366)])<.69:
        o.hide_render=o.hide_viewport=True

def hexagon(label,x,y,z,r,h,color):
    ob=drum(label,x,y,z,r,h,color,6)
    ob.rotation_euler.z=pi/6
    return bevel(ob,.035)

for x,y,n,key in [(-6.5,-.598,'5','lisbon'),(7.5,-4.098,'6','gold_coast')]:
    group(key+' | Production hex')
    foundation=hexagon(key,x,y,.19,1.24,.32,ink)
    foundation['city']=key
    foundation['dice']=int(n)
    foundation['resource']='Timber' if n=='5' else 'Gold'
    hexagon('Rim',x,y,.51,1.18,.061,'FFCA48')
    ob=hexagon('Enamel',x,y,.57,1.11,.06,'164B5D' if n=='6' else '008550')
    if n=='5':
        # Portuguese bicolour around the ivory inset.
        mesh('Fly',[(0,-1.11,0),(.9613,-.555,0),(.9613,.555,0),(0,1.11,0),(-.17,1.012,0),(-.17,-1.012,0)],[(0,1,2,3,4,5)],(x,y,.632),'D3311D')
    bevel(drum('Inset',x,y,.633,.849,.066,cream,48),.027)
    t=text(n,x,y-.055,1.70,'0C2534',.703)
    t.data.offset=.033
    t.data.extrude=.018
    if n=='6':box('Baseline',x,y-.652,.708,.43,.073,.022,ink,0,.01)

group('Gold Coast | Gold deposit')
x,y=9.5,-2.366
hexagon('Ore bed',x,y,.36,1.06,.22,'704834')
for i in range(9):
    a=i*2*pi/9
    drum('Basalt',x+.79*cos(a),y+.79*sin(a),.46,.35,.39+.16*sin(3*a),'544F54',6,.67)
for i,(dx,dy,r,h) in enumerate([(0,.26,.54,1.63),(-.53,.12,.37,1.1),(.53,.04,.38,1.24),(-.27,-.4,.38,.8),(.32,-.41,.32,.68),(.05,-.71,.21,.45)]):
    a=drum('Native gold',x+dx,y+dy,.56,r,h,'FFAC06',6,.78)
    a.rotation_euler.z=i*.45
    cap=drum('Gold facets',x+dx,y+dy,.56+h,r*.78,.21,'FFDE38',6,.47)
    cap.rotation_euler.z=i*.45
    bevel(a,.025)
for dx,dy,z,r in [(-.62,0,2.23,.23),(.48,-.39,2.12,.17),(-.02,-.69,1.58,.12)]:
    o=mesh('Sparkle',[(a,c*.75,c*.83) for a,c in [(0,r),(-r*.2,r*.19),(-r*.75,0),(-r*.2,-r*.19),(0,-r),(r*.2,-r*.19),(r*.75,0),(r*.2,r*.19)]],[tuple(range(8))],(x+dx,y+dy,z),'FFFFAF')
    o.visible_shadow=False
    m=o.data.materials[0].node_tree.nodes.get('Principled BSDF')
    m.inputs['Emission Color'].default_value=(1,.95,.5,1)
    m.inputs['Emission Strength'].default_value=3
s.render.resolution_x=1320;s.render.resolution_y=880;s.cycles.samples=12
s.camera.data.ortho_scale=29
s.camera.location.y-=.32
letters=identity[identity.index('layers=[]'):identity.index('for mode,layer')].replace("'ABC'","'C'")
exec(letters)
s.render.filepath='//production-hex.png'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(out/'Atlantic-production-hex.blend'),compress=True)
b.ops.render.render(write_still=True)

