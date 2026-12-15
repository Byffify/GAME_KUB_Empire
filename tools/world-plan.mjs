/* World planning sheet. Run from project root with node tools/world-plan.mjs */
import fs from 'node:fs'
import {chromium} from 'playwright'
import {NODE_DEFS,LANE_DEFS} from '../src/game/backend.generated.mjs'
const out='art/World/', geo=JSON.parse(fs.readFileSync('art/MODEL/kub-game-hexmap/public/data/ne_50m_admin_0_countries.geojson'))
const W=2400,H=1460,rad=Math.PI/180
const coord={
 london:[1120,249],amsterdam:[1260,249],lisbon:[1096,384],seville:[1240,384],
 virginia:[689,386],newfoundland:[877,292],caribbean:[771,554],mexico:[566,538],
 peru:[712,845],potosi:[816,979],brazil:[936,793],goldcoast:[1183,685],cape:[1310,1055],
 malabar:[1643,614],ceylon:[1731,741],java:[1882,846],spiceislands:[2045,741],canton:[1910,507]}
const bends={
 'london-virginia':'Q908 420','london-newfoundland':'Q979 210','amsterdam-newfoundland':'C1190 123 945 112 877 292',
 'lisbon-brazil':'Q912 543','lisbon-goldcoast':'Q1065 599','seville-caribbean':'Q1012 519',
 'virginia-newfoundland':'Q783 312','virginia-caribbean':'Q807 446','mexico-peru':'Q540 719','caribbean-brazil':'Q919 629',
 'goldcoast-cape':'Q1139 958','brazil-cape':'Q1000 1112','cape-malabar':'Q1578 1100','malabar-canton':'Q1803 544',
 'ceylon-java':'Q1744 841','canton-spiceislands':'Q2061 581','java-spiceislands':'Q2010 861'}
