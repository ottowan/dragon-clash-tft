import type { Spot } from "./Board";
import { BOSS, reachOf } from "./rules";
import type { Spell } from "./skills";

/** The light of each element, from its heart to its rim; the seventh is the rainbow dragon's. */
type Tint = readonly [string, string, string];
const tints: Tint[] = [
  ["#fff0b0", "#ff8c22", "#d8260f"],
  ["#eafcff", "#48b6ff", "#1a55e0"],
  ["#fff2c4", "#e0a94a", "#8a5a22"],
  ["#f2fffb", "#58f0cd", "#12a085"],
  ["#fffde8", "#ffd54a", "#ff9820"],
  ["#fbe6ff", "#b752ff", "#5a14b8"],
  ["#ffffff", "#ff7ad0", "#6a7dff"],
];
const [FIRE, WATER, EARTH, WIND, LIGHT, DARK] = tints;
const BLOOD: Tint = ["#ffe0ea", "#ff3d7f", "#8a0f5a"];
const LEAF: Tint = ["#efffd0", "#7ed348", "#2f7a22"];
const tintOf = (kind: number) => tints[kind === BOSS ? 6 : kind % 6];

type Pen = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const ease = (k: number) => 1 - (1 - k) ** 3;
/** Up quickly, down slowly. */
const swell = (k: number, up = 0.18) => (k < up ? k / up : 1 - (k - up) / (1 - up));

/* Pictures: each is painted once and then stamped. */
const cache = new Map<string, HTMLCanvasElement>();
function paint(name: string, size: number, draw: (c: Pen, r: number) => void) {
  let p = cache.get(name);
  if (!p) {
    p = document.createElement("canvas");
    p.width = p.height = size;
    const c = p.getContext("2d")!;
    c.translate(size / 2, size / 2);
    draw(c, size / 2);
    cache.set(name, p);
  }
  return p;
}
function radial(c: Pen, r: number, stops: [number, string][], x = 0, y = 0) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([at, colour]) => g.addColorStop(at, colour));
  return g;
}
const glow = (colour: string, heart = "#fff") =>
  paint("glow" + colour + heart, 128, (c, r) => {
    c.fillStyle = radial(c, r, [[0, heart], [0.14, heart], [0.32, colour + "b0"], [0.62, colour + "38"], [1, colour + "00"]]);
    c.fillRect(-r, -r, 2 * r, 2 * r);
  });
/** A lump of fire, smoke or mist. */
const cloud = (colour: string, n: number) =>
  paint("cloud" + colour + n, 128, (c, r) => {
    for (let i = 0; i < 22; i++) {
      const a = rnd(0, TAU),
        d = rnd(0, r * 0.52),
        s = rnd(r * 0.2, r * 0.46);
      const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
      c.fillStyle = radial(c, s, [[0, colour + "52"], [1, colour + "00"]], x, y);
      c.fillRect(-r, -r, 2 * r, 2 * r);
    }
  });
const streak = (colour: string) =>
  paint("streak" + colour, 128, (c, r) => {
    c.scale(1, 0.16);
    c.fillStyle = radial(c, r, [[0, "#fff"], [0.25, "#fff"], [0.5, colour + "c0"], [1, colour + "00"]]);
    c.fillRect(-r, -r, 2 * r, 2 * r);
  });
const twinkle = (colour: string) =>
  paint("twinkle" + colour, 128, (c, r) => {
    c.fillStyle = radial(c, r * 0.5, [[0, colour + "a0"], [1, colour + "00"]]);
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.fillStyle = "#fff";
    for (const long of [1, 0.45]) {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const d = i % 2 ? r * 0.06 : r * 0.94 * (i % 4 ? long : 1),
          a = (i * TAU) / 8;
        c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      c.fill();
      c.rotate(TAU / 8);
      c.scale(0.5, 0.5);
    }
  });
const hoop = (colour: string) =>
  paint("hoop" + colour, 256, (c, r) => {
    c.fillStyle = radial(c, r, [[0, colour + "00"], [0.62, colour + "00"], [0.82, colour + "70"], [0.9, "#ffffff"], [0.94, colour + "90"], [1, colour + "00"]]);
    c.fillRect(-r, -r, 2 * r, 2 * r);
  });
/** The magic circle on the ground. */
const rune = (colour: string) =>
  paint("rune" + colour, 320, (c, r) => {
    c.fillStyle = radial(c, r * 0.95, [[0, colour + "50"], [0.6, colour + "20"], [0.97, colour + "48"], [1, colour + "00"]]);
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.strokeStyle = "#fff";
    c.shadowColor = colour;
    c.shadowBlur = 14;
    const circle = (d: number, w: number) => (c.beginPath(), (c.lineWidth = w), c.arc(0, 0, r * d, 0, TAU), c.stroke());
    circle(0.9, 4);
    circle(0.74, 2);
    circle(0.34, 2.5);
    for (const turn of [0, TAU / 6]) {
      c.beginPath();
      for (let i = 0; i < 3; i++) c.lineTo(Math.cos(turn + (i * TAU) / 3) * r * 0.74, Math.sin(turn + (i * TAU) / 3) * r * 0.74);
      c.closePath();
      c.lineWidth = 2.5;
      c.stroke();
    }
    for (let i = 0; i < 18; i++) {
      c.save();
      c.rotate((i * TAU) / 18);
      c.translate(r * 0.82, 0);
      c.beginPath();
      c.lineWidth = 2.5;
      c.moveTo(-6, -5 + (i % 3) * 3);
      c.lineTo(5, i % 2 ? 6 : -6);
      c.lineTo(5 - (i % 4) * 3, 4);
      c.stroke();
      c.restore();
    }
  });
/** A blade's path through the air: thin at its ends, white at its edge. */
const crescent = (t: Tint) =>
  paint("crescent" + t[1], 256, (c, r) => {
    const arc = (thick: number, colour: string, blur: number) => {
      c.shadowColor = t[1];
      c.shadowBlur = blur;
      c.fillStyle = colour;
      c.beginPath();
      c.arc(0, 0, r * 0.78, -1.25, 1.25);
      c.quadraticCurveTo(r * (0.78 - thick) * 1.55, 0, Math.cos(-1.25) * r * 0.78, Math.sin(-1.25) * r * 0.78);
      c.fill();
    };
    arc(0.34, t[2] + "90", 22);
    arc(0.24, t[1] + "d0", 14);
    arc(0.1, "#ffffff", 8);
  });
