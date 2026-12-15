import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,AnimationMixer} from 'three'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base=new URL('../art/PortKit/',import.meta.url)
const items=JSON.parse(readFileSync(new URL('manifest.json',base)))
const loader=new GLTFLoader()
let bytes=0,triangles=0,clips=0
for(const item of items){
 const data=readFileSync(new URL(item.glb,base))
 bytes+=data.length
 assert(readFileSync(new URL(item.blend,base)).length>1000)
 const {scene,animations}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
 let tint=false,parts=0
 scene.traverse(o=>{
  if(!o.isMesh)return
  parts++
  if(o.material.name==='OwnerTint'){tint=true;o.material.color.set('#d03d33')}
  else assert(o.geometry.getAttribute('color'),item.id)
  triangles+=(o.geometry.index??o.geometry.attributes.position).count/3
 })
 assert.equal(tint,!!item.ownerMaterial,item.id)
 assert.equal(parts,item.parts,item.id)
 for(const marker of item.sockets)assert(scene.getObjectByName(marker),marker)
 assert.equal(animations.length,item.animation?1:0,item.id)
 if(item.animation){
  const clip=animations[0]
  assert.equal(clip.name,item.animation)
  assert(clip.validate()&&clip.duration>=1.98)
  const mixer=new AnimationMixer(scene);mixer.clipAction(clip).play()
  for(const t of [0,.3,.5,1,1.7]){mixer.setTime(t);assert(Number.isFinite(new Box3().setFromObject(scene).max.y))}
  clips++
 }
}
console.log({assets:items.length,clips,bytes,triangles})
