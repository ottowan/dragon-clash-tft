import { useEffect, useState } from "react";
import { Dragon } from "./Dragon";
import { grade, isMage } from "./rules";
import { play } from "./sound";
import type { Dragon as D } from "./types";

/** Who has just gone up, and from which step. */
export type Risen = Record<number, number>;
export function useRisen(team: D[]): Risen {
  const now = team.map((d) => `${d.ID}:${d.Age}`).join();
  const [seen, see] = useState(now),
    [risen, raise] = useState<Risen>({});
  if (seen !== now) {
    const old = new Map(seen.split(",").map((x) => x.split(":").map(Number) as [number, number]));
    see(now);
    const up = team.filter((d) => (old.get(d.ID) ?? 9) < d.Age).map((d) => [d.ID, old.get(d.ID)!]);
    if (up.length) raise(Object.fromEntries(up));
  }
  useEffect(() => {
    if (!Object.keys(risen).length) return;
    play("grow");
    const id = setTimeout(() => raise({}), 1700);
    return () => clearTimeout(id);
  }, [risen]);
  return risen;
}

/** A fighter of ours; one that has just gone up shows it: dragons change shape, mages cast in a pillar of light. */
export function Fighter({ d, from, late }: { d: D; from?: number; late?: number }) {
  const mage = isMage(d.Kind);
  return <Dragon kind={d.Kind} age={from && !mage ? from : d.Age} move={from ? (mage ? "win" : "evolve") : "idle"} late={late} />;
}
export function Rise({ d }: { d: D }) {
  return (
    <span className={"rise to" + d.Age} role="status">
      <i />
      <u />
      <b>{isMage(d.Kind) ? "★".repeat(d.Age) : grade(d)}</b>
      <small>อัปเกรด!</small>
    </span>
  );
}