const bubble = (t: Tint) =>
  paint("bubble" + t[1], 256, (c, r) => {
    const d = r * 0.9;
    c.beginPath();
    c.arc(0, 0, d, 0, TAU);
    c.clip();
    c.strokeStyle = t[0] + "60";
    c.lineWidth = 1.6;
    const s = r * 0.17;
    for (let row = -5; row < 6; row++)
      for (let col = -5; col < 6; col++) {
        c.beginPath();
        for (let i = 0; i < 7; i++) c.lineTo((col + (row & 1) / 2) * s * 1.73 + Math.sin((i * TAU) / 6) * s, row * s * 1.5 + Math.cos((i * TAU) / 6) * s);
        c.stroke();
      }
    c.globalCompositeOperation = "destination-in"; // the net shows only toward the rim
    c.fillStyle = radial(c, d, [[0, "#0000"], [0.5, "#0002"], [1, "#000"]]);
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = radial(c, d, [[0, t[1] + "10"], [0.6, t[1] + "1c"], [0.86, t[1] + "70"], [0.96, "#ffffffe0"], [1, t[1] + "80"]]);
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.fillStyle = radial(c, r * 0.36, [[0, "#ffffffc0"], [1, "#ffffff00"]], -r * 0.36, -r * 0.46);
    c.fillRect(-r, -r, 2 * r, 2 * r);
  });
const ICE: Tint = ["#f4fdff", "#8fdcff", "#2b7fd6"];
/** One crystal of six sides: three can be seen, with a cut point on top. */
function crystal(c: Pen, x: number, foot: number, tall: number, wide: number, lean: number, clear: number) {
  c.save();
  c.translate(x, foot);
  c.rotate(lean);
  const [l, m, n, o] = [-wide, -wide * 0.38, wide * 0.45, wide]; // the four upright edges
  const neck = [-tall * 0.7, -tall * 0.62, -tall * 0.66, -tall * 0.76];
  const face = (points: [number, number][], top: string, low: string) => {
    const g = c.createLinearGradient(0, -tall, wide * 0.4, 0);
    g.addColorStop(0, top);
    g.addColorStop(1, low);
    c.fillStyle = g;
    c.beginPath();
    points.forEach((p) => c.lineTo(...p));
    c.closePath();
    c.fill();
  };
  c.globalAlpha = clear;
  c.shadowColor = "#5fc4ff";
  c.shadowBlur = 16;
  face([[l, neck[0]], [m * 0.2, -tall], [o, neck[3]], [o * 0.86, 0], [l * 0.86, 0]], "#c9f1ff", "#2f8fe0");
  c.shadowBlur = 0;
  face([[l, neck[0]], [m, neck[1]], [m * 0.9, 4], [l * 0.86, 0]], "#ffffff", "#8bd3fa");
  face([[m, neck[1]], [n, neck[2]], [n * 0.9, 5], [m * 0.9, 4]], "#bfeaff", "#4aa6ea");
  face([[n, neck[2]], [o, neck[3]], [o * 0.86, 0], [n * 0.9, 5]], "#6cbcf2", "#1b5cb4");
  face([[l, neck[0]], [m * 0.2, -tall], [m, neck[1]]], "#ffffff", "#d8f5ff");
  face([[m, neck[1]], [m * 0.2, -tall], [n, neck[2]]], "#f2fcff", "#9adcfb");
  face([[n, neck[2]], [m * 0.2, -tall], [o, neck[3]]], "#a9defa", "#4b9fe2");
  c.globalAlpha = Math.min(1, clear * 1.5);
  c.strokeStyle = "#ffffff";
  c.lineJoin = "round";
  const line = (w: number, ...points: [number, number][]) => (c.beginPath(), (c.lineWidth = w), points.forEach((p) => c.lineTo(...p)), c.stroke());
  line(1.6, [m * 0.9, 4], [m, neck[1]], [m * 0.2, -tall]);
  line(1, [n * 0.9, 5], [n, neck[2]], [m * 0.2, -tall]);
  line(1, [l, neck[0]], [m, neck[1]], [n, neck[2]], [o, neck[3]]);
  line(1.3, [l * 0.86, 0], [l, neck[0]], [m * 0.2, -tall], [o, neck[3]]);
  // light caught inside
  c.globalAlpha = clear * 0.8;
  line(wide * 0.09, [l * 0.72, neck[0] * 0.92], [l * 0.66, -tall * 0.2]);
  line(1, [m * 0.5, -tall * 0.5], [n * 0.5, -tall * 0.38], [n * 0.2, -tall * 0.24]);
  c.restore();
}
const FOOT = 0.84; // where the ground is in the pictures of ice, from the middle down
/** The crystals behind the one that is frozen. */
const iceBack = () =>
  paint("iceBack", 384, (c, r) => {
    [[-74, 236, 25, -0.3], [78, 214, 25, 0.32], [-34, 296, 32, -0.1], [40, 280, 31, 0.13], [2, 318, 30, 0.01]].forEach(([x, tall, wide, lean]) => crystal(c, x, r * FOOT - 10, tall, wide, lean, 0.92));
  });
/** The clear block it stands in, with small crystals at its feet. */
const iceFront = () =>
  paint("iceFront", 384, (c, r) => {
    crystal(c, 0, r * FOOT, 262, 84, 0, 0.2);
    [[-102, 92, 17, -0.55], [106, 84, 16, 0.58], [-78, 128, 19, -0.3], [82, 116, 19, 0.32], [-46, 70, 16, -0.12], [52, 62, 16, 0.14], [6, 46, 15, 0.03]].forEach(([x, tall, wide, lean]) => crystal(c, x, r * FOOT + 14 - Math.abs(x) * 0.1, tall, wide, lean, 0.95));
  });
/** Six arms that branch, as frost grows. */
function flake(c: Pen, r: number, w: number) {
  const arm = (long: number, wide: number, deep: number) => {
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(long, 0);
    c.stroke();
    if (deep)
      for (const at of [0.34, 0.56, 0.77])
        for (const way of [-1, 1]) {
          c.save();
          c.translate(long * at, 0);
          c.rotate((way * TAU) / 6);
          arm(long * (0.95 - at) * 0.62, wide * 0.62, deep - 1);
          c.restore();
        }
  };
  c.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * TAU) / 6);
    arm(r, w, 2);
    c.restore();
  }
}
const snow = () =>
  paint("snow", 256, (c, r) => {
    c.strokeStyle = "#fff";
    c.shadowColor = ICE[1];
    c.shadowBlur = 12;
    flake(c, r * 0.88, 5);
  });
