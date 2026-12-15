# Empires of the New World

ทำงานจาก **ราก Bit Kub Game** ทั้งหน้าเกมและห้องออนไลน์ใช้คำสั่งเดียวกัน ใช้ Node.js 22.19 ขึ้นไป เปิด [Start-Game.cmd](Start-Game.cmd) หรือรันชุดคำสั่งด้านล่าง ติดตั้งแพ็กเกจครั้งแรกหรือเมื่อ package-lock.json เปลี่ยน

```powershell
npm.cmd ci
npm.cmd run dev
```

เล่นกับเพื่อนใน Wi-Fi เดียวกันด้วย [Start-LAN.cmd](Start-LAN.cmd) หรือทดสอบตัวบิลด์ด้วย `npm.cmd run build` แล้ว `npm.cmd start` อย่าเปิดสองเซิร์ฟเวอร์บนพอร์ตเดียวกัน ถ้าเพิ่งแก้ Backend ให้หยุด dev แล้วเปิดใหม่เพื่อซิงก์กฎทั้งสองฝั่ง

## เริ่มจากไฟล์ไหน

| งาน | ไฟล์หลัก |
|---|---|
| ข้อกำหนดเกมและจุดที่ยังต้องทดสอบ | [GDD](docs/BOARD-DESIGN.th.md) · [คำศัพท์](CONTEXT.md) |
| เล่นห้องจริง บอต และการเชื่อมต่อใหม่ | [วิธีเล่น](docs/START.th.md) · [server/rooms.js](server/rooms.js) |
| กฎร่วมกับทีม Backend | [Backend/src/engine](Backend/src/engine) · [ตัวแปลง](src/game/engine.js) |
| โหมด การ์ด เส้นทางทีละช่วง ข้อเสนอ | [voyage.js](src/game/voyage.js) · [systems.js](src/game/systems.js) |
| หน้าเกมและฉาก | [main.js](src/main.js) · [screens.js](src/screens.js) · [scene](src/scene) |
| งานแมป | [วิธีส่ง Blender](docs/BLENDER.th.md) · [แม่แบบ 18 เมือง](art/city-markers.glb) |
| เสียง | [คู่มือ 64 ไฟล์](docs/ELEVENLABS-PRODUCTION.th.md) |
| ส่งรุ่นทดสอบ | [ขั้นตอน Production](docs/PRODUCTION.th.md) · [ภาพการทดสอบ](docs/previews) |

## จุดเชื่อมระบบ

- เว็บส่งคำสั่งไปที่ `/api/room` ของ Node ฝั่งเซิร์ฟเวอร์ยืนยันที่นั่งและ revision ก่อนประมวลผล โหมด Solo เรียกกฎชุดเดียวกันในเครื่อง
- `npm run backend:sync` รวมเฉพาะโมดูล TypeScript ที่เลือกใน [backend-entry.ts](tools/backend-entry.ts) จาก Backend ลง `src/game/backend.generated.mjs` สคริปต์ dev, build และ test ทำให้เอง ห้ามแก้ไฟล์ที่สร้างอัตโนมัติ
- Backend กำหนดเมือง เส้นทาง ชาติ ราคา กฎผลิตและการตรวจสิทธิ์ รวมถึงการประมวลผลสร้างท่า อัปเกรด ส่งสินค้า ยึดเมือง ธนาคารและแลกสินค้าปกติ รูปแบบภูมิภาคใน Blender ใช้ gold_coast กับ spice_islands ตัวแปลงจับคู่กับ goldcoast และ spiceislands ให้เอง
- ใช้กฎ GDD ในส่วนที่ต่างจากเดโม Backend เช่น ผลผลิตท่า 1 และอาณานิคม 2 หน่วย บวกโบนัสชาติหนึ่งหน่วย เมืองหลวงไม่มีเลขผลิต Gold Coast เป็นเลข 12 ทอย 7 หรือ 12 จั่วการ์ด ใบสั่งให้ 2 VP เวลา Classic 180 วินาที เส้นทางจ่ายทีละช่วงได้
- ห้องออนไลน์จบเกมแล้วกด Save match record เพื่อเก็บ JSON จาก [server/finish.js](server/finish.js) มีผลคะแนน ลำดับที่นั่งของสัญญาและ Chronicle พร้อม SHA-256 ข้อมูลนี้ยังไม่ได้ส่งขึ้นเชน และไม่มีลายเซ็นรับรอง การเชื่อมกระเป๋ากับ relayer แยกไว้จนกว่าจะเปิดส่วนเชน
- Backend เป็น Git repository ของทีม เก็บประวัติไว้ทั้งหมด ชุด React, PartyKit, สัญญาและเทสต์เดิมอยู่ในนั้นสำหรับทีมต้นทาง เว็บหลักไม่ต้องเปิด React หรือ PartyKit แยก ระบบห้องหลักยังอยู่ในหน่วยความจำ เซิร์ฟเวอร์รีสตาร์ตแล้วห้องหาย

## โฟลเดอร์ที่ต้องรักษา

เก็บ src, server, Backend, tools, tests, public, art และ docs เมื่อส่งต่อซอร์ส โปรเจกต์รากยังไม่มี Git ของตัวเอง ระวังการสำรองเฉพาะโฟลเดอร์ Backend จะขาดหน้าเกมและกฎส่วนขยาย

- art/MODEL เก็บต้นฉบับ รวมชุด Hex Map ที่ยังใช้จัดวางฉากชั่วคราว ชุดนี้มี package-lock.local.json เก็บเวอร์ชันที่ต่างจากต้นฉบับ ไม่ต้องติดตั้งแพ็กเกจย่อยในการเล่นเกม
- public เก็บโมเดลที่เว็บใช้จริงและใบอนุญาตบางชุด อย่าลบทิ้งแม้ชื่อไฟล์ซ้ำกับต้นฉบับใน art
- node_modules, dist และ release เป็นของที่ติดตั้งหรือสร้างใหม่ได้ ZIP สำหรับโฮสต์อยู่ใน release และไม่ใช่ซอร์สครบชุด

## ตรวจงานก่อนส่งต่อ

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:ui
python tools/release.py
```

ชุดแรกทดสอบกฎและการเชื่อม API ชุด UI ใช้ Chrome สองหน้าต่างจำลองเสียงไมค์และเขียนภาพใน docs/previews สคริปต์ Python ตรวจ ZIP ในโฟลเดอร์ชั่วคราวด้วยเซิร์ฟเวอร์ใหม่ ไม่ต้องใส่ข้อมูลกระเป๋าหรือกุญแจใด ๆ
