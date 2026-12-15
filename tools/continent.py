"""Blender background study. Input hex_tiles.blend, separate from game assets."""
from pathlib import Path
sourcefile=Path(__file__).with_name('atlantic.py').read_text(encoding='utf-8-sig')
exec(sourcefile.split('for tropical,X,Y,name')[0])
s.name='Four ports | Europe'
D=math.sqrt(3)/2
cities=[
    (-6.5,5,'London','8','Spice','DD3622','9CC76E'),
    (2.5,5,'Amsterdam','9','Silver','2267C9','80C9A1'),
    (-2,-4,'Lisbon','5','Timber','008451','79B858'),
    (7,-4,'Seville','6','Sugar','F69316','EAC659')]
def hexagon(name,x,y,z,r,h,c):
    o=drum(name,x,y,z,r,h,c,6)
    o.rotation_euler.z=pi/6
    return bevel(o,.026)
def token(x,y,num,name,resource,tint):
    o=hexagon(name,x,y,.37,1.24,.19,ink)
    o['city']=name.lower();o['resource']=resource;o['dice']=int(num)
    hexagon('Brass',x,y,.56,1.18,.07,gold)
    hexagon('Enamel',x,y,.63,1.11,.055,tint)
    bevel(drum('Ivory',x,y,.685,.874,.06,'FFF6D8',48),.018)
    f=b.data.curves.new(name+' yield','FONT')
    f.body=num;f.size=1.87;f.align_x=f.align_y='CENTER';f.offset=.032;f.extrude=.012
    t=paint(obj(num,f,(x,y-.045,.75)),'092336')
    if num in '69':box('Base',x,y-.709,.754,.43,.054,.018,ink,0,.008)
def standard(x,y,i):
    drum('Foot',x,y,.44,.17,.22,wood)
    drum('Mast',x,y,.46,.05,3.04,wood)
    drum('Brass',x,y,3.46,.11,.19,gold,8,.6)
    def band(a,b,l,h,color,k=0):
        vs=[]
        for j in range(17):
            u=a+(b-a)*j/16
            for v in (l,h):
                vs.append((x+2.04*u,y+.158*sin(7*u)+.68*(v-.5)*min(1,6*u)-k,2.815+1.09*(v-.5)+.09*sin(7*u)+k))
        o=mesh('Bunting',vs,[(j,j+2,j+3,j+1) for j in range(0,32,2)],(0,0,0),color)
        o.visible_shadow=False
    if i==0:
        band(0,1,0,1,'FFFAEA');band(0,1,.39,.61,'D31C27',.025);band(.4,.54,0,1,'D31C27',.05)
    if i==1:
        for j,c in enumerate(['1744A6','FFFAEF','CF312B']):band(0,1,j/3,(j+1)/3,c)
    if i==2:
        band(0,.42,0,1,'008451');band(.42,1,0,1,'DC2918')
        for j,(r,c) in enumerate([(.283,gold),(.182,'FFF5DE'),(.092,red)]):
            o=drum('Crest',x+.857,y-.06-j*.042,2.79+j*.028,r,.032,c,24)
            o.rotation_euler.x=.84
    if i==3:
        for l,h,c in [(0,.23,'CE2117'),(.23,.77,'FFCB10'),(.77,1,'CE2117')]:band(0,1,l,h,c)
        band(.25,.37,.32,.64,'B43C19',.025)

