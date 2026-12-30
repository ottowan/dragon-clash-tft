import { heroes } from "./heroes";
import type { Battle, Dragon, Event } from "./types";

export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
const AGES = ["", "เด็ก", "วัยรุ่น", "เต็มวัย"];
export const isMage = (kind: number) => kind > 5;
/** Dragons grow up, mages earn stars. */
export const grade = (d: { Kind: number; Age: number }) => (isMage(d.Kind) ? `${d.Age} ดาว` : AGES[d.Age]);
/** Each side has 4 rows of 7 cells, front row first; then come the seats of the bench. */
export const COLS = 7;
export const SLOTS = 28;
export const CELLS = 2 * SLOTS;
export const BENCH = 5;
/** Same order as on the server: a dragon of each element, then the mages. */
export const kinds = [
  { name: "ไฟ", reach: 2, place: "back", role: "hit", does: "เผาต่อเนื่อง 3 วินาที" },
  { name: "น้ำ", reach: 3, place: "back", role: "aid", does: "ทำให้เป้าหมายตีช้าลง" },
  { name: "ดิน", reach: 1, place: "front", role: "guard", does: "หนังหนา เจ็บน้อยลง 20%" },
  { name: "ลม", reach: 1, place: "leap", role: "hit", does: "โดดไปหลังศัตรู หายตัว 1.5 วิ" },
  { name: "แสง", reach: 3, place: "back", role: "aid", does: "ตีไปฮีลเพื่อนที่เจ็บสุดไป" },
  { name: "มืด", reach: 2, place: "back", role: "hit", does: "ดูดเลือดจากที่ตีได้" },
  { name: heroes[0].name, reach: 1, place: "front", role: "hit", does: "ตอนล้มระเบิดใส่ศัตรูรอบตัว" },
  { name: heroes[1].name, reach: 2, place: "back", role: "aid", does: "ตีครบทุก 3 ครั้ง ดันศัตรูถอย" },
  { name: heroes[2].name, reach: 1, place: "front", role: "guard", does: "โล่ดึงตัวที่โดนตีให้หันมาตีตัวเอง" },
  { name: heroes[3].name, reach: 1, place: "front", role: "hit", does: "ดาบคู่ ฟัน 2 ตัว หรือตัวเดียว 2 ครั้ง" },
  { name: heroes[4].name, reach: 2, place: "back", role: "aid", does: "เริ่มสู้แล้วให้โล่เพื่อนที่ยืนติดกัน" },
  { name: heroes[5].name, reach: 1, place: "leap", role: "hit", does: "โดดหาตัวเลือดน้อยสุด หายตัว 1.5 วิ" },
] as const;
/** The rainbow dragon that comes after round 4 is no fighter of ours: no element, no grade. */
export const BOSS = 12;
export const LAIR = 4;
export const boss = { name: "มังกรรุ้ง", hp: 1700, cell: SLOTS - 1 - 10, moves: ["เพลิงรุ้ง!", "ลำแสงรุ้ง!", "กระทืบพื้น!"] };
export const nameOf = (kind: number) => (kind === BOSS ? boss.name : kinds[kind].name);
export const reachOf = (kind: number) => (kind === BOSS ? 2 : kinds[kind].reach);
/** The class that gives something the colour of its element. */
export const tint = (kind: number) => (kind === BOSS ? "rainbow" : heroes[kind % 6].key);
/** Where a fighter stands best, and what it is there for. */
export const places = { front: "แถวหน้า", back: "แถวหลัง", leap: "โดดเข้าหลังศัตรู" };
export const roles = { hit: "โจมตี", guard: "ป้องกัน", aid: "ช่วยทีม" };
/** How many of an element it takes for its bonus: water freezes even alone. */
export const needs = [2, 1, 2, 2, 2, 2];
/** What that many fighters of one element on the board bring. */
export const pairs = [
  "มังกรไฟเผาลามไปตัวที่ติดกัน",
  "ตีครั้งแรกแช่แข็ง 1 วินาที",
  "ใครยืนติดธาตุดิน เจ็บน้อยลง 12%",
  "ทั้งทีมตีเร็วขึ้น 15%",
  "ทั้งทีมได้โล่ 10%",
  "ศัตรูล้ม 1 ตัว ธาตุมืดแรงขึ้น",
];
/** The element each one is strong against. */
export const prey = [3, 0, 1, 2, 5, 4];
export const hunter = (e: number) => prey.indexOf(e);
export const range = (kind: number) => (kinds[kind].reach === 1 ? "ประชิด" : `ไกล ${kinds[kind].reach} ช่อง`);
export const fielded = (team: Dragon[]) => team.filter((d) => d.At >= 0 && d.At < SLOTS);
export const counts = (list: { Kind: number }[]) => list.reduce((n, d) => (n[d.Kind % 6]++, n), [0, 0, 0, 0, 0, 0]);
/** Would this card merge with one we have? */
export const merges = (team: Dragon[], c: { Kind: number; Age: number }) => c.Age < 3 && team.some((d) => d.Kind === c.Kind && d.Age === c.Age);
export const full = (team: Dragon[], cap: number) => team.length >= cap + BENCH;

