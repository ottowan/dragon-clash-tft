import { useEffect, useRef, type ReactNode } from "react";
import type { Spot } from "./Board";
import { EDGE, Stage, warm, type Held } from "./fx";
import type { Spell } from "./skills";

export type Bearer = { cell: number; size: number; held: Held };
type Now = { tick: number; at: (cell: number) => Spot; bearers: Bearer[]; spells: Spell[] };

/** Two sheets of light: one on the ground below the fighters, one in the air over them. The health bars stay on top. */
export function Magic({ height, phone, children, ...now }: Now & { height: number; phone: boolean; children: ReactNode }) {
  const ground = useRef<HTMLCanvasElement>(null),
    air = useRef<HTMLCanvasElement>(null),
    stage = useRef<Stage>(null),
    done = useRef(now.tick - 1);
  const edge = phone ? 0 : EDGE; // a phone has no room beside the board
  useEffect(() => {
    const sheets = [ground.current!, air.current!],
      pens = sheets.map((c) => c.getContext("2d")!);
    stage.current = new Stage(pens[1], pens[0], matchMedia("(prefers-reduced-motion: reduce)").matches);
    warm();
    let scale = 1,
      id = 0,
      last = performance.now();
    const fit = () => {
      const sharp = Math.min(devicePixelRatio || 1, 1.5);
      for (const c of sheets) [c.width, c.height] = [Math.round(c.clientWidth * sharp), Math.round(c.clientHeight * sharp)];
      scale = sheets[0].width / (100 + 2 * edge);
    };
    const eye = new ResizeObserver(fit);
    eye.observe(sheets[0]);
    fit();
    const loop = (t: number) => {
      const dt = Math.min(0.1, Math.max(0, t - last) / 1000);
      last = t;
      pens.forEach((p, i) => {
        p.setTransform(1, 0, 0, 1, 0, 0);
        p.clearRect(0, 0, sheets[i].width, sheets[i].height);
        p.setTransform(scale, 0, 0, scale, edge * scale, EDGE * scale);
      });
      stage.current!.frame(dt);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      eye.disconnect();
    };
  }, [edge]);
  useEffect(() => {
    const { tick, at, bearers, spells } = now;
    bearers.forEach((b, i) => stage.current!.body(i, at(b.cell), b.size, b.held));
    // Whoever was away for a while does not see all of it at once.
    const from = Math.max(done.current, tick - 4);
    done.current = tick;
    for (const s of spells) if (s.t > from && s.t <= tick) stage.current!.cast(s, at(s.from), at(s.to));
  });
  const place = { left: `${-edge}%`, width: `${100 + 2 * edge}%`, top: `${(-EDGE / height) * 100}%`, height: `${(1 + EDGE / height) * 100}%` };
  return (
    <>
      <canvas ref={ground} className="under" style={place} aria-hidden="true" />
      {children}
      <canvas ref={air} className="above" style={place} aria-hidden="true" />
    </>
  );
}
