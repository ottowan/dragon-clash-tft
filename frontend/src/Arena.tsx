import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Board, sheet, stand, usePhone } from "./Board";
import { Dragon, type Move } from "./Dragon";
import { Beast } from "./Beast";
import { cues } from "./cues";
import { BLESS, BOOM, BOSS, boss, CELLS, grade, GREAT, HIT, LEAP, nameOf, numbers, reachOf, recent, scene, settle, spread, tint } from "./rules";
import { play } from "./sound";
import type { Battle } from "./types";

/** Tenths of a second since the first blow; negative while the teams walk in. */
export function useTick(start: number, offset: number, end: number) {
  const read = () => Math.min(end, Math.floor((Date.now() + offset - start) / 100));
  const [tick, set] = useState(read);
  useEffect(() => {
    const id = setInterval(() => set(Math.min(end, Math.floor((Date.now() + offset - start) / 100))), 50);
    return () => clearInterval(id);
  }, [start, offset, end]);
  return tick;
}

const FLOAT = 9;
const HIDDEN = 15; // how long the wind dragon and Nyx cannot be aimed at, as on the server
export function Arena({ b, me, tick }: { b: Battle; me: number; tick: number }) {
  const phone = usePhone(),
    { spot, height } = sheet(phone),
    side = b.Seats[0] === me ? 0 : 1; // we always stand at the bottom
  const units = scene(b, tick),
    now = Math.max(0, tick);
  const held = (until: number) => tick >= 0 && until > now;
  const over = tick >= b.Long / 100;
  const track = useMemo(() => cues(b, side), [b, side]),
    heard = useRef(tick - 1);
  const at = (cell: number) => spot(side ? CELLS - 1 - cell : cell);
  useEffect(() => {
    // A page that was away for a while does not play all it missed at once.
    const from = Math.max(heard.current, tick - 4);
    heard.current = tick;
    for (const c of track) if (c.t > from && c.t <= tick) play(c.name, { ...c, pan: c.who < 0 ? 0 : (at(units[c.who].cell).x - 50) / 70 });
  });
  const ours = new Set(units.filter((u, i) => u.dead < 0 && b.Actors[i].Side === side).map((u) => (side ? CELLS - 1 - u.cell : u.cell)));
  const theirs = new Set(units.filter((u, i) => u.dead < 0 && b.Actors[i].Side !== side).map((u) => (side ? CELLS - 1 - u.cell : u.cell)));
  // Health bars and numbers lie above all the fighters and make way for each other.
  const alive = units.flatMap((u, i) => (u.dead < 0 && b.Actors[i].Kind !== BOSS ? [{ i, p: at(u.cell), age: b.Actors[i].Age }] : [])).sort((a, c) => c.p.y - a.p.y || a.i - c.i);
  const bars = spread(alive.map(({ p, age }) => ({ x: p.x, y: p.y - p.w * [0, 0.8, 1.08, 1.38][age], w: [0, 8, 9.6, 11.4][age], h: phone ? 3.7 : 2.7 }))).map((q, k) => ({ ...q, i: alive[k].i }));
  const floats = numbers(b, tick, FLOAT * 2); // the ones just gone still hold their places, so the rest do not jump
  const pops = settle(
    floats.map((n) => {
      const p = at(units[n.unit].cell),
        size = (n.kind === "strong" ? 4.4 : n.kind === "" || n.kind === "heal" ? 3.4 : 2.7) * (phone ? 1.25 : 1);
      return { x: p.x + n.side * p.w * 0.3, y: p.y - p.w * 0.4, w: size * 0.66 * (String(n.x).length + 0.7), h: size * (n.tag ? 1.6 : 1.15) };
    }),
    bars,
  ).flatMap((q, k) => (floats[k].t > tick - FLOAT ? [{ ...q, n: floats[k] }] : []));
  const beast = b.Actors.findIndex((a) => a.Kind === BOSS),
    shout = beast < 0 ? undefined : recent(b, tick, 12).find(([e]) => e[1] === GREAT)?.[0];
  return (
    <Board label="สนามสู้" look={(c) => (ours.has(c) ? "ours" : theirs.has(c) ? "theirs" : "")}>
      {units.map((u, i) => {
        const a = b.Actors[i],
          p = at(u.cell),
          target = u.aim >= 0 ? at(units[u.aim].cell) : undefined;
        const left = target && Math.abs(target.x - p.x) > 1 ? target.x < p.x : a.Side !== side;
        const swing = u.dead < 0 && tick - u.swing < FLOAT,
          won = over && u.dead < 0 && b.Winner === a.Side;
        const walks = tick - u.walk < 5 && u.walk > u.swing;
        const move: Move = u.dead >= 0 ? "fall" : won ? "win" : walks ? "walk" : swing ? "breath" : tick - u.hurt < 4 ? "hurt" : "idle";
        const reach = reachOf(a.Kind) === 1 && target && swing ? 0.36 : 0;
        return (
          <div
            key={i}
            className={`unit ${tint(a.Kind)}${a.Kind === BOSS ? " boss" : ""}${shout && a.Kind === BOSS ? " raging" : ""}${a.Side === side ? "" : " foe"}${u.dead >= 0 ? " dead" : ""}${held(u.ice) ? " iced" : ""}${tick < HIDDEN && (a.Kind === 3 || a.Kind === 11) ? " unseen" : ""}`}
            data-hp={u.hp}
            style={{ ...stand(p, height, a.Age), zIndex: a.Kind === BOSS ? 6 : u.dead >= 0 ? 5 : 10 + Math.round(p.y / 2), "--back": left ? "7%" : "-7%", "--lx": target ? `${((target.x - p.x) * reach * 100) / (p.w * 1.3)}%` : "0%", "--ly": target ? `${((target.y - p.y) * reach * 100) / (p.w * 1.3)}%` : "0%" } as CSSProperties}
          >
            <i className="aura" />
            <span className={"body" + (left !== (a.Kind === BOSS) ? " flip" : "") + (tick - u.hurt < 2 ? " hurt" : "")}>
              <span className={swing && reach ? "lunge" : ""} key={swing ? u.swing : "calm"}>
                {a.Kind === BOSS ? <Beast pose={u.dead >= 0 ? "down" : swing || shout ? "roar" : "stand"} /> : <Dragon kind={a.Kind} age={a.Age} move={move} dry late={i * 0.23} />}
              </span>
            </span>
          </div>
        );
      })}
      {bars.map(({ i, x, y }) => {
        const a = b.Actors[i],
          u = units[i];
        return (
          <span key={"l" + i} className={`life over age${a.Age}${a.Side === side ? "" : " foe"}`} style={{ left: `${x}%`, top: `${(y / height) * 100}%` }} aria-label={`${nameOf(a.Kind)} ${grade(a)} เลือด ${u.hp}`}>
            <i style={{ width: `${(100 * u.hp) / a.HP}%` }} />
            {u.shield > 0 && <em style={{ width: `${Math.min(100, (100 * u.shield) / a.HP)}%` }} />}
            <b>{u.hp}</b>
            <u>{(held(u.ice) ? (a.Daze > now ? "💫" : "❄️") : "") + (held(u.root) ? "💢" : "") + (held(u.slow) ? "💧" : "")}</u>
          </span>
        );
      })}
      {recent(b, tick, 4).map(([e, k]) => {
        if (e[1] === LEAP || e[1] === BOOM) {
          const p = at(units[e[2]].cell);
          return <i key={k} className={`burst ${tint(b.Actors[e[2]].Kind)}`} style={{ left: `${p.x}%`, top: `${((p.y - p.w * 0.3) / height) * 100}%` }} />;
        }
        if (e[1] !== HIT && e[1] !== GREAT) return null;
        if (e[1] === GREAT && e[5] !== 1) {
          const p = at(units[e[3]].cell);
          return <i key={k} className="burst rainbow" style={{ left: `${p.x}%`, top: `${((p.y - p.w * 0.2) / height) * 100}%` }} />;
        }
        const a = b.Actors[e[2]],
          f = at(units[e[2]].cell),
          t = at(units[e[3]].cell);
        const far = reachOf(a.Kind) > 1;
        const [x1, y1, x2, y2] = [f.x, f.y - f.w * (a.Kind === BOSS ? 1.5 : 0.3 + a.Age * 0.12), t.x, t.y - t.w * 0.4];
        const key = tint(a.Kind) + (e[1] === GREAT ? " beam" : "");
        return far ? (
          <i key={k} className={`shot ${key} age${a.Age}`} style={{ left: `${x1}%`, top: `${(y1 / height) * 100}%`, width: `${Math.hypot(x2 - x1, y2 - y1)}%`, rotate: `${Math.atan2(y2 - y1, x2 - x1)}rad` }} />
        ) : (
          <i key={k} className={`slash ${key} age${a.Age}`} style={{ left: `${x2}%`, top: `${(y2 / height) * 100}%`, rotate: `${(k % 5) * 35 - 70}deg` }} />
        );
      })}
      {recent(b, tick, 14).map(([e, k]) =>
        e[1] !== BLESS ? null : (
          <Fragment key={k}>
            {units.map((u, i) => {
              if (b.Actors[i].Side !== b.Actors[e[2]].Side || (u.dead >= 0 && u.dead <= e[0])) return null;
              const p = at(u.cell);
              return <i key={i} className="blessing" style={{ left: `${p.x}%`, top: `${((p.y + p.w * 0.3) / height) * 100}%` }} />;
            })}
            <strong className={"blessed" + (b.Actors[e[2]].Side === side ? "" : " theirs")}>แสงเยียวยา!</strong>
          </Fragment>
        ),
      )}
      {beast >= 0 && (
        <div className="bossLife" role="meter" aria-label={`เลือดของ ${boss.name}`} aria-valuemin={0} aria-valuemax={b.Actors[beast].HP} aria-valuenow={units[beast].hp}>
          <b>{boss.name}</b>
          <span>
            <i style={{ width: `${(100 * units[beast].hp) / b.Actors[beast].HP}%` }} />
            <u>
              {units[beast].hp} / {b.Actors[beast].HP}
            </u>
          </span>
          {shout && <strong key={shout[0]}>{boss.moves[shout[5]]}</strong>}
        </div>
      )}
      {pops.map(({ n, x, y }) => (
        <span key={n.id} className={`pop ${n.kind}`} style={{ left: `${x}%`, top: `${(y / height) * 100}%` }}>
          {(n.kind === "heal" ? "+" : "-") + n.x}
          {n.tag && <small>{n.tag}</small>}
        </span>
      ))}
    </Board>
  );
}
