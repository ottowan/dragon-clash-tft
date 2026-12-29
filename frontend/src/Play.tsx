import { useCallback, useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { Arena, useTick } from "./Arena";
import { Board, mine, sheet, stand, usePhone } from "./Board";
import { Cast } from "./Cast";
import { Dragon, preload, Thumb } from "./Dragon";
import { Bubble } from "./Emotes";
import { EMBER, heroes, icon, MARIN, NYX, SOL, splash, SYLVAN, ZEPHYR } from "./heroes";
import { BENCH, counts, fielded, full, grade, hunter, kinds, merges, pairs, prey, range, SLOTS } from "./rules";
import { Fighter, Rise, useRisen, type Risen } from "./Rise";
import { drawing, Roll } from "./Roll";
import { play } from "./sound";
import type { Dragon as D, Emote, Game, Offer, Room, Send } from "./types";

type Props = { room: Room; g: Game; offset: number; send: Send; emotes: Emote[]; leave: () => void };
type Act = (type: string, extra?: object) => void;
const key = (kind: number) => heroes[kind % 6].key;

export default function Play({ room, g, offset, send, emotes, leave }: Props) {
  const me = room.Me,
    fight = g.Battles.find((b) => b.Seats[0] === me || (!b.Shadow && b.Seats[1] === me));
  const name = (i: number) => (i === me ? "คุณ" : room.Seats[i].Name);
  const act: Act = (type, extra = {}) => send(type, { PhaseID: g.PhaseID, ...extra });
  const [open, look] = useState(-1),
    [told, tellAll] = useState(0); // the last round whose fight has been watched to its end
  // The stars of a fight still going on would give its end away.
  const stars = (i: number) =>
    g.Players[i].Stars - (g.Phase === "fight" && told !== g.Round ? g.Battles.reduce((n, b) => n + (b.Seats[0] === i ? b.Stars[0] : b.Seats[1] === i ? b.Stars[1] : 0), 0) : 0);
  const risen = useRisen(g.Players[me].Team);
  useEffect(preload, []);
  const [drawn, setDrawn] = useState(() => (drawing(g, offset) ? 0 : g.PhaseID)); // the game whose order has been shown
  const rolling = g.Phase === "draft" && g.Round === 1 && g.At === 0 && drawn !== g.PhaseID;
  const shown = useCallback(() => setDrawn(g.PhaseID), [g.PhaseID]);
  const alarm = g.Phase === "draft" && g.Turn === me && !rolling;
  useEffect(() => {
    if (alarm) play("turn");
  }, [alarm, g.PhaseID]);
  const foe = g.Foe[me];
  return (
    <div className="play" data-phase={g.Phase}>
      <header className="versus">
        <span className="who">
          <img className={key(g.Players[me].Hero)} src={splash(g.Players[me].Hero, "card")} alt="" />
          <b>คุณ</b>
        </span>
        <strong>VS</strong>
        <span className="who">
          <b>{name(foe)}</b>
          <img className={key(g.Players[foe].Hero)} src={splash(g.Players[foe].Hero, "card")} alt="" />
        </span>
      </header>
      <ol className="rounds" aria-label={`รอบ ${g.Round} จาก ${g.Rounds}`}>
        {Array.from({ length: g.Rounds }, (_, i) => (
          <li key={i} className={i + 1 === g.Round ? "now" : i + 1 < g.Round ? "past" : ""} />
        ))}
        <li className="label">
          รอบ {g.Round}/{g.Rounds} · ชนะได้ ★{g.Prize}
        </li>
      </ol>
      <ul className="ranks">
        {g.Players.map((p, i) => ({ p, i }))
          .sort((a, b) => stars(b.i) - stars(a.i) || a.i - b.i)
          .map(({ p, i }) => (
            <li key={i} className={(i === me ? "me" : i === foe ? "rival" : "") + (g.Turn === i ? " turn" : "")}>
              <button aria-label={`ดูทีมของ ${name(i)}`} aria-expanded={open === i} onClick={() => look(open === i ? -1 : i)}>
                <img src={icon(p.Hero)} alt="" />
                <b>
                  {name(i)}
                  <small>
                    {p.Team.map((d) => (
                      <Mini key={d.ID} d={d} />
                    ))}
                  </small>
                </b>
                <u>★{stars(i)}</u>
                {g.Phase === "plan" && g.Done[i] && <em aria-label="พร้อมแล้ว">✓</em>}
              </button>
              <Bubble emote={emotes.find((e) => e.Seat === i)} />
            </li>
          ))}
      </ul>
      {open >= 0 && (
        <section className="spy" aria-label={`ทีมของ ${name(open)}`}>
          <header>
            <b>นักสู้ของ {name(open)}</b>
            <button className="round" aria-label="ปิด" onClick={() => look(-1)}>
              ✕
            </button>
          </header>
          <ul>
            {g.Players[open].Team.map((d) => (
              <li key={d.ID} className={key(d.Kind)}>
                <Mini d={d} />
                {kinds[d.Kind].name} · {grade(d)}
              </li>
            ))}
            {!g.Players[open].Team.length && <li>ยังไม่มีใครในทีม</li>}
          </ul>
        </section>
      )}
      {rolling && <Roll key={"roll" + g.PhaseID} g={g} me={me} offset={offset} name={name} end={shown} />}
      {g.Phase === "draft" ? (
        <Draft key={g.Round} risen={risen} g={g} me={me} offset={offset} act={act} name={name} />
      ) : g.Phase === "plan" || g.Phase === "peek" ? (
        <Camp key={g.Round + g.Phase} risen={risen} g={g} me={me} offset={offset} act={act} name={name} />
      ) : g.Phase === "fight" && fight ? (
        <Fight key={g.Round} g={g} me={me} offset={offset} act={act} name={name} told={tellAll} />
      ) : (
        <Over g={g} me={me} host={room.Host === me} name={name} send={send} leave={leave} />
      )}
      {g.Phase !== "over" && <Cast g={g} me={me} fight={g.Phase === "fight" ? fight : undefined} name={name} />}
    </div>
  );
}

function Mini({ d }: { d: { Kind: number; Age: number } }) {
  return (
    <span className={"mini age" + d.Age} title={`${kinds[d.Kind].name} ${grade(d)}`}>
      <Thumb kind={d.Kind} age={d.Age} />
    </span>
  );
}

function Clock({ g, offset, mine }: { g: Game; offset: number; mine?: boolean }) {
  const read = () => Math.max(0, Math.min(99, Math.ceil((g.Deadline - Date.now() - offset) / 1000)));
  const [left, set] = useState(read);
  useEffect(() => {
    const id = setInterval(() => set(Math.max(0, Math.min(99, Math.ceil((g.Deadline - Date.now() - offset) / 1000)))), 250);
    return () => clearInterval(id);
  }, [g.Deadline, offset]);
  const hurry = !!mine && left > 0 && left <= 5;
  useEffect(() => {
    if (hurry) play("hurry", { pitch: 1 + (5 - left) * 0.07 });
  }, [hurry, left]);
  return (
    <time className={left <= 5 ? "hurry" : ""} aria-label={`เหลือ ${left} วินาที`}>
      {left}
    </time>
  );
}

function Say({ g, offset, children, mine }: { g: Game; offset: number; children: ReactNode; mine?: boolean }) {
  return (
    <p className={"say" + (mine ? " mine" : "")} role="status">
      <span>{children}</span>
      <Clock g={g} offset={offset} mine={mine} />
    </p>
  );
}

/** One dragon to take. */
function Card({ o, chosen, off, joins, onClick }: { o: Offer; chosen: boolean; off: boolean; joins: boolean; onClick: () => void }) {
  const k = kinds[o.Kind];
  return (
    <button className={`dragonCard ${key(o.Kind)} rank${o.Age}` + (o.By >= 0 ? " gone" : "")} aria-pressed={chosen} disabled={off || o.By >= 0} onClick={onClick} aria-label={`${k.name} ${grade(o)} เลือด ${o.HP} พลัง ${o.Pow}${joins ? " รวมร่างได้" : ""}`}>
      <img className="gem" src={icon(o.Kind % 6)} alt="" />
      {joins && o.By < 0 && <mark>รวมร่าง!</mark>}
      <span className="dragon">
        {o.Kind > 5 ? <img className="face" src={splash(o.Kind - 6, "card")} alt="" /> : o.Age === 3 ? <img className="whole" src={splash(o.Kind, "dragon")} alt="" /> : <Dragon kind={o.Kind} age={o.Age} late={(o.Kind * 0.37) % 1.7} />}
        <i className="grade">{"★".repeat(o.Age)}</i>
      </span>
      <b>
        {k.name}
        <span> · {grade(o)}</span>
      </b>
      <small>
        ❤{o.HP} ✦{o.Pow}
      </small>
    </button>
  );
}

/** What a dragon can do, in one line. */
function About({ d, children }: { d?: { Kind: number; Age: number; HP: number; Pow: number }; children?: ReactNode }) {
  if (!d) return <div className="tell">{children}</div>;
  const e = d.Kind % 6;
  return (
    <div className={"tell " + key(d.Kind)}>
      <span>
        <b>
          {kinds[d.Kind].name} {grade(d)}
        </b>{" "}
        ❤{d.HP} ✦{d.Pow} · {range(d.Kind)} · {kinds[d.Kind].does}
        <span className="edges">
          ชนะ <img src={icon(prey[e])} alt={heroes[prey[e]].element} /> แพ้ <img src={icon(hunter(e))} alt={heroes[hunter(e)].element} />
        </span>
      </span>
      {children}
    </div>
  );
}

function Draft({ risen, g, me, offset, act, name }: { risen: Risen; g: Game; me: number; offset: number; act: Act; name: (i: number) => string }) {
  const [sel, choose] = useState(-1),
    [drop, letGo] = useState(-1);
  const turn = g.Turn === me,
    p = g.Players[me],
    o = g.Table[sel]?.By === -1 ? g.Table[sel] : undefined,
    crowded = full(p.Team, g.Cap);
  const stuck = !!o && crowded && !merges(p.Team, o);
  return (
    <>
      <section className="market" aria-label="นักสู้กลางโต๊ะ">
        <ol className="turns" aria-label="ลำดับหยิบ">
          {g.Order.map((s, i) => (
            <li key={i} className={i < g.At ? "past" : i === g.At ? "now" : ""} title={name(s)}>
              <img src={icon(g.Players[s].Hero)} alt={name(s)} />
            </li>
          ))}
        </ol>
        <div className="cards" style={{ "--n": g.Table.length } as React.CSSProperties}>
          {g.Table.map((x, i) => (
            <Card key={i} o={x} chosen={sel === i} off={false} joins={merges(p.Team, x)} onClick={() => choose(i)} />
          ))}
        </div>
      </section>
      <section className="dock">
        <Say g={g} offset={offset} mine={turn}>
          {turn ? (stuck ? "ที่เต็ม เลือกตัวที่จะปล่อยก่อน" : "ตาคุณ หยิบนักสู้ 1 ตัว") : `${name(g.Turn)} กำลังเลือก`}
        </Say>
        <About d={o}>{!o && "แตะการ์ดเพื่อดูว่าทำอะไรได้ แบบเดียวกันขั้นเดียวกัน 2 ตัว รวมเป็นขั้นที่สูงขึ้น"}</About>
        {p.Team.length > 0 && (
          <div className="owned" aria-label="ทีมของเรา">
            {p.Team.map((d) => (
              <button key={d.ID} aria-pressed={drop === d.ID} disabled={!turn || !crowded} onClick={() => letGo(d.ID)} aria-label={`${kinds[d.Kind].name} ${grade(d)}`}>
                <Mini d={d} />
                {risen[d.ID] && <Rise d={d} />}
              </button>
            ))}
          </div>
        )}
        <div className="deeds">
          {turn && stuck ? (
            <button className="go" disabled={!p.Team.some((d) => d.ID === drop)} onClick={() => (act("free", { Index: drop }), play("free"))}>
              ปล่อยตัวนี้
            </button>
          ) : (
            <button className="go" disabled={!turn || !o} onClick={() => (act("pick", { Index: sel }), play("pick"), choose(-1))}>
              เอาตัวนี้
            </button>
          )}
        </div>
      </section>
    </>
  );
}

type Drag = { id: number; x: number; y: number; dx: number; dy: number };
/** The place under a finger: a cell, a bench seat or the way out. */
const under = (x: number, y: number) => (document.elementsFromPoint(x, y).find((e) => (e as HTMLElement).dataset?.to) as HTMLElement | undefined)?.dataset.to;

function Camp({ risen, g, me, offset, act, name }: { risen: Risen; g: Game; me: number; offset: number; act: Act; name: (i: number) => string }) {
  const phone = usePhone(),
    { spot, height } = sheet(phone);
  const p = g.Players[me],
    foe = g.Players[g.Foe[me]],
    hero = heroes[p.Hero];
  const [sel, select] = useState(-1),
    [card, choose] = useState(-1),
    [aim, takeAim] = useState(false),
    [open, lift] = useState(true),
    [drag, pull] = useState<Drag>(),
    [over, hover] = useState<string>(),
    [note, tell] = useState(""),
    [guess, setGuess] = useState<{ was: string; team: D[] }>();
  const peek = g.Phase === "peek",
    seer = peek && p.Hero === SOL && p.Armed;
  const busy = g.Done[me] || (peek && (!seer || g.Moved));
  const was = JSON.stringify(p.Team),
    team = guess?.was === was ? guess.team : p.Team;
  useEffect(() => {
    if (!guess) return;
    const id = setTimeout(() => setGuess(undefined), 900); // the server said no
    return () => clearTimeout(id);
  }, [guess]);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => tell(""), 2600);
    return () => clearTimeout(id);
  }, [note]);

  const onField = fielded(team).length,
    chosen = team.find((d) => d.ID === sel),
    offer = p.Shop[card]?.By === -1 ? p.Shop[card] : undefined;
  const crowded = full(team, g.Cap);

  function move(id: number, where: string) {
    const d = team.find((x) => x.ID === id);
    if (!d || busy) return;
    if (where === "free") {
      if (peek) return;
      if (team.length < 2) return tell("ต้องมีนักสู้อย่างน้อย 1 ตัว");
      act("free", { Index: id });
      play("free");
      return select(-1);
    }
    const to = +where,
      other = team.find((x) => x.At === to);
    if (to === d.At) return;
    if (peek && (to >= SLOTS || d.At >= SLOTS)) return tell("ตอนนี้ย้ายได้เฉพาะในสนาม");
    if (!other && to < SLOTS && d.At >= SLOTS && onField >= g.Cap) return tell(`รอบนี้ลงสนามได้ ${g.Cap} ตัว ลากไปทับตัวอื่นเพื่อสลับแทน`);
    setGuess({ was, team: team.map((x) => (x === d ? { ...x, At: to } : x === other ? { ...x, At: d.At } : x)) });
    act("move", { Index: id, To: to });
    play("place");
    select(-1);
  }
  function tap(id: number) {
    const d = team.find((x) => x.ID === id)!;
    choose(-1);
    if (aim && p.Hero === EMBER) {
      if (d.Age !== 1) return tell("เร่งโตได้เฉพาะมังกรเด็กหรือนักเวทย์ 1 ดาว");
      act("skill", { Index: id });
      return takeAim(false);
    }
    if (sel >= 0 && sel !== id && !busy) return move(sel, String(d.At));
    select(sel === id ? -1 : id);
  }
  const grips = (d: D) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pull({ id: d.ID, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (drag?.id !== d.ID || busy) return;
      pull({ ...drag, dx: e.clientX - drag.x, dy: e.clientY - drag.y });
      hover(under(e.clientX, e.clientY));
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      if (drag?.id !== d.ID) return;
      pull(undefined);
      hover(undefined);
      if (Math.hypot(drag.dx, drag.dy) < 8) return tap(d.ID);
      const to = under(e.clientX, e.clientY);
      if (to) move(d.ID, to);
    },
    onPointerCancel: () => (pull(undefined), hover(undefined)),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      tap(d.ID);
    },
  });
  const lifted = (d: D) => (drag?.id === d.ID && Math.hypot(drag.dx, drag.dy) >= 8 ? { translate: `calc(var(--sx, 0%) + ${drag.dx}px) calc(var(--sy, 0%) + ${drag.dy}px)`, zIndex: 90 } : {});
  const moving = !!drag && Math.hypot(drag.dx, drag.dy) >= 8;
  const free = moving || (sel >= 0 && !busy);
  const label = (d: D) => `${kinds[d.Kind].name} ${grade(d)} ${d.At < SLOTS ? "ในสนาม" : "ที่พัก"}`;

  function skill() {
    if (aim) return takeAim(false);
    if (p.Hero === EMBER || p.Hero === MARIN) {
      if (p.Hero === EMBER && chosen?.Age === 1) act("skill", { Index: sel });
      else {
        takeAim(true);
        lift(p.Hero === MARIN);
      }
      return select(-1);
    }
    act("skill", { Index: -1 });
    choose(-1);
  }
  const castable =
    !peek && !busy && p.Uses > 0 && !p.Armed && (p.Hero === EMBER ? team.some((d) => d.Age === 1) : p.Hero === MARIN ? p.Left === 0 && p.Shop.some((o) => o.By < 0) && g.Round < g.Rounds : p.Hero === ZEPHYR ? p.Left > 0 : [SYLVAN, SOL, NYX].includes(p.Hero as never));
  const stuck = !!offer && crowded && !merges(team, offer);
  const stocked = p.Shop.length > 0 && !g.Done[me] && !peek && (p.Left > 0 || (aim && p.Hero === MARIN)),
    shown = stocked && open;
  const what = note
    ? note
    : peek
      ? seer
        ? g.Moved
          ? "ย้ายแล้ว พร้อมสู้ได้เลย"
          : "เห็นคู่ต่อสู้แล้ว ย้ายได้ 1 ครั้ง"
        : `${name(g.Players.findIndex((x) => x.Hero === SOL))} กำลังส่องแผน`
      : g.Done[me]
        ? "พร้อมแล้ว รอคนอื่น"
        : aim
          ? p.Hero === EMBER
            ? "แตะมังกรเด็กหรือนักเวทย์ 1 ดาวที่จะให้โต"
            : "แตะการ์ดที่จะแช่ไว้รอบหน้า"
          : p.Left > 0
            ? stuck
              ? "ที่เต็ม ปิดร้านแล้วลาก 1 ตัวไปที่ปล่อย"
              : `เลือกนักสู้จากร้าน ${p.Left} ตัว`
            : "ลากวางจัดทีม แล้วกดพร้อมสู้";
  const sum = counts(fielded(team)),
    elements = sum.map((n, e) => ({ n, e })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  return (
    <>
      <ul className="pairs" aria-label="โบนัสคู่ธาตุ">
        {elements.map(({ n, e }) => (
          <li key={e} className={heroes[e].key + (n > 1 ? "" : " off")}>
            <i>
              <img src={icon(e)} alt="" />
            </i>
            <p>
              <b>
                {heroes[e].element} {Math.min(n, 2)}/2
              </b>
              {pairs[e]}
            </p>
          </li>
        ))}
      </ul>
      <div className={"field" + (free ? " free" : "")} onClick={(e) => sel >= 0 && !moving && (e.target as HTMLElement).dataset?.to && move(sel, (e.target as HTMLElement).dataset.to!)}>
        <Board
          zones
          label="สนามของเรา"
          look={(c) => {
            const d = team.find((x) => mine(x.At) === c);
            if (c >= SLOTS) return (d ? "ours" : "") + (free ? " open" : "") + (over === String(c - SLOTS) ? " aimed" : "");
            return seer && foe.Team.some((x) => x.At >= 0 && x.At < SLOTS && SLOTS - 1 - x.At === c) ? "theirs" : "";
          }}
        >
          {seer ? (
            foe.Team.filter((d) => d.At >= 0 && d.At < SLOTS).map((d) => {
              const s = spot(SLOTS - 1 - d.At);
              return (
                <div key={"f" + d.ID} className={`unit foe ${key(d.Kind)}`} style={{ ...stand(s, height, d.Age), zIndex: 10 + Math.round(s.y) }}>
                  <i className="aura" />
                  <span className="body flip">
                    <Dragon kind={d.Kind} age={d.Age} />
                  </span>
                  <Life d={d} />
                </div>
              );
            })
          ) : (
            <div className="scout">
              <b>คู่ต่อสู้: {name(g.Foe[me])}</b>
              <span>
                {foe.Team.map((d) => (
                  <Mini key={d.ID} d={d} />
                ))}
                {!foe.Team.length && "ยังไม่มีใครในทีม"}
              </span>
              <small>ตำแหน่งจะเห็นตอนเริ่มสู้</small>
            </div>
          )}
          {fielded(team).map((d) => {
            const s = spot(mine(d.At));
            return (
              <div key={d.ID} className={`unit ${key(d.Kind)}${sel === d.ID ? " picked" : ""}${aim && p.Hero === EMBER && d.Age === 1 ? " glowing" : ""}`} style={{ ...stand(s, height, d.Age), zIndex: 10 + Math.round(s.y), ...lifted(d) }}>
                <i className="aura" />
                <span className="body">
                  <Fighter d={d} from={risen[d.ID]} late={(d.ID * 0.31) % 1.7} />
                </span>
                {risen[d.ID] && <Rise d={d} />}
                <Life d={d} />
                <button className="grip" data-id={d.ID} aria-label={label(d)} aria-pressed={sel === d.ID} {...grips(d)} />
              </div>
            );
          })}
        </Board>
        <div className="bench" aria-label="ที่พัก">
          {Array.from({ length: BENCH }, (_, i) => {
            const d = team.find((x) => x.At === SLOTS + i);
            return (
              <div key={i} className={"seat" + (free ? " open" : "") + (over === String(SLOTS + i) ? " aimed" : "")} data-to={SLOTS + i}>
                {d && (
                  <div className={`resting ${key(d.Kind)}${sel === d.ID ? " picked" : ""}`} style={lifted(d)}>
                    <Fighter d={d} from={risen[d.ID]} />
                    {risen[d.ID] && <Rise d={d} />}
                    <em className={"g" + d.Age}>{grade(d)}</em>
                    <button className="grip" data-id={d.ID} aria-label={label(d)} aria-pressed={sel === d.ID} {...grips(d)} />
                  </div>
                )}
              </div>
            );
          })}
          <span className="count" aria-label={`ลงสนาม ${onField} จาก ${g.Cap}`}>
            <b>
              {onField}/{g.Cap}
            </b>
            ในสนาม
          </span>
          {!peek && (
            <div className={"seat out" + (free ? " open" : "") + (over === "free" ? " aimed" : "")} data-to="free">
              ปล่อย
            </div>
          )}
        </div>
      </div>
      {stocked && (
        <section className={"store" + (shown ? "" : " shut")} aria-label="ร้าน" inert={!shown}>
          <header>
            <h2>ร้าน</h2>
            <About d={offer}>{offer ? undefined : p.Help ? "คุณตามผู้นำอยู่ ร้านรอบนี้เลยมีของดีมากขึ้น" : "แตะการ์ดเพื่อดูว่าทำอะไรได้"}</About>
            <button className="round" aria-label="ปิดร้าน" onClick={() => lift(false)}>
              ✕
            </button>
          </header>
          <div className="cards shop" style={{ "--n": p.Shop.length } as React.CSSProperties}>
            {p.Shop.map((x, i) => (
              <Card
                key={i + "-" + x.Kind + x.Age}
                o={x}
                chosen={card === i}
                off={busy}
                joins={merges(team, x)}
                onClick={() => {
                  select(-1);
                  if (!aim) return choose(card === i ? -1 : i);
                  act("skill", { Index: i });
                  takeAim(false);
                }}
              />
            ))}
          </div>
          {p.Left > 0 && (
            <div className="deeds">
              <button className="magic deal" disabled={!p.Rerolls || p.Shop.some((o) => o.By >= 0)} onClick={() => (act("reroll"), play("deal"), choose(-1))}>
                เปลี่ยนร้าน
                <small>เหลือ {p.Rerolls} ครั้ง</small>
              </button>
              <button className="go" disabled={!offer || stuck} onClick={() => (act("pick", { Index: card }), play("pick"), choose(-1))}>
                เอาตัวนี้
              </button>
            </div>
          )}
        </section>
      )}
      <section className="dock">
        <Say g={g} offset={offset} mine={!busy}>
          {what}
        </Say>
        {!shown && <About d={chosen}>{chosen ? undefined : p.Frozen ? `❄️ รอบหน้าได้ ${kinds[p.Frozen.Kind].name} ${grade(p.Frozen)} ฟรี` : "ลากไปวาง หรือแตะตัวแล้วแตะช่อง"}</About>}
        <div className="deeds">
          {!peek && (
            <button className="magic" disabled={!castable} aria-pressed={aim || p.Armed} onClick={skill} title={hero.text}>
              {aim ? "ยกเลิก" : hero.skill}
              <small>{p.Armed ? "ใช้รอบนี้แล้ว" : `เหลือ ${p.Uses} ครั้ง`}</small>
            </button>
          )}
          {stocked && !aim ? (
            <button className={shown ? "magic deal" : "go"} aria-expanded={shown} onClick={() => (lift(!open), select(-1))}>
              {shown ? "ดูสนาม" : "เปิดร้าน"}
            </button>
          ) : (
            <button className="go" disabled={g.Done[me] || p.Left > 0 || (peek && !seer)} onClick={() => act("done")}>
              {g.Done[me] ? "รอคนอื่น…" : "พร้อมสู้!"}
            </button>
          )}
        </div>
      </section>
    </>
  );
}

