import { useState } from "react";
import { Dragon } from "./Dragon";
import { heroes, icon } from "./heroes";
import { Modal } from "./Modal";
import { kinds, pairs, prey, range } from "./rules";

const steps = ["เป้าหมาย", "จัดทีม", "นักสู้ 12 แบบ", "ธาตุ", "สกิลทีม"];
export function Guide({ close }: { close: () => void }) {
  const [at, go] = useState(0);
  return (
    <Modal title="วิธีเล่น" close={close} wide>
      <div className="guide">
        <h3>{steps[at]}</h3>
        {at === 0 && (
          <>
            <div className="trio">
              <span className="dragon">
                <Dragon kind={7} age={2} />
              </span>
              <span className="dragon">
                <Dragon kind={0} age={3} move="win" />
              </span>
              <span className="dragon">
                <Dragon kind={11} age={3} />
              </span>
            </div>
            <p>เล่น 8 รอบ ทุกรอบหยิบมังกรหรือนักเวทย์ จัดทีม แล้วทีมสู้กันเอง ชนะได้ดาว รอบหลังๆ ดาวเยอะขึ้น ใครดาวมากสุดตอนจบคือแชมป์</p>
          </>
        )}
        {at === 1 && (
          <ul className="points">
            <li>รอบ 1 และ 5 ผลัดกันหยิบจากกลางโต๊ะคนละ 2 ตัว ดาวน้อยได้หยิบก่อน รอบอื่นมีร้านส่วนตัว หยิบ 1 ตัว</li>
            <li>ลากไปวางช่องไหนก็ได้ในฝั่งเรา หรือแตะตัวแล้วแตะช่อง ลากทับตัวอื่นคือสลับที่</li>
            <li>แบบเดียวกันและขั้นเดียวกัน 2 ตัว รวมกันเอง มังกรโตจากเด็ก → วัยรุ่น → เต็มวัย นักเวทย์เพิ่มเป็น 2 และ 3 ดาว</li>
            <li>ลงสนามได้ 3 ตัว แล้วเพิ่มเป็น 4 ในรอบ 3 และ 5 ในรอบ 6 ผสมมังกรกับนักเวทย์กี่ตัวก็ได้</li>
            <li>ตัวตีประชิดควรอยู่หน้า ตัวตีไกลควรอยู่หลัง</li>
            <li>ใครตามผู้นำ 2 ดาวขึ้นไป ร้านจะดีขึ้น</li>
          </ul>
        )}
        {at === 2 && (
          <ul className="book">
            {kinds.map((k, i) => (
              <li key={k.name} className={heroes[i % 6].key}>
                <span className="dragon">
                  <Dragon kind={i} age={2} />
                </span>
                <p>
                  <b>{k.name}</b> <small>{range(i)}</small>
                  <br />
                  {k.does}
                </p>
              </li>
            ))}
          </ul>
        )}
        {at === 3 && (
          <>
            <p>ตีธาตุที่ชนะทางแรงขึ้น 1.5 เท่า ตีธาตุที่แพ้ทางเหลือครึ่งเดียว และถ้ามีธาตุเดียวกันในสนาม 2 ตัว ได้โบนัสคู่</p>
            <ul className="book">
              {heroes.map((h, i) => (
                <li key={h.key} className={h.key}>
                  <img src={icon(i)} alt="" />
                  <p>
                    <b>
                      {h.element} ชนะ {heroes[prey[i]].element}
                    </b>
                    <br />
                    คู่{h.element}: {pairs[i]}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
        {at === 4 && (
          <ul className="book">
            {heroes.map((h) => (
              <li key={h.key} className={h.key}>
                <img src={icon(heroes.indexOf(h))} alt="" />
                <p>
                  <b>
                    ทีม{h.element} · {h.skill}
                  </b>{" "}
                  <small>{h.uses} ครั้ง</small>
                  <br />
                  {h.text}
                </p>
              </li>
            ))}
          </ul>
        )}
        <div className="deeds">
          {at > 0 && (
            <button className="magic" onClick={() => go(at - 1)}>
              ย้อนกลับ
            </button>
          )}
          <button className="go" onClick={() => (at + 1 < steps.length ? go(at + 1) : close())}>
            {at + 1 < steps.length ? "ถัดไป" : "เข้าใจแล้ว"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