/** Frost creeping over the ground. */
const frost = () =>
  paint("frost", 384, (c, r) => {
    c.fillStyle = radial(c, r, [[0, "#e9fbffd0"], [0.45, "#9fe0ff90"], [0.8, "#58b4f040"], [1, "#58b4f000"]]);
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.strokeStyle = "#ffffffc0";
    c.shadowColor = ICE[1];
    c.shadowBlur = 6;
    flake(c, r * 0.95, 4);
    c.rotate(TAU / 12);
    flake(c, r * 0.72, 3);
  });
const splinter = (n: number) =>
  paint("splinter" + n, 96, (c, r) => {
    const g = c.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, "#9fe0ffd0");
    g.addColorStop(1, "#2f80d0c0");
    const p = [[-0.85, 0.1 - n * 0.1], [-0.1, -0.45 + n * 0.08], [0.9, -0.1 + n * 0.07], [0.05, 0.4 - n * 0.05]];
    c.fillStyle = g;
    c.strokeStyle = "#fff";
    c.lineWidth = 3;
    c.beginPath();
    p.forEach(([x, y]) => c.lineTo(x * r, y * r));
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.lineWidth = 1.5;
    c.moveTo(p[0][0] * r, p[0][1] * r);
    c.lineTo(p[2][0] * r, p[2][1] * r);
    c.stroke();
  });
/** Thorny roots coiled around a body: the half behind it, or the half before it. */
const roots = (near: boolean) =>
  paint("roots" + near, 384, (c, r) => {
    const foot = r * 0.8;
    const coil = (start: number, turns: number, tall: number, wide: number, thick: number) => {
      const at = (k: number): [number, number, number] => {
        const q = start + k * turns * TAU,
          out = r * wide * (1.25 - 0.45 * k);
        return [Math.cos(q) * out, foot - tall * k ** 0.85 + Math.sin(q) * out * 0.3, Math.sin(q)];
      };
      for (const [w, colour, up] of [[1.35, "#1d1208", 0], [1, "#5b3c1c", 0], [0.6, "#8a6430", -0.16], [0.26, "#a9c95a", -0.32]] as const)
        for (let k = 0; k < 1; k += 0.006) {
          const [x, y, z] = at(k),
            [x2, y2] = at(k + 0.0075),
            fat = thick * (1 - k * 0.72);
          if (z >= 0 !== near) continue;
          c.strokeStyle = colour;
          c.lineCap = "round";
          c.lineWidth = fat * w;
          c.beginPath();
          c.moveTo(x, y + fat * up);
          c.lineTo(x2, y2 + fat * up);
          c.stroke();
        }
      for (let k = 0.05, i = 0; k < 0.98; k += 0.05, i++) {
        const [x, y, z] = at(k);
        if (z >= 0 !== near) continue;
        c.save();
        c.translate(x, y - thick * 0.3);
        c.rotate(i % 2 ? -2.2 : -0.9);
        const long = i % 3 ? 30 : 17;
        const g = c.createLinearGradient(0, 0, long, 0);
        g.addColorStop(0, i % 3 ? "#2c6b22" : "#6a4a22");
        g.addColorStop(1, i % 3 ? "#b6ea6e" : "#f0dcae");
        c.fillStyle = g;
        c.strokeStyle = "#16300f";
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(0, -4);
        c.quadraticCurveTo(long * 0.45, i % 3 ? -13 : -4, long, 0);
        c.quadraticCurveTo(long * 0.45, i % 3 ? 11 : 4, 0, 4);
        c.fill();
        c.stroke();
        c.restore();
      }
    };
    coil(0.4, 1.7, r * 1.05, 0.62, 25);
    coil(3.4, 1.35, r * 0.8, 0.66, 20);
  });
const rock = (n: number) =>
  paint("rock" + n, 64, (c, r) => {
    const g = c.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, "#fff3cf");
    g.addColorStop(0.45, "#d9a45a");
    g.addColorStop(1, "#6b4520");
    c.fillStyle = g;
    c.strokeStyle = "#2c1a0a";
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const d = r * (0.6 + 0.3 * Math.abs(Math.sin(i * 2.3 + n * 1.7)));
      c.lineTo(Math.cos((i * TAU) / 6) * d, Math.sin((i * TAU) / 6) * d);
    }
    c.closePath();
    c.fill();
    c.stroke();
  });
const bead = () =>
  paint("bead", 64, (c, r) => {
    c.fillStyle = radial(c, r * 0.8, [[0, "#ffffff"], [0.3, "#bfeaff"], [0.75, "#3f9ff0d0"], [1, "#3f9ff000"]], -r * 0.15, -r * 0.2);
    c.fillRect(-r, -r, 2 * r, 2 * r);
  });

/** Paints everything before the fight, so that the first blow does not stutter. */
export function warm() {
  for (const t of tints) {
    crescent(t);
    for (const colour of t) {
      glow(colour);
      for (let n = 0; n < 3; n++) cloud(colour, n);
    }
    for (const picture of [hoop, rune, streak, twinkle]) picture(t[1]);
  }
  for (const t of [EARTH, LIGHT, WATER]) bubble(t);
  for (let n = 0; n < 4; n++) rock(n);
  for (const picture of [iceBack, iceFront, snow, frost, bead]) picture();
  for (const near of [true, false]) roots(near);
  for (let n = 0; n < 4; n++) splinter(n);
  for (const colour of ICE) glow(colour);
  hoop(ICE[1]);
  twinkle(ICE[1]);
  rune(LEAF[1]);
}

