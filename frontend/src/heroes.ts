// The six mages by element, each with the team skill of that element. Same order as Teams on the server.
export const heroes = [
  { key: "fire", name: "Ember", element: "ไฟ", skill: "เร่งโต", text: "ตัวขั้นแรกของเรา 1 ตัวโตขึ้นอีกขั้นทันที", uses: 1 },
  { key: "water", name: "Marin", element: "น้ำ", skill: "แช่แข็ง", text: "หยิบแล้ว แช่การ์ดที่เหลือในร้าน 1 ใบ รอบหน้าได้ฟรี", uses: 1 },
  { key: "earth", name: "Sylvan", element: "ดิน", skill: "เกราะราก", text: "ทั้งทีมได้โล่ 25% ของเลือดในการสู้รอบนี้", uses: 3 },
  { key: "wind", name: "Zephyr", element: "ลม", skill: "ลมหมุน", text: "เปลี่ยนการ์ดในร้านใหม่หมด และหยิบเพิ่มได้ 1 ตัว", uses: 1 },
  { key: "light", name: "Sol", element: "แสง", skill: "ส่องแผน", text: "พอทุกคนพร้อม ได้เห็นคู่ต่อสู้วางตัว แล้วย้ายทีมเราได้ 1 ครั้ง", uses: 3 },
  { key: "dark", name: "Nyx", element: "มืด", skill: "มึนงง", text: "ตัวเก่งสุดของคู่ต่อสู้มึน เริ่มสู้ช้าไปเกือบ 3 วินาที", uses: 3 },
] as const;
export const [EMBER, MARIN, SYLVAN, ZEPHYR, SOL, NYX] = [0, 1, 2, 3, 4, 5];
export const skillSheet = (i: number) => `/heroes/${heroes[i].key}-skill.webp`;
/** What a player is called and shown by. */
export const team = (i: number) => "ทีม" + heroes[i].element;
/** The big pictures: a mage, a grown dragon, or a mage cut for a card. */
export const splash = (element: number, what: "mage" | "dragon" | "card") => `/splash/${heroes[element].key}-${what}.webp`;
export const face = (hero: number) => `/heroes/${heroes[hero].key}-face.webp`;
export const icon = (element: number) => `/tiles/${heroes[element].key}.webp`;
