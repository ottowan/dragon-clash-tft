import { Icon } from "./Icons";
import { kinds, places, roles } from "./rules";

/** Where a fighter belongs and what it is for: a sign each, with the words where there is room. */
export function Tags({ kind, full }: { kind: number; full?: boolean }) {
  const { place, role } = kinds[kind];
  return (
    <span className="tags">
      <span className={"tag at-" + place} title={places[place]}>
        <Icon name={place} />
        <span>{full ? places[place] : { front: "หน้า", back: "หลัง", leap: "โดด" }[place]}</span>
      </span>
      <span className={"tag " + role} title={roles[role]}>
        <Icon name={role === "hit" ? "swords" : role} />
        <span>{roles[role]}</span>
      </span>
    </span>
  );
}
