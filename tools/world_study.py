"""Concept renders only. First run node tools/world-plan.mjs --layout."""
from pathlib import Path
import json,sys
folder=Path(__file__).parent
def read(name):return (folder/name).read_text(encoding='utf-8-sig')
lib=read('atlantic.py')
exec(lib[:lib.index("group('01 | Lagoon')")])
exec(lib[lib.index('def house'):lib.index('for tropical,X,Y,name')])
town=read('continent.py')
town=town.replace('f.size=1.87','f.size=1.87 if len(num)==1 else 1.26')
exec(town[town.index('def hexagon'):town.index('land={}')].replace('int(num)','int(num) if num.isdigit() else 0'))
out=root/'art/World'
spread='--spread' in sys.argv
if spread:
    import gzip
    plan=json.loads(gzip.decompress((out/'grid.json.gz').read_bytes()))
    variant=json.loads((out/'frontier.json').read_text())
    edits={n['id']:n for n in variant['nodes']}
    for n in plan['nodes']:n.update(edits[n['id']])
    plan['bridges']=[k for k in plan['bridges'] if k in {l['id'] for l in variant['lanes']}]
    # Keep one mesh, choose colour on each object, never on the shared mesh.
    group('Assets_Master')
    masters=col
    masters.hide_render=masters.hide_viewport=True
    proto=paint(obj('Master hex',base.copy(),(0,0,0)),'B9D97E')
    def tile(name,x,y,z,h):
        ob=obj(name,proto.data,(x,y,-.15))
        ob.scale=(.578,.578,(z+.15)/.30)
        if h not in b.data.materials:
            mat=b.data.materials.new(h)
            mat.diffuse_color=rgb(h)
            mat.use_nodes=True
            mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=rgb(h)
        ob.material_slots[0].link='OBJECT'
        ob.material_slots[0].material=b.data.materials[h]
        return ob
else:
    plan=json.loads((out/'layout.json').read_text())
R.seed(178)
D=math.sqrt(3)/2
def xy(x,y):return ((x-1200)/plan['dx'],(735-y)/plan['dx'])
centres={k:xy(*p) for k,p in plan['coord'].items()}
original_asset=asset
cache={}
def asset(name,kit,p,size):
    if name not in cache:
        cache[name]=original_asset(name,kit,p,size)
        return cache[name]
    ref=cache[name]
    new=ref.copy();col.objects.link(new);new.location=p
    def duplicate(prev,parent):
        for c in prev.children:
            o=c.copy();col.objects.link(o);o.parent=parent
            duplicate(c,o)
    duplicate(ref,new)
    return new
group('Ocean')
box('Deep water',0,0,-.6,200,120,.6,'116D91')
for j in range(2050):
    x=R.uniform(-66,66);y=R.uniform(-34,34)
    box('Wave',x,y,.006,R.uniform(.16,.83),.058,.007,R.choice(['288CAD','4BACC2','2383A3']),R.uniform(-.12,.12),0)
coast={tuple(round(v,3) for v in xy(*p)) for p in plan['coast']}
land={tuple(round(v,3) for v in xy(c['x'],c['y'])) for c in plan['cells']}
reef=set()
for x,y in sorted(coast):
    tile('Surf',x,y,.048,'42CCBD')
    for k in range(6):
        p=round(x+cos(pi*k/3),3),round(y+sin(pi*k/3),3)
        if all((p[0],round(p[1]+err,3)) not in land|coast for err in (0,.001,-.001)):
            reef.add((p[0],round(round(p[1]/D)*D,3)))
    for j in range(2):
        box('Foam',x+R.uniform(-.26,.26),y+R.uniform(-.27,.27),.052,R.uniform(.11,.41),.037,.008,'C4FFF2',R.uniform(-.6,.6),0)
for x,y in sorted(reef):tile('Shelf',x,y,.022,'219EB1')
group('Districts')
colors=['E43524','2262C7','009344','FF8B14']
caps=[variant['starts'][k] for k in ['england','netherlands','portugal','spain']] if spread else ['london','amsterdam','lisbon','seville']
resources={'Timber':'17694A','Spice':'9C2856','Silver':'5762A4','Gold':'FB9B15','Sugar':'CF5A30',None:'154956'}
def mountain(x,y,z,h,arid=False):
    drum('Crag',x,y,z,.61,h*.74,'B36C42' if arid else R.choice(['6F777E','7B8188','887766']),7,.45)
    drum('Peak',x,y,z+h*.74,.278,h*.26,'E8A75E' if arid else 'FFF9E7',7,.08)