export const [MOVE, HIT, HEAL, BURN, PUSH, HOLD, LIFE, DIE, BOOM, LEAP, GREAT, BLESS] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export type Unit = { cell: number; hp: number; shield: number; dead: number; swing: number; walk: number; aim: number; hurt: number; slow: number; root: number; ice: number; burn: number };
/** How everyone stands at a moment (in ticks) of a fight. */
export function scene(b: Battle, tick: number): Unit[] {
  const u = b.Actors.map((a): Unit => ({ cell: a.Cell, hp: a.HP, shield: a.Shield, dead: -1, swing: -99, walk: -99, aim: -1, hurt: -99, slow: 0, root: 0, ice: a.Daze, burn: 0 }));
  for (const [t, what, who, whom, x, extra] of b.Log) {
    if (t > tick) break;
    if (what === MOVE) [u[who].cell, u[who].walk] = [whom, t];
    else if (what === LEAP) u[who].cell = whom;
    else if (what === PUSH) u[whom].cell = x;
    else if (what === LIFE) [u[who].hp, u[who].shield] = [x, extra];
    else if (what === DIE) u[who].dead = t;
    else if (what === BURN) u[who].burn = Math.max(u[who].burn, t + 5); // also when the fire came from the one beside it
    else if (what === HOLD) u[whom][extra === 1 ? "slow" : extra === 2 ? "root" : "ice"] = t + x;
    else if (what === HIT || what === GREAT) {
      [u[who].swing, u[who].aim] = [t, whom];
      u[whom].hurt = t;
      if (b.Actors[who].Kind === 0) u[whom].burn = t + 30; // as on the server
    }
  }
  return u;
}
/** What is still flying about: the blows and numbers of the last moments. */
export const recent = (b: Battle, tick: number, long: number): [Event, number][] => b.Log.flatMap((e, i): [Event, number][] => (e[0] <= tick && e[0] > tick - long ? [[e, i]] : []));

export type Number = { id: string; unit: number; x: number; kind: "strong" | "weak" | "heal" | "burn" | ""; tag: string; side: number; t: number };
const BEAT = 5;
/** The numbers floating over the fighters. What lands on one of them within half a second is one growing number. */
export function numbers(b: Battle, tick: number, long: number): Number[] {
  const out = new Map<string, Number>(),
    told: Record<number, number> = {}; // when each one was last told that it is weak to the blow
  for (const [t, what, who, whom, x, extra] of b.Log) {
    if (t > tick) break;
    if (!x || ![HIT, HEAL, BURN, BOOM, GREAT].includes(what)) continue;
    const unit = what === BURN ? who : whom,
      beat = Math.floor(t / BEAT),
      id = `${unit}.${beat}.${what === HEAL ? "h" : ""}`;
    const kind = what === HEAL ? "heal" : what === BURN ? "burn" : what === BOOM || what === GREAT || extra > 0 ? "strong" : extra < 0 ? "weak" : "";
    const n = out.get(id) ?? { id, unit, x: 0, kind, tag: "", side: beat % 2 ? 1 : -1, t };
    n.x += x;
    if (kind === "strong" || (kind === "" && n.kind !== "strong")) n.kind = kind;
    if (what === BOOM) n.tag = "ระเบิด!";
    else if (what === GREAT) n.tag ||= "ท่าใหญ่!";
    else if (kind === "strong" && !n.tag && t - (told[unit] ?? -99) > 25) [n.tag, told[unit]] = ["ชนะทาง!", t];
    out.set(id, n);
  }
  return [...out.values()].filter((n) => n.t > tick - long);
}

export type Box = { x: number; y: number; w: number; h: number };
/** Lifts boxes (given by their middles) until none covers another; the first ones keep their places. */
export function spread(boxes: Box[]): Box[] {
  const done: Box[] = [];
  for (const b of boxes) {
    const c = { ...b };
    for (let hit; (hit = done.find((d) => covers(d, c))); ) c.y = hit.y - (hit.h + c.h) / 2;
    done.push(c);
  }
  return done;
}

const covers = (a: Box, b: Box) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.01;
const NEAR = [0, 2.5, -2.5, 5, -5, 7.5, -7.5, 10, -10, 12.5, -12.5].flatMap((x) => Array.from({ length: 21 }, (_, i) => [x, (i - 10) * 1.3])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
/** Puts each box in the free place nearest to where it belongs, clear of those taken and of each other. */
export function settle(boxes: Box[], taken: Box[]): Box[] {
  const all = [...taken];
  return boxes.map((b) => {
    const [x, y] = NEAR.find(([x, y]) => !all.some((d) => covers(d, { ...b, x: b.x + x, y: b.y + y }))) ?? [0, 0];
    const c = { ...b, x: b.x + x, y: b.y + y };
    all.push(c);
    return c;
  });
}

export const emotes: Record<string, [string, string]> = {
  laugh: ["😂", "หัวเราะ"],
  shock: ["😱", "ตกใจ"],
  evil: ["😈", "ยิ้มร้าย"],
  clap: ["👏", "ปรบมือ"],
  cry: ["😭", "ร้องไห้"],
};
/** How much of everyone's health Sol's light heals, in percent. Same as light in rules.go. */
export const heal = (seats: number, round: number) => (seats >= 5 && round >= 7 ? 12 : 25);

/** What tells players of the same team apart: the first letter of their name, or a number when that is shared too. */
export function marks(players: { team: number; name: string }[]): string[] {
  const letter = (s: string) => (s.trim().match(/^[เแโใไ]?./u)?.[0] ?? "").toUpperCase();
  return players.map((p, i) => {
    const same = players.filter((q) => q.team === p.team);
    if (same.length < 2) return "";
    if (same.filter((q) => letter(q.name) === letter(p.name)).length < 2) return letter(p.name);
    return String(players.slice(0, i + 1).filter((q) => q.team === p.team).length);
  });
}
