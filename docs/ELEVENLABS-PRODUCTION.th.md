# Empires of the New World • คู่มือผลิตเสียง ElevenLabs

แผนส่งงาน 64 ไฟล์ • อังกฤษ • 14 ธันวาคม 2026 • [กติกาและภาพเกม](BOARD-DESIGN.th.md)

| งาน | จำนวน | เก็บไฟล์ส่งเกม | ลำดับในเอกสาร |
|---|---:|---|---|
| ผู้บรรยาย 1 เสียง | 15 | `src/audio/voices/` | 01–15 |
| กัปตัน 4 เสียง คนละ 6 บท | 24 | `src/audio/voices/` | 16–39 |
| เอฟเฟกต์สั้นและทำนองจบเกม | 20 | `src/audio/sfx/` | 40–59 |
| เสียงบรรยากาศวน | 5 | `src/audio/ambient/` | 60–64 |

**เริ่มที่ 19 ไฟล์** ทำผู้บรรยาย 01–15 และเสียงยืนยันเลือกชาติ 16, 22, 28, 34 ก่อน แล้วจึงทำอีก 45 ไฟล์ ชุดนี้รวมเฉพาะบทพูด เสียงเหตุการณ์และฉาก ไม่รวมเพลงพื้นหลังยาว ไมค์ผู้เล่น หรือเสียงเล่า Chronicle แบบเปลี่ยนตามแต่ละเกม

## วิธีทำให้จบโดยประหยัดเครดิต