for c in plan['cells']:
    X,Y=c['x'],c['y']
    x,y=xy(X,Y)
    arid=(1080<X<1560 and 442<Y<645) or (X>1920 and Y>840) or (1490<X<1830 and 320<Y<445)
    cold=Y<224
    trop=527<Y<946
    free=c['empty']
    near=c['near']
    shore=any((round(x+cos(k*pi/3),3),round(y+sin(k*pi/3),3)) in coast for k in range(6))
    h=.45
    if near<54:
        key=min(centres,key=lambda k:math.dist((x,y),centres[k]))
        hue=dict(zip(caps,['ADCA71','96CEAF','96C45E','EDC966'])).get(key,'BDD569' if trop else 'B0D17A')
    elif shore:h=.26;hue='F8D790' if not cold else 'DBF4EB'
    elif cold:hue=R.choice(['DBF2EE','B5DADD','E4F7EA'])
    elif arid:hue=R.choice(['EBB45F','EDB765','F2C375']) if not free else 'F5D48B'
    elif free:hue=R.choice(['B9D97E','C1DF89','BBDC82'])
    else:hue=R.choice(['74AD5D','74B66A','89BF66'])
    if near>84 and not free:h+=.12*R.choice([0,1,2])
    tile('Land',x,y,h,hue)
    if near<76 or free:continue
    if any(math.dist((x,y),((centres[u][0]+centres[v][0])/2,(centres[u][1]+centres[v][1])/2))<2.24 for u,v in (lane.split('-') for lane in plan['bridges'])):continue
    if c['deco']=='peak' or (cold and R.random()<.18) or (arid and R.random()<.21):
        mountain(x,y,h,R.uniform(.86,2.08),arid)
    elif c['deco']=='tree':
        if R.random()<.83:
            source('pirate_palm-detailed-bend' if trop else 'surv_tree-tall',x,y,h,R.uniform(.89,1.69))
            if not trop and R.random()<.55:source('surv_tree',x+.32,y-.17,h,.78)
        else:source('surv_rock-a',x,y,h,.52)
    elif R.random()<.36:source('surv_rock-sand-a' if arid else 'surv_rock-a',x,y,h,.49)
def harbor(x,y,a):
    def at(u,v):return x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a)
    for j in range(9):box('Dock',*at(j*.205,0),.46,.19,.93,.12,'CD8240' if j%2 else 'EDAA5C',a)
    for j in range(3):
        for k in [-1,1]:drum('Post',*at(j*.8,k*.39),.04,.076,.69,wood,9)
    drum('Barrel',*at(.7,.21),.58,.169,.42,wood,10)
    drum('Hoop',*at(.7,.21),.89,.177,.05,ink,10)
def beacon(x,y):
    for z,r,h,c in [(.45,.35,.71,cream),(1.16,.3,.27,red),(1.43,.27,.47,cream),(1.9,.37,.11,ink),(2.01,.24,.31,gold),(2.32,.39,.31,red)]:
        drum('Beacon',x,y,z,r,h,c,12,.04 if z==2.32 else .92)
def goods(x,y,i):
    pass
