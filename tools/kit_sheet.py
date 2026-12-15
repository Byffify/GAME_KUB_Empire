"""Render the exported GLBs, not the Blender sources."""
import bpy as b,json,math
from pathlib import Path
from mathutils import Vector,Matrix
out=Path(__file__).resolve().parents[1]/'art/PortKit'
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene;s.render.fps=24
s.world=b.data.worlds.new('Sky');s.world.color=(.77,.84,.96)
def add(name,d,p):
    o=b.data.objects.new(name,d);s.collection.objects.link(o);o.location=p;return o
def mat(name,rgb):
    m=b.data.materials.new(name);m.use_nodes=True
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*rgb,1)
    return m
cam=add('Catalog',b.data.cameras.new('Catalog'),(0,0,20))
cam.data.type='ORTHO';cam.data.ortho_scale=32
s.camera=cam
sun=add('Sun',b.data.lights.new('Sun','SUN'),(0,0,13))
sun.rotation_euler=(.27,-.22,.29);sun.data.energy=3.1;sun.data.angle=.55
back=mat('Paper',(.42,.62,.65))
back.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value=(.27,.42,.42,1)
back.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.8
dark=mat('Lettering',(.012,.052,.067))
s.render.engine='CYCLES';s.cycles.samples=5;s.cycles.use_denoising=True
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.render.resolution_x=1600;s.render.resolution_y=3200;s.render.resolution_percentage=100
b.ops.mesh.primitive_plane_add(size=60,location=(0,0,-2.15))
b.context.object.data.materials.append(back)
for i,item in enumerate(json.loads((out/'manifest.json').read_text())):
    before=set(s.objects)
    b.ops.import_scene.gltf(filepath=str(out/item['glb']))
    objects=set(s.objects)-before
    root=add('View',None,(0,0,0))
    for o in objects:
        if not o.parent:o.parent=root
    root.rotation_euler=(math.radians(-59),0,math.radians(-28 if i in range(8,12) else 25))
    root.rotation_euler=(Matrix.Rotation(math.radians(-60),4,'X') @ Matrix.Rotation(math.radians(-38 if i in range(8,12) else 28),4,'Z')).to_euler()
    b.context.view_layer.update()
    pts=[o.matrix_world@Vector(p) for o in objects if o.type=='MESH' for p in o.bound_box]
    lo,hi=[Vector([f(v[k] for v in pts) for k in range(3)]) for f in (min,max)]
    scale=min(3.36/(hi.x-lo.x),2.85/(hi.y-lo.y),3.2/(hi.z-lo.z))
    x,y=-6+i%4*4,14-i//4*4
    root.scale=(scale,)*3;root.location=Vector((x,y+.26,0))-(lo+hi)*scale/2
    d=b.data.curves.new('Label','FONT');d.body=item['id'].upper().replace('-','  ')
    d.size=.216;d.space_character=1.12;d.align_x=d.align_y='CENTER'
    o=add('Label',d,(x,y-1.47,3));o.visible_shadow=False;d.materials.append(dark)
s.render.filepath=str(out/'catalog.png')
b.ops.render.render(write_still=True)
s.render.resolution_percentage=45;s.render.filepath=str(out/'preview.png')
b.ops.render.render(write_still=True)

