// Every sound is made on the spot from waves and hiss, so there is nothing to download.
export const sound = { on: localStorage.sound !== "off" };

/** Where sounds are mixed: a dry way out, and one through a hall. */
export type Desk = { ctx: BaseAudioContext; dry: AudioNode; hall: AudioNode; hiss: AudioBuffer };
export function desk(ctx: BaseAudioContext): Desk {
  const rate = ctx.sampleRate;
  const buffer = (channels: number, long: number, at: (i: number) => number) => {
    const b = ctx.createBuffer(channels, rate * long, rate);
    for (let c = 0; c < channels; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * at(i / d.length);
    }
    return b;
  };
  const out = ctx.createGain(),
    press = ctx.createDynamicsCompressor(), // many blows at once get no louder than one big one
    hall = ctx.createConvolver(),
    back = ctx.createGain(),
    end = ctx.createGain(); // room to spare, so that sounds on top of each other never crackle
  out.gain.value = 0.8;
  press.threshold.value = -16;
  press.ratio.value = 6;
  press.attack.value = 0.003;
  press.release.value = 0.16;
  hall.buffer = buffer(2, 1.5, (x) => (1 - x) ** 3.5);
  back.gain.value = 0.5;
  hall.connect(back).connect(out);
  end.gain.value = 0.76;
  out.connect(press).connect(end).connect(ctx.destination);
  return { ctx, dry: out, hall, hiss: buffer(1, 2, () => 1) };
}

export type How = { loud?: number; pitch?: number; pan?: number };
type Wave = { to?: number; at?: number; long: number; loud: number; type?: OscillatorType; rise?: number };
type Air = { to?: number; at?: number; long: number; loud: number; type?: BiquadFilterType; q?: number; rise?: number };

/** What one sound is made with: waves, air, bells and steel, all through its own volume and place. */
function kit(d: Desk, { loud = 1, pitch = 1, pan = 0 }: How, wet: number) {
  const { ctx } = d,
    now = ctx.currentTime + 0.005,
    mix = ctx.createGain(),
    place = ctx.createStereoPanner(),
    send = ctx.createGain();
  mix.gain.value = loud;
  place.pan.value = pan;
  send.gain.value = wet;
  mix.connect(place).connect(d.dry);
  place.connect(send).connect(d.hall);
  const shape = (t: number, long: number, peak: number, rise: number) => {
    const v = ctx.createGain();
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(peak, t + Math.min(rise, long * 0.9));
    v.gain.exponentialRampToValueAtTime(0.0001, t + long);
    v.connect(mix);
    return v;
  };
  const slide = (p: AudioParam, from: number, to: number, t: number, long: number) => {
    p.setValueAtTime(from * pitch, t);
    p.exponentialRampToValueAtTime(to * pitch, t + long);
  };
  const wave = (from: number, { to = from, at = 0, long, loud, type = "sine", rise = 0.004 }: Wave) => {
    const o = ctx.createOscillator(),
      t = now + at;
    o.type = type;
    slide(o.frequency, from, to, t, long);
    o.connect(shape(t, long, loud, rise));
    o.start(t);
    o.stop(t + long + 0.02);
  };
  const air = (from: number, { to = from, at = 0, long, loud, type = "bandpass", q = 1, rise = 0.004 }: Air) => {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      t = now + at;
    s.buffer = d.hiss;
    s.loop = true;
    f.type = type;
    f.Q.value = q;
    slide(f.frequency, from, to, t, long);
    s.connect(f).connect(shape(t, long, loud, rise));
    s.start(t, Math.random());
    s.stop(t + long + 0.02);
  };
  /** A deep knock with a click on top, so that small speakers tell it too. */
  const thump = (f: number, loud: number, at = 0, long = 0.22) => {
    wave(f * 2.6, { to: f * 0.6, at, long, loud });
    wave(f * 4, { to: f * 1.6, at, long: long * 0.45, loud: loud * 0.4, type: "triangle" });
    air(1900, { to: 500, at, long: 0.05, loud: loud * 0.7, q: 0.6 });
  };
  const bell = (f: number, loud: number, at = 0, long = 0.7) => [1, 2, 3.01, 5.2].forEach((x, i) => wave(f * x, { at, long: long / (1 + i * 0.7), loud: loud / (1 + i * 1.6) }));
  const steel = (f: number, loud: number, at = 0, long = 0.3) => {
    [1, 1.48, 2.13, 2.87, 3.71].forEach((x, i) => wave(f * x, { to: f * x * 0.985, at, long: long / (1 + i * 0.35), loud: loud / (1.6 + i * 0.5), type: i % 2 ? "square" : "triangle", rise: 0.002 }));
    air(6200, { at, long: 0.05, loud: loud * 1.2, type: "highpass" });
  };
  /** A plucked, slightly wide note for the tunes. */
  const horn = (f: number, loud: number, at = 0, long = 0.4) => {
    wave(f * 1.004, { at, long, loud, type: "triangle", rise: 0.02 });
    wave(f * 0.996, { at, long: long * 0.8, loud: loud * 0.35, type: "sawtooth", rise: 0.03 });
    wave(f * 2, { at, long: long * 0.5, loud: loud * 0.25 });
  };
  return { wave, air, thump, bell, steel, horn };
}
type Kit = ReturnType<typeof kit>;

