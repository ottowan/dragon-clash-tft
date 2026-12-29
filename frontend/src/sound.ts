// Small sounds made on the spot, so there is nothing to download.
let ctx: AudioContext | undefined;
export const sound = { on: localStorage.sound !== "off" };

function tone(from: number, to: number, at: number, long: number, type: OscillatorType = "sine", loud = 0.16) {
  if (!ctx) return;
  const t = ctx.currentTime + at,
    o = ctx.createOscillator(),
    v = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + long);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(loud, t + 0.015);
  v.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(v).connect(ctx.destination);
  o.start(t);
  o.stop(t + long + 0.02);
}
function noise(long: number, loud: number) {
  if (!ctx) return;
  const b = ctx.createBuffer(1, ctx.sampleRate * long, ctx.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    v = ctx.createGain();
  s.buffer = b;
  f.type = "lowpass";
  f.frequency.value = 900;
  v.gain.value = loud;
  s.connect(f).connect(v).connect(ctx.destination);
  s.start();
}
const tunes = {
  tap: () => tone(520, 700, 0, 0.07, "triangle", 0.08),
  pick: () => tone(420, 880, 0, 0.13, "triangle"),
  blow: () => {
    noise(0.55, 0.22);
    tone(240, 90, 0.1, 0.4, "sawtooth", 0.05);
  },
  cast: () => [392, 587, 880, 1175].forEach((f, i) => tone(f, f * 1.5, i * 0.09, 0.4, "sine", 0.12)),
  fall: () => tone(330, 70, 0, 0.45, "triangle", 0.16),
  grow: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.01, i * 0.11, 0.3, "triangle", 0.13)),
  turn: () => [659, 988].forEach((f, i) => tone(f, f, i * 0.13, 0.22, "sine", 0.15)),
  lose: () => [440, 370, 294].forEach((f, i) => tone(f, f, i * 0.16, 0.3, "triangle", 0.12)),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, i * 0.13, 0.34, "triangle", 0.15)),
};
export function play(name: keyof typeof tunes) {
  if (!sound.on || !ctx || ctx.state !== "running") return;
  tunes[name]();
}
/** Browsers allow sound only after a tap. */
export function wake() {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}