/* What moves */
type Mote = {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  fall?: number; // pull to the ground
  drag?: number;
  from: number; // size at birth
  to: number; // and at its end
  life: number;
  wait?: number;
  look: HTMLCanvasElement | [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  loud?: number;
  turn?: number;
  spin?: number;
  solid?: boolean; // lies over what is behind it, instead of adding light
  along?: boolean; // points where it flies
  low?: boolean; // on the ground, below the fighters
  age?: number;
};
type Act = { age: number; long: number; draw: (k: number, dt: number, age: number) => void };
export type Held = { burn: boolean; slow: boolean; root: boolean; ice: boolean; daze: boolean; shield: boolean; dead: boolean };
type Body = { x: number; y: number; w: number; since: Partial<Record<keyof Held, number>>; held: Held; due: number };

const MOST = 900;
export const EDGE = 12; // how far the sheet reaches beyond the board

export class Stage {
  private motes: Mote[] = [];
  private acts: Act[] = [];
  private bodies = new Map<number, Body>();
  private clock = 0;
  constructor(
    private air: Pen,
    private ground: Pen,
    private calm: boolean,
  ) {}

  /** Tells where a fighter is and what lies on it. */
  body(id: number, p: Spot, size: number, held: Held) {
    const o = this.bodies.get(id);
    if (!o) return void this.bodies.set(id, { x: p.x, y: p.y, w: p.w * size, held, since: {}, due: Math.random() });
    [o.held, o.w] = [held, p.w * size];
    this.aims.set(id, p);
  }
  private aims = new Map<number, Spot>();

  private mote(m: Mote) {
    if (this.motes.length < MOST) this.motes.push({ ...m, age: -(m.wait ?? 0) });
  }
  private many(n: number, f: (i: number) => Mote) {
    for (let i = 0; i < n; i++) this.mote(f(i));
  }
  private act(long: number, draw: Act["draw"], wait = 0) {
    this.acts.push({ age: -wait, long, draw });
  }
  private stamp(c: Pen, look: HTMLCanvasElement, x: number, y: number, w: number, h: number, loud: number, turn = 0, solid = false) {
    if (loud <= 0.01 || w <= 0 || h <= 0) return;
    c.globalAlpha = Math.min(1, loud);
    c.globalCompositeOperation = solid ? "source-over" : "lighter";
    if (!turn) return c.drawImage(look, x - w / 2, y - h / 2, w, h);
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.drawImage(look, -w / 2, -h / 2, w, h);
    c.restore();
  }
  private circle(x: number, y: number, size: number, colour: string, long: number, wait = 0) {
    const way = Math.random() < 0.5 ? 1 : -1;
    this.act(
      long,
      (k, _, age) => {
        const c = this.ground,
          s = size * ease(Math.min(1, k * 4));
        c.save();
        c.translate(x, y);
        c.scale(1, 0.42);
        this.stamp(c, rune(colour), 0, 0, s, s, 1.25 * Math.min(1, (1 - k) * 2.6), way * age * 1.6 + 0.01);
        c.restore();
      },
      wait,
    );
  }
  /** Sparks thrown out of one point. */
  private sparks(x: number, y: number, n: number, t: Tint, speed: number, size: number, way?: number, wide = TAU) {
    this.many(n, () => {
      const a = (way ?? 0) + rnd(-wide / 2, wide / 2),
        v = speed * rnd(0.35, 1);
      return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.2, fall: speed * 0.9, from: size * rnd(0.7, 1.3), to: size * 0.3, life: rnd(0.25, 0.55), look: streak(t[1]), along: true };
    });
  }
  private flash(x: number, y: number, size: number, colour: string, life = 0.22, loud = 0.8) {
    this.mote({ x, y, from: size * 0.55, to: size, life, look: glow(colour), loud });
  }
  private wave(x: number, y: number, size: number, colour: string, long = 0.5, low = true) {
    this.act(long, (k) => this.stamp(low ? this.ground : this.air, hoop(colour), x, y, size * ease(k), size * ease(k) * (low ? 0.42 : 1), (1 - k) * 1.1));
  }
  private motesUp(x: number, y: number, w: number, n: number, look: HTMLCanvasElement, wait = 0) {
    this.many(n, () => ({ x: x + rnd(-0.5, 0.5) * w, y: y + rnd(-0.1, 0.25) * w, vy: -w * rnd(0.5, 1.5), vx: rnd(-0.1, 0.1) * w, from: w * rnd(0.12, 0.3), to: 0, life: rnd(0.5, 1), wait: wait + rnd(0, 0.35), look, spin: rnd(-2, 2) }));
  }
  private slash(x: number, y: number, size: number, t: Tint, way: number, wait = 0, loud = 1) {
    this.act(
      loud < 1 ? 0.3 : 0.48,
      (k) => {
        for (let i = 3; i >= 0; i--) {
          const q = Math.max(0, ease(k) - i * 0.09);
          this.stamp(this.air, crescent(t), x, y, size, size * 0.8, loud * (1 - k) * (i ? 0.3 / i : 1.1) * Math.min(1, k * 8), way - 1.25 + q * 1.7);
        }
      },
      wait,
    );
  }

  /** Something thrown along a bow: it glows, leaves a trail, and calls back when it lands. */
  private flight(a: Spot, b: Spot, t: Tint, long: number, size: number, bow: number, trail: (x: number, y: number) => void, land?: () => void, wait = 0) {
    const mid = [(a.x + b.x) / 2 - (b.y - a.y) * bow, (a.y + b.y) / 2 + (b.x - a.x) * bow];
    let landed = false,
      owed = 0;
    this.act(
      long,
      (k, dt) => {
        const at = (q: number) => [(1 - q) ** 2 * a.x + 2 * q * (1 - q) * mid[0] + q * q * b.x, (1 - q) ** 2 * a.y + 2 * q * (1 - q) * mid[1] + q * q * b.y];
        const [x, y] = at(k);
        this.stamp(this.air, glow(t[1], t[0]), x, y, size * 1.9, size * 1.9, 1);
        this.stamp(this.air, glow(t[0]), x, y, size, size, 1);
        for (owed += dt * 70; owed > 1; owed--) {
          const [px, py] = at(Math.max(0, k - (Math.random() * dt) / long));
          trail(px, py);
        }
        if (k > 0.86 && !landed) {
          landed = true;
          land?.();
        }
      },
      wait,
    );
  }

  /** One skill or blow, from one place to another. */
  cast(s: Spell, from: Spot, to: Spot) {
    const w = to.w,
      a = { ...from, y: from.y - from.w * 0.42 },
      b = { ...to, y: to.y - to.w * 0.42 },
      way = Math.atan2(b.y - a.y, b.x - a.x),
      floor = to.y + w * 0.06;
    if (this.calm) return this.flash(b.x, b.y, w * 1.4, tintOf(s.kind)[1], 0.4);
    switch (s.skill) {
      case "blow":
        return this.blow(s, a, b, way);
      case "blades":
        this.slash(b.x, b.y, w * 1.9, WIND, way + 0.5);
        this.slash(b.x, b.y, w * 1.9, WIND, way + Math.PI - 0.5, 0.13);
        this.sparks(b.x, b.y, 12, WIND, w * 7, w * 0.6, way, 2);
        return this.flash(b.x, b.y, w * 1.5, WIND[1]);
      case "whirl":
        this.circle(to.x, floor, w * 2, WIND[1], 0.9);
        if (s.from !== s.to) this.flight(a, b, WIND, 0.24, w * 0.7, 0.14, (x, y) => this.mote({ x, y, vx: rnd(-1, 1) * w, vy: rnd(-1, 1) * w, from: w * 0.7, to: w * 0.2, life: 0.4, look: cloud(WIND[1], 0), loud: 0.8 }));
        this.act(0.9, (k, _, age) => {
          const loud = swell(k, 0.2);
          // A funnel of rings of wind: the far half is drawn dim, the near one bright.
          const c = this.air;
          c.globalCompositeOperation = "lighter";
          c.lineCap = "round";
          for (let i = 0; i < 15; i++) {
            const h = (i / 15 + age * 0.35) % 1,
              r = w * (0.12 + h * h * 0.62) * ease(Math.min(1, k * 3)),
              q = i * 2.1 - age * (17 - h * 6),
              x = to.x + Math.sin(age * 9 + h * 5) * w * 0.07 * h,
              y = floor - h * w * 1.75;
            for (const [thick, colour, much] of [[0.17, WIND[2], 0.4], [0.09, WIND[1], 0.6], [0.028, "#ffffff", 0.95]] as const) {
              c.strokeStyle = colour;
              c.lineWidth = w * thick * (0.6 + h * 0.7);
              c.globalAlpha = loud * much * Math.sin(Math.PI * Math.min(1, h + 0.12));
              c.beginPath();
              c.ellipse(x, y, r, r * 0.3, 0, q, q + 3.6);
              c.stroke();
            }
          }
        });
        return this.many(12, () => ({ x: to.x + rnd(-0.5, 0.5) * w, y: floor, vx: rnd(-2.4, 2.4) * w, vy: rnd(-0.5, 0) * w, drag: 3, from: w * 0.4, to: w * 1.1, life: rnd(0.4, 0.8), look: cloud("#bff5e6", 1), loud: 0.35 }));
      case "smoke":
        this.circle(to.x, floor, w * 2, DARK[1], 0.9);
        if (s.from !== s.to) this.flight(a, b, DARK, 0.2, w * 0.6, -0.14, (x, y) => this.mote({ x, y, from: w * 0.8, to: w * 0.2, life: 0.45, look: cloud(DARK[2], 1), solid: true, loud: 0.8 }), () => (this.slash(b.x, b.y, w * 2, DARK, -0.7), this.flash(b.x, b.y, w * 1.8, DARK[1])));
        this.many(18, () => {
          const q = rnd(0, TAU);
          return { x: b.x, y: b.y, vx: Math.cos(q) * w * rnd(0.8, 2.6), vy: Math.sin(q) * w * rnd(0.5, 1.6) - w * 0.4, drag: 3.4, from: w * 0.5, to: w * rnd(0.9, 1.5), life: rnd(0.5, 0.95), look: cloud(Math.random() < 0.5 ? "#1d0838" : "#43158a", 2), solid: true, loud: 0.85, spin: rnd(-1.5, 1.5), turn: q };
        });
        return this.motesUp(b.x, b.y, w, 10, twinkle(DARK[1]));
      case "stone":
        this.flash(b.x, b.y, w * 1.3, EARTH[1]);
        this.act(0.45, (k) => this.stamp(this.air, bubble(EARTH), b.x, b.y, w * (1.1 + 0.25 * ease(k)), w * (1.1 + 0.25 * ease(k)), (1 - k) * 0.9));
        return this.many(14, (i) => ({ x: b.x, y: b.y, vx: rnd(-3.4, 3.4) * w, vy: -w * rnd(1.8, 4.8), fall: w * 12, from: w * rnd(0.18, 0.4), to: w * 0.16, life: rnd(0.55, 0.85), look: rock(i % 4), solid: true, spin: rnd(-9, 9), turn: i }));
      case "blast":
        return this.blast(b.x, b.y, floor, w);
      case "wave":
        this.circle(to.x, floor, w * 2.1, WATER[1], 0.9);
        return this.flight(a, b, WATER, 0.24, w * 0.8, 0.08, (x, y) => (this.mote({ x, y, vx: rnd(-1, 1) * w, vy: rnd(-1.4, 0.6) * w, fall: w * 5, from: w * 0.75, to: w * 0.25, life: 0.42, look: cloud(WATER[2], 0), loud: 0.8 }), this.mote({ x, y, vx: rnd(-1.4, 1.4) * w, vy: rnd(-2.6, 0) * w, fall: w * 9, from: w * 0.16, to: w * 0.08, life: 0.5, look: bead(), solid: true })), () => {
          this.flash(b.x, b.y, w * 1.8, WATER[2], 0.22, 0.6);
          this.wave(to.x, floor, w * 2.8, WATER[1], 0.6);
          this.many(30, () => {
            const q = rnd(0, TAU);
            return { x: to.x + Math.cos(q) * w * 0.3, y: floor + Math.sin(q) * w * 0.12, vx: Math.cos(q) * w * rnd(0.8, 2), vy: -w * rnd(3, 6.4), fall: w * 13, from: w * rnd(0.12, 0.26), to: w * 0.08, life: rnd(0.55, 0.9), look: bead(), solid: true };
          });
          this.many(16, () => ({ x: to.x + rnd(-0.35, 0.35) * w, y: floor, vx: rnd(-1, 1) * w, vy: -w * rnd(1.5, 4.2), fall: w * 7, from: w * 0.5, to: w, life: rnd(0.4, 0.7), look: cloud(WATER[2], 1), loud: 0.6 }));
        });
      case "mend": {
        const land = () => {
          this.circle(to.x, floor, w * 1.7, LIGHT[1], 0.8);
          this.act(0.8, (k) => this.stamp(this.air, glow(LIGHT[1]), to.x, floor - w * 0.6, w * 0.95, w * 2.6, swell(k) * 0.5));
          this.motesUp(to.x, floor - w * 0.2, w, 9, twinkle(LIGHT[1]));
          this.motesUp(to.x, floor - w * 0.2, w, 7, glow(LEAF[1]));
        };
        if (s.from === s.to) return land();
        return this.flight(a, b, LIGHT, 0.32, w * 0.42, 0.22, (x, y) => this.mote({ x: x + rnd(-0.08, 0.08) * w, y: y + rnd(-0.08, 0.08) * w, vy: rnd(-0.4, 0.4) * w, from: w * rnd(0.2, 0.42), to: 0, life: rnd(0.3, 0.6), look: Math.random() < 0.4 ? twinkle(LIGHT[1]) : glow(LIGHT[1]) }), land);
      }
      case "drain":
        for (let i = 0; i < 4; i++) this.flight(a, b, BLOOD, 0.42, w * 0.3, (i - 1.5) * 0.24, (x, y) => this.mote({ x, y, from: w * 0.36, to: w * 0.05, life: 0.32, look: cloud(BLOOD[1], i % 3), loud: 1 }), i ? undefined : () => (this.flash(b.x, b.y, w * 1.5, BLOOD[1], 0.35), this.motesUp(b.x, b.y, w * 0.8, 6, glow(BLOOD[1]))), i * 0.05);
        return this.flash(a.x, a.y, w, BLOOD[2], 0.3);
      case "ward":
        this.circle(to.x, floor, w * 2, LIGHT[1], 1.2);
        if (s.from !== s.to) this.flight(a, b, LIGHT, 0.28, w * 0.36, 0.18, (x, y) => this.mote({ x, y, from: w * 0.3, to: 0, life: 0.45, look: twinkle(LIGHT[1]) }));
        this.act(1, (k) => {
          const q = 1.55 * w * (k < 0.25 ? ease(k * 4) * 1.08 : 1.08 - 0.08 * Math.min(1, (k - 0.25) * 6));
          this.stamp(this.air, bubble(LIGHT), b.x, b.y - w * 0.05, q, q, Math.min(1, (1 - k) * 3));
        }, 0.12);
        return this.motesUp(to.x, floor, w, 8, twinkle(LIGHT[1]), 0.15);
    }
  }
  private blast(x: number, y: number, floor: number, w: number) {
    this.mote({ x, y, from: w * 2, to: w * 4.6, life: 0.32, look: glow(FIRE[2], FIRE[1]), loud: 0.85 });
    this.wave(x, floor, w * 4.6, FIRE[1], 0.6);
    this.wave(x, y, w * 3.2, FIRE[0], 0.4, false);
    this.circle(x, floor, w * 2.8, FIRE[1], 1);
    const fire: Mote["look"] = [cloud(FIRE[0], 0), cloud(FIRE[1], 1), cloud(FIRE[2], 2)];
    this.many(34, () => {
      const q = rnd(0, TAU),
        v = w * rnd(1, 6.5);
      return { x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v * 0.75 - w, drag: 3.6, from: w * rnd(0.7, 1.3), to: w * rnd(0.5, 1), life: rnd(0.35, 0.8), look: fire, loud: 0.4, turn: q, spin: rnd(-2, 2) };
    });
    this.many(14, () => ({ x: x + rnd(-0.6, 0.6) * w, y, vx: rnd(-0.8, 0.8) * w, vy: -w * rnd(0.8, 2), drag: 1, from: w * 0.7, to: w * 1.9, life: rnd(0.8, 1.3), wait: rnd(0.12, 0.35), look: cloud("#1c1014", 0), solid: true, loud: 0.35, spin: rnd(-1, 1) }));
    this.sparks(x, y, 34, FIRE, w * 13, w * 0.65);
  }
  /** A common blow: thrown from afar, or struck up close. */
  private blow(s: Spell, a: Spot, b: Spot, way: number) {
    const t = tintOf(s.kind),
      w = b.w,
      big = 0.65 + s.age * 0.22,
      el = s.kind === BOSS ? 6 : s.kind % 6;
    const land = () => {
      this.flash(b.x, b.y, w * 1.15 * big, t[1], 0.18, 0.5); // quieter than any skill: many land at once
      this.sparks(b.x, b.y, 4 + 3 * s.age, t, w * 6 * big, w * 0.5 * big, way, 2.4);
      if (el === 0) this.many(7, () => ({ x: b.x, y: b.y, vx: rnd(-2, 2) * w, vy: rnd(-2.4, 0.8) * w, drag: 4, from: w * 0.75 * big, to: w * 0.3, life: rnd(0.25, 0.5), look: [cloud(FIRE[0], 0), cloud(FIRE[1], 1), cloud(FIRE[2], 2)] }));
      else if (el === 1) this.many(8, () => ({ x: b.x, y: b.y, vx: rnd(-2.4, 2.4) * w, vy: -w * rnd(0.6, 3.2), fall: w * 11, from: w * 0.17 * big, to: w * 0.07, life: rnd(0.35, 0.6), look: bead(), solid: true }));
      else if (el === 2) this.many(5, (i) => ({ x: b.x, y: b.y, vx: rnd(-2.6, 2.6) * w, vy: -w * rnd(1, 3.2), fall: w * 13, from: w * 0.17 * big, to: w * 0.08, life: rnd(0.35, 0.6), look: rock(i % 4), solid: true, spin: rnd(-8, 8), turn: i }));
      else if (el === 5) this.many(6, () => ({ x: b.x, y: b.y, vx: rnd(-1.5, 1.5) * w, vy: rnd(-1.6, 0.8) * w, drag: 3, from: w * 0.5, to: w * big, life: rnd(0.3, 0.55), look: cloud(DARK[2], 1), solid: true, loud: 0.8 }));
      else this.motesUp(b.x, b.y, w * 0.8, 4, twinkle(t[1]));
      if (s.age === 3) this.wave(b.x, b.y, w * 2, t[1], 0.32, false);
    };
    if (reachOf(s.kind) > 1)
      return this.flight(a, b, t, 0.2, w * 0.5 * big, rnd(-0.08, 0.08), (x, y) => this.mote({ x, y, vx: rnd(-0.5, 0.5) * w, vy: rnd(-0.5, 0.5) * w, from: w * 0.62 * big, to: w * 0.12, life: rnd(0.16, 0.34), look: cloud(Math.random() < 0.5 ? t[1] : t[2], 1), loud: 1 }), land);
    this.slash(b.x, b.y, w * 1.75 * big, t, way + rnd(-0.6, 0.6), 0, 0.65);
    land();
  }

  /** One tongue of fire, licking to and fro. */
  private tongue(c: Pen, x: number, y: number, wide: number, tall: number, seed: number) {
    const t = this.clock * 7 + seed,
      h = tall * (0.82 + 0.13 * Math.sin(t * 1.7) + 0.09 * Math.sin(t * 2.9)),
      sway = wide * (0.55 * Math.sin(t) + 0.3 * Math.sin(t * 2.3));
    for (const [k, low, high, much] of [[1, "#ff4a12", "#c4160800", 0.85], [0.68, "#ff9a1c", "#ff5a1200", 0.95], [0.38, "#fff2a0", "#ffc23a00", 1]] as const) {
      const [a, q] = [wide * k, h * k],
        g = c.createLinearGradient(0, y, 0, y - q);
      g.addColorStop(0, low);
      g.addColorStop(0.55, low);
      g.addColorStop(1, high);
      c.fillStyle = g;
      c.globalAlpha = much;
      c.globalCompositeOperation = "source-over";
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x - a * 1.3, y, x - a * 0.9 + sway * 0.2, y - q * 0.45, x + sway, y - q);
      c.bezierCurveTo(x + a * 0.7 + sway * 0.5, y - q * 0.55, x + a * 1.3, y - q * 0.1, x, y);
      c.fill();
    }
  }
  /** Bands that run around a fighter: behind it on the lower sheet, before it on the upper. */
  private ribbon(x: number, y: number, r: number, turn: number, t: Tint, thick: number, loud: number) {
    const n = 16,
      long = 2.5;
    for (const start of [turn, turn + Math.PI])
      for (const [k, colour, much] of [[1.7, t[2], 0.5], [1, t[1], 0.75], [0.35, "#ffffff", 0.95]] as const)
        for (let i = 0; i < n; i++) {
          const q = start + (i / n) * long,
            c = Math.sin(q + long / n / 2) > 0 ? this.air : this.ground;
          c.globalCompositeOperation = "source-over";
          c.globalAlpha = loud * much * Math.sin((Math.PI * (i + 0.5)) / n);
          c.strokeStyle = colour;
          c.lineCap = "butt";
          c.lineWidth = thick * k * Math.sin((Math.PI * (i + 0.7)) / (n + 0.4));
          c.beginPath();
          c.ellipse(x, y, r, r * 0.34, 0, q, q + long / n + 0.02);
          c.stroke();
        }
  }

  /** The cold strikes: frost shoots over the ground and ice springs up. */
  private freeze(x: number, floor: number, w: number) {
    this.flash(x, floor - w * 0.5, w * 2.6, ICE[1], 0.28, 0.9);
    this.wave(x, floor, w * 3.4, ICE[1], 0.5);
    this.act(0.55, (k) => this.stamp(this.air, snow(), x, floor - w * 0.55, w * (0.9 + 1.3 * ease(k)), w * (0.9 + 1.3 * ease(k)), (1 - k) * 1.1, k * 0.7 + 0.01));
    this.many(14, () => {
      const q = rnd(0, TAU);
      return { x, y: floor - w * 0.1, vx: Math.cos(q) * w * rnd(2, 4), vy: Math.sin(q) * w * rnd(0.6, 1.4), drag: 4, from: w * 0.4, to: w * rnd(0.9, 1.4), life: rnd(0.5, 0.9), look: cloud("#8fd4ff", 1), loud: 0.2 };
    });
  }
  /** And lets go: the block bursts into splinters. */
  private thaw(x: number, floor: number, w: number) {
    this.flash(x, floor - w * 0.5, w * 2, ICE[1], 0.2, 0.8);
    this.wave(x, floor, w * 2.4, ICE[1], 0.4);
    this.many(26, (i) => {
      const q = rnd(0, TAU),
        up = rnd(0.05, 1.15);
      return { x: x + Math.cos(q) * w * 0.35, y: floor - up * w, vx: Math.cos(q) * w * rnd(1.4, 4.6), vy: -w * rnd(0.6, 4), fall: w * 13, from: w * rnd(0.16, 0.46), to: w * 0.1, life: rnd(0.45, 0.8), look: splinter(i % 4), solid: true, turn: q, spin: rnd(-11, 11) };
    });
    this.motesUp(x, floor - w * 0.3, w * 1.1, 12, twinkle(ICE[1]));
    this.many(8, () => ({ x: x + rnd(-0.4, 0.4) * w, y: floor - rnd(0, 0.8) * w, vx: rnd(-1, 1) * w, vy: -w * rnd(0, 0.5), drag: 2, from: w * 0.5, to: w * 1.3, life: rnd(0.5, 0.9), look: cloud("#d8f4ff", 0), loud: 0.35 }));
  }

  /** What lies on a fighter for a while. */
  private hold(o: Body, dt: number) {
    const { x, w, held, since } = o,
      floor = o.y + w * 0.05;
    const cold = held.ice && !held.dead;
    if (cold !== (since.ice !== undefined) && !this.calm) this[cold ? "freeze" : "thaw"](x, floor, w);
    if (held.dead) return void (since.ice = undefined);
    for (const k of Object.keys(held) as (keyof Held)[]) since[k] = held[k] ? (since[k] ?? this.clock) : undefined;
    const on = (k: keyof Held) => Math.min(1, (this.clock - since[k]!) / 0.25);
    const often = (n: number) => !this.calm && Math.random() < n * dt;
    const under = (look: HTMLCanvasElement, size: number, loud: number, turn = 0) => {
      const c = this.ground;
      c.save();
      c.translate(x, floor);
      c.scale(1, 0.42);
      this.stamp(c, look, 0, 0, size, size, loud, turn);
      c.restore();
    };
    if (held.shield) {
      const q = w * 1.3 * (1 + 0.02 * Math.sin(this.clock * 3 + x));
      this.stamp(this.air, bubble(WATER), x, o.y - w * 0.4, q, q, 0.42 * on("shield"));
    }
    if (held.burn) {
      under(glow(FIRE[2], FIRE[1]), w * 1.7, 0.7 + 0.15 * Math.sin(this.clock * 17 + x));
      const up = ease(on("burn"));
      for (let i = 0; i < 5; i++) this.tongue(this.ground, x + (i - 2) * w * 0.19, floor - w * 0.06, w * 0.2, w * (1.02 - Math.abs(i - 2) * 0.16) * up, i * 1.9 + x);
      for (let i = 0; i < 6; i++) this.tongue(this.air, x + (i - 2.5) * w * 0.17, floor + w * (0.1 - Math.abs(i - 2.5) * 0.035), w * 0.15, w * (i % 2 ? 0.5 : 0.36) * up, i * 2.7 + x);
      if (often(14)) this.mote({ x: x + rnd(-0.4, 0.4) * w, y: floor - w * 0.3, vx: rnd(-0.5, 0.5) * w, vy: -w * rnd(1.2, 2.2), from: w * 0.12, to: 0, life: rnd(0.5, 0.9), look: glow(FIRE[1]) });
    }
    if (held.slow) {
      under(glow(WATER[2], WATER[1]), w * 1.8, 0.8 * on("slow"));
      for (const p of [0, 0.5]) {
        const k = (this.clock * 0.8 + p) % 1;
        under(hoop(WATER[1]), w * (0.5 + k * 1.3), (1 - k) * 1.2);
      }
      this.ribbon(x, floor - w * 0.2, w * 0.56, -this.clock * 4, WATER, w * 0.1, on("slow"));
      this.ribbon(x, floor - w * 0.48, w * 0.48, 2 - this.clock * 4.6, WATER, w * 0.075, on("slow"));
      if (often(12)) this.mote({ x: x + rnd(-0.5, 0.5) * w, y: o.y - w * rnd(0.3, 0.8), fall: w * 4, from: w * 0.14, to: w * 0.08, life: 0.5, look: bead(), solid: true });
    }
    if (held.root) {
      under(rune(LEAF[1]), w * 1.55, 0.9 * on("root"), this.clock * 0.8);
      const k = ease(on("root")),
        size = w * 1.45;
      for (const near of [false, true]) {
        const c = near ? this.air : this.ground,
          look = roots(near),
          s = look.width;
        c.globalAlpha = 1;
        c.globalCompositeOperation = "source-over";
        if (k > 0.02) c.drawImage(look, 0, s * 0.95 * (1 - k), s, s * 0.95 * k, x - size / 2, floor + w * 0.18 - size * 0.95 * k, size, size * 0.95 * k);
      }
      if (often(5)) this.mote({ x: x + rnd(-0.5, 0.5) * w, y: floor - rnd(0, 0.6) * w, vy: -w * 0.5, from: w * 0.16, to: 0, life: 0.8, look: glow(LEAF[1]) });
    }
    if (held.ice) {
      const k = Math.min(1, (this.clock - since.ice!) / 0.16),
        up = k < 1 ? ease(k) * 1.12 : 1 + 0.12 * Math.max(0, 1 - (this.clock - since.ice! - 0.16) / 0.1); // springs up a little too far
      under(frost(), w * 2.5 * ease(k), 0.95);
      const stand = (c: Pen, look: HTMLCanvasElement, size: number, loud: number) => this.stamp(c, look, x, floor + size * up * (0.5 - (1 + FOOT) / 2), size, size * up, loud, 0, true);
      stand(this.ground, iceBack(), w * 1.95, 0.95);
      stand(this.air, iceFront(), w * 1.85, 1);
      const shine = (this.clock * 1.1 + x) % 1.6;
      if (shine < 1) this.stamp(this.air, twinkle(ICE[1]), x - w * 0.3 + shine * w * 0.55, floor - w * (1.15 - shine * 0.5), w * 0.75, w * 0.75, Math.sin(shine * Math.PI), shine);
      if (often(12)) this.mote({ x: x + rnd(-0.7, 0.7) * w, y: floor - rnd(0.1, 1.2) * w, vy: w * 0.25, from: w * rnd(0.12, 0.26), to: 0, life: rnd(0.4, 0.8), look: Math.random() < 0.4 ? snow() : twinkle(ICE[1]), spin: rnd(-2, 2) });
      if (often(6)) this.mote({ x: x + rnd(-0.6, 0.6) * w, y: floor + w * 0.05, vx: rnd(-0.8, 0.8) * w, from: w * 0.5, to: w * 1.2, life: 0.9, look: cloud("#9fdcff", 2), loud: 0.14 });
    }
    if (held.daze) {
      this.ribbon(x, o.y - w * 0.8, w * 0.42, this.clock * 5, DARK, w * 0.07, on("daze"));
      for (let i = 0; i < 4; i++) {
        const q = this.clock * 3.4 + (i * TAU) / 4,
          near = (Math.sin(q) + 1) / 2;
        this.stamp(this.air, twinkle(i % 2 ? LIGHT[1] : DARK[1]), x + Math.cos(q) * w * 0.4, o.y - w * 0.78 + Math.sin(q) * w * 0.12, w * (0.34 + near * 0.22), w * (0.34 + near * 0.22), 0.6 + near * 0.6, this.clock * 2);
      }
    }
  }

  /** Moves everything on and draws it. Pens are set to the units of the board already. */
  frame(dt: number) {
    this.clock += dt;
    for (const [id, o] of this.bodies) {
      const to = this.aims.get(id);
      if (to) {
        const k = 1 - Math.exp(-dt * 9);
        o.x += (to.x - o.x) * k;
        o.y += (to.y - o.y) * k;
      }
      this.hold(o, dt);
    }
    this.acts = this.acts.filter((a) => (a.age += dt) < a.long);
    for (const a of [...this.acts]) if (a.age >= 0) a.draw(a.age / a.long, dt, a.age);
    this.motes = this.motes.filter((m) => (m.age! += dt) < m.life);
    // What covers comes first, so that light shines over it.
    for (const solid of [true, false])
      for (const m of this.motes) {
        if (!!m.solid !== solid || m.age! < 0) continue;
        const slow = Math.exp(-(m.drag ?? 0) * dt);
        m.vx = (m.vx ?? 0) * slow;
        m.vy = (m.vy ?? 0) * slow + (m.fall ?? 0) * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const k = m.age! / m.life,
          size = m.from + (m.to - m.from) * ease(k),
          look = Array.isArray(m.look) ? m.look[Math.min(2, Math.floor(k * 3.2))] : m.look;
        this.stamp(m.low ? this.ground : this.air, look, m.x, m.y, size, size, (m.loud ?? 1) * Math.min(1, (1 - k) * 2), m.along ? Math.atan2(m.vy, m.vx) + 0.001 : (m.turn ?? 0) + (m.spin ?? 0) * m.age!, solid);
      }
  }
}
