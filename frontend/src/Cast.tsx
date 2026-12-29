import { useEffect, useState } from "react";
import { heroes, icon } from "./heroes";
import { play } from "./sound";
import type { Battle, Game } from "./types";

/** How long one casting stays up. The server waits this long too: see casting in match.go. */
const LENGTH = 1600;
type Shown = { key: string; round: number; seat: number; kind: number; small: boolean; right: boolean };

/** The castings this seat may see now, each with a name of its own. */
function castings(g: Game, me: number, fight?: Battle): Shown[] {
  const count: Record<number, number> = {};
  return g.Casts.flatMap(({ Seat: seat }) => {
    const nth = (count[seat] = (count[seat] ?? 0) + 1);
    if (fight && !fight.Seats.includes(seat)) return [];
    // Somebody lining up is not to have the board covered by others.
    return [{ round: g.Round, key: `${g.Round}-${seat}-${nth}`, seat, kind: g.Players[seat].Hero, small: seat !== me && g.Phase !== "fight", right: seat !== me }];
  });
}

/** The emblem of a team flaring up as its skill is used. Each plays once, one after another, and never blocks a tap. */
export function Cast({ g, me, fight, name }: { g: Game; me: number; fight?: Battle; name: (i: number) => string }) {
  const now = castings(g, me, fight);
  const keys = now.map((c) => c.key).join();
  const [seen, see] = useState(keys); // what was there before the page opened is old news
  const [queue, line] = useState<Shown[]>([]);
  if (seen !== keys) {
    const old = seen.split(",");
    see(keys);
    line([...queue.filter((c) => c.round === g.Round), ...now.filter((c) => !old.includes(c.key))]);
  }
  const head = queue[0];
  useEffect(() => {
    if (!head) return;
    play(`cast${head.kind as 0 | 1 | 2 | 3 | 4 | 5}`, { loud: head.small ? 0.5 : 1 });
    const id = setTimeout(() => line((a) => a.slice(1)), LENGTH);
    return () => clearTimeout(id);
  }, [head]);
  if (!head) return null;
  const h = heroes[head.kind];
  return (
    <figure key={head.key} className={`cast ${h.key}${head.small ? " small" : ""}${head.right ? " right" : ""}`} style={{ "--long": LENGTH + "ms" } as React.CSSProperties}>
      <i className="crest">
        <img src={icon(head.kind)} alt="" />
      </i>
      <figcaption>
        <b>{h.skill}!</b>
        <span>{name(head.seat)}</span>
      </figcaption>
    </figure>
  );
}
