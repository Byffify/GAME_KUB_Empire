# Empires · Game/Chain handoff v1

Mainnet freeze ต้องให้ทีม Chain ตรวจตารางกับ deployment config ก่อน เวอร์ชันนี้ใช้ตารางข้างล่างใน payload ของเกมแล้ว เมื่อยืนยันให้ถือว่าค่าที่ออกไปแล้วเปลี่ยนไม่ได้

## ตาราง ID และลำดับที่นั่ง

| ID | ชาติ | สินค้าเอกลักษณ์ | สกิน |
| --- | --- | --- | --- |
| 0 | Spain | Doubloon (0) | 1, 2, 3 |
| 1 | England | Navy Rum (1) | 11, 12, 13 |
| 2 | Portugal | Pastel de Nata (2) | 21, 22, 23 |
| 3 | Netherlands | VOC Chest (3) | 31, 32, 33 |

ลำดับบน HUD คือ Portugal / England / Spain / Netherlands แปลงเป็น Chain ด้วย [chain-data.js](../src/game/chain-data.js) ทุกตำแหน่งใน events, dice, VP, winner, finished และ uniqueHolder ใช้ลำดับ Chain เดียวกัน สกินในแต่ละชุดเรียง Harbor Brass / Ocean Blue / Admiral Crimson ชื่อและภาพเป็นตัวอย่างหน้าร้าน

| เมือง | ID | เมือง | ID |
| --- | ---: | --- | ---: |
| London | 0 | Virginia | 9 |
| Amsterdam | 1 | Newfoundland | 10 |
| Lisbon | 2 | Gold Coast | 11 |
| Seville | 3 | Cape | 12 |
| Caribbean | 4 | Malabar | 13 |
| Mexico | 5 | Spice Islands | 14 |
| Peru | 6 | Ceylon | 15 |
| Potosi | 7 | Java | 16 |
| Brazil | 8 | Canton | 17 |

## จุดที่เกิดข้อมูลฝั่งเกม

| เหตุการณ์ | จุดบันทึก | ข้อมูล |
| --- | --- | --- |
| เริ่มแมตช์ออนไลน์ | [rooms.js](../server/rooms.js) สาขา start เรียก startAudit | matchId, จำนวนคนจริง, ตำแหน่งกระเป๋า 4 ช่อง, seedHash |
| Delivery | [engine.js](../src/game/engine.js) applyCore เมื่อส่งสำเร็จ | player, a = cityId, b = VP ของการส่ง, round |
| UniqueBuilt | [systems.js](../src/game/systems.js) ability เมื่อคราฟต์สินค้าเอกลักษณ์สำเร็จครั้งแรก | player, a = uniqueId, round |
| CityCaptured | [engine.js](../src/game/engine.js) applyCore เมื่อโจมตีแล้วเจ้าของเปลี่ยน | player, a = cityId, b = เจ้าของเดิม, round |
| จบแมตช์ | [finish.js](../server/finish.js) receipt และ [chain-match.js](../server/chain-match.js) auditReceipt | VP, winner, จำนวนรอบจริง, finished, uniqueHolder, chronicleHash |

เมื่อออกด้วย Leave ให้บันทึก left คนหลุดชั่วคราวยังมีสิทธิ์ถ้ากลับมาก่อนโดนบอตเล่นแทนและอยู่ตอนจบ เมื่อบอตรับเทิร์นให้บันทึก replaced ที่นั่งบอตและคนที่ออกหรือถูกแทนจะส่ง finished เป็น false คนไม่มี wallet ที่เล่นจนจบยังเป็น finished ได้ แต่ contract เป็นผู้ตัดสินรางวัลจาก wallet และจำนวนผู้เล่นจริง

สินค้าเอกลักษณ์สี่ชนิดคราฟต์และเทรดในเกมได้ ฝั่ง Chain รับ first craft และ holder ตอนจบ คนที่คราฟต์ได้ 1 VP ตามกฎเกม Utility relics ยังเป็นอีกหมวดหนึ่ง ระบบส่วยผูกขาดและการขายสินค้าเอกลักษณ์ให้ Bank เป็นกติกาเกมอีกส่วนที่ยังไม่ได้เปิด

## ลูกเต๋าและแพ็กเกจทดสอบ

แมตช์ออนไลน์ใช้ seed เดียวต่อแมตช์และแยก rollNo ต่อที่นั่งเริ่มจาก 0 ทั้งเต๋าในเทิร์นและเต๋าโจมตี/ป้องกันถูกบันทึกทีละลูก สถานะระหว่างเกมเปิดเฉพาะ commitment เปิด seed และ roll log ใน receipt หลังจบเท่านั้น โหมด Solo เป็นโหมดฝึก

สูตรทดสอบ local-hmac-sha256-v1 ใช้ SHA-256 commitment บน seed 32 bytes และ HMAC-SHA256 ด้วย seed กับข้อความ UTF-8 รูป playerIdx:rollNo อ่าน 4 ไบต์แรกแบบ big-endian แล้วคำนวณ modulo 6 บวก 1 เป็นสูตรทดสอบของเกม ต้องเทียบกับตัวจริงก่อนเปิดการยืนยันบน KUB

[ตัวอย่าง JSON](examples/empires-match.v1.json) เป็น fixture จากกฎเกมจริงบนสถานการณ์ที่จัดไว้สำหรับทดสอบ มีเริ่มแมตช์ ส่งใบสั่ง คราฟต์ ยึดเมือง และจบแมตช์ ไม่มีธุรกรรมจริง ใช้ทดสอบ mapping และการแสดงผลได้ทันที

## เชื่อม SDK เมื่อทีม Chain ส่งแพ็กเกจ

- ขอ empires-chain ที่มี ABI, relayer, auth, client, rollDie และ test vectors ของ seedHash, playerIdx และ rollNo รวมถึงตาราง ID ของ Testnet เพื่อเทียบก่อน freeze
- ต่อ dice source ใน startAudit ด้วย seedHash และ roll ที่นำมาจาก SDK แล้วเทียบ test vectors ทั้งสองฝั่ง เก็บ seed เฉพาะ server และเปิดหลังจบ
- รับ challenge/verify ก่อนเริ่ม โดยผูกกับ token ของที่นั่งจากเซิร์ฟเวอร์ ใช้ verified address เท่านั้น ตั้ง null สำหรับที่นั่งฟรีหรือบอต และล็อก snapshot ตอนเริ่ม
- ส่ง start/event/end เข้าคิวตามลำดับ ใช้ matchId และลำดับเหตุการณ์สำหรับ retry แบบไม่ทำซ้ำ ฝั่งเกมไม่ await ธุรกรรม และใช้ผลยืนยันจริงจาก relayer อัปเดตสถานะ
- ใน Lobby มีจุดเข้าร้านสกินและ Leaderboard หน้าร้านใช้ข้อมูล skinId และมีที่สำหรับ Connect Wallet ขั้นตอนซื้อและ leaderboard ยังปิดไว้ ส่วนหน้าจบมี Audit, ดาวน์โหลด JSON, สถานะบันทึก และช่องลิงก์ KUB Scan เมื่อมี confirmed tx hash
- RELAYER_KEY อยู่ใน secret ฝั่ง server การจ่าย CROWN, เพดานรายวัน และข้อห้ามซื้อตัวเดิมให้ contract ตัดสิน ก่อนเปิดซื้อจริงต้องแสดงราคา สกุลเงิน และเงื่อนไขไม่คืนเงิน
