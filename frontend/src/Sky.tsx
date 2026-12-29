import { useEffect, useRef } from "react";

/** The valley behind everything, in the colour of the chosen team, with sparks drifting up. */
export function Sky({ tone, quiet }: { tone: string; quiet: boolean }) {
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = paper.current!,
      g = c.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const size = () => ((c.width = innerWidth), (c.height = innerHeight));
    size();
    addEventListener("resize", size);
    const dots = Array.from({ length: innerWidth < 700 ? 26 : 70 }, () => ({ x: Math.random(), y: Math.random(), v: 0.2 + Math.random() * 0.8, r: 0.7 + Math.random() * 2, p: Math.random() * 6 }));
    let id = 0;
    const draw = (t: number) => {
      g.clearRect(0, 0, c.width, c.height);
      for (const o of dots) {
        o.y -= (o.v * 0.7) / c.height;
        if (o.y < -0.01) o.y = 1.01;
        g.globalAlpha = 0.4 + 0.35 * Math.sin(t / 400 + o.p);
        g.fillStyle = o.r > 1.8 ? "#fff1cf" : "#e9c46a";
        g.beginPath();
        g.arc(o.x * c.width + Math.sin(t / 1100 + o.p) * 14, o.y * c.height, o.r, 0, 7);
        g.fill();
      }
      if (!still) id = requestAnimationFrame(draw);
    };
    draw(0);
    return () => {
      cancelAnimationFrame(id);
      removeEventListener("resize", size);
    };
  }, []);
  return (
    <div className={`sky ${tone}${quiet ? " quiet" : ""}`} aria-hidden="true">
      <i className="valley" />
      <i className="tint" />
      <i className="rays" />
      <canvas ref={paper} />
    </div>
  );
}
