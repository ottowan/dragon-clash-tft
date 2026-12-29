import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { CELLS, COLS, SLOTS } from "./rules";

const narrow = matchMedia("(max-width: 760px)");
export const usePhone = () =>
  useSyncExternalStore(
    (f) => (narrow.addEventListener("change", f), () => narrow.removeEventListener("change", f)),
    () => narrow.matches,
  );

/** The board is drawn on a sheet 100 wide; these are the places of its 56 cells, row 0 far away. */
export type Spot = { x: number; y: number; w: number };
const ROWS = CELLS / COLS;
export function sheet(phone: boolean) {
  const near = phone ? 13 : 12.4,
    far = phone ? 11.2 : 9.8,
    tall = phone ? 0.47 : 0.355, // half the height of a cell, to its width
    top = phone ? 13.5 : 12;
  const wide = (r: number) => far + ((near - far) * r) / (ROWS - 1);
  const rows = [top];
  for (let r = 1; r < ROWS; r++) rows.push(rows[r - 1] + 0.75 * tall * (wide(r - 1) + wide(r)) + (r === ROWS / 2 ? 0.9 : 0));
  const spot = (cell: number): Spot => {
    const r = Math.floor(cell / COLS),
      w = wide(r);
    return { x: 50 + ((cell % COLS) - (COLS - 1) / 2 + (r % 2 ? 0.25 : -0.25)) * w, y: rows[r], w };
  };
  return { spot, height: rows[ROWS - 1] + near * tall + (phone ? 6.5 : 6), near, far, tall };
}
/** Our side of the board: place 0 is front left. */
export const mine = (at: number) => SLOTS + at;

const flat = (p: Spot, tall: number, dy = 0) => {
  const q = p.w * 0.49,
    h = p.w * tall * 0.975;
  return [[0, -h], [q, -h / 2], [q, h / 2], [0, h], [-q, h / 2], [-q, -h / 2]].map(([a, b]) => `${p.x + a},${p.y + b + dy}`).join(" ");
};
const GEMS = ["#9a5cf0", "#3fa8f0", "#ff6a30", "#2fc7a4"];

export function Board({ look, zones, children, label }: { look: (cell: number) => string; zones?: boolean; children: ReactNode; label: string }) {
  const phone = usePhone(),
    { spot, height, near, far, tall } = sheet(phone);
  const cells = Array.from({ length: CELLS }, (_, i) => i);
  const a = spot(0).y - far * tall - 1.6,
    b = spot(CELLS - 1).y + near * tall + 2,
    wide = Math.min(49, near * 3.95),
    slim = far * 3.98,
    deep = 3.4;
  const top = `M${50 - slim} ${a}H${50 + slim}L${50 + wide} ${b - 2.6}L${50 + wide * 0.88} ${b}H${50 - wide * 0.88}L${50 - wide} ${b - 2.6}Z`;
  return (
    <div className="board" role="group" aria-label={label} style={{ aspectRatio: `100 / ${height}`, "--tall": height } as CSSProperties}>
      <svg viewBox={`0 0 100 ${height}`} aria-hidden="true">
        <defs>
          <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#fff3b8" />
            <stop offset=".35" stopColor="#e2a53c" />
            <stop offset=".6" stopColor="#8a4e14" />
            <stop offset="1" stopColor="#ffe08a" />
          </linearGradient>
          <linearGradient id="stone" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#0c0d1c" stopOpacity=".5" />
            <stop offset=".45" stopColor="#0c0d1c" stopOpacity="0" />
            <stop offset="1" stopColor="#0c0d1c" stopOpacity=".3" />
          </linearGradient>
          <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#4b4c6a" />
            <stop offset="1" stopColor="#0d0e1c" />
          </linearGradient>
          <clipPath id="slab">
            <path d={top} />
          </clipPath>
          {GEMS.map((c, i) => (
            <radialGradient key={c} id={"shine" + i}>
              <stop stopColor={c} stopOpacity=".75" />
              <stop offset=".45" stopColor={c} stopOpacity=".28" />
              <stop offset="1" stopColor={c} stopOpacity="0" />
            </radialGradient>
          ))}
          <linearGradient id="sides" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#c23c3c" stopOpacity=".26" />
            <stop offset=".47" stopColor="#c23c3c" stopOpacity=".05" />
            <stop offset=".53" stopColor="#3c7ce0" stopOpacity=".05" />
            <stop offset="1" stopColor="#3c7ce0" stopOpacity=".26" />
          </linearGradient>
          <filter id="soft" x="-1" y="-1" width="3" height="3">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
        </defs>
        <ellipse cx="50" cy={b + deep} rx={wide} ry="2.6" opacity=".6" filter="url(#soft)" />
        <path
          d={`M${50 - wide} ${b - 2.6}L${50 - wide * 0.88} ${b}H${50 + wide * 0.88}L${50 + wide} ${b - 2.6}v${deep * 0.8}L${50 + wide * 0.85} ${b + deep}H${50 - wide * 0.85}L${50 - wide} ${b - 2.6 + deep * 0.8}Z`}
          fill="url(#wall)"
          stroke="url(#gold)"
          strokeWidth=".3"
        />
        <image href="/splash/floor.webp" x={50 - wide - 1} y={a - 1} width={wide * 2 + 2} height={b - a + 2} preserveAspectRatio="xMidYMid slice" clipPath="url(#slab)" />
        <path d={top} fill="url(#sides)" />
        <path d={top} fill="url(#stone)" stroke="url(#gold)" strokeWidth=".55" />
        <ellipse cx="50" cy={(a + b) / 2} rx={slim * 0.8} ry={(b - a) * 0.36} fill="none" stroke="#ffcf6a" strokeWidth=".25" opacity=".3" />
        <ellipse cx="50" cy={(a + b) / 2} rx={slim * 0.45} ry={(b - a) * 0.16} fill="#ffe2a8" opacity=".16" filter="url(#soft)" />
        {GEMS.map((c, i) => {
          const back = i < 2,
            side = i % 2 ? 1 : -1;
          return (
            <g key={c} transform={`translate(${50 + side * (back ? slim + 2.2 : wide - 0.6)} ${back ? a + 1.5 : b - 1}) scale(${back ? 0.075 : 0.095})`}>
              <circle cy="-56" r="120" fill={`url(#shine${i})`} />
              <path d="M-26 14H26L20 -8H-20Z" fill="url(#wall)" stroke="url(#gold)" strokeWidth="4" />
              <path d="M0 -106L20 -62L12 -14H-12L-20 -62Z" fill={c} stroke="#fff" strokeWidth="2" />
              <path d="M0 -106L20 -62L4 -56Z" fill="#fff" opacity=".65" />
              <path d="M0 -106L-20 -62L4 -56L-12 -14L4 -56Z" fill="#fff" opacity=".28" />
            </g>
          );
        })}
        {cells.map((i) => (
          <polygon key={i} className={"cell " + (i < SLOTS ? "far " : "near ") + look(i)} data-to={zones && i >= SLOTS ? i - SLOTS : undefined} points={flat(spot(i), tall)} />
        ))}
      </svg>
      {children}
    </div>
  );
}
/** Where a dragon's feet go, in shares of the board. */
export const stand = (p: Spot, height: number, age: number): CSSProperties =>
  ({ left: `${p.x}%`, top: `${((p.y + p.w * 0.15) / height) * 100}%`, width: `${p.w * [0, 1.02, 1.26, 1.54][age]}%` }) as CSSProperties;
