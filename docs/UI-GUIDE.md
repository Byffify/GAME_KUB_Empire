# คู่มือสำหรับคนทำ UI

UI อ่านสถานะเกมแล้วส่งคำสั่ง ไม่ต้องเขียนกติกาเอง ทุกอย่างมาจาก hook เดียวคือ `useRoom`

## เริ่มทำหน้าจอ

```powershell
npm install
```

```powershell
npm run dev
```

เปิด <http://localhost:5173/?local> คือเล่นกับบอทในเบราว์เซอร์ ไม่ต้องเปิด server
ตัวอย่างการใช้งานจริงอยู่ที่ `src/dev/OnlineRoom.tsx`

เล่นผ่าน server ให้เปิด `npm run party` อีกหน้าต่าง แล้วเข้า <http://localhost:5173/> กด Create a room

## useRoom

```ts
import { useRoom } from '../client/useRoom';

// roomId เป็น null = เล่นกับบอทในเบราว์เซอร์
const { connected, error, seats, you, game, can, chain, join, start, act } = useRoom(roomId);
```

| ค่า | ความหมาย |
|---|---|
| `connected` | ต่อห้องได้แล้วหรือยัง |
| `error` | คำสั่งล่าสุดถูกปฏิเสธเพราะอะไร (ภาษาอังกฤษ) |
| `seats` | ที่นั่ง 4 ชาติ: `null` คือว่าง หรือ `{ name, connected }` |
| `you` | ชาติของคุณ หรือ `null` ถ้ายังไม่เลือก |
| `game` | สถานะเกมทั้งหมด หรือ `null` ก่อนเริ่ม |
| `can` | ตอนนี้กดอะไรได้บ้าง |
| `chain` | สถานะการบันทึกผลลง chain หลังจบเกม (`status`, `tx`) |
| `join(faction, name)` | เลือกชาติ |
| `start()` | เริ่มเกม ที่นั่งว่างเป็นบอท |
| `act(action)` | ส่งคำสั่งในเกม |

## สร้างห้องและเชิญเพื่อน

โค้ดห้องคือชื่อห้องที่ส่งให้ `useRoom` ฟังก์ชันอยู่ใน `src/client/invite.ts`

| ฟังก์ชัน | ความหมาย |
|---|---|
| `newRoomCode()` | สุ่มโค้ด 5 ตัว สำหรับปุ่มสร้างห้อง |
| `parseRoomCode(input)` | รับโค้ดหรือลิงก์เชิญที่คนพิมพ์หรือวาง คืนโค้ด หรือ `null` |
| `inviteLink(code, location.href)` | ลิงก์ `?room=โค้ด` สำหรับปุ่มคัดลอก |

ตัวอย่างอยู่ที่ `src/dev/Home.tsx` และ `src/dev/Invite.tsx`

## can: ใช้เปิดปุ่มและไฮไลต์บนแมพ

| ค่า | ชนิด | ใช้กับคำสั่ง |
|---|---|---|
| `roll`, `deliver`, `endTurn` | boolean | `ROLL`, `DELIVER`, `END_TURN` |
| `routes` | id ของเส้น | `BUILD_ROUTE` |
| `ports` | id ของเมือง | `BUILD_PORT` |
| `upgrades` | id ของเมือง | `UPGRADE` |
| `attacks` | `{ from, target }` | `ATTACK` |
| `banks` | `{ give, get }` | `BANK` |
| `tradeWith` | ชาติที่เสนอเทรดได้ | `TRADE_OFFER` |
| `accept`, `decline` | boolean | `TRADE_ACCEPT`, `TRADE_DECLINE` |

รายการใน `can` มีเฉพาะสิ่งที่ทำได้และของพอ ไม่ต้องตรวจซ้ำ

```ts
act({ type: 'ROLL' });
act({ type: 'BUILD_ROUTE', laneId: 'london-virginia' });
act({ type: 'BUILD_PORT', nodeId: 'virginia' });
act({ type: 'UPGRADE', nodeId: 'virginia' });
act({ type: 'DELIVER' });
act({ type: 'BANK', give: 'Timber', get: 'Gold' });
act({ type: 'TRADE_OFFER', to: 'spain', give: { Timber: 1 }, get: { Gold: 1 } });
act({ type: 'ATTACK', from: 'virginia', target: 'caribbean' });
act({ type: 'END_TURN' });
```

## ข้อมูลใน game

ชนิดข้อมูลทั้งหมดอยู่ใน `src/engine/gameTypes.ts`

| ค่า | ใช้แสดง |
|---|---|
| `phase` | `'roll'` รอทอย, `'action'` เล่นได้, `'ended'` จบ |
| `round`, `turnOrder`, `turnIndex` | รอบ และตาของใคร (`turnOrder[turnIndex]`) |
| `deadline` | เวลาหมดตา (epoch ms) ใช้นับถอยหลัง |
| `lastRoll` | ลูกเต๋าสองลูก |
| `players[faction]` | ของในมือ (`resources`), `vp`, `name`, `isBot` |
| `nodes[id]` | เมือง: `name`, `resource`, `diceNumber`, `owner`, `building`, `pos3D` |
| `lanes[id]` | เส้นทาง: `from`, `to`, `owner`, `stormRounds` |
| `order` | ใบสั่ง: `destination`, `needs`, `vp`, `roundsLeft` (เป็น `null` ได้หลังมีคนส่งแล้ว) |
| `activeEvent` | เหตุการณ์ล่าสุด: `title`, `narration` |
| `lastBattle` | ผลโจมตีล่าสุด |
| `log` | ประวัติเกม ใช้เล่นเสียงและแอนิเมชันเมื่อมีรายการใหม่ |
| `winner` | ผู้ชนะเมื่อจบ |

ค่าคงที่ เช่น สีและชื่อชาติ (`FACTIONS`) กับต้นทุน (`COSTS`) อยู่ใน `src/engine/constants.ts`

`canDeliverTo(game, faction, nodeId)` จาก `src/engine/network.ts` บอกว่า Route ไปถึงเมืองนั้นหรือยัง

## ข้อตกลงในทีม

- คนทำ UI ไม่แก้ไฟล์ใน `src/engine`, `src/server`, `src/client` และ `src/chain` ถ้าต้องการข้อมูลเพิ่มให้บอกคนที่ 1
- ทำหน้าจอใหม่ในโฟลเดอร์ของตัวเอง เช่น `src/ui/` แล้วต่อเข้าที่ `src/App.tsx`
- ด่านและสินค้าเอกลักษณ์ยังไม่มีในกติกา ทำหน้าจอเผื่อได้แต่ยังไม่มีข้อมูลให้
