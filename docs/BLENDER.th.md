# ส่งแผนที่จาก Blender เข้า Empires of the New World
## กระดานหลัก
หน้าแรกใช้เรือ 3D ส่วนหน้าเล่นใช้ฉาก Three.js ใน src/scene/diorama.js และใช้ภาพมุมบนสำรองจาก art/MODEL/kub-game-hexmap กับเส้นทางและป้ายที่โต้ตอบได้ หากแก้ต้นฉบับ ให้ใช้ npm run map:hex บนเครื่องที่ติดตั้ง Chrome เพื่อสร้าง public/hexboard.webp รูปกัปตัน และ src/scene/hex.json ใหม่ แล้วรัน npm test และ npm run build หากเปิดใช้ world.glb เกมจะใช้แผนที่นั้นแทนกระดานหกเหลี่ยม

## ฉากหมู่เกาะเดิมสำหรับ Blender

เปิด Blender แล้วเลือก File → Import → glTF 2.0 จากนั้นเลือก art/blender/Archipelago.glb ไฟล์นี้มีเกาะ เรือ ท่าเรือ และจุด CITY_ ครบ ให้ขยับกลุ่ม Island_ ของเมืองนั้นเพื่อให้จุดอ้างอิงตามไปด้วย โมเดลจาก Kenney Pirate Kit 2.1 และ Watercraft Kit 2.1 เป็น CC0 ดูสำเนาใบอนุญาตที่ public/models/pirate และ public/models/water

ฉากหมู่เกาะเดิมสร้างจาก src/scene/archipelago.js ซึ่งจัดฉาก Three.js จากชิ้นส่วน GLB ตามพิกัดใน src/scene/view.js แล้วเพิ่มธง หอและทุ่นตามสถานะเกม ฉากที่ส่งออกสำหรับ Blender เป็นฉากตั้งต้น ไม่มี UI หรือเส้นทางที่เปลี่ยนเจ้าของได้ วัสดุน้ำ เงาและแสงอาจต่างจากในเกม

คำสั่ง npm run map:render ใช้ Chrome สร้างภาพเมนู ภาพสำรองและเขียนทับ art/blender/Archipelago.glb ดังนั้นให้บันทึกงานแก้ในไฟล์ .blend แยกต่างหาก หากต้องการเปลี่ยนไปใช้ world.glb แบบกำหนดเองให้ทำตามขั้นตอนด้านล่าง โหมดนี้ใช้ฉากคงที่พร้อมป้ายและเส้นทางจากเกม ให้นำ world.glb ออกจาก public/models/maps แล้วเปิดเกมใหม่เพื่อกลับมาใช้โมเดลแบบเปลี่ยนสถานะได้

## เตรียมฉากทางเลือกจากไฟล์อื่น

## สำหรับคนปั้นแผนที่

1. เก็บงานต้นฉบับใน art/blender/world.blend หรือทำต่อในไฟล์เดิมได้เลย เก็บสำเนาก่อนนำเข้า
2. ใน Blender เลือก File → Import → glTF 2.0 แล้วเปิด **art/city-markers.glb** ไฟล์นี้มีแต่จุดอ้างอิง ไม่มีพื้นแผนที่ ถ้ามีหมุดอยู่แล้วให้เปลี่ยนชื่อตามรายการด้านล่างแทนการนำเข้าซ้ำ
3. ย้าย Empty แต่ละจุดไปวางบนผิวแผนที่ตรงฐานเมือง แนะนำให้ใช้มุมมองด้านบนจัดตำแหน่งแล้วเช็กความสูงจากด้านข้าง ใช้ +Z ขึ้น +X ไปทางตะวันออก +Y ไปทางเหนือใน Blender ตำแหน่งตัวอย่างเป็นเพียงแนวทาง ย้าย หมุน หรือปรับขนาดทั้งกลุ่มได้
4. วาง EXIT_west ที่ขอบซ้ายฝั่ง Mexico และ EXIT_east ที่ขอบขวาฝั่ง Canton ให้เรือข้ามขอบได้ หากไม่ใช้ให้ลบทั้งคู่ ระบบจะประมาณขอบจากตำแหน่งเมือง
5. ใช้ชื่อ Object ให้ตรงทุกตัว ห้ามมี .001 ต่อท้าย สงวน CITY_ และ EXIT_ สำหรับจุดอ้างอิง เก็บภูมิประเทศและของตกแต่งไว้ในโมเดลได้เลย แยกเส้นทางที่เปลี่ยนสีตามผู้เล่น ธง และอาคารที่อัปเกรดได้ไว้ให้เกมวาง
6. File → Export → glTF 2.0 เลือก glTF Binary (.glb) และ +Y Up รวมทั้งพื้นแผนที่และ Empty ทุกจุด ถ้าเปิด Selected Objects ต้องเลือกหมุดด้วย ใช้วัสดุพร้อม texture ฝังในไฟล์ ปิด Draco สำหรับชุดแรก ส่งไฟล์ **world.glb** ให้คนทำเว็บวางใน **public/models/maps/world.glb**

### ชื่อหมุดเมืองที่ต้องมี

| พื้นที่ | Object |
|---|---|
| ยุโรป | CITY_london, CITY_lisbon, CITY_amsterdam, CITY_seville |
| อเมริกาเหนือและแคริบเบียน | CITY_virginia, CITY_newfoundland, CITY_caribbean, CITY_mexico |
| อเมริกาใต้ | CITY_peru, CITY_potosi, CITY_brazil |
| แอฟริกา | CITY_gold_coast, CITY_cape |
| เอเชีย | CITY_malabar, CITY_ceylon, CITY_java, CITY_spice_islands, CITY_canton |

## สำหรับคนทำเว็บ

ใช้ Node 22 ที่รากโปรเจกต์ ติดตั้งด้วย npm ci แล้วรัน npm test และ npm run map:check หลังรับไฟล์จริง ตรวจแม่แบบได้ด้วย npm run map:check -- art/city-markers.glb ข้อความ 0 meshes เป็นปกติเฉพาะแม่แบบ ตัวตรวจเช็กชื่อและตำแหน่งในฉากหลัก ต้องเปิดดูวัสดุและระดับความสูงบนแผนที่จริงอีกครั้ง

ตัวอย่างการต่อเข้ากับ Three.js จากโฟลเดอร์ src เมื่อมีไฟล์จริงแล้ว

```js
import { loadWorld } from './scene/map/loadWorld.mjs'

const { root, positions, routes } = await loadWorld()
scene.add(root)
port.position.fromArray(positions.lisbon)
root.add(port)
```

วางโมเดลและเส้นเป็นลูกของ root เสมอ พิกัดเป็น [x,y,z] ในระบบแกนของ Three.js โดย Y คือความสูง แต่ละ route มี id และ segments เป็นคู่จุดต้นกับปลาย ใช้ id เดียวกันสำหรับคลิกทั้งสองท่อนของ mexico--canton เส้นทั่วไปเป็นเส้นตรง หากต้องการโค้งหลบภูเขาให้ทำในส่วนแสดงผล

หากเปลี่ยนเฉพาะตำแหน่งเมืองให้ export ทับ world.glb แล้วโหลดหน้าใหม่ ถ้าเพิ่มเมืองหรือแก้การเชื่อมต่อ ให้แก้ NODE_DEFS และ LANE_DEFS ใน Backend/src/engine/constants.ts ตรวจชื่อที่แปลงใน src/game/map/board.mjs และอัปเดต tools/template.mjs กับชุดทดสอบก่อนสร้างแม่แบบใหม่ด้วย npm run map:template คำสั่งนี้เขียนเฉพาะ art/city-markers.glb
