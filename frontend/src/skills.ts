import { BLESS, BOOM, COLS, HEAL, HIT, LEAP, PUSH } from "./rules";
import type { Battle } from "./types";

export type Skill = "whirl" | "smoke" | "stone" | "blades" | "blast" | "wave" | "mend" | "drain" | "ward" | "blow";
/** A skill or a blow to be seen on the board: from one cell to another, and of whom. */
export type Spell = { t: number; skill: Skill; from: number; to: number; kind: number; age: number };
const [EARTH, LIGHT, DARK, ZEPHYR, SOL, NYX] = [2, 4, 5, 9, 10, 11];

/** Do two cells touch? Same as dist in fight.go. */
export function touch(a: number, b: number) {
  const at = (p: number) => {
    const r = Math.floor(p / COLS);
    return [(p % COLS) - (r - (r & 1)) / 2, r];
  };
  const [q, r] = at(a),
    [q2, r2] = at(b);
  return Math.max(Math.abs(q - q2), Math.abs(r - r2), Math.abs(q + r - q2 - r2)) === 1;
}

/** Every skill used in a fight that shows for a moment. Those that last, like burning, are told by scene in rules.ts. */
export function skills(b: Battle): Spell[] {
  const out: Spell[] = [],
    cells = b.Actors.map((a) => a.Cell),
    mark: Record<number, [number, number]> = {}; // whom each one struck last, and when
  const add = (t: number, who: number, skill: Skill, from: number, to = from) => {
    if (!out.some((s) => s.t === t && s.skill === skill && s.from === from && s.to === to)) out.push({ t, skill, from, to, kind: b.Actors[who].Kind, age: b.Actors[who].Age });
  };
  // Sol wards before the first step, while everyone still stands in place.
  b.Actors.forEach((a, i) => {
    if (a.Kind === SOL) b.Actors.forEach((o, j) => o.Side === a.Side && (i === j || touch(a.Cell, o.Cell)) && add(-9, i, "ward", a.Cell, o.Cell));
  });
  let blessed = -1; // the light over a whole team has a picture of its own
  for (const [t, what, who, whom, x] of b.Log) {
    const kind = b.Actors[who].Kind;
    if (what === HIT) {
      mark[who] = [whom, t];
      add(t, who, kind === ZEPHYR ? "blades" : "blow", cells[who], cells[whom]);
      if (b.Actors[whom].Kind === EARTH) add(t, whom, "stone", cells[whom]);
    } else if (what === LEAP) {
      add(t, who, kind === NYX ? "smoke" : "whirl", cells[who]);
      add(t, who, kind === NYX ? "smoke" : "whirl", cells[who], whom);
    } else if (what === PUSH) add(t, who, "wave", cells[who], x);
    else if (what === BOOM) add(t, who, "blast", cells[who]);
    else if (what === BLESS) blessed = t;
    else if (what === HEAL && blessed !== t) {
      if (kind === LIGHT) add(t, who, "mend", cells[who], cells[whom]);
      if (kind === DARK && mark[who]?.[1] === t) add(t, who, "drain", cells[mark[who][0]], cells[who]);
    }
    if (what === 0 || what === LEAP) cells[who] = whom;
    if (what === PUSH) cells[whom] = x;
  }
  return out;
}
