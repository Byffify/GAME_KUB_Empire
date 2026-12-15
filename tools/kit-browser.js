import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const $=q=>document.querySelector(q),canvas=$('article')
const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
canvas.append(renderer.domElement)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,120), orbit=new OrbitControls(camera,renderer.domElement)
scene.add(new T.HemisphereLight(0xfffaf4,0xc8e6ef,1.75))
const sun=new T.DirectionalLight(0xfff3dc,2.3)
sun.position.set(3,6,4);scene.add(sun)
let model,mixer,box,playing=true,current,seq=0,activeColor='',materials=[]
function reset(){
 if(!box)return
 const size=box.getSize(new T.Vector3()).length(),center=box.getCenter(new T.Vector3())
 camera.position.copy(center).addScaledVector(new T.Vector3(.52,.53,1).normalize(),size*1.62/Math.min(camera.aspect,1))
 orbit.target.copy(center);orbit.update()
}
new ResizeObserver(()=>{camera.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);camera.updateProjectionMatrix();renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);reset()}).observe(canvas)
$('#reset').onclick=reset
$('#play').onclick=()=>{playing=!playing;$('#play').textContent=playing?'หยุด':'เล่น'}
function tint(color){
 activeColor=color
 for(const m of materials)m.color.copy(color?new T.Color(color):m.userData.original)
 for(const el of document.querySelectorAll('footer button')){el.disabled=!materials.length;el.setAttribute('aria-pressed',el.value===color)}
}
for(const [label,color] of Object.entries({'เดิม':'','อังกฤษ':'#E2492F','โปรตุเกส':'#2F9E55','สเปน':'#F29422','เนเธอร์แลนด์':'#2E86E0'})){
 const el=document.createElement('button');el.textContent=label;el.value=color;el.onclick=()=>tint(color);$('footer').insertBefore(el,$('#info'))
}
const loader=new GLTFLoader()
async function select(item){
 const version=++seq,base64=window.models[item.id]
 const {scene:next,animations}=await loader.parseAsync(Uint8Array.from(atob(base64),x=>x.charCodeAt(0)).buffer,'')
 if(version!==seq)return
 if(model){scene.remove(model);model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
 model=next;scene.add(model);current=item
 box=new T.Box3().setFromObject(model,true);reset()
 materials=[]
 model.traverse(o=>{if(o.isMesh&&o.material.name==='OwnerTint'&&!materials.includes(o.material)){o.material.userData.original=o.material.color.clone();materials.push(o.material)}})
 tint(activeColor)
 mixer=new T.AnimationMixer(model)
 if(animations[0])mixer.clipAction(animations[0]).play()
 $('#play').disabled=!animations.length
 $('strong').textContent=item.id
 $('#info').textContent='ลากเพื่อหมุน · เลื่อนเพื่อซูม  /  สเกลแนะนำ ×'+item.scale+(item.animation?'  /  '+item.animation:'')+(item.sockets.length?'  /  จุดยึด '+item.sockets.join(', '):'')
 $('#save').href='data:model/gltf-binary;base64,'+base64;$('#save').download=item.id+'.glb'
 for(const el of document.querySelectorAll('nav button'))el.setAttribute('aria-pressed',el.value===item.id)
}
for(const [type,name] of Object.entries({buildings:'เมือง',harbor:'ท่าเรือ',fleet:'เรือสินค้า',trade:'การค้าและทรัพยากร',people:'ผู้คน',landmarks:'จุดสังเกต',coast:'ชายฝั่ง',connections:'ธงและสะพาน'})){
 const heading=document.createElement('small');heading.textContent=name;$('nav').append(heading)
 for(const item of window.assets.filter(a=>a.category===type)){
  const el=document.createElement('button');el.textContent=item.id+(item.animation?'   ▶':'');el.value=item.id;el.onclick=()=>select(item);$('nav').append(el)
 }
}
let last=0
renderer.setAnimationLoop(t=>{if(playing&&mixer)mixer.update(Math.min(.06,(t-last)/1000));last=t;renderer.render(scene,camera)})
select(window.assets[2])
