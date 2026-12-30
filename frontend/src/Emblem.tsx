import { heroes, icon } from "./heroes";
import { marks } from "./rules";
import type { Game } from "./types";

/** A player's team sign, with a letter on it when somebody else plays the same team. */
export function Emblem({ g, seat, name, alt = "" }: { g: Game; seat: number; name: (i: number) => string; alt?: string }) {
  const mark = marks(g.Players.map((p, i) => ({ team: p.Hero, name: name(i) })))[seat];
  return (
    <span className={"emblem " + heroes[g.Players[seat].Hero].key}>
      <img src={icon(g.Players[seat].Hero)} alt={alt} />
      {mark && <i aria-hidden="true">{mark}</i>}
    </span>
  );
}
