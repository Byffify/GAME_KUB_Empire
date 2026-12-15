import {build} from 'vite'
import fs from 'node:fs'
const dir='art/PortKit/'
const items=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8'))
const res=await build({configFile:false,logLevel:'error',build:{write:false,lib:{entry:'tools/kit-browser.js',formats:['iife'],name:'Ports'}}})
const script=res[0].output[0].code
const models=Object.fromEntries(items.map(x=>[x.id,fs.readFileSync(dir+x.glb).toString('base64')]))
fs.writeFileSync(dir+'index.html',`<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Port Kit · โมเดลเกม</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#193a45;background:#f7f3e6;font:16px Tahoma,sans-serif}main{display:grid;grid-template-columns:290px 1fr;height:100dvh}aside{background:#10333e;color:#fff3d4;overflow:auto;padding:16px}h1{font:700 29px Georgia;margin:6px 8px 20px}nav{display:flex;flex-direction:column;gap:4px}small{margin:14px 8px 4px;color:#a1c9c8}button{cursor:pointer;border:1px solid #a4b9b5;border-radius:8px;background:#fffaf0;padding:9px 13px;color:inherit;font:inherit}nav button{color:#d2ece8;background:none;border:0;text-align:left}nav button[aria-pressed=true],nav button:hover{background:#fdd482;color:#143641}section{display:flex;min-width:0;min-height:0;flex-direction:column}header,footer{padding:16px 22px;display:flex;align-items:center;gap:9px;flex-wrap:wrap}strong{font-size:20px;margin-right:auto}article{background:radial-gradient(ellipse at center,#eaf8f0,#99cccb);flex:1;min-height:0}canvas{display:block;width:100%;height:100%}#info{font-size:14px;width:100%}footer button[aria-pressed=true]{border-color:#113947;box-shadow:inset 0 -3px #113947}button:disabled{opacity:.4;cursor:default}a{color:#075c70}@media(max-width:760px){main{grid-template-columns:1fr;grid-template-rows:110px 1fr}nav{flex-direction:row;white-space:nowrap}h1{font-size:20px;margin:0 0 8px}header,footer{padding:9px}button{font-size:14px}}
</style>
<main><aside><h1>Port Kit / 32</h1><nav></nav></aside><section><header><strong></strong><button id="play">หยุด</button><button id="reset">คืนมุมกล้อง</button><a id="save">ดาวน์โหลด GLB</a></header><article></article><footer>สีเจ้าของ <span></span><div id="info"></div></footer></section></main>
<script>window.assets=${JSON.stringify(items)};window.models=${JSON.stringify(models)}</script>
<script>${script.replaceAll('</script','<\\/script')}</script><!--${fs.readFileSync('node_modules/three/LICENSE','utf8')}--></html>`)
