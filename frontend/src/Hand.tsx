import { useEffect, type CSSProperties } from "react";
import { groupOf, powers } from "./powers";
import { play } from "./sound";

export const Sign = ({ power }: { power: number }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={powers[power].icon} />
  </svg>
);
/** A power as a small round sign. */
export const Badge = ({ power }: { power: number }) => (
  <i className={"badge " + groupOf(power).key} title={`${powers[power].name}: ${powers[power].text}`}>
    <Sign power={power} />
  </i>
);

const Corner = () => (
  <svg className="corner" viewBox="0 0 40 40" aria-hidden="true">
    <path d="M2 38V12Q2 2 12 2H38M8 34V16Q8 8 16 8H34M8 8L17 17M17 11.500L22.5 17 17 22.5 11.5 17z" />
  </svg>
);

/** One big painted card, which turns over as it comes. */
function Power({ power, at, chosen, off, onClick }: { power: number; at: number; chosen: boolean; off?: boolean; onClick?: () => void }) {
  const p = powers[power],
    g = groupOf(power);
  return (
    <button className={"power " + g.key} style={{ "--at": at } as CSSProperties} aria-pressed={chosen} disabled={off} onClick={onClick} aria-label={`${p.name} ${p.text}`}>
      <span className="turning">
        <span className="back">
          <i />
        </span>
        <span className="front">
          <span className="scene">
            <i className="beams" />
            <img src={p.art} alt="" />
            <i className="motes" />
          </span>
          <span className="words">
            <em>{g.name}</em>
            <b>{p.name}</b>
            <span>{p.text}</span>
          </span>
          <span className="medal">
            <Sign power={power} />
          </span>
          <Corner />
          <Corner />
          <Corner />
          <Corner />
          <i className="sheen" />
        </span>
      </span>
    </button>
  );
}

/** The three cards on offer, or the one that was taken. */
export function Hand({ hand, taken, chosen, choose }: { hand: number[]; taken?: number; chosen: number; choose: (i: number) => void }) {
  const dealt = hand.join();
  useEffect(() => {
    if (dealt) play("deal");
  }, [dealt]);
  return (
    <section className="powers" aria-label="การ์ดพลัง">
      <h2>{hand.length ? "เลือกการ์ดพลัง 1 ใบ" : "การ์ดของคุณ"}</h2>
      <div className={"hand" + (hand.length ? "" : " one") + (chosen >= 0 ? " decided" : "")}>
        {hand.length ? hand.map((x, i) => <Power key={x} power={x} at={i} chosen={chosen === i} onClick={() => choose(i)} />) : taken !== undefined && <Power key={"t" + taken} power={taken} at={0} chosen off />}
      </div>
    </section>
  );
}
