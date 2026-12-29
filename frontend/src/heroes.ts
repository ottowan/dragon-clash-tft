// The six mages by element, each with the team skill of that element. Same order as Teams on the server.
export const heroes = [
  { key: "fire", name: "Ember", element: "ไฟ", skill: "เร่งโต", text: "ตัวขั้นแรกของเรา 1 ตัวโตขึ้นอีกขั้นทันที", uses: 1 },
  { key: "water", name: "Marin", element: "น้ำ", skill: "แช่แข็ง", text: "หยิบแล้ว แช่การ์ดที่เหลือในร้าน 1 ใบ รอบหน้าได้ฟรี", uses: 1 },
  { key: "earth", name: "Sylvan", element: "ดิน", skill: "เกราะราก", text: "ทั้งทีมได้โล่ 22% ของเลือดในการสู้รอบนี้", uses: 3 },
  { key: "wind", name: "Zephyr", element: "ลม", skill: "ลมหมุน", text: "เปลี่ยนการ์ดในร้านใหม่หมด และหยิบเพิ่มได้ 1 ตัว", uses: 1 },
  { key: "light", name: "Sol", element: "แสง", skill: "แสงเยียวยา", text: "พอมีตัวในทีมเลือดต่ำกว่าครึ่ง แสงลงมาฮีลทั้งทีม 25% ของเลือดเต็ม 1 ครั้งในรอบนี้ (ห้อง 5–6 คน รอบ 7–8 ฮีล 12%)", uses: 3 },
  { key: "dark", name: "Nyx", element: "มืด", skill: "มึนงง", text: "ตัวเก่งสุดของคู่ต่อสู้มึน เริ่มสู้ช้าไป 3 วินาที", uses: 3 },
] as const;
export const [EMBER, MARIN, SYLVAN, ZEPHYR, SOL, NYX] = [0, 1, 2, 3, 4, 5];
// Ember's hammer, Sylvan's shield, Zephyr's swords and Nyx's daggers have pictures of their own.
const arms = (i: number) => heroes[i].key + (i === EMBER || i === SYLVAN || i === ZEPHYR || i === NYX ? "-arms" : "");
export const skillSheet = (i: number) => `/heroes/${arms(i)}-skill.webp`;
/** The picture of being hit, for those who have one. */
export const hurtPose = (i: number) => (arms(i) === heroes[i].key ? "" : `/heroes/${arms(i)}-hurt.webp`);
/** What a player is called and shown by. */
export const team = (i: number) => "ทีม" + heroes[i].element;
/** The big pictures: a mage, a grown dragon, or a mage cut for a card. */
export const splash = (element: number, what: "mage" | "dragon" | "card") => `/splash/${what === "dragon" ? heroes[element].key : arms(element)}-${what}.webp`;
export const face = (hero: number) => `/heroes/${arms(hero)}-face.webp`;
export const icon = (element: number) => `/tiles/${heroes[element].key}.webp`;
