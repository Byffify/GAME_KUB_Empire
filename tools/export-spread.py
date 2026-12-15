"""Run in Blender with art/World/Spread.blend open."""
import bpy, json, math, re
from mathutils import Matrix
from pathlib import Path
root=Path(__file__).resolve().parents[1]
plan=json.loads((root/'art/World/layout.json').read_text())
towns={n['name']:n['id'] for n in plan['nodes']}
points={k:[round((x-1200)/plan['dx'],4),round((y-735)/plan['dx'],4)] for k,(x,y) in plan['coord'].items()}
docks={}
meshes={}
rotate=Matrix.Rotation(-math.pi/2,4,"X")
for col in bpy.data.collections:
    if col.name in towns:
        dock=next((o for o in col.objects if o.name.startswith('Dock')),None)
        if dock:
            docks[towns[col.name]]=[dock.location.x,-dock.location.y,dock.rotation_euler.z+math.pi/2]
    if not col.name.startswith(('Districts','Ocean','Frontier','Approaches')):continue
    for o in col.objects:
        if o.type!='MESH' or o.name.startswith('Deep'):continue
        d=o.data
        if d.name not in meshes:
            d.calc_loop_triangles()
            meshes[d.name]=dict(v=[round(t,5) for p in d.vertices for t in p.co],i=[j for f in d.loop_triangles for j in f.vertices],instances=[])
        color=o.material_slots[0].material.name[:6] if o.material_slots else ''
        if not re.fullmatch('[A-Fa-f0-9]{6}',color):
            color='929087' if 'rock' in o.name.lower() else '257646'
        matrix=(rotate @ o.matrix_world).transposed()
        meshes[d.name]['instances'].append([int(color,16)]+[round(x,5) for row in matrix for x in row])
dest=root/'src/scene/spread-terrain.json'
data=dict(points=points,docks=docks,meshes=list(meshes.values()))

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
