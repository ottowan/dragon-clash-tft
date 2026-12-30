import { expect, test } from "vitest";
import { counts, full, heal, hunter, marks, merges, numbers, prey, scene, settle, spread } from "./rules";
import type { Battle } from "./types";

const fight: Battle = {
  Seats: [0, 1],
  Shadow: false,
  Winner: 0,
  Stars: [1, 0],
  Long: 2000, Share: 0,
  Actors: [
    { Side: 0, Kind: 0, Age: 1, Cell: 17, HP: 100, Shield: 10, Daze: 5 },
    { Side: 1, Kind: 3, Age: 1, Cell: 2, HP: 100, Shield: 0, Daze: 0 },
  ],
  Log: [[0, 9, 1, 22, 0, 0], [4, 0, 0, 16, 0, 0], [6, 1, 0, 1, 30, 1], [6, 3, 1, 0, 3, 0], [6, 6, 1, 0, 67, 0], [9, 1, 0, 1, 30, 1], [9, 5, 0, 1, 15, 2], [20, 6, 1, 0, 0, 0], [20, 7, 1, 0, 0, 0]],
};
test("a fight can be read at any moment", () => {
  expect(scene(fight, -5)[1]).toMatchObject({ cell: 2, hp: 100, dead: -1 });
  expect(scene(fight, 6)[0]).toMatchObject({ cell: 16, walk: 4, swing: 6, aim: 1, shield: 10 });
  expect(scene(fight, 9)[1]).toMatchObject({ cell: 22, hp: 67, root: 24, hurt: 9 });
  expect(scene(fight, 99)[1]).toMatchObject({ hp: 0, dead: 20 });
});
test("blows of half a second are one growing number", () => {
  const read = (tick: number) => numbers(fight, tick, 9).map((n) => [n.x, n.kind, n.tag]);
  expect(read(6)).toEqual([[33, "strong", "ชนะทาง!"]]);
  expect(read(9)).toEqual([[63, "strong", "ชนะทาง!"]]);
  expect(numbers(fight, 30, 9)).toEqual([]);
});
test("bars and numbers make way for each other", () => {
  const at = (x: number, y: number) => ({ x, y, w: 10, h: 4 });
  expect(spread([at(50, 50), at(54, 49), at(52, 47), at(70, 50)]).map((b) => b.y)).toEqual([50, 46, 42, 50]);
  const bar = at(50, 50),
    [a, b, c] = settle([at(50, 50), at(50, 50), at(80, 50)], [bar]);
  expect(spread([bar, a, b, c])).toEqual([bar, a, b, c]); // nothing left to lift
  expect(c).toEqual(at(80, 50));
});
test("the light heals less late in big rooms", () => {
  expect([heal(4, 8), heal(5, 6), heal(5, 7), heal(6, 8)]).toEqual([25, 25, 12, 12]);
});
test("elements and merging", () => {
  expect(prey.map((_, e) => prey[hunter(e)])).toEqual([0, 1, 2, 3, 4, 5]);
  expect(counts([{ Kind: 0 }, { Kind: 6 }, { Kind: 11 }])).toEqual([2, 0, 0, 0, 0, 1]);
  const d = { ID: 1, Kind: 2, Age: 1, At: 0, HP: 1, Pow: 1 };
  expect([merges([d], { Kind: 2, Age: 1 }), merges([d], { Kind: 8, Age: 1 }), merges([{ ...d, Age: 3 }], { Kind: 2, Age: 3 })]).toEqual([true, false, false]);
  expect([full(Array(7).fill(d), 3), full(Array(8).fill(d), 3)]).toEqual([false, true]);
});

test("players of one team are told apart", () => {
  const p = (team: number, name: string) => ({ team, name });
  expect(marks([p(0, "Mali"), p(1, "Mali"), p(0, "กล้า"), p(0, "แดง")])).toEqual(["M", "", "ก", "แด"]);
  expect(marks([p(2, "mali"), p(2, "Max"), p(2, "Bo")])).toEqual(["1", "2", "B"]);
});
