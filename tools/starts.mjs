import fs from 'node:fs'
import assert from 'node:assert/strict'
import {LANE_DEFS, NODE_DEFS, FACTIONS} from '../src/game/backend.generated.mjs'
import {gzipSync} from 'node:zlib'
const dir='art/World/', map=JSON.parse(fs.readFileSync(dir+'layout.json'))
const nodes=structuredClone(NODE_DEFS)
const starts={england:'london',netherlands:'java',portugal:'brazil',spain:'mexico'}
const changes={'london-virginia':'java-malabar','brazil-cape':'potosi-cape','lisbon-amsterdam':'goldcoast-malabar'}
const lanes=LANE_DEFS.map(l=>{const id=changes[l.id]??l.id;const [from,to]=id.split('-');return {id,from,to}})
const by=Object.fromEntries(nodes.map(n=>[n.id,n]))
for(const [k,pairs] of Object.entries({resource:['lisbon-amsterdam','newfoundland-seville','potosi-ceylon','malabar-virginia'],diceNumber:['brazil-lisbon','java-ceylon']})){
 for(const pair of pairs){let [a,b]=pair.split('-').map(id=>by[id]);[a[k],b[k]]=[b[k],a[k]]}
 assert.deepEqual(nodes.map(n=>n[k]).sort(),NODE_DEFS.map(n=>n[k]).sort())
}
function measure(homes,roads,defs){
 const all=Object.values(homes)
 return Object.entries(homes).map(([f,id])=>{
  const dist=new Map([[id,0]])
  for(const [x,d] of dist){
   for(const l of roads)if([l.from,l.to].includes(x)){
    const y=l.from===x?l.to:l.from
    if(!dist.has(y)&&!all.includes(y))dist.set(y,d+1)
   }
  }
  const n=defs.find(n=>n.id===id)
  const next=defs.filter(n=>dist.get(n.id)===1&&n.resource)
  return {f,id,resource:n.resource,dice:n.diceNumber,rolls:6-Math.abs(7-n.diceNumber),next:next.map(n=>n.id),types:new Set([n,...next].map(n=>n.resource)).size,within2:new Set(defs.filter(n=>dist.get(n.id)<=2&&n.resource).map(n=>n.resource)).size,reachable:dist.size-1}
 })
}
const before=measure(Object.fromEntries(Object.entries(FACTIONS).map(([k,v])=>[k,v.home])),LANE_DEFS,NODE_DEFS)
const after=measure(starts,lanes,nodes)
assert.equal(new Set(lanes.map(l=>l.id)).size,26)
assert(after.every(h=>h.types===4&&h.next.length===3&&h.reachable===14))
const span=rows=>Math.min(...rows.flatMap(({id})=>rows.filter(b=>b.id!==id).map(b=>Math.hypot(...map.coord[id].map((x,j)=>x-map.coord[b.id][j]))/map.dx)))
const summary={before,after,minDistance:[span(before),span(after)]}
console.log(JSON.stringify(summary))
const delta=nodes.map(n=>({id:n.id,resource:n.resource,diceNumber:n.diceNumber}))
fs.writeFileSync(dir+'frontier.json',JSON.stringify({starts,lanes,nodes:delta,summary},null,2))
fs.writeFileSync(dir+'grid.json.gz',gzipSync(JSON.stringify(map),{level:9}))



const data={after,before,coord:map.coord,dx:map.dx,nodes,old:NODE_DEFS}
const template=fs.readFileSync('tools/starts.html','utf8')
fs.writeFileSync(dir+'starts.html',template.replace('/*DATA*/',JSON.stringify(data)))