land={}
for i,(X,row,name,num,res,tint,grass) in enumerate(cities):
    group(name+' | District')
    for r in range(-5,6):
        for q in range(-4,5):
            dx=q+.5*(r%2);dy=r*D
            if abs(dx)>3.51 or abs(dy)+abs(dx)*.57735>4.36:continue
            x,y=X+dx,(row+r)*D
            k=(x,row+r)
            assert k not in land
            land[k]=i
            hill=r>=3 and abs(dx)<2 and (i!=2 or abs(dx)<1.0)
            z=.45+(.21*(r-2) if hill else 0)
            c=R.choice([grass,grass,['ADD175','91D1A3','86C264','F0D076'][i]])
            if abs(dx)==3.5 or abs(dy)+abs(dx)*.57735>3.72:c=['DEAD77','91C4C4','ACC975','F5DA91'][i]
            o=tile(name+' ground',x,y,z,c);o['city']=name.lower()
            if hill:
                if i==1 or abs(dx)<1.2:
                    a=R.uniform(.7,1.58)*(.61 if i==2 else 1)
                    drum('Ridge',x,y,z,.61,a,'74859A' if i==1 else '957961',7,.35)
                    drum('Peak',x,y,z+a,.22,.26,'FFF7DB' if i==1 else 'D4AA70',7,.25)
                else:source('surv_tree',x,y,z,1.32)
            elif i==2 and r>=2 and abs(dx)>0.9:
                if r==2 and abs(dx)<2.1:source("surv_tree",x,y,z,.93)
            elif (abs(dx)>2.58 and abs(r)>=2 or r==2 and dx>0) and R.random()<.84:
                source('pirate_palm-detailed-bend' if i==3 else 'surv_tree-tall',x,y,z,R.uniform(.91,1.61))
            elif r==-4 and abs(dx)>0 and not (i==1 and dx<0 or i==0 and dx>0):source('surv_rock-a',x,y,z,.35)
            elif dx < -2.4 and r==-1:source('surv_tree',x,y,z,.94)
    Y=row*D
    group(name+' | Capital and yield')
    standard(X-2.42,Y+.66,i)
    token(X,Y-1.732,num,name,res,tint)
    house(X-.59,Y+.73,.46,1.19,tint)
    house(X-1.61,Y-.32,.46,.92,tint)
    house(X+.55,Y+1.06,.46,.84,tint)
    for j in range(4):box('Step',X+.28,Y+.5-.225*j,.455,.51,.187,.032,'FBE1A9')
    x,y=X+1.94,Y-.42
    if i==1:
        for dx,dy,h in [(-.5,0,.95),(0,.31,1.66),(.54,0,1.09),(0,-.4,.82)]:
            drum('Silver',x+dx,y+dy,.45,.39,h,'8C9BB4',5,.7)
            drum('Crystal',x+dx,y+dy,.45+h,.273,.31,'EEF7FF',5,.1)
    if i==2:
        for j in range(5):
            o=drum('Timber',x-.61,y-.33+.34*(j%3)+.16*(j//3),.64+.31*(j//3),.179,1.32,wood,10)
            o.rotation_euler.y=pi/2
            o=drum('End grain',x+.72,o.location.y,o.location.z,.145,.017,'FFCF83',10)
            o.rotation_euler.y=pi/2
        source('surv_tree-tall',x+.52,y+.9,.45,1.74)
    if i==0:
        for j,c in enumerate(['C62E13','ED870C','862C1A']):
            a=x+.48*(j-1);d=y+.42*(j%2)
            drum('Jar',a,d,.45,.26,.6,'A3572E',10,1.25)
            drum('Lid',a,d,1.05,.33,.08,gold,10)
            drum('Spice',a,d,1.13,.28,.23,c,10,.15)
    if i==3:
        for j in range(3):
            box('Field',x-.52+j*.52,y,.45,.44,1.7,.09,'945737')
            for k in range(6):
                a=x-.52+j*.52;d=y-.7+.27*k
                z=R.uniform(.6,1)
                drum('Cane',a,d,.54,.075,z,'93B42E',6)
                for sign in [-1,1]:
                    o=drum('Blade',a,d,.5+z,.085,.32,'428D40',5,.06)
                    o.rotation_euler.y=sign*.65
    asset('character-male-a' if i%2 else 'character-female-a','mini-characters',(X-.74,Y-.39,.46),.67)
group('Shallows')
for r in range(-12,14):
    for q in range(-15,16):
        x=q+.5*(r%2)
        if (x,r) in land:continue
        near={land[(x+dx,r+dr)] for dx,dr in [(1,0),(-1,0),(.5,1),(-.5,1),(.5,-1),(-.5,-1)] if (x+dx,r+dr) in land}
        ranges=sorted(math.hypot(x-X,(r-row)*D) for X,row,*rest in cities)
        if ranges[1]<5.61:
            near={0,1}
        if len(near)>1:
            under=False
            for i,j in [(0,1),(0,2),(2,1),(2,3)]:
                u,v=cities[i][:2];w,h=cities[j][:2]
                if math.hypot(x-(u+w)/2,(r-(v+h)/2)*D)<1.33:under=True
            if not under:
                tile('Common stone',x,r*D,.295,'BD8D59')
                hexagon('Frontier',x,r*D,.292,.563,.057,'F3D69D')
                if ranges[0]>4.87:drum('Boundary stud',x,r*D,.35,.136,.066,'B2804A',8)
                continue
        if near:
            tile('Channel' if len(near)>1 else 'Surf',x,r*D,.03,'087392' if len(near)>1 else '46CFBE')
            for j in range(2):box('Whitecap',x+R.uniform(-.23,.23),r*D+R.uniform(-.29,.29),.04,.24,.035,.01,'B6F3E6',.23*j,0)
def bridge(i,j):
    X,A,n,*_=cities[i];U,B,m,*_=cities[j]
    group('Bridge | '+n+' to '+m)
    x,y=(X+U)/2,(A+B)*D/2
    angle=math.atan2((B-A)*D,U-X)
    def at(u,v):return x+cos(angle)*u-sin(angle)*v,y+sin(angle)*u+cos(angle)*v
    for side in [-1,1]:
        for u in [-1.15,0,1.15]:
            a,d=at(u,side*.493)
            drum('Pile',a,d,.02,.079,1.01,wood,8)
            drum('Cap',a,d,1.03,.092,.083,gold,8)
        box('Rail',*at(0,side*.49),.919,2.44,.088,.105,'8A4228',angle)
        box('Stringer',*at(0,side*.39),.44,2.72,.12,.12,'723B23',angle)
    for t in range(-6,7):
        o=box('Plank',*at(t*.206,0),.519-.002*t*t,.193,1.07,.098,'CB7740' if t%2 else 'ECA05A',angle)
        o['lane']=n.lower()+'-'+m.lower()
for i,j in [(0,1),(0,2),(2,1),(2,3)]:bridge(i,j)
group('Waterfront')
for x,y in [(-6.5,1.09),(7,-6.72)]:
    for j in range(10):box('Jetty',x,y-j*.245,.47,1.12,.23,.105,'D79050' if j%2 else 'B66E38')
    for dx in [-.46,.46]:
        for j in range(3):drum('Post',x+dx,y-j*.95,0,.08,.76,wood,8)
    asset('barrel','pirate-kit',(x+.21,y-.82,.58),.52)
ship=asset('ship-small','pirate-kit',(-8,-4.5,.055),2.78)
ship.rotation_euler.z=1.1
exec(sourcefile[sourcefile.index("group('Studio')"):sourcefile.index('b.ops.wm.save_as_mainfile')])
cam.location=(0,-25,36)
cam.rotation_euler=(Vector((0,0,.55))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale=27.5
s.render.resolution_x=1440;s.render.resolution_y=1100;s.cycles.samples=14
top=obj('Atlas',b.data.cameras.new('Atlas'),(0,0,40))
top.data.type='ORTHO';top.data.ortho_scale=29
s.render.filepath='//continent.png'
print('DISTRICTS', [list(land.values()).count(i) for i in range(4)])
b.ops.wm.save_as_mainfile(filepath=str(out/'Four-ports.blend'),compress=True,relative_remap=False)
b.ops.render.render(write_still=True)
s.camera=top;s.render.filepath='//atlas.png'
b.ops.render.render(write_still=True)


