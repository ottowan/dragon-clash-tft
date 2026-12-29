import { memo, type CSSProperties } from "react";
import { face, heroes, hurtPose, skillSheet } from "./heroes";
import { isMage } from "./rules";

export type Move = "idle" | "eat" | "happy" | "bomb" | "frozen" | "win" | "breath" | "evolve" | "walk" | "hurt" | "fall";
const ROWS = ["idle", "eat", "happy", "bomb", "frozen", "win", "breath"];
const AGE = ["", "baby", "teen", "adult"];
const LOOPS = new Set<Move>(["idle", "happy", "win"]);
const TIME: Record<Move, number> = { idle: 1.7, happy: 0.95, win: 1.3, eat: 1.4, bomb: 1.4, frozen: 1.1, evolve: 1.7, breath: 1.3, walk: 1.7, hurt: 1.7, fall: 1.7 };
/** The frames of the casting sheets that pass for running, flinching and going down, by element. */
const POSES = { walk: [4, 5, 6, 6, 7, 6], hurt: [0, 2, 0, 0, 1, 0], fall: [12, 14, 12, 13, 3, 13] };

// Browsers keep the sheets for a week; raise this when any of them is redrawn.
const VERSION = "?1";
const strip = (sheet: string, row: number, rows: number, frames: number, seconds: number, loop: boolean, delay = 0): CSSProperties => ({
  backgroundImage: `url(/sprites/${sheet}.webp${VERSION})`,
  backgroundSize: `${frames * 100}% ${rows * 100}%`,
  backgroundPositionY: `${(row / (rows - 1)) * 100}%`,
  animation: `strip ${seconds}s steps(${frames}, jump-none) ${delay}s ${loop ? "infinite" : "1 both"}`,
});

/** A moving dragon. For "evolve", age is the one it is growing out of. */
export const Dragon = memo(function Dragon({ kind, age, move = "idle", cue = 0, late = 0, dry }: { kind: number; age: number; move?: Move; cue?: number; late?: number; dry?: boolean }) {
  if (isMage(kind)) return <Mage element={kind - 6} stars={age} move={move} cue={cue} />;
  if (move in POSES) move = "idle"; // dragons are always on the wing
  const key = heroes[kind].key;
  const style = move === "evolve" ? strip(`${key}-evolve`, age, 3, 16, TIME.evolve, false) : strip(`${key}-${AGE[age]}`, ROWS.indexOf(move), 7, 12, dry ? 0.85 : TIME[move], LOOPS.has(move), LOOPS.has(move) ? -late : 0);
  return (
    <span className="sprite pet" key={move + cue} style={style} data-move={move} data-stage={age}>
      {move === "breath" && !dry && <span className={"flame " + key} style={strip(`${key}-breath`, 0, 2, 12, TIME.breath, false)} />}
    </span>
  );
});

/** A mage stands and breathes, and acts out the casting for every blow. */
function Mage({ element, stars, move, cue }: { element: number; stars: number; move: Move; cue: number }) {
  const pose = move in POSES ? POSES[move as keyof typeof POSES][element] : -1;
  const hurt = move === "hurt" && hurtPose(element);
  const still = hurt ? { backgroundImage: `url(${hurt})`, backgroundSize: "100%" } : pose < 0 ? {} : { backgroundPosition: `${((pose % 4) * 100) / 3}% ${(Math.floor(pose / 4) * 100) / 3}%` };
  return (
    <span className={`sprite pet wizard stars${stars}`} key={move + cue} data-move={move}>
      {stars > 1 && <b />}
      <i style={{ backgroundImage: `url(${skillSheet(element)})`, ...still }} />
      <em>{"★".repeat(stars)}</em>
    </span>
  );
}

/** A small still picture, cheap enough to show dozens of. */
export function Thumb({ kind, age }: { kind: number; age: number }) {
  if (isMage(kind)) return <i className="thumb head" style={{ backgroundImage: `url(${face(kind - 6)})` }} />;
  return <i className="thumb" style={{ backgroundImage: `url(/sprites/thumbs.webp${VERSION})`, backgroundPosition: `${(age - 1) * 50}% ${kind * 20}%` }} />;
}

let loaded = false;
/** Fetch the sheets early, a couple at a time, so no dragon blinks when it first moves. */
export function preload() {
  if (loaded) return;
  loaded = true;
  const all = (kind: string) => heroes.map((h) => `/sprites/${h.key}-${kind}.webp${VERSION}`);
  const names = [...all("baby"), ...heroes.map((_, i) => skillSheet(i)), ...heroes.map((_, i) => hurtPose(i)).filter(Boolean), ...all("teen"), ...all("adult")];
  const next = () => {
    const n = names.shift();
    if (!n) return;
    const i = new Image();
    i.onload = i.onerror = next;
    i.src = n;
  };
  next();
  next();
}
