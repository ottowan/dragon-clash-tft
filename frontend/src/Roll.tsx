import { useEffect, useState, type CSSProperties } from "react";
import { heroes, icon } from "./heroes";
import { play } from "./sound";
import type { Game } from "./types";

const STEPS = [90, 90, 100, 120, 140, 170, 210, 260, 350, 470]; // slowing down, 2 seconds in all
const RUN = STEPS.reduce((a, b) => a + b);
const SCENE = RUN + 1900;
/** Is the order still being drawn? Only at the very start of a game. */
export const drawing = (g: Game, offset: number) => g.Phase === "draft" && g.Round === 1 && g.At === 0 && Date.now() + offset < g.Start + SCENE;

/** Every way the emblems stand on their way to the real order, which the server has already drawn. */
function runs(order: number[]) {
  const all = [order];
  for (let k = 0; k < STEPS.length; k++) {
    const by = 1 + Math.floor(Math.random() * (order.length - 1)); // so that all of them move each time
    all.unshift([...all[0].slice(by), ...all[0].slice(0, by)]);
  }
  return all;
}

/** The emblems run about and stop in the order of picking. */
export function Roll({ g, me, offset, name, end }: { g: Game; me: number; offset: number; name: (i: number) => string; end: () => void }) {
  const n = g.Players.length,
    [rows] = useState(() => runs(g.Order.slice(0, n))),
    [step, go] = useState(0);
  const start = g.Start - offset;
  useEffect(() => {
    let at = 0;
    const ids = STEPS.map((long, k) => {
      const id = setTimeout(() => (go(k + 1), play("roll", { pitch: 1 + k * 0.05 })), start + at - Date.now());
      at += long;
      return id;
    });
    ids.push(setTimeout(() => (go(STEPS.length + 1), play("grow")), start + RUN - Date.now()), setTimeout(end, start + SCENE - Date.now()));
    return () => ids.forEach(clearTimeout);
  }, [start, end]);
  const done = step > STEPS.length,
    row = rows[Math.min(step, STEPS.length)],
    place = row.indexOf(me) + 1;
  return (
    <div className={"roll" + (done ? " done" : "")} style={{ "--n": n, "--pace": (STEPS[step - 1] ?? 90) + "ms" } as CSSProperties}>
      <section>
        <h2>สุ่มลำดับหยิบ</h2>
        <ol>
          {g.Players.map((p, i) => (
            <li key={i} className={heroes[p.Hero].key + (i === me ? " me" : "")} data-place={done ? row.indexOf(i) + 1 : undefined} style={{ left: `${(row.indexOf(i) * 100) / n}%` }}>
              <img src={icon(p.Hero)} alt="" />
              <b>{done && row.indexOf(i) + 1}</b>
              <small>{name(i)}</small>
            </li>
          ))}
        </ol>
        <p role="status">
          {done && (
            <>
              <strong>คุณหยิบคนที่ {place}</strong>
              <span>ตัวที่สองหยิบย้อนลำดับกลับ</span>
            </>
          )}
        </p>
      </section>
    </div>
  );
}