/** Each sound: how much of it goes through the hall, and how it is made. */
const tunes = {
  // The hand
  tap: [0, ({ wave, air }) => (wave(900, { to: 620, long: 0.045, loud: 0.09, type: "triangle" }), air(3200, { long: 0.018, loud: 0.07 }))],
  pick: [
    0.25,
    ({ air, bell, thump }) => {
      air(900, { to: 4200, long: 0.13, loud: 0.3, q: 1.4, rise: 0.07 });
      thump(120, 0.3, 0.1, 0.14);
      bell(988, 0.13, 0.11, 0.35);
      bell(1480, 0.11, 0.17, 0.45);
    },
  ],
  place: [0.12, ({ thump, air }) => (thump(105, 0.42, 0, 0.16), air(700, { to: 260, at: 0.01, long: 0.12, loud: 0.2 }))],
  free: [0.3, ({ air, wave }) => (air(2600, { to: 380, long: 0.3, loud: 0.3, q: 1.2, rise: 0.05 }), wave(520, { to: 210, long: 0.24, loud: 0.12, type: "triangle" }))],
  deal: [0.1, ({ air }) => [0, 0.055, 0.105, 0.15, 0.19].forEach((at, i) => air(2100 + i * 380, { to: 4300, at, long: 0.05, loud: 0.36, q: 1.6, rise: 0.012 }))],
  turn: [0.4, ({ bell }) => (bell(659, 0.2, 0, 0.5), bell(988, 0.22, 0.12, 0.8))],
  hurry: [0.05, ({ wave, air }) => (wave(1250, { to: 1050, long: 0.06, loud: 0.2, type: "triangle" }), air(4000, { long: 0.02, loud: 0.12 }))],
  roll: [0.1, ({ wave, air }) => (wave(760, { to: 540, long: 0.05, loud: 0.2, type: "triangle" }), air(2600, { long: 0.025, loud: 0.2 }))],
  grow: [
    0.5,
    ({ air, bell, horn, thump }) => {
      air(400, { to: 6000, long: 0.45, loud: 0.24, q: 1.5, rise: 0.36 });
      [392, 523, 659, 784].forEach((f, i) => horn(f, 0.13, i * 0.085, 0.24));
      thump(80, 0.4, 0.4, 0.35);
      [784, 1047, 1319, 1568].forEach((f, i) => bell(f, 0.12, 0.4 + i * 0.03, 1));
    },
  ],
  laugh: [0.1, ({ wave }) => [0, 0.1, 0.2, 0.3].forEach((at, i) => wave(620 - i * 45, { to: 430 - i * 35, at, long: 0.085, loud: 0.2, type: "triangle" }))],
  shock: [0.2, ({ wave }) => (wave(380, { to: 1250, long: 0.2, loud: 0.17, type: "triangle" }), wave(1250, { to: 1150, at: 0.18, long: 0.2, loud: 0.13 }))],
  evil: [0.4, ({ wave }) => [0, 0.17, 0.34].forEach((at, i) => wave(210 - i * 25, { to: 135 - i * 12, at, long: 0.16, loud: 0.16, type: "sawtooth" }))],
  clap: [0.2, ({ air }) => [0, 0.12, 0.23, 0.35, 0.46].forEach((at) => air(1500 + Math.random() * 500, { at, long: 0.06, loud: 0.55, q: 0.9, rise: 0.002 }))],
  cry: [0.25, ({ wave }) => [0, 0.24].forEach((at, i) => wave(700 - i * 90, { to: 370 - i * 50, at, long: 0.28, loud: 0.17, type: "triangle", rise: 0.04 }))],

  // Dragons breathe or bite, each in the way of its element
  fire: [
    0.18,
    ({ air, thump }) => {
      air(500, { to: 1900, long: 0.13, loud: 0.42, q: 0.8, rise: 0.05 });
      air(1700, { to: 260, at: 0.09, long: 0.27, loud: 0.5, q: 0.7, rise: 0.01 });
      thump(75, 0.4, 0.09, 0.2);
      [0.16, 0.21, 0.27].forEach((at) => air(3800, { at, long: 0.022, loud: 0.25, q: 2, rise: 0.002 }));
    },
  ],
  water: [
    0.25,
    ({ air, wave }) => {
      wave(330, { to: 900, long: 0.09, loud: 0.26 });
      wave(480, { to: 1300, at: 0.07, long: 0.08, loud: 0.22 });
      wave(700, { to: 1700, at: 0.13, long: 0.06, loud: 0.13 });
      air(2600, { to: 700, at: 0.06, long: 0.2, loud: 0.36, q: 0.8, rise: 0.01 });
    },
  ],
  earth: [
    0.12,
    ({ air, thump }) => {
      thump(62, 0.62, 0, 0.26);
      [0.05, 0.1, 0.14, 0.2].forEach((at, i) => air(620 - i * 80, { to: 300, at, long: 0.06, loud: 0.4, q: 1.6, rise: 0.003 }));
    },
  ],
  wind: [0.25, ({ air }) => (air(1100, { to: 5200, long: 0.11, loud: 0.42, q: 2.2, rise: 0.05 }), air(5200, { to: 1300, at: 0.08, long: 0.14, loud: 0.38, q: 2.4, rise: 0.02 }))],
  light: [0.5, ({ air, bell, wave }) => (wave(1900, { to: 820, long: 0.1, loud: 0.13, type: "triangle" }), bell(1175, 0.18, 0.05, 0.4), bell(1760, 0.1, 0.09, 0.4), air(7000, { at: 0.05, long: 0.1, loud: 0.07, type: "highpass" }))],
  dark: [
    0.4,
    ({ air, thump, wave }) => {
      wave(290, { to: 95, long: 0.26, loud: 0.2, type: "sawtooth" });
      wave(302, { to: 90, long: 0.26, loud: 0.18, type: "sawtooth" });
      air(380, { to: 1300, long: 0.13, loud: 0.25, q: 3, rise: 0.09 });
      thump(70, 0.32, 0.1, 0.2);
    },
  ],
  // Mages strike with what they hold
  hammer: [0.2, ({ air, steel, thump }) => (thump(64, 0.62, 0, 0.28), steel(410, 0.17, 0.005, 0.3), air(1500, { to: 300, at: 0.03, long: 0.2, loud: 0.3, q: 0.7 }))],
  staff: [0.3, ({ air, bell, thump, wave }) => (thump(120, 0.32, 0, 0.13), wave(420, { to: 1250, at: 0.02, long: 0.11, loud: 0.2 }), bell(1319, 0.07, 0.05, 0.3), air(2400, { to: 800, at: 0.03, long: 0.14, loud: 0.26 }))],
  shield: [0.15, ({ steel, thump }) => (thump(85, 0.56, 0, 0.2), steel(270, 0.15, 0, 0.2))],
  swords: [0.25, ({ air, steel }) => [0, 0.085].forEach((at, i) => (air(2300, { to: 6500, at, long: 0.075, loud: 0.38, q: 1.7, rise: 0.03 }), steel(1250 + i * 260, 0.1, at + 0.035, 0.18)))],
  orb: [0.5, ({ bell, thump }) => (thump(130, 0.26, 0, 0.12), bell(880, 0.16, 0.01, 0.35), bell(1319, 0.12, 0.05, 0.45))],
  daggers: [0.25, ({ air, steel, wave }) => (air(5200, { to: 1500, long: 0.07, loud: 0.45, q: 1.5, rise: 0.01 }), steel(1750, 0.08, 0.025, 0.12), wave(240, { to: 90, at: 0.02, long: 0.13, loud: 0.26, type: "triangle" }))],
  /** Laid over a blow that is strong against its mark. */
  crit: [0.3, ({ air, thump, wave }) => (thump(92, 0.5, 0.02, 0.2), wave(1500, { to: 500, at: 0.01, long: 0.12, loud: 0.12, type: "square" }), air(3000, { to: 900, at: 0.01, long: 0.1, loud: 0.35, q: 0.7 }))],
  heal: [0.6, ({ bell }) => [784, 988, 1319].forEach((f, i) => bell(f, 0.07, i * 0.06, 0.45))],
  freeze: [0.5, ({ air, bell }) => ([2093, 2637, 1865, 3136].forEach((f, i) => bell(f, 0.08, i * 0.035, 0.35)), air(6500, { to: 2800, long: 0.25, loud: 0.17, q: 1.5 }))],
  leap: [0.35, ({ air }) => air(450, { to: 3600, long: 0.32, loud: 0.42, q: 2.4, rise: 0.2 })],
  boom: [
    0.45,
    ({ air, thump }) => {
      thump(48, 0.9, 0, 0.55);
      air(2400, { to: 120, long: 0.65, loud: 0.75, type: "lowpass", rise: 0.005 });
      [0.18, 0.26, 0.37, 0.45].forEach((at) => air(1900, { at, long: 0.03, loud: 0.28, q: 2, rise: 0.002 }));
    },
  ],
  fall: [0.4, ({ air, thump, wave }) => (wave(410, { to: 95, long: 0.4, loud: 0.17, type: "sawtooth" }), wave(620, { to: 140, long: 0.36, loud: 0.14, type: "triangle" }), thump(58, 0.6, 0.27, 0.3), air(700, { to: 200, at: 0.28, long: 0.25, loud: 0.32, q: 0.7 }))],
  /** One of theirs is down. */
  slain: [0.35, ({ air, bell, thump }) => (thump(70, 0.62, 0, 0.28), air(2600, { to: 260, long: 0.3, loud: 0.4, q: 0.7 }), bell(1175, 0.13, 0.06, 0.4), bell(1568, 0.14, 0.13, 0.6))],

  // Great moments
  start: [
    0.5,
    ({ air, horn, thump }) => {
      thump(56, 0.75, 0, 0.35);
      thump(56, 0.75, 0.2, 0.35);
      thump(50, 0.95, 0.42, 0.6);
      [196, 294, 392].forEach((f) => horn(f, 0.14, 0.42, 0.8));
      air(5000, { to: 2500, at: 0.42, long: 0.7, loud: 0.17, type: "highpass" });
    },
  ],
  win: [
    0.5,
    ({ air, bell, horn, thump }) => {
      [523, 523, 523, 659, 784].forEach((f, i) => (horn(f, 0.17, [0, 0.12, 0.24, 0.36, 0.52][i], 0.2), horn(f * 0.75, 0.09, [0, 0.12, 0.24, 0.36, 0.52][i], 0.2)));
      [523, 659, 784, 1047].forEach((f) => horn(f, 0.13, 0.72, 1.1));
      thump(60, 0.75, 0.72, 0.5);
      air(6000, { to: 3500, at: 0.72, long: 1, loud: 0.18, type: "highpass" });
      [1568, 2093, 2637].forEach((f, i) => bell(f, 0.07, 0.85 + i * 0.1, 0.8));
    },
  ],
  lose: [0.5, ({ horn, thump }) => ([392, 370, 330, 262].forEach((f, i) => (horn(f, 0.17, i * 0.21, i === 3 ? 0.9 : 0.26), horn(f * 0.6, 0.09, i * 0.21, i === 3 ? 0.9 : 0.26))), thump(52, 0.55, 0.63, 0.5))],
  draw: [0.4, ({ horn }) => (horn(440, 0.16, 0, 0.3), horn(440, 0.16, 0.26, 0.6), horn(330, 0.1, 0.26, 0.6))],
  champion: [
    0.6,
    ({ air, bell, horn, thump }) => {
      const line = [[392, 0], [523, 0.16], [659, 0.32], [784, 0.48], [659, 0.72], [784, 0.88]];
      line.forEach(([f, at]) => (horn(f, 0.17, at, 0.26), horn(f / 2, 0.1, at, 0.26)));
      [0, 0.48, 0.88].forEach((at) => thump(60, 0.6, at, 0.3));
      [262, 523, 659, 784, 1047].forEach((f) => horn(f, 0.12, 1.12, 1.7));
      thump(48, 0.9, 1.12, 0.7);
      air(6000, { to: 3000, at: 1.12, long: 1.5, loud: 0.2, type: "highpass" });
      [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => bell(f, 0.07, 1.25 + i * 0.09, 0.9));
    },
  ],
  // The team skills, in the order of the heroes: fire, water, earth, wind, light, dark
  cast0: [0.5, ({ air, horn, thump }) => (air(300, { to: 2800, long: 0.42, loud: 0.45, q: 0.9, rise: 0.34 }), thump(55, 0.8, 0.38, 0.45), air(2500, { to: 220, at: 0.38, long: 0.6, loud: 0.55, q: 0.6 }), [294, 440, 587].forEach((f) => horn(f, 0.12, 0.38, 0.7)))],
  cast1: [0.6, ({ air, bell }) => ([2637, 2093, 1760, 1397, 1175, 880].forEach((f, i) => bell(f, 0.12, i * 0.065, 0.6)), air(7000, { to: 1800, long: 0.5, loud: 0.26, q: 1.4, rise: 0.05 }), bell(587, 0.2, 0.42, 1.1), bell(3136, 0.08, 0.42, 0.7))],
  cast2: [0.45, ({ air, horn, thump }) => ([0, 0.14, 0.28].forEach((at, i) => thump(70 - i * 7, 0.55 + i * 0.15, at, 0.32)), [0.1, 0.2, 0.33, 0.42, 0.5].forEach((at) => air(520, { to: 280, at, long: 0.09, loud: 0.42, q: 1.5 })), [196, 294, 392].forEach((f) => horn(f, 0.14, 0.3, 0.8)))],
  cast3: [0.5, ({ air, bell }) => ([0, 0.18, 0.36].forEach((at, i) => air(700 + i * 300, { to: 4200 + i * 900, at, long: 0.3, loud: 0.42, q: 2.4, rise: 0.14 })), [784, 988, 1319, 1568].forEach((f, i) => bell(f, 0.11, 0.25 + i * 0.07, 0.6)))],
  cast4: [0.7, ({ bell, horn }) => ([523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, 0.14, i * 0.08, 0.9)), [523, 784, 1047].forEach((f) => horn(f, 0.1, 0.42, 1)), bell(2093, 0.12, 0.46, 1.1))],
  cast5: [0.6, ({ air, thump, wave }) => (air(260, { to: 1700, long: 0.45, loud: 0.38, q: 3, rise: 0.38 }), [110, 131, 156].forEach((f) => wave(f * 2, { to: f, at: 0.1, long: 0.9, loud: 0.11, type: "sawtooth", rise: 0.3 })), thump(46, 0.85, 0.44, 0.6), wave(930, { to: 220, at: 0.44, long: 0.6, loud: 0.14, type: "triangle" }))],
} satisfies Record<string, [number, (k: Kit) => unknown]>;
export type Tune = keyof typeof tunes;
export const names = Object.keys(tunes) as Tune[];