exec('def goods(x,y,i):\n'+town[town.index('    if i==1:',town.index('x,y=X+1.94')):town.index("    asset('character")])
for node in plan['nodes']:
    key=node['id'];X,Y=centres[key];resource=node['resource']
    group(node['name'])
    i=caps.index(key) if key in caps else -1
    tint=colors[i] if i>=0 else resources[resource]
    if i>=0:
        if spread:
            # Raise each pennant above the local skyline.
            pivot=obj('Home flag',None,(X-2.05,Y+.75,.45))
            standard(0,0,i)
            for part in list(col.objects):
                if part!=pivot:
                    part.parent=pivot
                    part.location.z-=.44
            pivot.scale=(1.52,1.52,1.52)
        else:standard(X-2.05,Y+(.12 if key=='lisbon' else .75),i)
    else:
        drum('Flagpole',X-1.68,Y+.27,.45,.04,1.68,wood,8)
        box('Pennant',X-1.26,Y+.27,1.61,.82,.06,.48,'FFF3CC')
        drum('Finial',X-1.68,Y+.27,2.1,.075,.105,gold,8)
    if key=='cape':beacon(X,Y+.83)
    else:house(X-.41,Y+.72,.46,1.07,tint if i>=0 else ('7C6046' if spread else 'D14F29'))
    house(X-1.21,Y-.135,.46,.8,tint if i>=0 else ('BC8755' if spread else 'CB6730'))
    if i>=0:house(X+.64,Y+1.13,.46,.81,tint)
    for k in range(4):box('Step',X+.33,Y+.48-k*.226,.46,.43,.195,.037,'F4D796')
    if resource in ['Spice','Silver','Timber','Sugar']:goods(X+1.49,Y+.14,['Spice','Silver','Timber','Sugar'].index(resource))
    if resource=='Gold':
        x,y=X+1.37,Y+.14
        for j in range(8):
            a=j*pi/4
            drum('Rock',x+.62*cos(a),y+.56*sin(a),.45,.28,.55,'665346',6,.59)
        for dx,dy,h in [(0,.22,1.84),(-.47,0,1.14),(.42,-.11,1.27),(-.12,-.39,.94)]:
            drum('Ore',x+dx,y+dy,.46,.34,h,'FFAA08',6,.71)
            drum('Facet',x+dx,y+dy,.46+h,.245,.18,'FFE150',6,.42)
    if key=='cape':source('surv_rock-a',X+1.29,Y,.45,1.03)
    if key=='amsterdam':
        x,y=X+1.21,Y+1.76
        drum('Mill',x,y,.445,.49,1.62,cream,10,.72)
        drum('Roof',x,y,2.065,.51,.63,ink,10,.04)
        for j in range(4):
            ang=.58+pi/2*j
            blade=box('Blade',x+.55*cos(ang),y-.48,1.94+.55*sin(ang),.94,.072,.179,'FFDB87')
            blade.rotation_euler.y=-ang
        drum('Hub',x,y-.48,1.94,.147,.182,wood,10)
    if key=='canton':
        for j in range(3):
            drum('Tower',X+.65,Y+1.48,.45+j*.59,.43-j*.07,.43,red,8)
            drum('Eaves',X+.65,Y+1.48,.88+j*.59,.81-j*.126,.24,ink,8,.39)
        drum('Spire',X+.65,Y+1.48,2.26,.115,.5,gold,8,.05)
    if key in ('brazil','newfoundland','virginia','lisbon'):
        for dx,dy in [(.38,1.84),(1.65,1.37),(-1.44,1.54)]:source('surv_tree-tall',X+dx,Y+dy,.45,1.56)
    if key in ('malabar','ceylon','spiceislands','caribbean','java','goldcoast'):
        for dx,dy in [(1.57,1.38),(-.93,1.84)]:source('pirate_palm-detailed-bend',X+dx,Y+dy,.45,1.85)
    if key in ('london','mexico','peru'):beacon(X+.7,Y+1.68)
    if key in ('goldcoast','peru','potosi','brazil','ceylon','malabar'):
        asset('chest','pirate-kit',(X-1.62,Y-.97,.46),.81)
    token(X+(.83 if key=='london' else 0),Y-1.42,str(node['diceNumber'] or '+'),key,resource or 'Cape',tint)
    # Pick a pier on a water-facing outer cell, clear of the number.
    if key not in ('potosi','amsterdam','seville'):
        opts=[]
        for x,y in sorted(coast):
            if not 2.62<math.hypot(x-X,y-Y)<4.45:continue
            a=math.atan2(y-Y,x-X)
            if any((x+cos(a)-u)**2+(y+sin(a)-v)**2<.41 for u,v in land):continue
            opts.append((abs(y-Y+.95)+math.hypot(x-X,y-Y),x,y,a))
        if opts:
            _,x,y,a=min(opts)
            harbor(x-.85*cos(a),y-.85*sin(a),a)
    if key in ('london','lisbon','caribbean','canton','brazil','java','goldcoast'):
        asset('character-male-a','mini-characters',(X-.58,Y-.19,.46),.67)
group('Merchants')
for j,(x,y,a) in enumerate([(-15,10,-2),(-7,-8,1),(-33,-15,-.8),(19,-17,1.15),(31,-11,1.17),(47,11,-.84),(-43,7,-1.3),(-11,-20,-1.2)]):
    assert min(math.hypot(x-u,y-v) for u,v in land)>2.15,(x,y)
    o=asset('ship-small' if j%2 else 'ship-medium','pirate-kit',(x,y,.055),3.4 if j%2 else 4.05)
    o.rotation_euler.z=a
    for side in [-1,1]:
        for k in range(6):
            u,v=side*(.54+k*.1),.79+k*.315
            box('Wake',x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),.059,.075,.32,.015,'C1FAEF',a-side*.31,0)
