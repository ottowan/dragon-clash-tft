import { splash } from "./heroes";
import { counts } from "./rules";

export const groups = [
  { key: "war", name: "สู้" },
  { key: "bond", name: "ธาตุ" },
  { key: "trade", name: "ร้าน" },
] as const;
/** The power cards in the order of power.go, four of each group. */
export const powers = [
  { name: "โล่ทีม", text: "เริ่มสู้ ทั้งทีมได้โล่ 10% ของเลือด", art: splash(2, "mage"), icon: "M12 3l7.5 2.800v5.400c0 4.7-3.1 8-7.5 9.8-4.4-1.8-7.5-5.1-7.5-9.800V5.800zM12 7.500v9M8.5 11h7" },
  { name: "เลือดเดือด", text: "ตัวที่เลือดต่ำกว่าครึ่ง ตีแรงขึ้น 30%", art: splash(0, "dragon"), icon: "M12 3c.6 3.6 5.5 5.8 5.5 11a5.5 5.5 0 0 1-11 0c0-2.3 1.2-3.7 2.2-4.8.2 1.6.9 2.4 1.7 2.600C10 8.5 10.6 5.5 12 3z" },
  { name: "แนวหน้า", text: "ตัวแถวหน้าสุด เจ็บน้อยลง 15%", art: splash(2, "dragon"), icon: "M4 8.500h16V19H4zM4 13.700h16M9.3 8.500v5.200M14.7 8.500v5.200M12 13.700V19M4 8.500V5h3v3.500M10.5 8.500V5h3v3.500M17 8.500V5h3v3.5" },
  { name: "เปิดเกมไว", text: "5 วินาทีแรก ทั้งทีมตีเร็วขึ้น 15%", art: splash(3, "mage"), icon: "M13.5 2.500L5 13.500h6l-1.5 8L19 10h-6.500z" },
  { name: "สายเลือดเดียว", text: "นักสู้ธาตุเดียวกับทีมเรา ตีแรงขึ้น 15%", art: splash(0, "mage"), icon: "M12 3.500c3.5 4.5 6 7.3 6 10.700a6 6 0 0 1-12 0c0-3.4 2.5-6.2 6-10.700zM9 14.500a3 3 0 0 0 3 3" },
  { name: "หลากธาตุ", text: "มี 4 ธาตุขึ้นไปในสนาม ทั้งทีมได้เลือดและพลัง +12%", art: splash(4, "dragon"), icon: "M12 2.500l3 3.5-3 3.500L9 6zM12 14.500l3 3.5-3 3.500L9 18zM6 8.500l3 3.5-3 3.500L3 12zM18 8.500l3 3.5-3 3.5-3-3.500z" },
  { name: "คู่หู", text: "ตัวที่มีเพื่อนธาตุเดียวกันในสนาม ได้เลือด +12%", art: splash(1, "dragon"), icon: "M9 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM15 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" },
  { name: "ไม่กลัวแพ้ทาง", text: "ตีธาตุที่แพ้ทาง ได้แรงเต็มเหมือนปกติ", art: splash(3, "dragon"), icon: "M12 2.500l2 3V14h-4V5.500zM7.5 14h9M12 14v7M10.3 21h3.4" },
  { name: "คู่แท้", text: "ร้านมีการ์ดรวมร่างได้ทุกรอบ (รอบ 3 โอกาส 75%)", art: splash(1, "mage"), icon: "M3 6.500l5.5 5.500L3 17.500M21 6.500L15.5 12l5.5 5.500M12 7.500l2.200 4.500-2.200 4.500-2.200-4.500z" },
  { name: "หยิบสองมือ", text: "รอบ 6 หยิบจากร้านเพิ่มได้อีก 1 ตัว", art: splash(5, "mage"), icon: "M8 7.500h10v13H8zM5 17V4.500h9.500M13 11v6M10 14h6" },
  { name: "ตาแหลม", text: "ร้านมีโอกาสเจอขั้น 2 เพิ่มขึ้น 15%", art: splash(4, "mage"), icon: "M2.5 12C5 7.5 8.3 5.5 12 5.500s7 2 9.5 6.500c-2.5 4.5-5.8 6.5-9.5 6.500S5 16.5 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" },
  { name: "เพื่อนใหม่", text: "ได้นักสู้ขั้น 1 แบบที่ยังไม่มี 1 ตัวทันที", art: splash(5, "dragon"), icon: "M9.5 11.500a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-4 2.8-6 6.5-6s6.5 2 6.5 6M18.5 7v6M15.5 10h6" },
] as const;
export const groupOf = (power: number) => groups[Math.floor(power / 4)];

const [BLOOD, RAINBOW, BOND] = [4, 5, 6];
/** Some powers do nothing unless the right fighters are on the board. */
export function works(power: number, field: { Kind: number }[], hero: number) {
  const n = counts(field);
  if (power === BLOOD) return n[hero] > 0;
  if (power === RAINBOW) return n.filter(Boolean).length > 3;
  if (power === BOND) return n.some((x) => x > 1);
  return true;
}
