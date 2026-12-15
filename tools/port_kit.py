"""Run with Blender background --factory-startup -P tools/port_kit.py.
Outputs to a fresh directory. Pass -- target-directory for a new revision.
"""
import bpy as b, ast, math, json, sys, re
from pathlib import Path
from math import cos,sin,pi
from mathutils import Vector,Matrix
assert b.app.background
src=Path(__file__).resolve()
out=src.parents[1]/'art'/(sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'PortKit')
out.mkdir(parents=True,exist_ok=bool(__import__("os").environ.get("KIT_REFRESH")))
for d in ['blend','glb']:(out/d).mkdir(exist_ok=True)
tree=ast.parse(src.with_name('atlantic.py').read_text(encoding='utf-8-sig'))
tree.body=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in ('obj','paint','rgb','mesh','box','drum','bevel')]
exec(compile(tree,'primitives','exec'))
cream='FFE5AE';ivory='FFF4D1';wood='99492A';oak='CF7634';light='EAA854';dark='502E29';ink='183849';slate='486375';gold='FFBA25';sea='1CA9AC';red='DC4925';leaf='44854B'
factions={'england':'D93626','portugal':'138958','netherlands':'2366CB','spain':'F58413'}
catalog=[]
def begin(name,family,scale=1,clip=None,tint='127C93'):
    global col,s,key,root,owner,entry
    b.ops.wm.read_factory_settings(use_empty=True)
    s=b.context.scene;s.name=key=name;s.render.fps=24;s.frame_start=1;s.frame_end=49
    col=s.collection
    root=obj(name,None,(0,0,0));root.empty_display_size=.08
    root['assetId']=name;root['family']=family
    owner=tint
    entry=dict(id=name,category=family,scale=scale,animation=clip,sockets=[],blend='blend/'+name+'.blend',glb='glb/'+name+'.glb')
def pivot(name,p,parent=None):
    o=obj(name,None,p);o.parent=parent or root;o.empty_display_size=.05
    return o
def socket(name,p,parent=None):
    entry['sockets'].append(name)
    return pivot(name,p,parent)
def attach(o,p):
    o.parent=p
    o.location-=p.location
    return o
def cyl(x,y,z,r,h,color,n=12,k=1):
    return drum('Round',x,y,z,r,h,color,n,k)
def bar(a,d,r,c):
    w=Vector(d)-Vector(a);o=cyl(*a,r,w.length,c,8)
    o.rotation_euler=w.to_track_quat('Z','Y').to_euler();return o
def block(x,y,z,w,d,h,c,e=.014):
    return box('Block',x,y,z,w,d,h,c,edge=e)
def oval(x,y,z,w,d,h,c):
    vs=[];fs=[]
    for j in range(7):
        a=pi*(.01+.98*j/6)
        for i in range(10):vs.append((w*sin(a)*cos(i*pi/5),d*sin(a)*sin(i*pi/5),-h*cos(a)))
    for j in range(6):
        for i in range(10):
            k=j*10+i;m=j*10+(i+1)%10
            fs.append((k,m,m+10,k+10))
    fs.extend([tuple(range(9,-1,-1)),tuple(range(60,70))])
    return mesh('Oval',vs,fs,(x,y,z),c)
def loop(o,axis,values):
    for j,v in enumerate(values):
        o.rotation_euler[axis]=v;o.keyframe_insert(data_path='rotation_euler',frame=1+48*j/(len(values)-1))
def crate(x,y,z,w=.28):
    block(x,y,z,w,w,w,oak)
    for side in (-1,1):
        for k in [0,.89]:block(x,y+side*w*.49,z+k*w,w,.04,.11*w,wood)
        bar((x-.4*w,y+side*w*.51,z+.1*w),(x+.4*w,y+side*w*.51,z+.9*w),.061*w,light)
def barrel(x,y,z,k=1):
    cyl(x,y,z,.145*k,.38*k,oak,10)
    for t in (.05,.29):cyl(x,y,z+t*k,.154*k,.045*k,ink,10)
    cyl(x,y,z+.38*k,.113*k,.01,light,10)
