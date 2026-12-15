import { writeFile } from 'node:fs/promises'
import { cities } from '../src/game/map/board.mjs'
import { exits, validateNames } from '../src/scene/map/anchors.mjs'

// Illustrative Blender X/Y positions, north = +Y. GLB is Y-up.
const xy = {
  london:[-1,4], lisbon:[-1.6,2.7], amsterdam:[0,4.3], seville:[-0.7,2.5],
  virginia:[-5.5,2.6], newfoundland:[-4,3.8], caribbean:[-5.4,1.1],
  mexico:[-7,1.4], peru:[-5.9,-1.8], potosi:[-5,-2.6], brazil:[-3.8,-1.2],
  gold_coast:[0,0.4], cape:[1.5,-3.4], malabar:[4.2,0.7], ceylon:[5,0.2],
  java:[6.4,-1.1], spice_islands:[8,-0.5], canton:[7.2,1.9]
}
const nodes = cities.map(id => {
  const [x,y] = xy[id]
  return {name:'CITY_' + id, translation:[x,0,-y]}
})
nodes.push({name:exits[0],translation:[-9,0,-1.4]}, {name:exits[1],translation:[9,0,-1.9]})
validateNames(nodes.map(n => n.name))
const json = Buffer.from(JSON.stringify({
  asset:{version:'2.0'}, scene:0, scenes:[{nodes:nodes.map((_,i)=>i)}], nodes
}))
const glb = Buffer.alloc(20 + Math.ceil(json.length/4)*4, 32)
;[0x46546c67,2,glb.length,glb.length-20,0x4e4f534a].forEach((n,i)=>glb.writeUInt32LE(n,4*i))
json.copy(glb,20)
await writeFile('art/city-markers.glb', glb)