/** How much each is turned up, measured so that blows are equal, taps stay low and great moments stand out. */
export const levels: Record<Tune, number> = { tap: 6.81, pick: 1.18, place: 2.15, free: 2.58, deal: 4.41, turn: 1.15, hurry: 5.64, roll: 4.6, grow: 1.42, laugh: 2.14, shock: 2.41, evil: 3.19, clap: 2.92, cry: 2, fire: 1.16, water: 1.57, earth: 2.4, wind: 3.43, light: 1.23, dark: 2.09, hammer: 2.08, staff: 1.95, shield: 2.35, swords: 2.37, orb: 1.44, daggers: 3.32, crit: 1.34, heal: 1.43, freeze: 1.82, leap: 2.39, boom: 2.6, fall: 1.98, slain: 1.78, start: 1.11, win: 1.31, lose: 1.33, draw: 1.32, champion: 1.06, cast0: 1.07, cast1: 1.38, cast2: 1.37, cast3: 2.6, cast4: 1.54, cast5: 1.02 };
/** Puts a sound on a desk: the one of the game, or one that only measures. */
export function put(d: Desk, name: Tune, how: How = {}) {
  const [wet, make] = tunes[name] as [number, (k: Kit) => unknown];
  make(kit(d, { ...how, loud: (how.loud ?? 1) * levels[name] }, wet));
}

/** Tunes stay in key. */
const steady: Partial<Record<Tune, 1>> = { turn: 1, grow: 1, start: 1, win: 1, lose: 1, draw: 1, champion: 1, cast0: 1, cast1: 1, cast2: 1, cast3: 1, cast4: 1, cast5: 1 };
let main: Desk | undefined, live: AudioContext | undefined;
export function play(name: Tune, how: How = {}) {
  if (!sound.on || !main || live?.state !== "running") return;
  // No two blows are quite the same, so that a long fight does not sound like a machine.
  put(main, name, { ...how, pitch: (how.pitch ?? 1) * (name in steady ? 1 : 0.96 + Math.random() * 0.08) });
}
/** Browsers allow sound only after a tap. */
export function wake() {
  if (!live) main = desk((live = new AudioContext()));
  if (live.state === "suspended") void live.resume();
}