def flag(x,y,z,w=.55):
    cyl(x,y,z,.027,1.25*w,dark,8)
    cyl(x,y,z+1.25*w,.047,.076,gold,8,.6)
    vs=[(u*w,.052*sin(u*7),w*(.60+.6*v+.06*sin(u*7))) for u in [j/10 for j in range(11)] for v in (0,1)]
    mesh('Banner',vs,[(i,i+2,i+3,i+1) for i in range(0,20,2)],(x,y,z),owner)
def roof(x,y,z,w,d):
    W=w*.56;D=d*.57;h=.45*d
    vs=[(i,j,k) for i in (-W,W) for j,k in [(-D,0),(D,0),(0,h)]]
    mesh('Gable',vs,[(2,1,0),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],(x,y,z),cream)
    for sign in (-1,1):
        a=math.atan2(h,D)
        o=block(x,y+sign*D/2,z+h/2,w*1.19,math.hypot(D,h)+.09,.088,owner)
        o.rotation_euler.x=-sign*a
        block(x,y+sign*(D+.023),z-.065,w*1.21,.068,.072,dark)
    block(x,y,z+h+.024,1.21*w,.095,.083,owner)
def house(x,y,w,storeys=1,z=0):
    d=w*.85
    block(x,y,z,w+.07,d+.07,.118,slate)
    h=storeys*.66*w
    block(x,y,z+.103,w,d,h,cream)
    front=y-d*.5
    for side in (-1,1):
        for a in (-1,1):block(x+side*w*.47,y+a*d*.47,z+.11,.08,.08,h,wood)
        for j in range(storeys):
            for px,py in [(x+side*w*.31,front),(x+side*w*.5,y)]:
                frontside=py==front
                base=z+.36*w+.66*w*j
                block(px,py,base,.164*w if frontside else .048,.048 if frontside else .19*w,.205*w,ink)
                block(px,py,base-.033,.215*w if frontside else .08,.08 if frontside else .22*w,.044,oak)
    for j in range(1,storeys):
        block(x,y,z+.08+.66*w*j,w+.077,d+.077,.07,wood)
        block(x,front-.09,z+.08+.66*w*j,w*.8,.22,.05,oak)
        block(x,front-.18,z+.23+.66*w*j,w*.8,.045,.04,owner)
        for t in range(-2,3):block(x+t*.18*w,front-.18,z+.1+.66*w*j,.03,.03,.14,wood)
    block(x,front,z+.093,w*.234,.09,w*.398,wood)
    block(x,front-.06,z+.103,w*.065,.035,w*.35,oak)
    block(x,front-.13,z,.353*w,.226,.109,'C8B994')
    roof(x,y,z+h+.11,w,d)
    block(x+.27*w,y+.09,z+h+.29*w,.155*w,.17*w,.38*w,wood)
    block(x+.27*w,y+.09,z+h+.65*w,.201*w,.213*w,.06,cream)
    socket('Door_'+str(len(entry['sockets'])),(x,front-.28,z))
def dock(level):
    for j in range(11):
        block(0,-.1-.2*j,0,1.28,.193,.097,light if j%2 else oak)
    for side in (-1,1):
        block(side*.52,-1.1,-.12,.13,2.19,.12,dark)
        for j in range(3):
            y=-.18-j*.9
            cyl(.556*side,y,-.53,.086,.82,wood,10)
            cyl(.556*side,y,.18,.095,.071,owner,10)
            cyl(.556*side,y,.29,.07,.01,light,10)
    barrel(-.35,-1.5,.097,.86);crate(-.33,-1.12,.097)
    if level==2:
        house(0,-.54,.86,1,.097)
        block(.42,-1.58,.09,.12,.12,1.45,wood)
        block(.42,-1.9,1.46,.13,1.09,.132,oak)
        bar((.42,-1.58,.85),(.42,-2.14,1.45),.047,dark)
        cyl(.42,-2.33,.85,.016,.61,ink,7)
        crate(.42,-2.33,.54,.32)
        flag(-.25,-.54,1.21,.55)
    socket('Mooring',(0,-2.48,-.39));socket('Cargo',(.01,-1.68,.105))
