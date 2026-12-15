"""Run Blender in background with hex_tiles.blend as the input."""
import bpy as b, random as R, math
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
R.seed(14)
assert b.app.background and Path(b.data.filepath).name=='hex_tiles.blend'
root=Path(__file__).resolve().parents[1]
out=root/'art/Atlantic'
kits=root/'art/MODEL'
for name,kit in [('forest','mini-forest_1.0'),('pirate','pirate-kit')]:
    i=b.data.images['colormap_'+name]
    i.filepath=str(kits/('kenney_'+kit)/'Models/GLB format/Textures/colormap.png')
    i.reload()
    assert i.size[0]
    i.pack()
s=b.context.scene
s.name='Atlantic | Lisbon & Gold Coast'
for c in list(s.collection.children): s.collection.children.unlink(c)
for o in list(s.collection.objects): s.collection.objects.unlink(o)
def group(name):
    global col
    col=b.data.collections.new(name)
    s.collection.children.link(col)
def obj(name,data,p):
    o=b.data.objects.new(name,data)
    col.objects.link(o)
    o.location=p
    return o
def rgb(h):return tuple((v/255)**2.2 for v in bytes.fromhex(h))+(1,)
def paint(o,h):
    if h not in b.data.materials:
        m=b.data.materials.new(h)
        m.diffuse_color=rgb(h)
        m.use_nodes=True
        m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=rgb(h)
        m.roughness=.76
    o.data.materials.clear()
    o.data.materials.append(b.data.materials[h])
    return o
def mesh(name,vs,fs,p,h):
    d=b.data.meshes.new(name)
    d.from_pydata(vs,[],fs)
    return paint(obj(name,d,p),h)
def bevel(o,w):
    if w:
        m=o.modifiers.new('Soft edges','BEVEL');m.width=w;m.segments=2
    return o
def drum(name,x,y,z,r,h,color,n=16,top=1):
    v=[(r*k*cos(i*2*pi/n),r*k*sin(i*2*pi/n),a) for k,a in [(1,0),(top,h)] for i in range(n)]
    return mesh(name,v,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],(x,y,z),color)
def box(name,x,y,z,w,d,h,color,angle=0,edge=.02):
    o=drum(name,x,y,z,1,h,color,4)
    for v in o.data.vertices:
        a,c=v.co.xy
        v.co.xy=((a-c)*w/2,(a+c)*d/2)
    o.rotation_euler.z=angle
    return bevel(o,edge)
def source(name,x,y,z,size):
    ref=b.data.objects['src_'+name]
    o=obj(name,ref.data,(x,y,z))
    o.scale=(size/ref.dimensions.z,)*3
    o.location.z-=min(p[2] for p in ref.bound_box)*o.scale.z
    o.rotation_euler.z=R.random()*6.28
    return o
def asset(name,kit,p,size):
    path=kits/('kenney_'+kit)/'Models/GLB format'/(name+'.glb')
    before=set(s.objects)
    b.ops.import_scene.gltf(filepath=str(path))
    parts=set(s.objects)-before
    for helper in list(parts):
        if helper.name.startswith('Icosphere'):
            parts.remove(helper)
            b.data.objects.remove(helper,do_unlink=True)
    corners=[o.matrix_world@Vector(q) for o in parts if o.type=='MESH' for q in o.bound_box]
    low,high=[Vector([fn(c[i] for c in corners) for i in range(3)]) for fn in (min,max)]
    mid=(low+high)/2;mid.z=low.z
    base=obj(name+' pivot',None,p)
    for o in parts:
        if not o.parent:o.parent=base;o.location-=mid
        for c in list(o.users_collection):c.objects.unlink(o)
        col.objects.link(o)
    base.scale=(size/max(high-low),)*3
    return base
wood='965032';cream='FFF0C2';ink='153545';red='D84829';gold='FFB62F'
group('01 | Lagoon')
box('Atlantic',0,0,-.45,65,55,.45,'1689A7')
for i in range(390):
    x,y=R.uniform(-15,15),R.uniform(-11,11)
    box('Glint',x,y,.008,R.uniform(.09,.58),R.uniform(.018,.055),.009,R.choice(['60CADA','39B6CB','96EAE8']),R.uniform(-.15,.15),0)
def house(x,y,z,w,roof):
    box('Limewash',x,y,z,w,.78*w,w*.77,cream)
    for sign in [-1,1]:
        o=box('Terracotta',x,y+sign*w*.235,z+w*.93,w*1.14,w*.60,.085,roof)
        o.rotation_euler.x=-sign*.57
    box('Door',x,y-.4*w,z,.2*w,.05,.42*w,wood)
    for sign in [-1,1]:
        box('Shutters',x+sign*.32*w,y-.4*w,z+.33*w,.16*w,.04,.21*w,ink)
    box('Chimney',x+w*.32,y+.08,z+w,.14,.16,.33,cream)