1. ทดลองฟัง 5 คาแรกเตอร์จากบท 01, 16, 22, 28, 34 ก่อน ตรวจว่าแยกคนได้โดยไม่เห็นภาพ ใช้เทกที่ผ่านเป็นไฟล์ส่งจริงได้เลย
2. ถ้ามีเสียงที่ชอบในคลัง ให้เลือกเสียงที่ใช้กับโครงการได้แล้วทดสอบบทจริงได้ทันที ถ้าสร้างเสียงใหม่ ให้คัดลอกคำบรรยายภาษาอังกฤษใต้หัวข้อ Voice Design ไปช่องออกแบบเสียง ใช้ข้อความทดลองสำหรับฟังบุคลิกเท่านั้น ไม่มีไฟล์ส่งเพิ่ม
3. เข้า [Text to Speech](https://elevenlabs.io/app/speech-synthesis/text-to-speech) ใช้เสียงที่เลือก คัดลอกเฉพาะบรรทัดในกล่อง Text ของแต่ละไฟล์ **ไม่วางชื่อไฟล์ คำกำกับภาษาไทย หรือคำอธิบาย Voice Design ในช่องบทพูด** เจนแยกหนึ่งไฟล์ต่อหนึ่งบท
4. ตั้งต้นที่ความเร็วปกติ 1.0 ถ้ามีตัวปรับ Stability ให้ลองประมาณ 50% และ Similarity 75% ก่อน ปล่อย Style ที่ค่าเริ่มต้น ค่านี้เป็นข้อเสนอสำหรับทดลอง ปรับเฉพาะตัวเลือกที่โมเดลนั้นมี ถ้าบทสั้นฟังแข็งให้เลือกเทกใหม่ก่อนเร่งความเร็ว
5. เก็บ Voice ID ชื่อโมเดล ค่าที่ใช้ วันที่และเลขเทกของแต่ละคนให้ครบ อย่าเปลี่ยนเสียงกลางชุด บททุกชาติใช้ภาษาอังกฤษชัดเจน ไม่มีเสียงทะเล ดนตรี หรือเสียงห้องติดมากับเสียงพากย์
6. ข้อ 40–64 ใช้ [Sound Effects](https://elevenlabs.io/docs/eleven-creative/playground/sound-effects) คัดลอกทั้งกล่อง Prompt เวลาเป็นเป้าหมายของไฟล์หลังตัด หากสั้นเกินกว่าที่ตั้งในเครื่องมือได้ ให้สร้างยาวขึ้นแล้วตัดเอาเสียงหนึ่งครั้ง ข้อ 60–64 ให้เลือก Loop ถ้ามี
7. ฟังเสียงด้วยหูฟังและลำโพงมือถือก่อนรับงาน หากปรับแต่ง ให้เก็บต้นฉบับคุณภาพสูงแยกจากโฟลเดอร์ส่งเกม แปลงจากต้นฉบับครั้งเดียว อย่าแปลง MP3 ซ้ำหลายรอบ ตรวจสิทธิ์ของเสียงและแผนที่ใช้ก่อนเผยแพร่เชิงพาณิชย์

คู่มืออ้างอิง [การสร้างเสียงพูด](https://elevenlabs.io/docs/eleven-creative/playground/text-to-speech) · [การสร้างเอฟเฟกต์](https://elevenlabs.io/docs/eleven-creative/playground/sound-effects)

### บันทึกค่าที่ผ่านการเลือก

| ตัวละคร | Voice ID / ชื่อเสียง | โมเดล | Speed / Stability / Similarity | เทกตัวอย่างที่ผ่าน |
|---|---|---|---|---|
| Narrator | | | | |
| Portugal | | | | |
| England | | | | |
| Spain | | | | |
| Netherlands | | | | |

## การส่งไฟล์และการตรวจเสียง

- ใช้ชื่อไฟล์ตัวเล็กตรงตามหัวข้อ ไม่เติมเลขลำดับในชื่อ ไม่มีช่องว่างหรือ .mp3 ซ้ำ เก็บไฟล์ทดลองนอกโฟลเดอร์เกม แนะนำ MP3 44.1 หรือ 48 kHz คุณภาพสูงจากต้นฉบับ พากย์อยู่กลางภาพ บรรยากาศใช้สเตอริโอ
- เสียงพากย์ตัดหัวเงียบให้เหลือประมาณ 30–60 ms ท้ายประมาณ 100–180 ms อย่าตัดพยัญชนะท้าย คุมเสียงให้ใกล้เคียงกันที่ระดับฟังเดียวกัน เผื่อยอดสัญญาณไว้ เช่น ไม่เกิน −1 dBTP เมื่อมีมิเตอร์วัด ไม่ต้องเร่งทุกไฟล์ให้ดังเท่ากัน
- เอฟเฟกต์กดปุ่มเริ่มทันที ตัดเสียงนับเข้าและช่องว่าง หัวท้ายต้องไม่เกิดคลิก บรรยากาศวนให้เก็บ WAV ต้นฉบับด้วย หาก MP3 วนแล้วมีช่องว่างให้ส่ง WAV เพิ่มไว้ทำเวอร์ชันวนในเกม
- ระบบปัจจุบันอ่าน MP3 จาก [voices](../src/audio/voices/) ตามชื่อเหตุการณ์ใน [player.js](../src/audio/player.js) เท่านั้น ใช้ 01 ทดสอบผ่าน Settings → Test narrator หลังเปิดเกมใหม่ ถ้าใช้หน้า build เก่า ต้องสร้าง build ใหม่ ยังต้องต่อเหตุการณ์ใหม่ แยกมิกเซอร์และตัวโหลด sfx กับ ambient ในขั้นพัฒนา
- สำคัญมาก เสียงพูดกับเอฟเฟกต์ชื่อ storm, treasure และ discovery ซ้ำกันโดยตั้งใจ ต้องอยู่คนละโฟลเดอร์ อย่าวางไฟล์ทั้ง 64 รวมกัน การทำเสียงล่วงหน้าไม่ต้องส่ง API key มาพร้อมไฟล์

## ผู้บรรยาย • 01–15

**Voice Design**

```text
Warm male storyteller in his late forties, rich mid-low register with a slight natural grain. A friendly seafaring captain with a playful smile and crisp, easy-to-follow English. Clear consonants, conversational projection, gentle theatrical timing. Clean dry close studio recording, no music, reverb or background sounds. Avoid exaggerated pirate growls.
```

**ข้อความทดลองสำหรับเลือกเสียง** — Welcome aboard, Captain! The wind is steady, the harbor is waking up, and our next adventure is just beyond the horizon.

### 01 · `test.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/test.mp3`
- **เวลาเป้าหมาย** 1.3–1.9 วินาที
- **จังหวะใช้** Settings → Test narrator และเมื่อเปิดเสียงตามระบบเดิม
- **กำกับและตรวจรับ** ยิ้ม เน้น aboard เว้นก่อน Captain เล็กน้อย ตรวจคำท้ายบนมือถือ

Text

```text
Welcome aboard, Captain!
```

### 02 · `intro.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/intro.mp3`
- **เวลาเป้าหมาย** 1.3–2.0 วินาที
- **จังหวะใช้** โลโก้เข้าที่หลังเริ่มโต้ตอบครั้งแรก
- **กำกับและตรวจรับ** เริ่มนุ่ม เน้น New World จบแบบชวนออกเรือ ข้ามถ้าเข้าห้องแล้ว

Text

```text
The New World awaits!
```

### 03 · `start.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/start.mp3`
- **เวลาเป้าหมาย** 2.2–3.1 วินาที
- **จังหวะใช้** เปิดกระดานครั้งแรกเมื่อทุกคนโหลดพร้อม
- **กำกับและตรวจรับ** ออกคำสั่งร่าเริง เว้น 0.2 วินาทีแล้วอบอุ่นขึ้น งด turn ตาแรกและไม่เล่นซ้ำหลังเชื่อมใหม่

Text

```text
Raise the sails! Your adventure begins!
```

### 04 · `turn.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/turn.mp3`
- **เวลาเป้าหมาย** 1.4–2.1 วินาที
- **จังหวะใช้** เมื่อถึงตาเจ้าของเครื่องหลังรอนาน
- **กำกับและตรวจรับ** เน้น yours แบบส่งไม้ต่อ เสนอใช้เมื่อรอเกิน 60 วินาทีและเพื่อนไม่พูด

Text

```text
The helm is yours, Captain!
```

### 05 · `port.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/port.mp3`
- **เวลาเป้าหมาย** 1.5–2.1 วินาที
- **จังหวะใช้** เจ้าของท่าเห็นธงขึ้นหลังสร้างสำเร็จ
- **กำกับและตรวจรับ** ภูมิใจ เน้น port กับ flag รอตอกไม้ครั้งสุดท้าย งดตอนพรีวิว

Text

```text
A new port flies our flag!
```

### 06 · `colony.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/colony.mp3`
- **เวลาเป้าหมาย** 1.4–2.0 วินาที
- **จังหวะใช้** อัปเกรดอาณานิคม บ้านหลังสุดท้ายวางลง
- **กำกับและตรวจรับ** ยิ้ม เน้นพยางค์แรกของ settlement และ prospers เบากว่าชนะเกม

Text

```text
Our settlement prospers!
```

### 07 · `route.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/route.mp3`
- **เวลาเป้าหมาย** 0.8–1.3 วินาที
- **จังหวะใช้** ทางเชื่อมครบทุกช่วง
- **กำกับและตรวจรับ** มั่นใจ ออกเสียง Route แบบ root ไม่ใช้ตอนสร้างบางช่วง สร้างติดกันพูดครั้งเดียว

Text

```text
Route secured!
```

### 08 · `deliver.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/deliver.mp3`
- **เวลาเป้าหมาย** 2.3–3.2 วินาที
- **จังหวะใช้** ผู้ส่งปิดใบสั่ง ได้ 2 VP จริง
- **กำกับและตรวจรับ** เน้น delivered พักสั้น เน้น Two ถ้ารางวัลเปลี่ยนหรือตัดเข้าจบเกมให้งดบท

Text

```text
Cargo delivered! Two points for the fleet.
```

### 09 · `discovery.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/discovery.mp3`
- **เวลาเป้าหมาย** 1.5–2.2 วินาที
- **จังหวะใช้** ขึ้นป้าย Discovery ที่เมืองใหม่
- **กำกับและตรวจรับ** ประหลาดใจเล็กน้อย เปิดเสียงคำท้าย ใช้แทน port เมื่อเกิดพร้อมกัน

Text

```text
A remarkable discovery!
```

### 10 · `event.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/event.mp3`
- **เวลาเป้าหมาย** 1.0–1.6 วินาที
- **จังหวะใช้** เหตุการณ์ส่วนกลางที่ไม่มีบทเฉพาะ
- **กำกับและตรวจรับ** ลึกลับขี้เล่น ลงเสียง fate ไม่ประกาศไพ่ลับเมื่อทอย 7 หรือ 12

Text

```text
A turn of fate!
```

### 11 · `storm.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/storm.mp3`
- **เวลาเป้าหมาย** 1.2–1.9 วินาที
- **จังหวะใช้** ใช้ Storm สำเร็จ เมฆเริ่มรวมตัว
- **กำกับและตรวจรับ** กดเสียงต่ำเตือน ไม่ตะโกน ให้ฟ้าร้องหลัง brewing งด event

Text

```text
A storm is brewing!
```

### 12 · `treasure.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/treasure.mp3`
- **เวลาเป้าหมาย** 1.0–1.6 วินาที
- **จังหวะใช้** เปิดหีบสำเร็จ ฝาเริ่มยก
- **กำกับและตรวจรับ** ตื่นเต้น คำแรกนุ่มแล้วเปิดเสียง awaits ไม่บอกชื่อไพ่ ลดเสียงประกายช่วงพูด

Text

```text
Treasure awaits!
```

### 13 · `final-round.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/final-round.mp3`
- **เวลาเป้าหมาย** 1.5–2.3 วินาที
- **จังหวะใช้** ขึ้นป้ายรอบสุดท้ายจริงของโหมด ครั้งเดียว
- **กำกับและตรวจรับ** สง่า เน้น final เว้นก่อน begins งด turn ที่ชนกัน

Text

```text
The final voyage begins!
```

### 14 · `win.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/win.mp3`
- **เวลาเป้าหมาย** 1.6–2.4 วินาที
- **จังหวะใช้** หน้าผลผู้ชนะ หลังเสียงเปิดรางวัล
- **กำกับและตรวจรับ** อบอุ่น ภูมิใจ ยืด yours เล็กน้อย เลือกสลับกับบทกัปตัน

Text

```text
The seas are yours, Captain!
```

### 15 · `lose.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/lose.mp3`
- **เวลาเป้าหมาย** 1.9–2.7 วินาที
- **จังหวะใช้** หน้าผลผู้เล่นที่ไม่ได้อันดับหนึ่ง
- **กำกับและตรวจรับ** ปลอบใจแบบเพื่อนร่วมเรือ เน้น next tide ห้ามเยาะเย้ยหรือถอนหายใจยาว

Text

```text
We'll catch the next tide, Captain.
```

## Portugal • นักสำรวจขี้สงสัย • 16–21

**Voice Design**

```text
Young adult woman, warm bright mid-high register, clear English with a light Atlantic lilt. Curious explorer, quick consonants and smiling energy. Consistent microphone distance, clean dry studio dialogue, natural volume, no music, effects or room echo. Keep the accent subtle and avoid caricature.
```

**ข้อความทดลองสำหรับเลือกเสียง** — There is an island just beyond that blue ridge. Bring the chart, and let us find a way across together.

### 16 · `portugal-select.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/portugal-select.mp3`
- **เวลาเป้าหมาย** 1.1–1.6 วินาที
- **จังหวะใช้** ยืนยันเลือกชาติครั้งแรก ไม่เล่นตอนชี้หรือเลื่อนดู
- **กำกับและตรวจรับ** ไล่เสียงสูงที่ horizon เหมือนเห็นแผ่นดิน

Text

```text
Beyond the horizon!
```

### 17 · `portugal-ready.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/portugal-ready.mp3`
- **เวลาเป้าหมาย** 0.8–1.2 วินาที
- **จังหวะใช้** เปลี่ยนเป็น Ready สำเร็จ งดตอนยกเลิกและป้องกันกดสลับรัว
- **กำกับและตรวจรับ** ฉับไว เน้น sail ไม่ตะโกน

Text

```text
Let's set sail!
```

### 18 · `portugal-trade.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/portugal-trade.mp3`
- **เวลาเป้าหมาย** 1.1–1.6 วินาที
- **จังหวะใช้** เปิดเจรจาครั้งแรกกับคู่ค้า ใช้เฉพาะสองฝ่ายเมื่อไม่มีคนพูด งดตอนแก้ราคา
- **กำกับและตรวจรับ** ยกเสียงที่ deal แบบถามจริง

Text

```text
Care to make a deal?
```

### 19 · `portugal-accept.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/portugal-accept.mp3`
- **เวลาเป้าหมาย** 0.9–1.4 วินาที
- **จังหวะใช้** คู่ค้าคนนี้กดรับและเซิร์ฟเวอร์ยืนยันแลกสำเร็จแล้ว
- **กำกับและตรวจรับ** ยิ้มกว้าง เน้น fine

Text

```text
A fine bargain!
```

### 20 · `portugal-decline.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/portugal-decline.mp3`
- **เวลาเป้าหมาย** 1.0–1.5 วินาที
- **จังหวะใช้** คู่ค้าคนนี้กดปฏิเสธโดยตรง งดเมื่อหมดเวลาหรือยื่นราคากลับ
- **กำกับและตรวจรับ** เป็นมิตร เปิดทางให้ต่อรองใหม่

Text

```text
Maybe next time!
```

### 21 · `portugal-victory.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/portugal-victory.mp3`
- **เวลาเป้าหมาย** 1.4–2.0 วินาที
- **จังหวะใช้** กัปตันของผู้ชนะขึ้นแท่น เลือกใช้แทนบท win ของผู้บรรยาย
- **กำกับและตรวจรับ** ภูมิใจ นุ่มที่ remember

Text

```text
A voyage to remember!
```

## England • กัปตันสุขุม • 22–27

**Voice Design**

```text
Mature man, clear British English, smooth lower baritone, measured and courteous naval officer with understated dry wit. Precise articulation, restrained warmth. Consistent microphone distance, clean dry studio dialogue, natural volume, no music, effects or room echo. Keep the accent subtle and avoid caricature.
```

**ข้อความทดลองสำหรับเลือกเสียง** — The crew is ready, the weather is fair, and our charts are in order. I believe we have time for one more delivery.

### 22 · `england-select.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/england-select.mp3`
- **เวลาเป้าหมาย** 1.0–1.5 วินาที
- **จังหวะใช้** ยืนยันเลือกชาติครั้งแรก ไม่เล่นตอนชี้หรือเลื่อนดู
- **กำกับและตรวจรับ** หนักแน่น เน้น duty แล้วลงเสียง

Text

```text
Ready for duty.
```

### 23 · `england-ready.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/england-ready.mp3`
- **เวลาเป้าหมาย** 0.9–1.4 วินาที
- **จังหวะใช้** เปลี่ยนเป็น Ready สำเร็จ งดตอนยกเลิกและป้องกันกดสลับรัว
- **กำกับและตรวจรับ** สั้นชัดแบบรายงานสถานะ

Text

```text
All hands ready.
```

### 24 · `england-trade.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/england-trade.mp3`
- **เวลาเป้าหมาย** 1.2–1.8 วินาที
- **จังหวะใช้** เปิดเจรจาครั้งแรกกับคู่ค้า ใช้เฉพาะสองฝ่ายเมื่อไม่มีคนพูด งดตอนแก้ราคา
- **กำกับและตรวจรับ** สุภาพ ยิ้มเล็กน้อย เน้น negotiate

Text

```text
Shall we negotiate?
```

### 25 · `england-accept.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/england-accept.mp3`
- **เวลาเป้าหมาย** 0.5–0.9 วินาที
- **จังหวะใช้** คู่ค้าคนนี้กดรับและเซิร์ฟเวอร์ยืนยันแลกสำเร็จแล้ว
- **กำกับและตรวจรับ** ออกเสียงท้าย d ให้ครบ ไม่ลาก

Text

```text
Agreed.
```

### 26 · `england-decline.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/england-decline.mp3`
- **เวลาเป้าหมาย** 0.9–1.5 วินาที
- **จังหวะใช้** คู่ค้าคนนี้กดปฏิเสธโดยตรง งดเมื่อหมดเวลาหรือยื่นราคากลับ
- **กำกับและตรวจรับ** สุภาพแต่เด็ดขาด ไม่ประชด

Text

```text
I must decline.
```

### 27 · `england-victory.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/england-victory.mp3`
- **เวลาเป้าหมาย** 1.3–1.9 วินาที
- **จังหวะใช้** กัปตันของผู้ชนะขึ้นแท่น เลือกใช้แทนบท win ของผู้บรรยาย
- **กำกับและตรวจรับ** ปล่อยความดีใจออกมาที่ splendid

Text

```text
A splendid victory!
```

## Spain • กัปตันพลังสูง • 28–33

**Voice Design**

```text
Adult man, resonant mid-range voice with a subtle natural Spanish accent in fluent English. Bold and generous, quick smile and theatrical timing, controlled projection. Consistent microphone distance, clean dry studio dialogue, natural volume, no music, effects or room echo. Keep the accent subtle and avoid caricature.
```

**ข้อความทดลองสำหรับเลือกเสียง** — Look at that harbor in the sunlight. Our friends are waiting on the pier, and today we have a story for them.

### 28 · `spain-select.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/spain-select.mp3`
- **เวลาเป้าหมาย** 0.9–1.5 วินาที
- **จังหวะใช้** ยืนยันเลือกชาติครั้งแรก ไม่เล่นตอนชี้หรือเลื่อนดู
- **กำกับและตรวจรับ** เปิดเสียงกว้าง เน้น Glory ไม่คำราม

Text

```text
Glory awaits!
```

### 29 · `spain-ready.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/spain-ready.mp3`
- **เวลาเป้าหมาย** 1.0–1.5 วินาที
- **จังหวะใช้** เปลี่ยนเป็น Ready สำเร็จ งดตอนยกเลิกและป้องกันกดสลับรัว
- **กำกับและตรวจรับ** ปลุกใจ หยุดก่อน my friends

Text

```text
Onward, my friends!
```

### 30 · `spain-trade.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/spain-trade.mp3`
- **เวลาเป้าหมาย** 1.0–1.5 วินาที
- **จังหวะใช้** เปิดเจรจาครั้งแรกกับคู่ค้า ใช้เฉพาะสองฝ่ายเมื่อไม่มีคนพูด งดตอนแก้ราคา
- **กำกับและตรวจรับ** สงสัยอย่างเป็นมิตร

Text

```text
What do you offer?
```

### 31 · `spain-accept.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/spain-accept.mp3`
- **เวลาเป้าหมาย** 0.6–1.0 วินาที
- **จังหวะใช้** คู่ค้าคนนี้กดรับและเซิร์ฟเวอร์ยืนยันแลกสำเร็จแล้ว
- **กำกับและตรวจรับ** ดีใจรวดเดียว ไม่หัวเราะตาม

Text

```text
Excellent!
```

### 32 · `spain-decline.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/spain-decline.mp3`
- **เวลาเป้าหมาย** 0.8–1.2 วินาที
- **จังหวะใช้** คู่ค้าคนนี้กดปฏิเสธโดยตรง งดเมื่อหมดเวลาหรือยื่นราคากลับ
- **กำกับและตรวจรับ** ปฏิเสธแบบเล่นสนุก ไม่โมโห

Text

```text
Not today!
```

### 33 · `spain-victory.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/spain-victory.mp3`
- **เวลาเป้าหมาย** 1.1–1.7 วินาที
- **จังหวะใช้** กัปตันของผู้ชนะขึ้นแท่น เลือกใช้แทนบท win ของผู้บรรยาย
- **กำกับและตรวจรับ** มีพลัง เน้น ours แล้วจบทันที

Text

```text
Victory is ours!
```

## Netherlands • นักค้าหัวไว • 34–39

**Voice Design**

```text
Adult woman, rich lower alto, fluent English with a subtle Dutch inflection. Shrewd, friendly merchant captain, crisp conversational rhythm with a hint of amusement. Consistent microphone distance, clean dry studio dialogue, natural volume, no music, effects or room echo. Keep the accent subtle and avoid caricature.
```

**ข้อความทดลองสำหรับเลือกเสียง** — A little timber for a little spice sounds fair to me. Take a seat, show me your offer, and we can talk it over.

### 34 · `netherlands-select.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/netherlands-select.mp3`
- **เวลาเป้าหมาย** 1.3–1.9 วินาที
- **จังหวะใช้** ยืนยันเลือกชาติครั้งแรก ไม่เล่นตอนชี้หรือเลื่อนดู
- **กำกับและตรวจรับ** ยิ้มอย่างรู้ทัน ออกเสียง opportunity ให้ครบ

Text

```text
Opportunity awaits!
```

### 35 · `netherlands-ready.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/netherlands-ready.mp3`
- **เวลาเป้าหมาย** 1.0–1.5 วินาที
- **จังหวะใช้** เปลี่ยนเป็น Ready สำเร็จ งดตอนยกเลิกและป้องกันกดสลับรัว
- **กำกับและตรวจรับ** เร็วกระชับ เน้น business

Text

```text
Ready for business.
```

### 36 · `netherlands-trade.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/netherlands-trade.mp3`
- **เวลาเป้าหมาย** 1.0–1.5 วินาที
- **จังหวะใช้** เปิดเจรจาครั้งแรกกับคู่ค้า ใช้เฉพาะสองฝ่ายเมื่อไม่มีคนพูด งดตอนแก้ราคา
- **กำกับและตรวจรับ** ช้ากว่า Ready เล็กน้อย เชิญชวน

Text

```text
Let's talk business.
```

### 37 · `netherlands-accept.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/netherlands-accept.mp3`
- **เวลาเป้าหมาย** 1.1–1.7 วินาที
- **จังหวะใช้** คู่ค้าคนนี้กดรับและเซิร์ฟเวอร์ยืนยันแลกสำเร็จแล้ว
- **กำกับและตรวจรับ** ยินดี ให้ profitable ชัดทุกพยางค์

Text

```text
A profitable deal!
```

### 38 · `netherlands-decline.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/netherlands-decline.mp3`
- **เวลาเป้าหมาย** 0.9–1.4 วินาที
- **จังหวะใช้** คู่ค้าคนนี้กดปฏิเสธโดยตรง งดเมื่อหมดเวลาหรือยื่นราคากลับ
- **กำกับและตรวจรับ** ยิ้มขำ เน้น Too ไม่ดูถูก

Text

```text
Too expensive.
```

### 39 · `netherlands-victory.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/voices/netherlands-victory.mp3`
- **เวลาเป้าหมาย** 1.5–2.2 วินาที
- **จังหวะใช้** กัปตันของผู้ชนะขึ้นแท่น เลือกใช้แทนบท win ของผู้บรรยาย
- **กำกับและตรวจรับ** พอใจอย่างสุขุม เน้น rewarding

Text

```text
A most rewarding voyage!
```

## เอฟเฟกต์ • 40–59 • เล่นครั้งเดียว

### 40 · `ui-click.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/ui-click.mp3`
- **เวลาเป้าหมาย** 0.15 วินาที • Loop OFF
- **จังหวะใช้** กดยืนยันปุ่มทั่วไปหนึ่งครั้ง
- **กำกับและตรวจรับ** ห้ามมีเสียงดับเบิลคลิก งดเมื่อปุ่มมีเสียงเฉพาะ

Prompt

```text
A single soft wooden game button click, rounded tactile knock with a tiny spring release, immediate attack, very short dry tail. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 41 · `ui-hover.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/ui-hover.mp3`
- **เวลาเป้าหมาย** 0.10 วินาที • Loop OFF
- **จังหวะใช้** เมาส์เข้าปุ่มใหม่
- **กำกับและตรวจรับ** เบากว่า click มาก เว้น 100 ms ต่อครั้ง มือถือไม่ใช้

Prompt

```text
One tiny muted bamboo tick, delicate and light, higher and softer than a wooden click, instant decay. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 42 · `ui-open.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/ui-open.mp3`
- **เวลาเป้าหมาย** 0.38 วินาที • Loop OFF
- **จังหวะใช้** เปิดแผง Trade หรือ Collection
- **กำกับและตรวจรับ** อย่าให้เหมือนกระดาษฉีก เปิดแผงซ้อนใช้ครั้งเดียว

Prompt

```text
One quick parchment unfurling with a soft cloth swish, warm textured paper, gentle stop. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 43 · `ui-close.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/ui-close.mp3`
- **เวลาเป้าหมาย** 0.30 วินาที • Loop OFF
- **จังหวะใช้** ปิดแผงกลับกระดาน
- **กำกับและตรวจรับ** เบากว่าเปิดแผง ตัดหางก่อนปุ่มถัดไป

Prompt

```text
A small parchment curling closed, short downward paper shuffle ending in a padded tap. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 44 · `dice-roll.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/dice-roll.mp3`
- **เวลาเป้าหมาย** 1.15 วินาที • Loop OFF
- **จังหวะใช้** ลูกเต๋าเริ่มกระทบโต๊ะ
- **กำกับและตรวจรับ** ตัดก่อนผลหยุด ไม่มีเสียงโลหะหรือคาสิโน

Prompt

```text
Two chunky wooden dice tumbling across a polished timber tabletop, lively alternating impacts slowing gradually, leave out the final landing. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 45 · `dice-stop.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/dice-stop.mp3`
- **เวลาเป้าหมาย** 0.35 วินาที • Loop OFF
- **จังหวะใช้** เฟรมที่เห็นเลขจริง
- **กำกับและตรวจรับ** จบชัดเพียงครั้งเดียว ไม่ซ้ำเสียงกลิ้ง

Prompt

```text
Two wooden dice landing in quick succession on a timber board, double clack with a tiny final bounce and clean stop. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 46 · `build.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/build.mp3`
- **เวลาเป้าหมาย** 1.10 วินาที • Loop OFF
- **จังหวะใช้** บ้านหรือท่าเรือประกอบขึ้น
- **กำกับและตรวจรับ** ไม่มีเลื่อยหรือเครื่องจักร เว้นให้เสียงพากย์ตอนธงขึ้น

Prompt

```text
Three rhythmic wooden mallet taps, rising slightly in pitch, then a fitted timber joint seating with a satisfying soft thump. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 47 · `bridge.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/bridge.mp3`
- **เวลาเป้าหมาย** 1.35 วินาที • Loop OFF
- **จังหวะใช้** วางพื้นสะพานจริงหลังยืนยัน
- **กำกับและตรวจรับ** ใช้หนึ่งชุดต่อการก่อสร้างรวม ระวังการแพนเมื่อฟังโมโน

Prompt

```text
Four hollow wooden planks snapping into place from left to center, evenly spaced, finishing with a firm locking thunk. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 48 · `ship.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/ship.mp3`
- **เวลาเป้าหมาย** 1.80 วินาที • Loop OFF
- **จังหวะใช้** เรือออกจากท่าเมื่อทางทะเลเปิด
- **กำกับและตรวจรับ** ไม่มีหวูดเรือกลไฟ งดระหว่างเรือวิ่งตกแต่งฉาก

Prompt

```text
A miniature wooden sailboat gently sliding into water, a small splash followed by a soft sail catching wind and a short wake. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 49 · `coin.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/coin.mp3`
- **เวลาเป้าหมาย** 0.60 วินาที • Loop OFF
- **จังหวะใช้** รับทองเข้าคลัง
- **กำกับและตรวจรับ** ไม่มีเสียงสล็อต ใช้ครั้งเดียวต่อชุด

Prompt

```text
Three small warm gold coins dropping into a leather purse, bright clean clinks stepping upward with a muffled finish. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 50 · `resource.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/resource.mp3`
- **เวลาเป้าหมาย** 0.32 วินาที • Loop OFF
- **จังหวะใช้** รับสินค้าทั่วไป
- **กำกับและตรวจรับ** รวมหลายชิ้นเป็นจังหวะเดียว ถ้าได้เฉพาะทองให้ใช้ coin

Prompt

```text
One playful rounded pop followed by a tiny padded wooden tap, tactile board game pickup, mellow upper tones. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 51 · `trade.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/trade.mp3`
- **เวลาเป้าหมาย** 0.95 วินาที • Loop OFF
- **จังหวะใช้** เซิร์ฟเวอร์ยืนยันแลกสำเร็จ
- **กำกับและตรวจรับ** ผู้ค้าสองฝ่ายได้ยิน งดตอนส่งข้อเสนอหรือปฏิเสธ

Prompt

```text
Two light cargo crates sliding past each other on a wooden counter, a soft locking click then one bright coin ping. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 52 · `card-draw.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/card-draw.mp3`
- **เวลาเป้าหมาย** 0.46 วินาที • Loop OFF
- **จังหวะใช้** ไพ่ลับเข้ามือผู้จั่ว
- **กำกับและตรวจรับ** ทุกชนิดเสียงเหมือนกัน ห้ามบอกความหายาก

Prompt

```text
One stiff playing card slipping off a deck, crisp paper friction and a tiny flick at the end, close microphone. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 53 · `card-use.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/card-use.mp3`
- **เวลาเป้าหมาย** 0.95 วินาที • Loop OFF
- **จังหวะใช้** เปิดใช้การ์ดสำเร็จ
- **กำกับและตรวจรับ** ไม่เล่นตอนเลือกเป้าหมาย ถ้ามีเสียงพายุให้ลดหางประกาย

Prompt

```text
A single card slapped gently onto felt followed by a brief airy magical shimmer rising and dissolving quickly. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 54 · `storm.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/storm.mp3`
- **เวลาเป้าหมาย** 2.80 วินาที • Loop OFF
- **จังหวะใช้** เริ่ม Storm เหนือเส้นทาง
- **กำกับและตรวจรับ** เลี่ยงฟ้าผ่าดัง ไม่วนตลอดรอบ และหลบเสียงผู้พูด

Prompt

```text
A compact gust of sea wind and light rain, one soft distant rolling thunder swell in the middle, tail fading into calm air. Single isolated game cue, no speech, no background ambience, no loop.
```

### 55 · `treasure.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/treasure.mp3`
- **เวลาเป้าหมาย** 1.55 วินาที • Loop OFF
- **จังหวะใช้** เปิดหีบ
- **กำกับและตรวจรับ** สลักตรงเฟรมเปิด ห้ามมีกลองหรือเสียงคนร้อง

Prompt

```text
Small wooden chest latch clicking, lid creaking open, a delicate cluster of crystalline sparkles at the reveal. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 56 · `discovery.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/discovery.mp3`
- **เวลาเป้าหมาย** 1.20 วินาที • Loop OFF
- **จังหวะใช้** ได้โบนัสค้นพบครั้งแรก
- **กำกับและตรวจรับ** ใช้แทนเสียงแจ้งเตือนทั่วไป อย่าซ้อนบทพูดที่ดังเท่ากัน

Prompt

```text
A brief upward three-note marimba and celesta discovery cue, bright and curious, clean resolved finish, no backing track. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 57 · `notification.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/notification.mp3`
- **เวลาเป้าหมาย** 0.65 วินาที • Loop OFF
- **จังหวะใช้** ได้รับข้อเสนอใหม่หรือถึงตาขณะรอ
- **กำกับและตรวจรับ** ไม่ให้เหมือนสัญญาณเตือน เล่นหนึ่งครั้งต่อเหตุการณ์

Prompt

```text
One gentle small brass ship bell ding, warm fundamental and short soft decay, restrained high frequencies. Single isolated game cue, no speech, no background ambience, no loop. No music.
```

### 58 · `victory.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/victory.mp3`
- **เวลาเป้าหมาย** 3.50 วินาที • Loop OFF
- **จังหวะใช้** แท่นผู้ชนะปรากฏ
- **กำกับและตรวจรับ** จบเป็นวลีเดียว ลดระดับก่อนบทชนะ งดวน

Prompt

```text
A short original nautical victory fanfare, buoyant fiddle and warm brass over two light drum hits, clear triumphant ending, no vocals or crowd. Single isolated game cue, no speech, no background ambience, no loop.
```

### 59 · `defeat.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/sfx/defeat.mp3`
- **เวลาเป้าหมาย** 2.40 วินาที • Loop OFF
- **จังหวะใช้** หน้าแพ้
- **กำกับและตรวจรับ** ไม่ล้อเลียน ไม่มีเสียงแตรล้อเลียน ให้หางจบก่อนบทปลอบใจ

Prompt

```text
A short good-natured descending concertina phrase answered by one mellow plucked string, comforting nautical ending, no vocals or laughter. Single isolated game cue, no speech, no background ambience, no loop.
```

## บรรยากาศ • 60–64 • วนต่อเนื่อง

### 60 · `ocean.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/ambient/ocean.mp3`
- **เวลาเป้าหมาย** 30 วินาที • Loop ON
- **จังหวะใช้** พื้นทะเลระหว่างมองทั้งแผนที่
- **กำกับและตรวจรับ** ฟังซ้ำห้ารอบ ต้องไม่มีคลื่นลูกใหญ่ที่ทำให้จำจุดวนได้

Prompt

```text
Gentle tropical waves lapping against a small wooden hull in open water, even low swells, soft foam detail, calm distant horizon. No gulls, bells or boats passing. Seamless continuous stereo loop with matching start and end, steady loudness, no intro, no fade, no music.
```

### 61 · `harbor.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/ambient/harbor.mp3`
- **เวลาเป้าหมาย** 25 วินาที • Loop ON
- **จังหวะใช้** ซูมเข้าเมืองท่าที่สร้างแล้ว
- **กำกับและตรวจรับ** ลด ocean ก่อนผสม อย่าให้เสียงนกดังทุกจุดวน

Prompt

```text
A peaceful small wooden harbor, soft rope tension, occasional muted hull creaks and very distant soft gulls, light water under a pier. No speech, horns or distinct bell. Seamless continuous stereo loop with matching start and end, steady loudness, no intro, no fade, no music.
```

### 62 · `forest.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/ambient/forest.mp3`
- **เวลาเป้าหมาย** 25 วินาที • Loop ON
- **จังหวะใช้** ซูมเข้าพื้นที่ไม้หรือป่า
- **กำกับและตรวจรับ** ฟังผ่านหูฟังแล้วไม่มีเสียงแหลมทิ่มหู

Prompt

```text
Warm coastal forest canopy, soft leaf rustle and faint distant insects, sparse quiet bird chirps in the background. No loud individual bird calls, footsteps or streams. Seamless continuous stereo loop with matching start and end, steady loudness, no intro, no fade, no music.
```

### 63 · `wind.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/ambient/wind.mp3`
- **เวลาเป้าหมาย** 20 วินาที • Loop ON
- **จังหวะใช้** หน้าแรกหรือใกล้ใบเรือ
- **กำกับและตรวจรับ** ไม่มีเสียงลมกระแทกไมค์และไม่ซ้อนพายุ

Prompt

```text
Soft steady sea breeze through sailcloth with occasional light canvas movement, smooth airy texture. No whistling, microphone rumble, waves or thunder. Seamless continuous stereo loop with matching start and end, steady loudness, no intro, no fade, no music.
```

### 64 · `village.mp3`

- [ ] ผ่านการฟังและบันทึกใน `src/audio/ambient/village.mp3`
- **เวลาเป้าหมาย** 30 วินาที • Loop ON
- **จังหวะใช้** ซูมเข้าอาณานิคม
- **กำกับและตรวจรับ** ต้องแยกจากไมค์เพื่อนได้ หากเหมือนคนคุยชัดให้เจนใหม่แบบไม่มีฝูงชน

Prompt

```text
A lively small coastal village heard from above, distant footsteps, soft basket handling, wooden carts and indistinct crowd murmur. No intelligible words, shouting or close conversation. Seamless continuous stereo loop with matching start and end, steady loudness, no intro, no fade, no music.
```

## ข้อเสนอสำหรับทีมต่อเสียงในเกม

- ตั้งต้นเสียงพูดผู้เล่นเป็นหลัก ปรับ Narration / SFX / Ambience / Voice Chat แยกกัน เมื่อไมค์เพื่อนมีเสียงให้ลดผู้บรรยายลงประมาณ 10 dB และลดฉากลงอีก 6 dB ค่อยคืนใน 0.4–0.7 วินาที ข้ามบทเสริมที่หมดจังหวะแล้ว
- ผู้บรรยายกับกัปตันพูดทีละคน เรียงความสำคัญจากจบเกม → รอบสุดท้าย → ส่งสินค้าและค้นพบ → สร้างเสร็จ → เตือนถึงตา แสดงคำบรรยายภาษาอังกฤษตามบทแม้ปิดเสียง
- เล่นเสียงเหตุการณ์ครั้งเดียวต่อรหัสเหตุการณ์ ไม่เล่นซ้ำจากการซิงก์ห้องหรือโหลดประวัติ ห้ามหยุดนาฬิกาเพื่อรอบทพูด
- ทอยได้ 12 ให้ได้ยินกลิ้ง → หยุด → การ์ดเข้ามือ → ผลผลิต โดยเว้นจังหวะสั้นระหว่างไพ่กับสินค้า ทอยได้ 7 ใช้แค่สองเสียงเต๋าและเสียงจั่ว งดเสียงเหตุการณ์จนกว่าจะใช้การ์ดจริง
- เลือกฉากหลักหนึ่งเสียงกับเสียงพื้นที่ใกล้กล้องอีกไม่เกินหนึ่งเสียง สลับด้วย crossfade 1–2 วินาที รอจนกล้องหยุดก่อนเปลี่ยนโซน ปิดฉากเก่าเมื่อกลับเมนู
- ทดลองฟังฉากที่คนคุยกันสองคนขณะทอยและรับของ ทดสอบปิดเสียง เปิดใหม่ หลุดแล้วต่อกลับ และจบเกมด้วยใบสั่งสุดท้าย ตรวจว่าบทชนะไม่ทับบทส่งสินค้า

## เช็กลิสต์ส่งงาน

- [ ] 19 ไฟล์ชุดแรกผ่านการฟังและเก็บค่าเสียงทั้งห้าคนแล้ว
- [ ] เสียงกัปตันอีก 20 ไฟล์ครบ ตรวจว่าคำสั้นอย่าง Agreed ไม่ถูกตัด
- [ ] เอฟเฟกต์ 20 ไฟล์ครบ ไม่มีเสียงคนติดมา แยกจากเสียงพูดชื่อซ้ำแล้ว
- [ ] บรรยากาศ 5 ไฟล์ผ่านการฟังต่อเนื่องอย่างน้อยห้ารอบต่อไฟล์
- [ ] ชุดส่งเกมครบ 64 เส้นทางไฟล์ เก็บไฟล์ต้นฉบับและเทกสำรองไว้อีกที่