def tower(x,y,kind):
    if kind=='beacon':
        z=0
        for r,h,c in [(.56,.22,slate),(.49,.51,ivory),(.45,.32,owner),(.415,.53,ivory),(.38,.28,owner),(.35,.21,ivory),(.52,.12,ink),(.29,.41,gold),(.41,.31,owner)]:
            cyl(x,y,z,r,h,c,12,.1 if z>2.5 else .93);z+=h
        for i in range(6):cyl(x+.286*cos(i*pi/3),y+.286*sin(i*pi/3),2.18,.027,.42,ink,6)
        socket('Light',(x,y,2.39))
    else:
        block(x,y,0,.92,.9,1.76,cream)
        for z in (0,.87,1.67):block(x,y,z,1,.97,.122,wood)
        for i in (-1,1):block(x+.38*i,y-.45,.12,.08,.076,1.54,wood)
        block(x,y-.45,.1,.31,.115,.56,ink)
        bar((x,y-.45,1.28),(x,y-.52,1.28),.306,ink)
        bar((x,y-.52,1.28),(x,y-.54,1.28),.256,ivory)
        for dx,dz in [(0,.19),(.152,-.071)]:bar((x,y-.58,1.28),(x+dx,y-.58,1.28+dz),.025,dark)
        cyl(x,y,1.78,.86,.77,owner,4,.12).rotation_euler.z=pi/4
        cyl(x,y,2.55,.069,.22,gold)