const bridge=new Set(['london-lisbon','london-amsterdam','lisbon-amsterdam','lisbon-seville','peru-potosi','brazil-potosi'])
let seed=463
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const hex=(r)=>Array.from({length:6},(_,i)=>[+(r*Math.cos((i*60+30)*rad)).toFixed(2),+(r*Math.sin((i*60+30)*rad)).toFixed(2)]).join(' ')
let a=[]
function put(t){a.push(t)}
function word(x,y,t,size,color='#fff5d8',weight=700,extra=''){put('<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'" '+extra+'>'+t+'</text>')}
function path(d,c,w,extra=''){put('<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" '+extra+'/>')}
function use(id,x,y,k=1){put('<use href="#'+id+'" transform="translate('+x+' '+y+') scale('+k+')"/>')}
const projected=[]
for(const f of geo.features){
 if(f.properties.ADMIN==='Antarctica')continue
 const g=f.geometry
 for(const poly of g.type==='Polygon'?[g.coordinates]:g.coordinates){
  const p=poly[0].map(([x,y])=>[1200+x*6.3,735-Math.sin(y*rad)*567])
  let l=W,r=0,t=H,b=0
  for(let [x,y] of p){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  if((r-l)*(b-t)>18)projected.push({l,r,t,b,p})
 }
}
function onLand(x,y){
 return projected.some(({l,r,t,b,p})=>{
 if(x<l||y<t||x>r||y>b)return false
 let inside=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
 const [u,v]=p[i],[m,n]=p[j]
 if((v>y)!=(n>y)&&x<(m-u)*(y-v)/(n-v)+u)inside=!inside
 }
 return inside
 })
}
const dx=18.86,dy=dx*Math.sqrt(3)/2,land=new Map(),coast=new Map()
const key=(q,r)=>q+','+r
for(let r=-33;r<=33;r++)for(let q=-59;q<=59;q++){
 let x=1200+dx*(q+.5*Math.abs(r%2)),y=735+r*dy
 const near=Math.min(...Object.values(coord).map(([u,v])=>Math.hypot(x-u,y-v)))
 if(onLand(x,y)||near<50)land.set(key(q,r),{x,y,q,r,near})
}
for(const {x,y,q,r} of land.values())for(let j=0;j<6;j++){
 const u=x+dx*Math.cos(j*60*rad),v=y+dx*Math.sin(j*60*rad),row=Math.round((v-735)/dy)
 const k=key(Math.round((u-1200)/dx-Math.abs(row%2)*.5),row)
 if(!land.has(k))coast.set(k,[u,v])
}
const C={Timber:'#268058',Gold:'#ce7f12',Silver:'#576db3',Sugar:'#b95555',Spice:'#a24372',null:'#176884'}
put(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1460" viewBox="0 0 2400 1460" style="font-family:Tahoma,Arial;text-anchor:middle;stroke-linejoin:round;stroke-linecap:round">
<defs>
<linearGradient id="ocean" x2="0" y2="1"><stop stop-color="#17475e"/><stop offset=".49" stop-color="#19768a"/><stop offset="1" stop-color="#16475e"/></linearGradient>
<g id="tree"><ellipse cy="4" rx="8" ry="3" fill="#435c42" opacity=".38"/><path d="M0 5V-9" stroke="#804322" stroke-width="3"/><path d="M0-17L-8 1H8Z" fill="#24664b"/><path d="M0-17L-8 1H0Z" fill="#4d9250"/></g>
<g id="peak"><path d="M-13 5L-2-18L12 5Z" fill="#766d60"/><path d="M-13 5L-2-18L1 5Z" fill="#b49474"/><path d="M-7-8L-2-18L4-8L0-10L-3-7Z" fill="#fff6d6"/></g>
<g id="sugar"><path d="M-7 8L-10-9M0 9V-10M7 8L10-8" stroke="#fff4c8" stroke-width="4"/><path d="M0-3Q-11-20-12-11M0-5Q12-18 13-11" fill="#fff4c8"/></g>
<g id="timber"><path fill="#fff4c8" d="M0-14L-10 0H-6L-13 8H-2V13H2V8H13L6 0H10Z"/></g>
<g id="spice"><path d="M-10-6H10L8 7Q0 14-8 7Z M-11-10H11V-7H-11Z" fill="#fff4c8"/></g>
<g id="silver"><path d="M-12-4L-6-11H6L12-4L0 11Z" fill="#fff4c8"/><path d="M-10-4H10M-5-4L0 9L5-4" stroke="#576db3" fill="none" stroke-width="2"/></g>
<g id="gold"><path d="M-13 8L-8-5H7L13 8ZM-7-8L-4-12H9L6-8Z" fill="#ffef96"/></g>
<g id="null"><path d="M0-6V11M-6-3H6M-10 3Q-9 14 0 11Q9 14 10 3" fill="none" stroke="#fff4c8" stroke-width="3"/><circle cy="-9" r="3" fill="none" stroke="#fff4c8" stroke-width="3"/></g>
</defs>
<rect width="2400" height="1460" fill="#0d3041"/><rect y="119" width="2400" height="1151" fill="url(#ocean)"/>`)
for(let l=-150;l<=150;l+=30)path('M'+(1200+l*6.3)+' 120v1150','#d5fff7',1,'opacity=".11"')
for(let l=-60;l<=60;l+=30)path('M0 '+(735-567*Math.sin(l*rad))+'h2400','#cff6ee',1,'opacity=".22" stroke-dasharray="8 10"')
for(let j=0;j<570;j++)path('M'+Math.round(40+rnd()*2320)+' '+Math.round(150+rnd()*1090)+'q6 3 13 0t12 0','#92e3db',2,'opacity=".23"')
for(const [x,y] of coast.values())put('<polygon points="'+hex(12.3)+'" transform="translate('+x+' '+y+')" fill="#45b4b2"/>')
const cells=[...land.values()]
function field(c,z,fill,stroke){put('<polygon points="'+hex(dx/Math.sqrt(3)+.08)+'" transform="translate('+c.x+' '+(c.y+z)+')" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".65"/>')}
for(const c of cells)field(c,5,'#776c4c','#776c4c')
let open=0
for(const c of cells){
 let {x,y,near}=c
 const dry=(x>1080&&x<1560&&y>442&&y<645)||(x>1920&&y>840)||(x>1490&&x<1830&&y>320&&y<445)
 const cold=y<222
 const hills=(x<800&&x>460&&Math.abs(x-(y<525?506:712))<43)||(x>1540&&x<1840&&y>375&&y<444)||(y>254&&y<358&&x>1270&&x<1450)
 const pattern=Math.sin(x*.043+y*.019)+.8*Math.sin(y*.061-x*.014)+.44*Math.cos(y*.038+x*.085)
 c.empty=near>48&&(pattern<.12||near<86)
 c.deco=near>86&&!c.empty&&(hills?'peak':dry||cold?'none':'tree')
 const color=cold?'#dae6cc':dry?c.empty?'#efd49a':'#dbac68':c.empty?'#cfe09b':near<=48?'#eacf88':hills?'#b5a07a':'#83b674'
 field(c,0,color,c.empty?'#b9c68a':color)
 if(c.empty){open++;a[a.length-1]=a[a.length-1].replace("<polygon",'<polygon class="reserve"')}
}
for(const c of cells)if(c.deco&&c.deco!='none'&&rnd()>.27)use(c.deco,c.x,c.y,.65+rnd()*.52)
word(55,75,'WORLD MAP',46,'#ffdfa0',800,'text-anchor="start" letter-spacing="5"')
word(486,74,'แผนผังโลกก่อนปั้น  •  พื้นที่เมืองและแนวเชื่อมต่อ',30,'#eaf7eb',400,'text-anchor="start"')
word(2340,74,'18 เมือง     /     26 เส้นทาง     /     '+land.size.toLocaleString('en-US')+' ช่อง',30,'#ffdfa0',700,'text-anchor="end"')
for(const [x,y,t] of [[302,795,'PACIFIC'],[1025,679,'ATLANTIC'],[1638,954,'INDIAN'],[2232,383,'PACIFIC']])word(x,y,t,22,'#9cd8da',400,'letter-spacing="5"')
if(process.argv.includes('--layout')){
 fs.writeFileSync(out+'layout.json',JSON.stringify({cells,coast:[...coast.values()],dx,coord,nodes:NODE_DEFS,bridges:[...bridge]}))
 process.exit(0)
}
const base=a.join('')
a=[]
for(const {id,from,to} of LANE_DEFS){
 const [x,y]=coord[from],[u,v]=coord[to]
 if(id==='mexico-canton')continue
 let d='M'+x+' '+y+' '+(bends[id]||'L')+' '+u+' '+v
 if(id==='amsterdam-newfoundland')d='M1260 249C1190 126 945 126 877 292'
 if(bridge.has(id)){
 const angle=Math.atan2(v-y,u-x)/rad
 path(d,'#7b4a2c',10);path(d,'#ffc06a',5)
 put('<g transform="translate('+((x+u)/2)+' '+((y+v)/2)+') rotate('+angle+')"><rect x="-26" y="-14" width="52" height="28" fill="#784326" rx="4"/>')
 for(let j=-20;j<25;j+=8)put('<rect x="'+(j-3)+'" y="-11" width="6" height="22" fill="#ffca83"/>')
 put('</g>')
 }else{
 path(d,'#144658',6,'opacity=".69"');path(d,'#fff4cc',3.8,'stroke-dasharray="5 10"')
 }
}
for(const [x,d] of [[86,'M566 538Q312 459 86 568'],[2314,'M1910 507Q2090 453 2314 568']]){
 path(d,'#16485b',7);path(d,'#fff4cc',4,'stroke-dasharray="6 11"')
 word(x,578,x<100?'◀ A':'A ▶',28,'#ffdb7b')
}
const routes=a.join('')
a=[]
for(const n of NODE_DEFS){
 const [x,y]=coord[n.id],color=C[n.resource],cap=['london','lisbon','seville','amsterdam'].includes(n.id)
 put('<g transform="translate('+x+' '+y+')"><polygon points="'+hex(40)+'" fill="#0a3544" transform="translate(0 4)"/><polygon points="'+hex(38)+'" fill="'+color+'" stroke="#ffdd88" stroke-width="4"/><circle r="28" fill="#fff2cd"/>')
 word(0,12,n.diceNumber??'✦',n.diceNumber>=10?32:36,'#112e3b',800)
 if([6,9].includes(n.diceNumber))path('M-7 17H7','#112e3b',2.4)
 put('<circle cx="32" cy="-23" r="18" fill="'+color+'" stroke="#fff4cc" stroke-width="2"/>')
 use(String(n.resource).toLowerCase(),32,-23,.96)
 if(cap)put('<path d="M-27-18v-39" stroke="#173743" stroke-width="4"/><path d="M-27-57h29l-7 8 7 8h-29Z" fill="'+({london:'#dc422c',amsterdam:'#2975d9',lisbon:'#009653',seville:'#f99921'})[n.id]+'" stroke="#fff4d0" stroke-width="2"/>')
 word(n.id==='london'?-40:n.id==='amsterdam'?39:0,60,({cape:'Cape',malabar:'Malabar'})[n.id]??n.name,24,'#fff8da',700,'paint-order="stroke" stroke="#103945" stroke-width="7"')
 put('</g>')
}
for(const [j,t] of ['ไม้','ทอง','เงิน','น้ำตาล','เครื่องเทศ','จุดผ่าน'].entries()){
 let x=78+j*182,h=Object.keys(C)[j]
 put('<circle cx="'+x+'" cy="1321" r="22" fill="'+C[h]+'"/>');use(h.toLowerCase(),x,1321,1.16)
 word(x+34,1330,t,24,'#f3ebd4',400,'text-anchor="start"')
}
put('<polygon points="'+hex(22)+'" transform="translate(1220 1322)" fill="#cfe09b"/>')
word(1260,1330,'พื้นที่โล่ง '+open.toLocaleString('en-US')+' ช่อง',24,'#fff1cd',400,'text-anchor="start"')
path('M1576 1320h69','#ffd58c',8);word(1660,1330,'สะพานทดลอง 6',24,'#fff1cd',400,'text-anchor="start"')
path('M1941 1320h73','#fff4cc',4,'stroke-dasharray="6 9"');word(2031,1330,'เส้นทางอื่น 20',24,'#fff1cd',400,'text-anchor="start"')
word(53,1410,'Natural Earth   /   Equal-area   •   ขยายเขตเมืองเพื่อให้อ่านง่าย   •   ไม่รวมแอนตาร์กติกา',22,'#a8cbd1',400,'text-anchor="start"')
word(2340,1410,'A ↔ A    Mexico – Canton  ข้ามขอบแผนที่',22,'#a8cbd1',400,'text-anchor="end"')
const labels=a.join('')
const pageHtml=`<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>World Map · Blueprint</title>
<style>
body{margin:0;background:#0d3041;color:#fff4ce;font:16px Tahoma,sans-serif}nav{display:flex;gap:10px;flex-wrap:wrap;align-items:center;background:#092434;padding:12px 18px}button{border:1px solid #578394;background:#113c50;color:white;font:inherit;cursor:pointer;padding:6px 15px;border-radius:7px}button[aria-pressed=true]{color:#093040;background:#ffde93}main{overflow:auto;height:calc(100dvh - 78px)}svg{display:block;height:auto;width:100%}.highlight .reserve{fill:#ffffbd;stroke:#cf9225}.highlight #links{opacity:.45}small{color:#cfe5e2}
</style><nav><button id="lines" aria-pressed="true">เส้นทาง</button><button id="empty" aria-pressed="false">เน้นพื้นที่โล่ง</button><button id="plus">ขยาย +</button><button id="minus">ย่อ −</button><button id="reset">ดูทั้งโลก</button><small>สีเหลืองอ่อนเมื่อเปิดไฮไลต์ = ช่องสำรองสำหรับออกแบบ</small></nav>
<main>${base}<g id="links">${routes}</g>${labels}</svg></main>
<script>
const btn=id=>document.getElementById(id),map=document.querySelector('svg'),pane=document.querySelector('main')
function toggle(id,action){let el=btn(id);el.onclick=()=>{let next=el.getAttribute('aria-pressed')!=='true';el.setAttribute('aria-pressed',String(next));action(next)}}
toggle('lines',on=>btn('links').style.display=on?'':'none')
toggle('empty',on=>map.classList.toggle('highlight',on))
let z=1
function zoom(next){let x=(pane.scrollLeft+pane.clientWidth/2)/z,y=(pane.scrollTop+pane.clientHeight/2)/z;z=Math.max(1,Math.min(5,next));map.style.width=(100*z)+'%';pane.scrollTo(z*x-pane.clientWidth/2,z*y-pane.clientHeight/2)}
btn('plus').onclick=()=>zoom(z*1.4);btn('minus').onclick=()=>zoom(z/1.4);btn('reset').onclick=()=>{zoom(1);pane.scrollTo(0,0)}
</script></html>`
fs.writeFileSync(out+'review.html',pageHtml)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:W,height:H}})
 for(const [name,layer] of [['world',routes],['land','']]){
 const svg=base+layer+(layer?labels:labels.replace('สะพานทดลอง 6','สะพาน (ซ่อน)').replace('เส้นทางอื่น 20','เส้นทาง (ซ่อน)').replace('A ↔ A    Mexico – Canton  ข้ามขอบแผนที่','เขตสีอ่อนสำรองสำหรับวางทางและอาคาร'))+'</svg>'
 fs.writeFileSync(out+name+'.svg',svg)
 await page.setContent('<style>body{margin:0}svg{display:block}</style>'+svg)
 await page.screenshot({path:out+name+'.png'})
 if(layer){await page.addStyleTag({content:'svg{width:1200px;height:730px}'});await page.screenshot({path:out+'preview.png',clip:{x:0,y:0,width:1200,height:730}})}
 }
 await page.setContent(pageHtml)
 if(await page.locator('.reserve').count()!==open)throw Error('reserve count')
 for(const id of ['empty','lines','plus'])await page.locator('#'+id).click()
 if(!await page.evaluate(()=>document.querySelector('svg.highlight')?.style.width==='140%'&&document.querySelector('#links').style.display==='none'))throw Error('controls')
}finally{await browser.close()}
console.log(land.size,open)



