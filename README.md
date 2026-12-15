# Empires of the New World

ทำงานจาก **ราก Bit Kub Game** ทั้งหน้าเกมและห้องออนไลน์ใช้คำสั่งเดียวกัน ใช้ Node.js 22.19 ขึ้นไป เปิด [Start-Game.cmd](Start-Game.cmd) หรือรันชุดคำสั่งด้านล่าง ติดตั้งแพ็กเกจครั้งแรกหรือเมื่อ package-lock.json เปลี่ยน

```powershell
npm.cmd ci
npm.cmd run dev
```

เล่นกับเพื่อนใน Wi-Fi เดียวกันด้วย [Start-LAN.cmd](Start-LAN.cmd) หรือทดสอบตัวบิลด์ด้วย `npm.cmd run build` แล้ว `npm.cmd start` อย่าเปิดสองเซิร์ฟเวอร์บนพอร์ตเดียวกัน ถ้าเพิ่งแก้ Backend ให้หยุด dev แล้วเปิดใหม่เพื่อซิงก์กฎทั้งสองฝั่ง

## เปิดให้เพื่อนเล่นผ่านอินเทอร์เน็ต

ตั้งเว็บโฮสต์เป็นแอป Node.js ใช้ `npm ci` และ `npm run build` ในขั้นบิลด์ แล้วรัน `npm start` โฮสต์ต้องส่งทั้งหน้าเว็บและ `/api/room` ไปยัง process เดียวกันผ่านโดเมนเดียว เปิด HTTPS เพื่อให้หน้าเกมขอสิทธิ์ไมค์ได้

ให้ผู้เล่นเลือก Play online แล้วสร้างห้อง ส่งลิงก์เชิญหรือรหัสห้อง และกด Ready แชตข้อความใช้ได้ตั้งแต่ล็อบบี้ ไมค์ใช้หลังเริ่มเกม โหมด Solo เล่นกับบอต เกมเวอร์ชันนี้เก็บห้องไว้ในหน่วยความจำของเซิร์ฟเวอร์ ใช้หนึ่ง instance สำหรับ playtest และหลีกเลี่ยงการรีสตาร์ตระหว่างแมตช์

## แผนที่บนเว็บ

Solo และห้องออนไลน์ใหม่เริ่มที่ World · spread out มี 18 เมือง 26 เส้นทาง โปรตุเกสเริ่มบราซิล อังกฤษเริ่มลอนดอน สเปนเริ่มเม็กซิโก เนเธอร์แลนด์เริ่มชวา ท่าเริ่มต้นผลิตได้ 1 หน่วย เลขแต่ละค่าซ้ำได้ 2 เมือง เลือก European capitals ใน Starting ports เพื่อเล่นกระดานเดิม บทสอนใช้แผนที่โลกเดียวกับเกมจริง (โปรตุเกสเริ่มที่บราซิล ส่งของไปแคริบเบียน)

ลากเพื่อหมุน ใช้ล้อเมาส์หรือปุ่ม + และ − เพื่อซูม เมื่อซูมแล้วลากเพื่อเลื่อน กด Shift ค้างแล้วลากเพื่อหมุน กดเมืองเพื่อดูต้นทุนและสร้างเส้นทาง

- แก้ภูมิประเทศใน [Spread.blend](art/World/Spread.blend) แล้วบันทึกก่อนรัน `blender -b --disable-autoexec art/World/Spread.blend --python-exit-code 1 -P tools/export-spread.py` จากรากโปรเจกต์ จากนั้นรัน `npm run build`
- ตำแหน่งเมืองและช่องหลบพื้นดินของเรืออิง [layout.json](art/World/layout.json) ถ้าย้ายชายฝั่งหรือเมืองให้แก้ข้อมูลส่วนนี้ด้วย กฎท่าและเส้นทางอิง [frontier.json](art/World/frontier.json) เว็บปรับเลขผลิตใน [engine.js](src/game/engine.js)
- โมเดล [PortKit](art/PortKit/glb) ใช้สี OwnerTint ตามผู้เล่น ดูการประกอบใน [spread.js](src/scene/spread.js)
- ทดสอบด้วย `npm test` และ `npm run test:engine` หลังบิลด์ใช้ `$env:SKIP_SNAPSHOTS='1'; npm run test:ui` ใน PowerShell เพื่อทดสอบ Chrome โดยเก็บภาพเดิมไว้

