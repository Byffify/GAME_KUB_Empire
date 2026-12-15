"""Run in Blender with art/World/Spread.blend open."""
import bpy, json, math, re
from array import array
from mathutils import Matrix
from pathlib import Path
root=Path(__file__).resolve().parents[1]
plan=json.loads((root/'art/World/layout.json').read_text())
towns={n['name']:n['id'] for n in plan['nodes']}
points={k:[round((x-1200)/plan['dx'],4),round((y-735)/plan['dx'],4)] for k,(x,y) in plan['coord'].items()}
docks={}
meshes={}
# These props stay in the same place for every player. PortKit supplies
# buildings, docks and flags that change with gameplay.
town_props = {'Step', 'Brass', 'chest', 'lid', 'Barrel', 'Hoop', 'Rock', 'Tower', 'Eaves', 'Spire',
              'Limewash', 'Terracotta', 'Door', 'Shutters', 'Chimney',
              'Field', 'Cane', 'Blade', 'Timber', 'End grain', 'Ore', 'Facet',
              'Silver', 'Crystal', 'Jar', 'Spice', 'Beacon'}
palettes = {}
def face_colors(mesh):
    uv = mesh.uv_layers.active
    if not uv or not mesh.materials or not mesh.materials[0].node_tree:
        return None
    texture = next((n.image for n in mesh.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image), None)
    if not texture:
        return None
    if texture.name not in palettes:
        w, h = texture.size
        if not w or not h:
            return None
        pixels = array('f', [0]) * (w * h * 4)
        texture.pixels.foreach_get(pixels)
        palettes[texture.name] = (w, h, pixels)
    w, h, pixels = palettes[texture.name]
    colors = []
    for tri in mesh.loop_triangles:
        u = sum(uv.data[i].uv.x for i in tri.loops) / 3
        v = sum(uv.data[i].uv.y for i in tri.loops) / 3
        offset = 4 * (min(w-1, max(0, int(u*w))) + min(h-1, max(0, int(v*h))) * w)
        r, g, b = [round(max(0, min(1, n))*255) for n in pixels[offset:offset+3]]
        colors.append((r << 16) | (g << 8) | b)
    return colors

rotate=Matrix.Rotation(-math.pi/2,4,"X")
for col in bpy.data.collections:
    if col.name in towns:
        dock=next((o for o in col.objects if o.name.startswith('Dock')),None)
        if dock:
            docks[towns[col.name]]=[dock.location.x,-dock.location.y,dock.rotation_euler.z+math.pi/2]
    town = col.name in towns
    if not town and not col.name.startswith(('Districts','Ocean','Frontier','Approaches')):continue
    for o in col.objects:
        if o.type!='MESH' or o.name.startswith('Deep'):continue
        if town and o.name.split('.')[0] not in town_props and not o.name.startswith(('surv_tree', 'pirate_palm')):continue
        d=o.data
        if d.name not in meshes:
            d.calc_loop_triangles()
            meshes[d.name]=dict(v=[round(t,5) for p in d.vertices for t in p.co],i=[j for f in d.loop_triangles for j in f.vertices],instances=[])
            palette = face_colors(d)
            if palette:
                meshes[d.name]['colors'] = palette
        color=o.material_slots[0].material.name[:6] if o.material_slots else ''
        if not re.fullmatch('[A-Fa-f0-9]{6}',color):
            color='929087' if 'rock' in o.name.lower() else '257646'
        if 'colors' in meshes[d.name]: color='FFFFFF'
        matrix=(rotate @ o.matrix_world).transposed()
        meshes[d.name]['instances'].append([int(color,16)]+[round(x,5) for row in matrix for x in row])
dest=root/'src/scene/spread-terrain.json'
data=dict(points=points,docks=docks,meshes=list(meshes.values()),
          land=[[round((c['x']-1200)/plan['dx'],3),round((c['y']-735)/plan['dx'],3)] for c in plan['cells']])

# Keep shipping lanes offshore. Inland cities use a short land approach.
import heapq
frontier=json.loads((root/'art/World/frontier.json').read_text())
penalty={}
for c in plan['cells']:
    x,z=(c['x']-1200)/plan['dx'],(c['y']-735)/plan['dx']
    for i in range(round(x)-2,round(x)+3):
        for j in range(round(z)-2,round(z)+3):
            d=math.hypot(i-x,j-z)
            penalty[i,j]=max(penalty.get((i,j),0),100 if d<1 else 6 if d<1.6 else 1 if d<2.2 else 0)
def sea(k,towards):
    x,z=points[k]
    return sorted(((i,j) for i in range(-55,56) for j in range(-32,33) if (i,j) not in penalty),key=lambda p:math.dist(p,(x,z))+.68*math.dist(p,towards))[:50]
def sail(start,end):
    todo=[(0,start)]
    costs={start:0}
    prev={}
    while todo:
        cost,a=heapq.heappop(todo)
        if a==end:break
        if cost>costs[a]:continue
        for dx in (-1,0,1):
            for dz in (-1,0,1):
                b=a[0]+dx,a[1]+dz
                if abs(b[0])>56 or abs(b[1])>33:continue
                n=cost+math.hypot(dx,dz)*(1+penalty.get(b,0))
                if n<costs.get(b,1e9):
                    costs[b]=n
                    prev[b]=a
                    heapq.heappush(todo,(n,b))
    route=[end]
    while route[-1]!=start:route.append(prev[route[-1]])
    return route[::-1]
paths={}
for lane in frontier['lanes']:
    a,b=lane['from'],lane['to']
    if lane['id']=='mexico-canton':
        paths[lane['id']]=[sail(sea(a,(-56,-7))[0],(-56,-7)),sail((56,-7),sea(b,(56,-7))[0])]
        continue
    starts,ends=sea(a,points[b]),sea(b,points[a])
    options=[sail(starts[i],ends[j]) for i,j in [(0,0),(10,0),(0,10),(25,0),(0,25),(25,25),(45,45)]]
    def score(path):
        return len(path)+2*(math.dist(points[a],path[0])+math.dist(points[b],path[-1]))+max(0,5-len(path))*5
    paths[lane['id']]=[min(options,key=score)]
data['paths']=paths
dest.write_text(json.dumps(data,separators=(',',':')))
