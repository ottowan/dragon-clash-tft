import { useState } from "react";
import { Dragon } from "./Dragon";
import { heroes, icon } from "./heroes";
import { Modal } from "./Modal";
import { Badge } from "./Hand";
import { Beast } from "./Beast";
import { powers } from "./powers";
import { Tags } from "./Tags";
import { kinds, needs, pairs, prey, range } from "./rules";

const steps = ["เป้าหมาย", "จัดทีม", "นักสู้ 12 แบบ", "ธาตุ", "สกิลทีม", "การ์ดพลัง", "บอส"];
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
            <li>ป้ายบนการ์ดบอกว่าควรยืนแถวหน้าหรือแถวหลัง และเป็นตัวโจมตี ป้องกัน หรือช่วยทีม ตัวที่โดดวางตรงไหนก็ได้</li>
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
                  <b>{k.name}</b> <Tags kind={i} /> <small>{range(i)}</small>
                  <br />
                  {k.does}
                </p>
              </li>
            ))}
          </ul>
        )}
        {at === 3 && (
          <>
            <p>ตีธาตุที่ชนะทางแรงขึ้น 1.5 เท่า ตีธาตุที่แพ้ทางเหลือครึ่งเดียว และถ้ามีธาตุเดียวกันในสนาม 2 ตัว ได้โบนัสคู่ (ธาตุน้ำตัวเดียวก็ได้)</p>
            <ul className="book">
              {heroes.map((h, i) => (
                <li key={h.key} className={h.key}>
                  <img src={icon(i)} alt="" />
                  <p>
                    <b>
                      {h.element} ชนะ {heroes[prey[i]].element}
                    </b>
                    <br />
                    {needs[i] > 1 ? `คู่${h.element}` : `${h.element}ตัวเดียวก็ได้`}: {pairs[i]}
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
        {at === 5 && (
          <>
            <p>ก่อนรอบ 3 และรอบ 6 เลือกการ์ดพลัง 1 จาก 3 ใบ มีผลไปจนจบเกม เปลี่ยนทั้งชุดได้ 1 ครั้งต่อเกม</p>
            <ul className="book cardsBook">
              {powers.map((x, i) => (
                <li key={x.name}>
                  <Badge power={i} />
                  <p>
                    <b>{x.name}</b>
                    <br />
                    {x.text}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
        {at === 6 && (
          <>
            <div className="trio">
              <Beast />
            </div>
            <ul className="points">
              <li>จบรอบ 4 มังกรรุ้งโผล่มา ทุกคนสู้มันในสนามของตัวเอง มีเวลาจัดตำแหน่ง 30 วินาที แล้วสู้ 20 วินาที</li>
              <li>ทุก 5 วินาทีมันใช้ท่าใหญ่สลับกัน: พ่นไฟใส่เป้าหมายกับเพื่อนที่ยืนติดกัน ยิงตัวที่อยู่ไกลสุด แล้วกระทืบเป้าหมายแรง 2 เท่า</li>
              <li>มันไม่มีธาตุ จึงไม่มีใครชนะทางหรือแพ้ทาง ใช้สกิลทีมไม่ได้ แต่การ์ดพลังยังได้ผล</li>
              <li>ไม่ได้ดาว แต่ได้นักสู้ 1 ตัว ล้มมันได้ เลือกจาก 3 ใบที่มีขั้น 2 หนึ่งใบ เลือดมันหายไป 80% ขึ้นไป เลือกจากขั้น 1 สามใบ น้อยกว่านั้นได้ขั้น 1 หนึ่งตัว</li>
            </ul>
          </>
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
