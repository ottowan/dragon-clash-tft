# Dragon Clash: Arena (รุ่นทดลอง)

เกมจัดทีมมังกรบนกระดานแบบ TFT แยกจาก Dragon Clash ที่พอร์ต 8092 กติกาและพลังมาจากชุดทดสอบใน `dragon-clash-lab`

```
docker compose up -d --build --wait     # http://localhost:8093
cd backend && go test ./...             # กติกา และบอทเล่นเต็มเกมเช็กสมดุล
cd frontend && npm test                 # ตัวอ่านฉากสู้
cd frontend && npm run test:e2e         # เล่นจริงในเบราว์เซอร์ (ต้องเปิดเกมก่อน)
```

- สเปกฉบับเต็ม: [docs/specification.md](docs/specification.md)
- กติกา: `backend/internal/game/rules.go`, `game.go` / การสู้: `fight.go` / บอท: `bot.go`
- หน้าจอ: `Play.tsx` (ร้าน ลากวาง) `Arena.tsx` (ฉากสู้) `Board.tsx` (สนาม)
- `Kind` 0-5 คือมังกร 6-11 คือนักเวทย์ (Ember Marin Sylvan Zephyr Sol Nyx) Marin กับ Sol ใช้ท่าร่ายเวทเดิมใน `public/heroes` ส่วน Ember ถือค้อนสองมือ Sylvan ถือโล่ใหญ่สองมือ Zephyr ถือดาบคู่ Nyx ถือมีดสั้นคู่ (ไฟล์ `*-arms-*` ต้นฉบับอยู่ใน `art/source`) ผู้เล่นเลือกสกิลประจำทีมแทนตัวละคร
- ภาพใหญ่ ฉากหลัง และพื้นสนามอยู่ใน `frontend/public/splash` สร้างด้วย `art/make.py` (ต้องมีโฟลเดอร์ `dragon-sweeper` และ `magic-sweeper` อยู่ข้างกัน ถ้าจะสร้างใหม่) ตัวเกมไม่ต้องใช้สคริปต์นี้
- เสียงทั้งหมดสังเคราะห์ใน `frontend/src/sound.ts` ไม่มีไฟล์เสียง (`levels` คือความดังของแต่ละเสียง) ส่วน `cues.ts` เลือกว่าฉากสู้จะได้ยินอะไรตอนไหน
- เอฟเฟกต์สกิลบนบอร์ด: `skills.ts` อ่านจากบันทึกการสู้ว่าใครใช้อะไรตอนไหน `fx.ts` วาดเป็นอนุภาคเรืองแสงบน canvas และ `Magic.tsx` วางไว้สองชั้น ใต้และเหนือตัวละคร
- ฟอนต์โลโก้ Cinzel อยู่ใน `frontend/src/fonts` ใช้สัญญาอนุญาต OFL
- สนามเป็นหกเหลี่ยม 7×8 ช่อง (ฝั่งละ 7×4) ที่พัก 5 ที่ ร้านเป็นแผงเด้งเหนือแถบล่าง ปิดดูสนามได้