## เริ่มจากไฟล์ไหน

| งาน | ไฟล์หลัก |
|---|---|
| ข้อกำหนดเกมและจุดที่ยังต้องทดสอบ | [GDD](docs/BOARD-DESIGN.th.md) · [คำศัพท์](CONTEXT.md) |
| เล่นห้องจริง บอต และการเชื่อมต่อใหม่ | [วิธีเล่น](docs/START.th.md) · [server/rooms.js](server/rooms.js) |
| กฎร่วมกับทีม Backend | [src/engine](src/engine) · [ตัวแปลง](src/game/engine.js) |
| โหมด การ์ด เส้นทางทีละช่วง ข้อเสนอ | [voyage.js](src/game/voyage.js) · [systems.js](src/game/systems.js) |
| หน้าเกมและฉาก | [main.js](src/main.js) · [screens.js](src/screens.js) · [scene](src/scene) |
| งานแมป | [วิธีส่ง Blender](docs/BLENDER.th.md) · [แม่แบบ 18 เมือง](art/city-markers.glb) |
| เสียง | [คู่มือ 64 ไฟล์](docs/ELEVENLABS-PRODUCTION.th.md) |
| ส่งรุ่นทดสอบ | [ขั้นตอน Production](docs/PRODUCTION.th.md) · [ภาพการทดสอบ](docs/previews) |

## จุดเชื่อมระบบ

- เว็บส่งคำสั่งไปที่ `/api/room` ของ Node ฝั่งเซิร์ฟเวอร์ยืนยันที่นั่งและ revision ก่อนประมวลผล โหมด Solo เรียกกฎชุดเดียวกันในเครื่อง
- `npm run backend:sync` รวมเฉพาะโมดูล TypeScript ที่เลือกใน [backend-entry.ts](tools/backend-entry.ts) จาก src/engine และ src/chain ลง `src/game/backend.generated.mjs` สคริปต์ dev, build และ test ทำให้เอง ห้ามแก้ไฟล์ที่สร้างอัตโนมัติ
- Backend กำหนดเมือง เส้นทาง ชาติ ราคา กฎผลิตและการตรวจสิทธิ์ รวมถึงการประมวลผลสร้างท่า อัปเกรด ส่งสินค้า ยึดเมือง ธนาคารและแลกสินค้าปกติ รูปแบบภูมิภาคใน Blender ใช้ gold_coast กับ spice_islands ตัวแปลงจับคู่กับ goldcoast และ spiceislands ให้เอง
- ใช้กฎ GDD ในส่วนที่ต่างจากเดโม Backend เช่น ผลผลิตท่า 1 และอาณานิคม 2 หน่วย บวกโบนัสชาติหนึ่งหน่วย เมืองหลวงโหมดยุโรปไม่มีเลขผลิต Gold Coast เป็นเลข 12 ทอย 7 หรือ 12 จั่วการ์ด ใบสั่งให้ 2 VP เวลา Classic 180 วินาที เส้นทางจ่ายทีละช่วงได้
- ห้องออนไลน์จบเกมแล้วกด Save match record เพื่อเก็บ JSON จาก [server/finish.js](server/finish.js) มีผลคะแนน ลำดับที่นั่งของสัญญาและ Chronicle พร้อม SHA-256 ข้อมูลนี้ยังไม่ได้ส่งขึ้นเชน และไม่มีลายเซ็นรับรอง การเชื่อมกระเป๋ากับ relayer แยกไว้จนกว่าจะเปิดส่วนเชน
- GitHub เก็บซอร์สกฎที่เกมใช้ใน [src/engine](src/engine) และเซิร์ฟเวอร์ห้องใน [server](server) โคลน repo นี้แล้วติดตั้งและรันจากรากโปรเจกต์ได้ทันที โฟลเดอร์ `Backend/` เป็น checkout ต้นทางสำหรับอ้างอิงในเครื่อง ระบบห้องหลักเก็บสถานะในหน่วยความจำ เมื่อรีสตาร์ตเซิร์ฟเวอร์ ห้องจะหาย

## โฟลเดอร์ที่ต้องรักษา

เก็บ src, server, tools, tests, public, art และ docs เมื่อส่งต่อซอร์ส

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

## Engine diagnostics

Run `npm run dev:engine` and open `/diagnostics.html` for the React test client. Run `npm run test:engine` to check the shared engine, client, and PartyKit modules.
