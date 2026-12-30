import { expect, test } from "vitest";
import { scene } from "./rules";
import { skills, touch } from "./skills";
import type { Battle, Event } from "./types";

const actor = (Side: number, Kind: number, Cell: number) => ({ Side, Kind, Age: 1, Cell, HP: 100, Shield: 0, Daze: 0 });
const fight = (Actors: Battle["Actors"], Log: Event[]): Battle => ({ Seats: [0, 1], Shadow: false, Winner: 0, Stars: [1, 0], Long: 2000, Share: 0, Actors, Log });
const seen = (...x: Parameters<typeof fight>) => skills(fight(...x)).filter((s) => s.skill !== "blow").map((s) => [s.t, s.skill, s.from, s.to]);

test("cells touch as on the server", () => {
  expect([23, 25, 17, 18, 31, 32].filter((c) => touch(24, c))).toHaveLength(6);
  expect([22, 26, 16, 19, 10, 24].filter((c) => touch(24, c))).toHaveLength(0);
});
test("a leap is seen where it begins and where it ends", () => {
  expect(seen([actor(0, 3, 40), actor(1, 11, 5)], [[0, 9, 0, 3, 0, 0], [0, 9, 1, 41, 0, 0]])).toEqual([[0, "whirl", 40, 40], [0, "whirl", 40, 3], [0, "smoke", 5, 5], [0, "smoke", 5, 41]]);
});
test("skills start from where everyone stands by then", () => {
  // Marin walks up, then pushes the earth dragon back, whose hide shows as it is hit
  expect(seen([actor(0, 7, 40), actor(1, 2, 24)], [[3, 0, 0, 31, 0, 0], [9, 1, 0, 1, 20, 0], [9, 4, 0, 1, 17, 0], [19, 1, 0, 1, 20, 0]])).toEqual([[9, "stone", 24, 24], [9, "wave", 31, 17], [19, "stone", 17, 17]]);
});
test("the dark drinks from the one it struck, and not from the light over its team", () => {
  expect(seen([actor(0, 5, 31), actor(1, 0, 24)], [[9, 1, 0, 1, 20, 0], [9, 2, 0, 0, 6, 0], [9, 11, 0, 0, 0, 0], [9, 2, 0, 0, 25, 0]])).toEqual([[9, "drain", 24, 31]]);
});
test("Sol wards only friends beside, and one blast is one picture", () => {
  expect(seen([actor(0, 10, 31), actor(0, 6, 32), actor(0, 1, 40), actor(1, 0, 24)], [[9, 8, 1, 3, 30, 0], [9, 8, 1, 3, 30, 0]])).toEqual([[-9, "ward", 31, 31], [-9, "ward", 31, 32], [9, "blast", 32, 32]]);
});
test("fire keeps burning for three seconds", () => {
  const b = fight([actor(0, 0, 31), actor(1, 1, 24)], [[9, 1, 0, 1, 20, 0], [10, 3, 1, 0, 3, 0]]);
  expect(scene(b, 8)[1].burn).toBe(0);
  expect(scene(b, 12)[1].burn).toBe(39);
});