def market():
    for sign in (-1,1):
        block(sign*.78,0,0,.086,.086,1.43,wood)
        crate(.98*sign,0,0,.308)
    block(0,0,.025,1.6,.64,.53,wood)
    block(0,0,.551,1.68,.73,.062,light)
    for j in range(-3,4):
        c=owner if j%2 else ivory
        for side in (-1,1):
            o=block(j*.252,side*.314,1.173,.253,.72,.07,c);o.rotation_euler.x=-side*.49
            block(j*.252,side*.624,.88,.25,.055,.168,c)
        for k in (-1,0,1):oval(.205*j,k*.177,.692,.105,.103,.11,[red,gold,leaf][(j+3)//3])
    socket('Trade',(0,-.64,.6))
def vessel(nation):
    # Waterline origin. Bow faces -Y in Blender / +Z in glTF.
    rim=[(0,-1.54),(.44,-1.05),(.55,-.32),(.52,.89),(.39,1.27),(-.39,1.27),(-.52,.89),(-.55,-.32),(-.44,-1.05)]
    for z,h,a,d,c in [(-.23,.4,.58,.96,wood),(.17,.108,.96,.99,owner),(.278,.082,.99,1.03,dark),(.36,.068,1.03,1.04,light)]:
        pts=[(u*k,v*k,t+.088*abs(v)**2) for k,t in [(a,0),(d,h)] for u,v in rim]
        faces=[(j,(j+1)%9,(j+1)%9+9,j+9) for j in range(9)]
        if z<0:faces.append(tuple(reversed(range(9))))
        if z==.36:faces.append(tuple(range(9,18)))
        mesh('Hull',pts,faces,(0,0,z),c)
    block(0,.859,.532,.86,.68,.316,wood)
    block(0,.859,.844,.98,.72,.083,owner)
    for x in (-.25,0,.25):block(x,1.204,.607,.137,.042,.13,gold)
    for x in (-.34,.34):barrel(x,-.49,.455,.64)
    bar((0,-1.18,.46),(0,-1.93,.97),.047,wood)
    cyl(0,.035,.42,.052,2.23,dark)
    for z,w,h in [(.86,.91,.94),(1.92,.61,.53)]:
        bar((-w,.035,z+h),(w,.035,z+h),.039,wood)
        for j in range(-3,3):
            vs=[(w*q/3,-.36*sin(pi*k/8),z+h*k/8+.063*(q/3)**2) for k in range(9) for q in (j,j+1)]
            mesh('Canvas',vs,[(k,k+1,k+3,k+2) for k in range(0,16,2)],(0,0,0),owner if abs(j+.5)==2.5 or z>1 else ivory)
    for side in [-1,1]:
        bar((side*.49,.44,.46),(0,.035,2.42),.014,wood)
    # Distinct marks remain identifiable without colour.
    if nation=='england':
        block(0,-.389,1.04,.112,.041,.57,owner);block(0,-.392,1.28,.52,.04,.11,owner)
    elif nation=='netherlands':
        for j in range(3):block(0,-.391,1.132+.154*j,.59,.038,.116,[owner,ivory,red][j])
    elif nation=='portugal':
        bar((0,-.377,1.34),(0,-.409,1.34),.255,gold)
        bar((0,-.408,1.34),(0,-.432,1.34),.176,owner)
        block(0,-.452,1.26,.14,.034,.169,cream)
    else:
        o=block(0,-.391,1.33,.37,.044,.37,owner);o.rotation_euler.y=pi/4;o.location.x=-.13;o.location.z=1.2
        bar((0,-.415,1.34),(0,-.445,1.34),.091,red)
    flag(0,.035,2.5,.49)
    socket('Cargo',(0,.85,.93));socket('Wake',(0,1.22,0));socket('Bow',(0,-1.56,.42))
def person(action):
    # Local coordinates for moving parts, fixed ground pivot for the game.
    body=pivot('Body',(0,0,.285))
    def on(o,p=body):o.parent=p;return o
    skin='B56537' if action=='idle' else 'F1AC6D'
    on(oval(0,0,.177,.197,.139,.212,owner))
    on(cyl(0,0,.06,.171,.051,dark))
    on(block(0,-.156,.058,.061,.026,.055,gold))
    head=pivot('Head',(0,0,.492),body)
    on(oval(0,.01,.02,.25,.208,.246,dark),head)
    on(oval(0,-.051,-.01,.224,.199,.212,skin),head)
    for sign in (-1,1):
        on(oval(sign*.086,-.238,.013,.018,.017,.032,ink),head)
        on(oval(sign*.227,-.034,-.016,.037,.048,.055,skin),head)
        leg=pivot('Boot',(sign*.092,0,.262))
        on(cyl(0,0,-.173,.076,.188,ink,8),leg)
        on(block(0,-.035,-.26,.153,.213,.115,wood,.037),leg)
        arm=pivot('Arm',(sign*.187,0,.277),body)
        on(cyl(0,0,-.155,.071,.175,ivory,8),arm)
        on(oval(0,0,-.207,.064,.067,.082,skin),arm)
        if action in ('walk','carry'):
            loop(leg,0,[sign*.55*sin(j*pi/4) for j in range(17)])
            if action=='walk':loop(arm,0,[-sign*.58*sin(j*pi/4) for j in range(17)])
        if action=='carry':arm.rotation_euler.x=-1.31
        if action=='harvest':loop(arm,0,[-.3,-1.13,-1.22,-.91,-.3])
        if action=='idle' and sign>0:loop(arm,1,[.1,-2.35,-1.85,-2.44,.1])
    on(cyl(0,0,.128,.315,.052,light,12),head)
    on(cyl(0,0,.169,.203,.121,light,12,.73),head)
    on(cyl(0,0,.17,.209,.044,owner,12),head)
    if action=='carry':
        boxroot=socket('Load',(0,-.275,.18),body)
        parts=set(s.objects);crate(0,0,-.14,.282)
        for o in set(s.objects)-parts:o.parent=boxroot
    if action=='harvest':
        loop(body,0,[0,.85,.87,.35,0]);loop(head,0,[0,-.26,-.26,-.11,0])
        socket('Pick',(0,-.22,.15),body)
    for j in range(17):
        body.location.z=.285+(.029*abs(sin(j*pi/4)) if action in ('walk','carry') else .012*sin(j*pi/8))
        body.keyframe_insert(data_path='location',frame=1+3*j)
def site():
    for a in (-1,1):
        for d in (-1,1):cyl(a*.58,d*.51,0,.048,1.25,wood,8)
        for z in (.22,.87,1.09):block(0,a*.516,z,1.29,.068,.081,oak)
        bar((-.58,a*.51,.21),(.58,a*.51,.89),.039,wood)
        for j in range(3):block(a*.43,.012+j*.173,.88,.51,.155,.064,light)
    for a in (-1,1):bar((.43+.17*a,-.8,0),(.43+.17*a,-.52,1.075),.036,dark)
    for j in range(5):block(.43,-.76+j*.051,.145+j*.19,.36,.066,.047,oak)
    crate(-.27,-.72,0,.32);flag(-.58,.51,1.21,.53)
    socket('Build',(0,0,0))
def seagull():
    oval(0,0,0,.121,.34,.139,ivory);oval(0,-.262,.111,.128,.147,.13,ivory)
    bar((0,-.364,.094),(0,-.518,.087),.04,gold)
    for sign in (-1,1):
        oval(sign*.092,-.354,.132,.018,.018,.021,ink)
        p=pivot('Wing',(sign*.087,0,.047))
        for k,c in enumerate([ivory,slate]):
            a=0 if not k else .47;d=.47 if not k else .766
            w=mesh('Feather',[(sign*a,-.122,.135*k),(sign*d,-.12+.125*k,.135-.166*k),(sign*d,.165+.1*k,.135-.166*k),(sign*a,.165,.135*k)],[(0,1,2,3)],(0,0,0),c)
            w.parent=p;w.modifiers.new('Wing thickness','SOLIDIFY').thickness=.035
        loop(p,1,[sign*.52*sin(j*pi/4) for j in range(17)])
def fish():
    oval(0,0,0,.15,.338,.227,owner)
    for sign in (-1,1):
        oval(sign*.098,-.203,.06,.035,.043,.052,ink)
        oval(sign*.136,.02,-.031,.034,.126,.063,gold)
    p=pivot('Tail',(0,.251,0))
    t=mesh('Fin',[(0,0,0),(0,.265,.191),(0,.212,0),(0,.265,-.191)],[(0,1,2,3)],(0,0,0),gold)
    t.parent=p;t.modifiers.new('Thickness','SOLIDIFY').thickness=.043
    loop(p,2,[.6*sin(j*pi/4) for j in range(17)])
def mill():
    cyl(0,0,0,.612,1.64,cream,12,.62);cyl(0,0,1.64,.534,.579,owner,12,.13)
    block(0,-.558,.016,.344,.083,.555,wood)
    bar((0,0,1.47),(0,-.742,1.47),.105,wood)
    p=pivot('Rotor',(0,-.703,1.47))
    for j in range(4):
        a=j*pi/2
        o=bar((0,0,0),(cos(a)*1.14,0,sin(a)*1.14),.038,dark);o.parent=p
        for k in range(6):
            r=.39+k*.124
            w=block(r*cos(a),0,r*sin(a),.112,.053,.251,light)
            w.rotation_euler.y=-a;w.parent=p
    loop(p,1,[pi*j/8 for j in range(17)])
def finish():
    s.frame_set(1)
    ownerMat=b.data.materials.get(owner)
    if ownerMat:ownerMat.name='OwnerTint'
    entry['ownerMaterial']='OwnerTint' if ownerMat else None
    parts=[o for o in s.objects if o.type=='MESH']
    for o in parts:
        if o.parent is None:o.parent=root
    b.context.view_layer.update()
    coords=[o.matrix_world@Vector(c) for o in parts for c in o.bound_box]
    lo,hi=[Vector([fn(p[i] for p in coords) for i in range(3)]) for fn in (min,max)]
    entry['bounds']=[list(map(lambda n:round(n,4),q)) for q in (lo,hi)]
    for area in b.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_location=(lo+hi)*.5
            view.region_3d.view_distance=max(hi-lo)*1.92
            view.region_3d.view_rotation=Vector((-.47,1,-.58)).to_track_quat('-Z','Y')
            view.shading.color_type='MATERIAL';view.overlay.show_overlays=False
    b.context.view_layer.objects.active=root
    b.ops.wm.save_as_mainfile(filepath=str(out/entry['blend']),copy=True,compress=True)
    # Flatten only rigid parts with the same parent. Keep pivot hierarchy and anchors.
    dg=b.context.evaluated_depsgraph_get()
    bins={}
    for o in parts:
        ev=o.evaluated_get(dg);d=ev.data
        mat=o.data.materials[0]
        vs,fs,colors=bins.setdefault((o.parent,mat==ownerMat),([],[],[]))
        idx=len(vs)
        vs.extend(o.matrix_local@v.co for v in d.vertices)
        colors.extend([tuple(mat.diffuse_color)]*len(d.vertices))
        fs.extend(tuple(idx+k for k in p.vertices) for p in d.polygons)
    for o in parts:b.data.objects.remove(o,do_unlink=True)
    surface=b.data.materials.new('Paint');surface.diffuse_color=(1,1,1,1)
    surface.use_nodes=True
    surface.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(1,1,1,1)
    for (parent,tinted),(vs,fs,colors) in bins.items():
        geo=b.data.meshes.new('Painted parts');geo.from_pydata(vs,[],fs);geo.update()
        o=obj('Tint' if tinted else 'Detail',geo,(0,0,0));o.parent=parent
        geo.materials.append(ownerMat if tinted else surface)
        if not tinted:
            attr=geo.color_attributes.new('Paint','FLOAT_COLOR','POINT')
            attr.data.foreach_set('color',[f for c in colors for f in c])
            geo.color_attributes.active_color=attr
    b.context.view_layer.update()
    b.ops.export_scene.gltf(filepath=str(out/entry['glb']),export_format='GLB',export_extras=True,
        export_vertex_color='ACTIVE',export_animations=bool(entry['animation']),export_animation_mode='SCENE',
        export_frame_range=True,export_force_sampling=True,export_optimize_animation_size=True)
    # Blender may split SCENE takes by animated node. Bundle the channels into one clip.
    if entry['animation']:
        import struct
        path=out/entry['glb']
        buf=path.read_bytes()
        end=20+struct.unpack_from('<I',buf,12)[0]
        gltf=json.loads(buf[20:end])
        channels=[];samplers=[]
        for anim in gltf['animations']:
            for ch in anim['channels']:
                ch['sampler']+=len(samplers)
                channels.append(ch)
            samplers.extend(anim['samplers'])
        gltf['animations']=[dict(name=entry['animation'],channels=channels,samplers=samplers)]
        payload=json.dumps(gltf,separators=(',',':')).encode()
        payload+=b' '*(-len(payload)%4)
        path.write_bytes(buf[:8]+struct.pack('<II',len(buf)-end+20+len(payload),len(payload))+b'JSON'+payload+buf[end:])
    entry['parts']=len(bins)
    catalog.append(entry.copy())
    print('Built',key,flush=True)
for level in range(1,4):
    begin('house-0'+str(level),'buildings',.89)
    house(0,0,1.08,1 if level==1 else 2)
    if level==3:
        house(.828,.1,.64);flag(-.33,0,1.915,.66)
        barrel(-.414,-.663,0,.76)
    finish()
begin('scaffold','buildings',.85);site();finish()
for level in (1,2):
    begin('port-0'+str(level),'harbor');dock(level);finish()
begin('market','trade',.79);market();finish()
begin('warehouse','trade',.87)
house(0,0,1.52)
for j in (-1,1):
    block(j*.196,-.72,.09,.38,.074,.733,wood);bar((j*.349,-.769,.144),(j*.05,-.769,.76),.034,light)
    crate(j*.61,-.894,0,.36)
socket('Cargo',(0,-1.15,0));finish()
for k,tint in factions.items():
    begin('merchant-'+k,'fleet',1,None,tint);vessel(k);finish()
begin('clock-house','landmarks',.8,None,factions['england']);tower(0,0,'clock');finish()
begin('windmill','landmarks',.87,'Turn',factions['netherlands']);mill();finish()
begin('lighthouse','landmarks',.87,None,factions['portugal']);tower(0,0,'beacon');finish()
begin('bell-arch','landmarks',.93,None,factions['spain'])
for sign in (-1,1):
    block(sign*.39,0,0,.237,.48,1.79,cream)
    for z in [0,1.06,1.68]:block(sign*.39,0,z,.312,.53,.114,wood)
block(0,0,1.77,1.09,.51,.137,cream);roof(0,0,1.88,1.14,.66)
cyl(0,0,1.48,.027,.33,wood);cyl(0,0,1.043,.249,.431,gold,12,.46)
cyl(0,0,1.03,.264,.07,oak);oval(0,0,.989,.059,.059,.092,wood)
finish()
for action in ('idle','walk','carry','harvest'):
    begin('crew-'+action,'people',.73,action.title());person(action);finish()
begin('coral','coast',.77)
for j in range(5):
    x=.17*(j-2);z=.39+.15*cos(3*j)
    bar((x*.5,0,0),(x,.05,z),.075,'F45A43')
    bar((x*.7,.04,.19),(x+.135,-.15,z+.068),.045,'FF8954')
    oval(x,.05,z,.069,.069,.075,'F45A43')
for j in (-1,0,1):oval(j*.24,-.05,.068,.196,.16,.11,slate)
finish()
begin('reef-fish','coast',.72,'Swim');fish();finish()
begin('gull','coast',.68,'Fly');seagull();finish()
begin('buoy','coast',.82)
cyl(0,0,-.12,.26,.29,red);cyl(0,0,.17,.26,.12,cream,12,.63);cyl(0,0,.29,.16,.16,red,12,.36);flag(0,0,.42);finish()
for k in ['gold','silver','sugar','timber','spice','shipment','standard','bridge']:
    begin(k,'connections' if k in ('standard','bridge') else 'trade')
    if k=='shipment':
        crate(-.207,0,0,.404);barrel(.206,0,0,1.13);crate(-.18,.015,.41,.268)
    elif k=='standard':
        cyl(0,0,0,.21,.15,slate,8);cyl(0,0,.15,.045,.75,wood);flag(0,0,.88,1.24)
    elif k=='bridge':
        for j in range(-6,7):block(j*.206,0,0,.197,1,.11,oak if j%2 else light)
        for side in (-1,1):
            for j in (-1.18,0,1.18):
                cyl(j,side*.46,-.49,.083,1.03,wood,8)
                cyl(j,side*.46,.46,.106,.126,owner,8);cyl(j,side*.46,.586,.089,.04,gold,8)
            block(0,side*.46,.39,2.58,.131,.104,owner)
            block(0,side*.46,.194,2.58,.07,.051,owner)
            socket('EndA' if side<0 else 'EndB',(side*1.336,0,0))
    elif k=='timber':
        for j in range(5):
            y=-.33+.33*(j%3)+.166*(j//3);z=.166+.291*(j//3)
            bar((-.57,y,z),(.57,y,z),.163,wood);bar((.571,y,z),(.584,y,z),.131,light)
    elif k in ('gold','silver'):
        for a,d,h in [(0,.19,1.24),(.34,-.13,.79),(-.34,-.09,.89),(0,-.3,.52)]:
            cyl(a,d,0,.252,h,gold if k=='gold' else '7297AD',6,.782)
            cyl(a,d,h,.197,.192,'FFDE62' if k=='gold' else 'DCF8FF',6,.19)
    elif k=='spice':
        for j,c in enumerate((red,gold,'8D3535')):
            x=(j-1)*.411;y=(j%2)*.336
            cyl(x,y,0,.205,.53,oak,10,1.19);cyl(x,y,.49,.265,.093,wood,10);cyl(x,y,.581,.222,.179,c,10,.16)
    elif k=='sugar':
        for j in range(-1,2):
            block(j*.341,0,0,.316,1,.093,wood)
            for t in (-.338,0,.338):
                h=.78+.12*sin(j+3*t);cyl(j*.341,t,.09,.062,h,'A5BC45',7)
                for a in (-1,1):bar((j*.341,t,h),(j*.341+a*.134,t,h+.295),.054,leaf)
    finish()
(out/'manifest.json').write_text(json.dumps(catalog,indent=2),encoding='utf8')

