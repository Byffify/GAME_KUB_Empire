"""Create the border study from Four-ports.blend in background Blender."""
import bpy as b, math
from math import sin,cos,pi
from pathlib import Path
from mathutils import Vector
assert b.app.background and Path(b.data.filepath).name=='Four-ports.blend'
s=b.context.scene
out=Path(b.data.filepath).parent
helpers=Path(__file__).with_name('atlantic.py').read_text(encoding='utf-8-sig')
exec(helpers[helpers.index('def group'):helpers.index('def source')])
s.name='Four ports | Border forts'
D=math.sqrt(3)/2
cities=[(-6.5,5*D,'London'),(2.5,5*D,'Amsterdam'),(-2,-4*D,'Lisbon'),(7,-4*D,'Seville')]
# Sample assignments only. The runtime can replace each owner's material separately.
owners={(0,1):('netherlands','2268EF'),(0,2):('england','E52822'),
        (2,1):('portugal','019651'),(2,3):('spain','FF880A')}
for c in list(s.collection.children):
    if c.name.startswith('Bridge |'):s.collection.children.unlink(c)
for o in list(s.objects):
    if o.name.startswith('Boundary stud'):b.data.objects.remove(o,do_unlink=True)
for o in list(s.objects):
    if o.parent:continue
    x,y,z=o.location
    if x<0 and o.name.startswith(('Jetty','Post','barrel pivot')):
        o.location.x-=1.28
    if o.name.startswith('surv_rock') and math.hypot(x+7.5,y-D)<.25:
        o.location.x-=.97
        o.location.y+=D
    if o.name.startswith(('Mast','Foot','Brass','Bunting','Crest')) and -5<x<-3 and -3.5<y<-2:
        o.location.x-=.39
        o.location.y-=.61
    if o.name.startswith('Bunting') and any(c.name.startswith('Lisbon') for c in o.users_collection):
        o.location.x-=.39
        o.location.y-=.61
stone='777881';base='414457';cap='E8CF9E';gold='FFC457';timber='663323'
towers=set()
def turret(x,y):
    key=round(x,3),round(y,3)
    if key in towers:return
    towers.add(key)
    for z,r,h,color in [(.012,.493,.45,base),(.462,.429,.55,stone),(1.012,.483,.105,base),(1.117,.5,.105,cap),(1.222,.318,.027,stone)]:
        bevel(drum('Bastion',x,y,z,r,h,color,8),.02)
    for k in range(6):
        a=k*pi/3
        box('Merlon',x+.371*cos(a),y+.371*sin(a),1.221,.18,.189,.166,cap,a)
    drum('Survey pin',x,y,1.248,.094,.048,gold,8)
def border(i,j):
    X,Y,n=cities[i];U,V,m=cities[j]
    x,y=(X+U)/2,(Y+V)/2
    a=math.atan2(V-Y,U-X)
    def at(u,v):return (x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a))
    group('Frontier | '+n+' - '+m)
    L=3*D
    for side in (-1,1):turret(*at(0,side*L))
    crossing=(i,j) in owners
    for side in (-1,1):
        start=.79 if crossing else 0
        length=L-start
        for w,z,h,c in [(.58,.02,.435,base),(.44,.455,.347,stone),(.49,.802,.066,base)]:
            box('Curtain',*at(0,side*(L+start)/2),z,w,length,h,c,a)
        count=4 if crossing else 6
        for k in range(count):
            v=side*(start+(k+.5)*length/count)
            box('Coping',*at(0,v),.868,.502,length/count-.012,.126,cap,a)
            if k%2==0:box('Merlon',*at(0,v),.984,.389,.253,.128,'C19A74',a)
        if crossing:
            for z,r,h,c in [(.01,.29,.446,base),(.456,.246,.555,stone),(1.011,.28,.133,cap)]:
                bevel(drum('Gate pier',*at(0,side*.9),z,r,h,c,8),.017)
    if not crossing:return
    faction,color=owners[i,j]
    lane=n.lower()+'-'+m.lower()
    group('Bridge | '+lane)
    anchor=obj('bridge_'+lane,None,(x,y,0))
    anchor['lane']=lane;anchor['previewOwner']=faction
    mat=b.data.materials.new('Owner | '+lane)
    mat.diffuse_color=rgb(color);mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=rgb(color)
    shader.inputs['Emission Color'].default_value=rgb(color)
    shader.inputs['Emission Strength'].default_value=.21
    def trim(o):
        o.data.materials[0]=mat
        o['ownerTint']=True
        return o
    for side in (-1,1):
        for v in (.468,.565):
            trim(box('Fascia',*at(0,side*v),.482,2.65,.093,.162,color,a))
        for u in (-1.215,0,1.215):
            p=at(u,side*.534)
            drum('Oak post',*p,.02,.105,1.04,timber,8)
            trim(drum('Painted collar',*p,.726,.12,.358,color,8))
            drum('Brass',*p,1.084,.137,.063,gold,8)
            trim(drum('Post top',*p,1.147,.145,.118,color,8,.37))
        trim(box('Handrail',*at(0,side*.521),.939,2.535,.172,.145,color,a,.029))
        trim(box('Rail',*at(0,side*.521),.74,2.515,.094,.085,color,a))
        p=at(0,side*.9)
        drum('Finial',*p,1.144,.139,.13,gold,8)
        trim(drum('Lantern',*p,1.274,.149,.202,color,8,.17))
    for k in range(-6,7):
        z=.535-.002*k*k
        box('Oak deck',*at(k*.208,0),z,.197,1.06,.097,'CA7946' if k%2 else 'F6AC61',a)
        for side in (-1,1):
            trim(box('Deck stripe',*at(k*.208,side*.328),z+.097,.195,.091,.01,color,a,.003))
    for o in col.objects:
        if o!=anchor:
            o.location-=anchor.location
            o.parent=anchor
for pair in [*owners,(1,3)]:border(*pair)
assert len(towers)==6
b.context.preferences.filepaths.save_version=0
s.render.resolution_x=1440;s.render.resolution_y=1080;s.cycles.samples=9
s.render.filepath='//forts.png'
detail=obj('Crossings',b.data.cameras.new('Crossings'),(-4,-7,12))
detail.data.type='ORTHO';detail.data.ortho_scale=10.8
detail.rotation_euler=(Vector((-2,2.7,.6))-detail.location).to_track_quat('-Z','Y').to_euler()
b.data.orphans_purge(do_recursive=True)
b.ops.object.select_all(action='DESELECT')
b.ops.wm.save_as_mainfile(filepath=str(out/'Border-ports.blend'),compress=True,relative_remap=False)
for c in s.collection.children:
    if c.name.startswith(('Bridge |','Frontier |')):
        for o in c.objects:o.select_set(True)
b.ops.export_scene.gltf(filepath=str(out/'crossings.glb'),use_selection=True,export_extras=True,export_apply=True,export_format='GLB')
b.ops.object.select_all(action='DESELECT')
b.ops.render.render(write_still=True)
s.camera=detail;s.render.filepath='//forts-detail.png'
s.render.resolution_x=1080;s.render.resolution_y=810
b.ops.render.render(write_still=True)
s.camera=b.data.objects['Atlas'];s.render.filepath='//forts-top.png'
b.ops.render.render(write_still=True)

