import { expect, test } from "vitest";
import { cues } from "./cues";
import type { Battle, Event } from "./types";

const actor = (Side: number, Kind: number, Age: number) => ({ Side, Kind, Age, Cell: 0, HP: 100, Shield: 0, Daze: 0 });
const fight = (Log: Event[]): Battle => ({ Seats: [0, 1], Shadow: false, Winner: 0, Stars: [1, 0], Long: 2000, Share: 0, Actors: [actor(0, 0, 1), actor(0, 6, 3), actor(1, 9, 2)], Log });
const heard = (log: Event[], side = 0) => cues(fight(log), side).slice(1).map((c) => c.name);

test("the first step of a dragon is heard too", () => expect(heard([[4, 1, 0, 2, 9, 0]])).toEqual(["fire"]));
test("of blows at one moment the greatest is heard", () =>
  expect(heard([[4, 1, 0, 2, 9, 0], [4, 1, 1, 2, 30, 0], [5, 1, 2, 0, 12, 0], [6, 1, 2, 0, 12, 0]])).toEqual(["hammer", "swords"]));
test("a strong blow has a crack of its own", () => expect(heard([[4, 1, 0, 2, 30, 1]])).toEqual(["fire", "crit"]));
test("a fall sounds sad or glad by whose it is", () => {
  expect(heard([[9, 7, 2, 0, 0, 0]], 0)).toEqual(["slain"]);
  expect(heard([[9, 7, 2, 0, 0, 0]], 1)).toEqual(["fall"]);
});
test("one blast is one sound however many it hits", () => expect(heard([[9, 8, 1, 2, 30, 0], [9, 8, 1, 0, 30, 0]])).toEqual(["boom"]));