fort=read('frontiers.py')
cities={id:(x,y,id) for id,(x,y) in centres.items()}
owners={tuple(k.split('-')):('Preview',c) for k,c in zip(plan['bridges'],['E03724','2A66E5','00834C','FA901A','875A39','875A39'])}
exec(fort[fort.index("stone='777881'"):fort.index('for pair in')].replace('L=3*D','L=1.54'))
if spread:owners={pair:('Unclaimed','946335') for pair in owners}
for pair in owners:
    border(*pair)
    A,B=[Vector(centres[p]) for p in pair]
    mid=(A+B)/2
    along=(B-A).normalized()
    theta=math.atan2(along.y,along.x)
    group('Approaches')
    for sign in [-1,1]:
        p=mid+sign*along*1.68
        hexagon('Abutment',*p,.025,.89,.449,'DDC08B')
        for j in range(3 if pair[0] in (["london","lisbon"] if spread else caps) else 6):
            p=mid+sign*along*(1.55+.28*j)
            box('Paving',*p,.479,.249,.69,.043,'F7D99F',theta)
exec(lib[lib.index("group('Studio')"):lib.index('b.ops.object.select_all')])
s.camera.location=(0,-47,104)
s.camera.rotation_euler=(Vector((0,0,.4))-s.camera.location).to_track_quat('-Z','Y').to_euler()
s.camera.data.ortho_scale=129
light.data.angle=.31
light.data.energy=3.5
s.render.resolution_x=1600;s.render.resolution_y=810;s.cycles.samples=3
def render(stem):
    s.render.filepath=str(out/(stem+'.png'))
    b.ops.render.render(write_still=True)
if spread:
    world=b.data.collections.new('World_Map')
    s.collection.children.link(world)
    for child in list(s.collection.children):
        if child not in [world,masters]:
            world.children.link(child)
            s.collection.children.unlink(child)
    # Pool repeated identical generated meshes while leaving their transforms independent.
    pool={}
    for ob in list(world.all_objects):
        if ob.type!='MESH' or ob.data==proto.data or ob.data.uv_layers or ob.data.shape_keys:continue
        d=ob.data
        if ob.name.startswith(('Wave','Foam')):
            length=max(v.co.x for v in d.vertices)*2
            ob.scale.x*=length
            for v in d.vertices:v.co.x=round(v.co.x/length,5)
        sig=(tuple(v.co[:] for v in d.vertices),tuple(tuple(p.vertices[:]) for p in d.polygons),tuple(d.materials))
        ob.data=pool.setdefault(sig,d)
    tiles=[o for o in world.all_objects if o.type=='MESH' and o.data==proto.data]
    assert sum(o.name.startswith('Land') for o in tiles)==len(plan['cells'])
    meshes=[o for o in world.all_objects if o.type=='MESH']
    stats={'tiles':len(tiles),'tileMeshes':len({o.data for o in tiles}),'meshObjects':len(meshes),'uniqueMeshes':len({o.data for o in meshes})}
    print(stats)
    (out/'spread-stats.json').write_text(json.dumps(stats))
    b.data.orphans_purge(do_recursive=True)
    b.context.preferences.filepaths.save_version=0
    s.name='Four distant ports'
    s.render.filepath='//spread.png'
    s.render.resolution_x=3840;s.render.resolution_y=1944;s.cycles.samples=5
    b.ops.wm.save_as_mainfile(filepath=str(out/'Spread.blend'),compress=True,relative_remap=False)
    s.render.resolution_x=1600;s.render.resolution_y=810
    render('spread-preview')
    s.render.resolution_x=3840;s.render.resolution_y=1944
    render('spread')
else:
    render('study')
if '--final' in sys.argv:
    s.cycles.samples=5
    s.render.resolution_x=5120;s.render.resolution_y=2592
    render('world-diorama')
    for key,x,y,width in [('europe',-.35,22.7,23),('americas',-20,-8,26),('east',34,1,35),('africa',6,-6,34),('north',-28,15,30)]:
        if '--bridges' in sys.argv and key not in ('americas','europe'):continue
        s.camera.location=(x,y-69,92)
        s.camera.rotation_euler=(Vector((x,y,.45))-s.camera.location).to_track_quat('-Z','Y').to_euler()
        s.camera.data.ortho_scale=width
        s.render.resolution_x=1600;s.render.resolution_y=1200
        render(key)








