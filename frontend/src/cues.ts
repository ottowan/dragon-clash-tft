import { BLESS, BOOM, BOSS, DIE, GREAT, HEAL, HIT, HOLD, LEAP } from "./rules";
import type { How, Tune } from "./sound";
import type { Battle } from "./types";

/** By kind, as in rules.ts: the breath or bite of a dragon, then the weapon of a mage. */
const blows: Tune[] = ["fire", "water", "earth", "wind", "light", "dark", "hammer", "staff", "shield", "swords", "orb", "daggers"];
/** The three great moves of the boss. */
const great: Tune[] = ["fire", "light", "boom"];
export const SHOUT = -12;
const FROZEN = 3;
export type Cue = How & { t: number; name: Tune; who: number };

/** What is to be heard of a fight. Not every blow: at most one in 0.2 seconds, the one that matters most, so each can be told apart. */
export function cues(b: Battle, side: number): Cue[] {
  const out: Cue[] = [{ t: SHOUT, name: "start", who: -1 }],
    last: Record<string, number> = {},
    best = new Map<number, { worth: number; cue: Cue; strong: boolean }>();
  const once = (key: string, gap: number, cue: Cue) => {
    if (cue.t - (last[key] ?? -99) < gap) return;
    last[key] = cue.t;
    out.push(cue);
  };
  for (const [t, what, who, whom, , extra] of b.Log) {
    const a = b.Actors[who];
    if (what === HIT) {
      const worth = a.Age * 2 + (extra > 0 ? 3 : 0) + (a.Side === side ? 1 : 0),
        beat = Math.floor(t / 2);
      if (worth <= (best.get(beat)?.worth ?? 0)) continue;
      // The grown ones sound bigger and deeper.
      best.set(beat, { worth, strong: extra > 0, cue: { t, name: a.Kind === BOSS ? "hammer" : blows[a.Kind], who: whom, loud: [0, 0.5, 0.7, 0.95][a.Age], pitch: [0, 1.18, 1, 0.82][a.Age] } });
    } else if (what === DIE) once("die" + a.Side, 2, { t, name: a.Side === side ? "fall" : "slain", who, pitch: [0, 1.15, 1, 0.85][a.Age] });
    else if (what === BOOM) once("boom" + who, 1, { t, name: "boom", who });
    else if (what === GREAT) once("great" + extra, 4, { t, name: great[extra], who: whom, pitch: 0.75 });
    else if (what === BLESS) out.push({ t, name: "heal", who });
    else if (what === LEAP) once("leap", 2, { t, name: "leap", who, loud: 0.8 });
    else if (what === HEAL && a.Kind % 6 === 4) once("heal", 10, { t, name: "heal", who: whom, loud: 0.7 });
    else if (what === HOLD && extra === FROZEN) once("freeze", 4, { t, name: "freeze", who: whom });
  }
  for (const { cue, strong } of best.values()) {
    out.push(cue);
    if (strong) once("crit", 5, { t: cue.t, name: "crit", who: cue.who, loud: 0.75 });
  }
  return out.sort((x, y) => x.t - y.t);
}
