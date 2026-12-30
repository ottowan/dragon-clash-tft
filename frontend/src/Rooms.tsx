import { useEffect, useState } from "react";
import { heroes, icon } from "./heroes";

type Listed = { Code: string; Host: string; Pace: number; Teams: number[] };

/** The public rooms that can be joined right now, asked for again every few seconds. */
export function Rooms({ busy, join }: { busy: boolean; join: (code: string) => void }) {
  const [rooms, list] = useState<Listed[]>();
  useEffect(() => {
    let on = true;
    const ask = () => {
      if (document.visibilityState === "visible")
        fetch("/api/rooms")
          .then((r) => (r.ok ? r.json() : Promise.reject()))
          .then((d) => on && list(d))
          .catch(() => {}); // the next try is near
    };
    ask();
    const id = setInterval(ask, 3000);
    document.addEventListener("visibilitychange", ask);
    return () => {
      on = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", ask);
    };
  }, []);
  return (
    <section className="rooms" aria-label="ห้อง Public">
      <h3>
        ห้อง Public <small>{rooms?.length ? `เข้าได้ ${rooms.length} ห้อง` : ""}</small>
      </h3>
      {rooms?.length ? (
        <ul>
          {rooms.map((r) => (
            <li key={r.Code}>
              <div>
                <b>ห้องของ {r.Host}</b>
                <span>
                  {r.Teams.map((t, i) => (
                    <img key={i} src={icon(t)} alt={heroes[t].element} />
                  ))}
                  <small>
                    {r.Teams.length}/6 · {r.Pace} วิ
                  </small>
                </span>
              </div>
              <button disabled={busy} aria-label={"เข้าร่วมห้องของ " + r.Host} onClick={() => join(r.Code)}>
                เข้าร่วม
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>{rooms ? "ยังไม่มีห้องเปิดอยู่ สร้างห้องแรกได้เลย" : "กำลังดูห้อง…"}</p>
      )}
    </section>
  );
}