function Life({ d }: { d: D }) {
  return (
    <span className={"life age" + d.Age}>
      <i style={{ width: "100%" }} />
      <b>{d.HP}</b>
    </span>
  );
}

function Fight({ g, me, offset, act, name, told }: { g: Game; me: number; offset: number; act: Act; name: (i: number) => string; told: (round: number) => void }) {
  const b = g.Battles.find((x) => x.Seats[0] === me || (!x.Shadow && x.Seats[1] === me))!,
    end = b.Long / 100 + 8;
  const tick = useTick(g.Start, offset, end),
    over = tick >= end;
  const side = b.Seats[0] === me ? 0 : 1,
    won = b.Winner === side,
    even = b.Winner < 0;
  useEffect(() => {
    if (!over) return;
    play(won ? "win" : even ? "draw" : "lose");
    told(g.Round);
  }, [over, won, even, told, g.Round]);
  return (
    <>
      <div className="field">
        <Arena b={b} me={me} tick={tick} />
        {tick < 0 && tick > -12 && <strong className="shout">สู้!</strong>}
        {over && (
          <div className={"verdict " + (won ? "won" : even ? "" : "lost")} role="status">
            <strong>{won ? "ชนะ!" : even ? "เสมอ" : "แพ้"}</strong>
            <span>ได้ ★{b.Stars[side]}</span>
            {b.Shadow && <small>รอบนี้สู้กับเงาของ {name(b.Seats[1])}</small>}
            <ul>
              {g.Battles.filter((x) => x !== b).map((x, i) => (
                <li key={i}>
                  {name(x.Seats[0])} {x.Winner === 0 ? "ชนะ" : x.Winner === 1 ? "แพ้" : "เสมอ"} {name(x.Seats[1])}
                  {x.Shadow && " (เงา)"}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <section className="dock">
        <div className="deeds">
          <button className={over ? "go" : "magic"} disabled={g.Done[me]} onClick={() => act("done")}>
            {g.Done[me] ? "รอคนอื่น…" : !over ? "ข้าม" : g.Round === g.Rounds ? "ดูผลรวม" : "รอบต่อไป"}
          </button>
        </div>
      </section>
    </>
  );
}

function Over({ g, me, host, name, send, leave }: { g: Game; me: number; host: boolean; name: (i: number) => string; send: Send; leave: () => void }) {
  const won = g.Winners.includes(me);
  useEffect(() => play(won ? "champion" : "lose"), [won]);
  const best = g.Winners[0],
    star = [...g.Players[best].Team].sort((a, b) => b.Age - a.Age)[0];
  return (
    <section className={"final" + (won ? " won" : "")}>
      <h2>{won ? (g.Winners.length > 1 ? "ชนะร่วมกัน!" : "คุณคือแชมป์!") : `${g.Winners.map(name).join(" และ ")} เป็นแชมป์`}</h2>
      <div className="champ">
        {star && (star.Kind > 5 || star.Age === 3) ? (
          <img className={"big " + key(star.Kind)} src={splash(star.Kind % 6, star.Kind > 5 ? "mage" : "dragon")} alt="" />
        ) : (
          star && (
            <span className="dragon">
              <Dragon kind={star.Kind} age={star.Age} move="win" />
            </span>
          )
        )}
        <img className="crown" src={icon(g.Players[best].Hero)} alt="" />
      </div>
      <ol>
        {g.Players.map((p, i) => ({ p, i }))
          .sort((a, b) => b.p.Stars - a.p.Stars)
          .map(({ p, i }) => (
            <li key={i} className={i === me ? "me" : ""}>
              <img src={icon(p.Hero)} alt="" />
              <b>{name(i)}</b>
              <span>
                {p.Team.map((d) => (
                  <Mini key={d.ID} d={d} />
                ))}
              </span>
              <u>★{p.Stars}</u>
            </li>
          ))}
      </ol>
      <div className="deeds">
        <button className="magic" onClick={leave}>
          กลับหน้าแรก
        </button>
        <button className="go" disabled={!host} onClick={() => send("rematch")}>
          {host ? "เล่นอีกครั้ง" : "รอหัวหน้าห้อง"}
        </button>
      </div>
    </section>
  );
}