def pennant(x,y,z):
    drum('Pole',x,y,z,.035,1.6,wood)
    box('Portugal',x+.17,y,z+1.13,.34,.04,.4,'15815F')
    box('Fly',x+.53,y,z+1.13,.4,.04,.4,red)
    drum('Finial',x,y,z+1.58,.077,.11,gold)
base=b.data.objects['hex_base'].data
import bmesh
bm=bmesh.new()
bm.from_mesh(base)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.0001)
bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=6)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
assert all(e.is_manifold for e in bm.edges)
bm.to_mesh(base)
bm.free()
def tile(name,x,y,z,h):
    o=paint(obj(name,base.copy(),(x,y,-.15)),h)
    o.scale=(.578,.578,(z+.15)/.30)
    return o
def label(text,x,y,z,size,h):
    f=b.data.curves.new(text,'FONT');f.body=text;f.align_x='CENTER';f.align_y='CENTER'
    f.size=size;f.extrude=.012;f.bevel_depth=.003
    return paint(obj(text,f,(x,y,z)),h)
for tropical,X,Y,name in [(False,-7,2,'Lisbon'),(True,7,-1.5,'Gold Coast')]:
    group(name+' | Generated terrain')
    cells=set()
    for r,(lo,hi) in enumerate([(-2,2),(-4,3),(-5,4),(-5,5),(-5,5),(-5,4),(-5,5),(-4,4),(-3,3),(-2,1)]):
        for q in range(lo,hi+1):cells.add((q,r-4))
    def pos(q,r):return X+q+.5*(r%2),Y+r*.866
    for q in range(-8,9):
        for r in range(-7,9):
            if (q,r) in cells:continue
            x,y=pos(q,r)
            dist=min(math.dist((x,y),pos(*p)) for p in cells)
            if dist<2.36 and abs(x)>.56:
                tile('Reef',x,y,.034 if dist<1.2 else .019,'50D7C6' if dist<1.2 else '25B6BA')
                if dist<1.2:
                    for j in range(3):
                        box('Foam',x+R.uniform(-.33,.33),y+R.uniform(-.3,.3),.042,R.uniform(.1,.37),.042,.012,'CAFFF1',R.uniform(-.6,.6),0)
    for q,r in sorted(cells):
        x,y=pos(q,r)
        edge=sum(math.dist((x,y),pos(*p))<1.02 for p in cells)<7
        hill=r>=2 and abs(q)<4
        z=.24 if edge else .44
        if hill:z+=.24*(r-1)
        h='F8D68A' if edge else R.choice(['93C64C','A6CE54','9ACC53'] if tropical else ['8DC561','9CCD65','A4D56B'])
        t=tile('Land %s %d %d'%(name,q,r),x,y,z,h)
        t['city']='gold_coast' if tropical else 'lisbon'
        if hill and r>=3 and abs(q)<3 and (q,r) not in [(-2,3),(1,3),(0,5),(-1,4),(2,5)]:
            k=R.uniform(.7,1.8)
            drum('Cliff',x,y,z,.58,k,'998369' if tropical else '77808B',7,.3)
            drum('Summit',x,y,z+k-.02,.19,.18,'FFCB57' if tropical else cream,7,.35)
        elif (abs(q)>=3 or r>=2) and R.random()<.68:
            if R.random()<.27:source('surv_rock-a',x,y,z,R.uniform(.24,.67))
            else:source('pirate_palm-detailed-bend' if tropical else 'surv_tree-tall',x,y,z,R.uniform(.88,1.76))
    group(name+' | Hand placed')
    for j in range(13):
        box('Cobble',X+.07*sin(j*3),Y-3+j*.31,.446,.52,.26,.038,'E6BC79',.1*sin(j))
    for side in [-1,1]:
        x=X+side*1.55
        for kind,y,z in [('House',Y+.4,.45),('Port',Y-3.57,.25)]:
            a=obj(name+'_'+kind+'_'+('A' if side<0 else 'B'),None,(x,y,z))
            a.empty_display_size=.3;a['plot']=kind;a['occupied']=not tropical and side<0
            if tropical:
                for dx in [-.59,.59]:
                    for dy in [-.46,.46]:
                        drum('Survey stake',x+dx,y+dy,.45 if kind=='House' or dy>0 else .04,.056,.27 if kind=='House' or dy>0 else .45,wood,8)
                        drum('Paint',x+dx,y+dy,.72 if kind=='House' or dy>0 else .49,.057,.07,cream,8)
    if not tropical:
        house(X-1.55,Y+.4,.45,1.37,red)
        house(X-2.28,Y-.87,.45,.95,'EF7830')
        house(X-.88,Y-1.33,.45,.92,red)
        pennant(X-1.7,Y-.42,.45)
        x=X-1.55
        for j in range(14):
            box('Quay',x,Y-2.68-j*.215,.47,1.42,.201,.12,'BF7946' if j%2 else 'D99354')
        for dx in [-.61,.61]:
            for j in range(4):drum('Piling',x+dx,Y-2.8-j*.89,0,.085,.76,wood,10)
        for j in range(3):asset('barrel','pirate-kit',(x-.33,Y-3.4-j*.46,.59),.42)
        asset('character-male-a','mini-characters',(x+.23,Y-4.68,.59),.77)
        x=X+2.48;y=Y-1.65
        for z,r,h,c in [(.44,.46,1.04,cream),(1.48,.37,.35,red),(1.83,.34,.62,cream),(2.45,.46,.1,ink),(2.55,.26,.4,gold),(2.95,.42,.36,red)]:
            drum('Beacon',x,y,z,r,h,c,12,.14 if z==2.95 else .91)
        for j in range(5):
            o=drum('Timber',X+1.6,Y+.28*(j%3),.6+.28*(j//3),.15,1.18,wood,9)
            o.rotation_euler.y=pi/2
    else:
        x=X+2.42;y=Y-1.65
        source('surv_rock-b',x,y,.44,1.08)
        for j in range(10):
            drum('Gold ore',x+R.uniform(-.62,.48),y+R.uniform(-.64,0),.45,.19,R.uniform(.2,.65),gold,5,.63)
        asset('character-female-a','mini-characters',(X-.55,Y-1.9,.45),.75)
        asset('chest','pirate-kit',(X+.69,Y-1.62,.45),.72)
    group(name+' | Production')
    x=X;y=Y-6.45
    bevel(box(name,x,y,.09,4.28,1.04,.18,ink,edge=0),.085)
    label(name.upper(),x+.58,y,.29,.425,cream)
    drum('Brass',x-1.62,y,.26,.64,.1,gold,32)
    drum('Enamel',x-1.62,y,.36,.545,.04,cream,32)
    label('6' if tropical else '5',x-1.62,y,.41,.88,ink)
group('Passage | Merchant')
ship=asset('ship-small','pirate-kit',(0,-2,.045),2.65)
for side in [-1,1]:
    for j in range(12):
        wake=box('Wake',0,0,0,.052,.24,.016,'E5FFFF',-side*.28,0)
        wake.parent=ship
        from mathutils import Matrix
        wake.matrix_parent_inverse=Matrix.Scale(1/ship.scale.x,4)
        wake.location=(side*(.36+j*.052),.42+j*.156,-.005)
        wake.scale*=1-j*.045
s.frame_end=144
s.render.fps=24
for frame in range(1,145):
    u=(frame-1)/143
    ship.location=(-5.3+8.6*u,-4.8-1.65*u+1.0*sin(pi*u),.068+.045*sin(10*pi*u))
    ship.rotation_euler=(.034*sin(10*pi*u),.058*sin(8*pi*u),pi/2+math.atan2(-1.65+pi*cos(pi*u),8.6))
    for wake in ship.children:
        if wake.name.startswith("Wake"):
            offset=ship.rotation_euler.to_matrix() @ Vector((wake.location.x,wake.location.y,0))
            wake.location.z=(.049-ship.location.z-offset.z)/ship.rotation_euler.to_matrix()[2][2]
            wake.keyframe_insert(data_path="location",frame=frame)
    for prop in ['location','rotation_euler']:ship.keyframe_insert(data_path=prop,frame=frame)
s.frame_set(73)
for nm,x,y in [('Lisbon',-7,2),('Gold Coast',7,-1.5)]:
    group(nm+' | Inspect')
    c=obj(nm+' Inspect',b.data.cameras.new(nm), (x+4,y-14,10))
    c.data.type='ORTHO';c.data.ortho_scale=13
    c.rotation_euler=(Vector((x,y-.85,.55))-c.location).to_track_quat('-Z','Y').to_euler()
group('Studio')
cam=obj('Table',b.data.cameras.new('Table'),(0,-26,33))
cam.data.type='ORTHO';cam.data.ortho_scale=28
cam.rotation_euler=(Vector((0,-.7,0))-cam.location).to_track_quat('-Z','Y').to_euler()
s.camera=cam
light=obj('Morning',b.data.lights.new('Morning','SUN'),(0,0,14))
light.rotation_euler=(.48,-.55,-.2);light.data.energy=3;light.data.angle=.22
s.world=b.data.worlds.new('Air');s.world.color=(.68,.76,.89)
s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=True
s.render.resolution_x=1440;s.render.resolution_y=960;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
for a in b.context.screen.areas:
    if a.type=='VIEW_3D':
        v=a.spaces.active;v.overlay.show_overlays=False;v.region_3d.view_perspective='CAMERA'
        v.shading.color_type='TEXTURE';v.shading.show_cavity=True
b.ops.object.select_all(action='DESELECT')
b.context.preferences.filepaths.save_version=0
s.render.filepath='//overview.png'
b.data.orphans_purge(do_recursive=True)
if 'colormap_town' in b.data.images:
    b.data.images.remove(b.data.images['colormap_town'])
assert all(i.packed_file for i in b.data.images if i.source=='FILE')
b.ops.wm.save_as_mainfile(filepath=str(out/'Atlantic-study.blend'),compress=True,relative_remap=False)
s.render.resolution_percentage=85
b.ops.render.render(write_still=True)




