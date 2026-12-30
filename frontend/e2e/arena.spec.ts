import { expect, test, type Page } from "@playwright/test";

const url = process.env.GAME_URL ?? "http://localhost:8093";
const open = async (p: Page) => {
  await p.addInitScript(() => {
    localStorage.setItem("boardGuide", "1");
    localStorage.dragonName ??= "ผู้ทดสอบ";
  });
  await p.goto(url);
};
const solo = async (p: Page, bots: number, hero = "ทีมไฟ") => {
  await p.getByRole("button", { name: hero, exact: true }).click();
  await p.getByRole("button", { name: `บอท ${bots} ตัว` }).click();
  await p.getByRole("button", { name: "เล่นกับบอทเลย" }).click();
};
const phase = (p: Page) => p.locator(".play").getAttribute("data-phase");
const draft = async (...pages: Page[]) => {
  while ((await phase(pages[0])) === "draft")
    for (const p of pages) {
      if (await p.locator(".say.mine").count()) {
        await p.locator(".market .dragonCard:enabled:not(:has(mark))").first().click({ timeout: 1000 }).catch(() => {});
        await p.getByRole("button", { name: "เอาตัวนี้" }).click({ timeout: 1000 }).catch(() => {});
      }
      await p.waitForTimeout(120);
    }
};
const buy = async (p: Page) => {
  await p.locator(".shop .dragonCard").first().click();
  await p.getByRole("button", { name: "เอาตัวนี้" }).click();
  await expect(p.getByRole("button", { name: "พร้อมสู้!" })).toBeVisible();
};
const spot = (p: Page, to: number) =>
  p.locator(`[data-to="${to}"]`).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
/** The place a dragon stands on, as the page shows it. */
const place = (p: Page, id: string) =>
  p.evaluate((id) => {
    const g = document.querySelector(`.grip[data-id="${id}"]`)!,
      seat = g.closest<HTMLElement>(".seat");
    if (seat) return +seat.dataset.to!;
    const u = g.closest(".unit")!.getBoundingClientRect();
    const d = [...document.querySelectorAll<SVGElement>("polygon[data-to]")].map((c) => {
      const r = c.getBoundingClientRect();
      return { to: +c.dataset.to!, far: Math.hypot(r.x + r.width / 2 - u.x - u.width / 2, r.y + r.height / 2 - u.bottom) };
    });
    return d.sort((a, b) => a.far - b.far)[0].to;
  }, id);
const grips = (p: Page) => p.locator(".unit .grip").evaluateAll((a) => a.map((e) => (e as HTMLElement).dataset.id!));
const center = async (p: Page, id: string) => {
  const b = (await p.locator(`.grip[data-id="${id}"]`).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height * 0.6 };
};
const drag = async (p: Page, id: string, to: number) => {
  const a = await center(p, id),
    b = await spot(p, to);
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move(b.x, b.y, { steps: 8 });
  await p.mouse.up();
};

for (const [w, h] of [[320, 640], [390, 760], [768, 1024], [1280, 800]])
  for (const bots of [1, 5])
    test(`${bots} bots fit ${w}x${h}`, async ({ page }) => {
      test.setTimeout(70000);
      await page.setViewportSize({ width: w, height: h });
      await open(page);
      await solo(page, bots);
      const fits = async () => {
        const out = await page.evaluate(() =>
          [...document.querySelectorAll(".ranks li, .ranks u, .dragonCard, .deeds button, .seat, .say, .tell, .verdict")]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width && (r.right > innerWidth + 1 || r.left < -1);
            })
            .map((e) => e.className || e.tagName),
        );
        expect(out).toEqual([]);
        if (h > 700) expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(4);
      };
      await expect(page.locator(".market .dragonCard")).toHaveCount(2 * (bots + 1) + 3);
      await fits();
      await draft(page);
      await fits();
      await page.getByRole("button", { name: "พร้อมสู้!" }).click();
      await expect(page.locator(".board .foe").first()).toBeVisible();
      await fits();
      await expect(page.locator(".verdict")).toBeVisible({ timeout: 35000 });
      await fits();
      await page.getByRole("button", { name: "รอบต่อไป" }).click();
      await expect(page.locator(".shop .dragonCard")).toHaveCount(5);
      await fits();
      await buy(page);
      await fits();
    });

test("a quick flick moves a dragon though the page was not drawn in between", async ({ page }) => {
  await open(page);
  await solo(page, 1);
  await draft(page);
  const [a] = await grips(page);
  const from = await center(page, a),
    to = await spot(page, 14);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.locator(`.grip[data-id="${a}"]`).evaluate(
    (e, { from, to }) => {
      const tell = (type: string, k: number) => e.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: from.x + (to.x - from.x) * k, clientY: from.y + (to.y - from.y) * k }));
      for (const k of [0.3, 0.7, 1]) tell("pointermove", k);
      tell("pointerup", 1);
    },
    { from, to },
  );
  await page.mouse.up();
  await expect.poll(() => place(page, a)).toBe(14);
});

test("a dragon can be dragged, swapped, benched and moved by tapping", async ({ page }) => {
  await open(page);
  await solo(page, 1);
  await draft(page);
  const [a, b] = await grips(page);
  await drag(page, a, 14);
  await expect.poll(() => place(page, a)).toBe(14);
  await drag(page, b, 10);
  await expect.poll(() => place(page, b)).toBe(10);
  await drag(page, b, 14); // onto the other one: they swap
  await expect.poll(() => place(page, a)).toBe(10);
  expect(await place(page, b)).toBe(14);
  await drag(page, a, 30);
  await expect.poll(() => place(page, a)).toBe(30);
  const c = await center(page, a);
  await page.mouse.click(c.x, c.y);
  const t = await spot(page, 2);
  await page.mouse.click(t.x, t.y);
  await expect.poll(() => place(page, a)).toBe(2);
  // Dropped outside the board it goes back.
  const f = await center(page, a);
  await page.mouse.move(f.x, f.y);
  await page.mouse.down();
  await page.mouse.move(8, 300, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => place(page, a)).toBe(2);
  await page.reload();
  await expect(page.locator(".unit .grip").first()).toBeVisible();
  expect([await place(page, a), await place(page, b)]).toEqual([2, 14]);
});

test("a finger can drag too", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await open(page);
  await solo(page, 1);
  await draft(page);
  const [a] = await grips(page),
    from = await center(page, a),
    to = await spot(page, 12);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type: string, x?: number, y?: number) => cdp.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: x === undefined ? [] : [{ x, y: y! }] });
  await touch("touchStart", from.x, from.y);
  for (let i = 1; i <= 8; i++) await touch("touchMove", from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
  await touch("touchEnd");
  await expect.poll(() => place(page, a)).toBe(12);
  await ctx.close();
});

test("two people play one round, and the rival's places stay secret", async ({ browser }) => {
  test.setTimeout(70000);
  const [x, y] = await Promise.all([1, 2].map(async () => (await browser.newContext()).newPage()));
  await open(x);
  await x.getByRole("button", { name: "ทีมดิน", exact: true }).click();
  await x.getByRole("button", { name: "สร้างห้องส่วนตัว" }).click();
  const code = (await x.locator(".code").innerText()).trim().slice(-6);
  await open(y);
  await y.getByLabel("รหัสห้อง").fill(code);
  await y.getByRole("button", { name: "เข้าห้อง" }).click();
  await y.getByRole("button", { name: "พร้อมเล่น" }).click();
  await x.getByRole("button", { name: "เริ่มเกม" }).click();
  await draft(x, y);
  await expect(y.locator(".scout")).toBeVisible();
  expect(await y.locator(".board .foe").count()).toBe(0);
  await x.getByRole("button", { name: /เกราะราก/ }).click();
  await expect(x.getByRole("button", { name: /เกราะราก/ })).toHaveAttribute("aria-pressed", "true");
  await expect(y.locator(".cast")).toHaveCount(0); // a rival is not warned
  await x.getByRole("button", { name: "พร้อมสู้!" }).click();
  await expect(x.getByText("พร้อมแล้ว รอคนอื่น")).toBeVisible();
  await y.getByRole("button", { name: "พร้อมสู้!" }).click();
  await expect(y.locator(".cast")).toBeVisible();
  await expect(x.locator(".ranks u")).toHaveText(["★0", "★0"]); // the stars do not give the end away
  // Both see the same fight, each from their own side.
  await expect(x.locator(".verdict")).toBeVisible({ timeout: 35000 });
  await expect(y.locator(".verdict")).toBeVisible();
  const [a, b] = [await x.locator(".verdict strong").innerText(), await y.locator(".verdict strong").innerText()];
  expect([["ชนะ!", "แพ้"], ["แพ้", "ชนะ!"], ["เสมอ", "เสมอ"]]).toContainEqual([a, b]);
});

test("a public room is joined from the first page, with the same team", async ({ browser }) => {
  test.setTimeout(60000);
  const [x, y] = await Promise.all([1, 2].map(async () => (await browser.newContext({ viewport: { width: 390, height: 760 } })).newPage()));
  const host = "ห้อง" + Date.now().toString(36);
  await open(x);
  await x.getByLabel("ชื่อของคุณ").fill(host);
  await x.getByRole("button", { name: "ทีมลม", exact: true }).click();
  await x.getByRole("button", { name: "สร้างห้อง Public" }).click();
  await open(y);
  await y.getByRole("button", { name: "ทีมน้ำ", exact: true }).click();
  const join = y.getByRole("button", { name: "เข้าร่วมห้องของ " + host });
  await expect(join).toBeVisible();
  // The host can close the door and open it again.
  await x.getByRole("button", { name: "คนที่มีรหัส" }).click();
  await expect(join).toHaveCount(0);
  await x.getByRole("button", { name: "ทุกคน (Public)" }).click();
  await join.click();
  await y.getByRole("button", { name: "ทีมลม", exact: true }).click();
  await expect(y.getByRole("button", { name: "ทีมลม", exact: true })).toHaveAttribute("aria-pressed", "true");
  await y.getByRole("button", { name: "พร้อมเล่น" }).click();
  await x.getByRole("button", { name: "เริ่มเกม" }).click();
  await expect(y.locator(".ranks .emblem i")).toHaveCount(2); // told apart by a letter
  await expect(y.locator(".ranks .emblem.wind")).toHaveCount(2);
});

test("nobody plays without a name", async ({ page }) => {
  await open(page);
  const name = page.getByLabel("ชื่อของคุณ");
  await name.fill("  ");
  for (const way of ["เล่นกับบอทเลย", "สร้างห้อง Public", "สร้างห้องส่วนตัว", "สุ่มหาคนเล่น"]) {
    await page.getByRole("button", { name: way }).click();
    await expect(page.getByRole("alert")).toHaveText("ตั้งชื่อก่อนเล่น");
    await expect(name).toBeFocused();
  }
  await name.fill("มะลิ");
  await page.getByRole("button", { name: "เล่นกับบอทเลย" }).click();
  await expect(page.locator(".play")).toBeVisible();
});

test("the shop: change it once, merge, and Marin keeps a card", async ({ page }) => {
  test.setTimeout(60000);
  await open(page);
  await solo(page, 1, "ทีมน้ำ");
  await draft(page);
  await page.getByRole("button", { name: "พร้อมสู้!" }).click();
  await page.getByRole("button", { name: "ข้าม" }).click();
  await page.getByRole("button", { name: /เปลี่ยนร้าน/ }).click();
  await expect(page.getByRole("button", { name: /เปลี่ยนร้าน/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /แช่แข็ง/ })).toBeDisabled();
  await expect(page.locator(".shop .dragonCard").first()).toHaveAccessibleName(/(แถวหน้า|แถวหลัง|โดด).* (โจมตี|ป้องกัน|ช่วยทีม)/);
  await buy(page);
  await page.getByRole("button", { name: /แช่แข็ง/ }).click();
  await page.locator(".shop .dragonCard:enabled").first().click();
  await expect(page.locator(".tell")).toContainText("รอบหน้าได้");
  await page.getByRole("button", { name: "พร้อมสู้!" }).click();
  await page.getByRole("button", { name: "ข้าม" }).click();
  await expect(page.locator(".rounds .label")).toContainText("รอบ 3/8");
});

test("the signs stay inside the cards, however full the shop is", async ({ page }) => {
  test.setTimeout(60000);
  await open(page);
  await solo(page, 1);
  await draft(page);
  await page.getByRole("button", { name: "พร้อมสู้!" }).click();
  await page.getByRole("button", { name: "ข้าม" }).click();
  await expect(page.locator(".shop .dragonCard")).toHaveCount(5);
  for (const [width, height] of [[320, 640], [390, 760], [768, 1024], [900, 800], [1080, 800], [1280, 800], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    // The shop of someone behind has 8 cards: copies stand in for the other 3, each with the longest words.
    const out = await page.evaluate(() => {
      const shop = document.querySelector(".shop")!;
      const spill = () =>
        [...shop.querySelectorAll(".dragonCard")].filter((c) => {
          const r = c.getBoundingClientRect();
          const life = document.createRange();
          life.selectNodeContents(c.querySelector("small")!);
          return [...c.querySelectorAll(".tag"), life].some((t) => {
            const q = t.getBoundingClientRect();
            return !q.width || q.left < r.left - 0.5 || q.right > r.right + 0.5;
          });
        }).length;
      const words = [...shop.querySelectorAll(".tag:last-child > span")];
      const was = words.map((w) => w.textContent);
      words.forEach((w) => (w.textContent = "ป้องกัน"));
      const five = spill();
      const more = [0, 1, 2].map((i) => shop.appendChild(shop.children[i].cloneNode(true)));
      const eight = spill();
      more.forEach((m) => m.remove());
      words.forEach((w, i) => (w.textContent = was[i]));
      return { five, eight };
    });
    expect(out, `${width}x${height}`).toEqual({ five: 0, eight: 0 });
  }
});

test("a power card is chosen before round 3, and stays", async ({ page }) => {
  test.setTimeout(60000);
  await open(page);
  await solo(page, 1);
  await draft(page);
  await page.getByRole("button", { name: "พร้อมสู้!" }).click();
  await page.getByRole("button", { name: "ข้าม" }).click();
  await buy(page);
  await page.getByRole("button", { name: "พร้อมสู้!" }).click();
  await page.getByRole("button", { name: "ข้าม" }).click();
  const cards = page.locator(".power");
  await expect(cards).toHaveCount(3);
  await expect(page.getByRole("button", { name: "เอาใบนี้" })).toBeDisabled();
  const names = () => page.locator(".power .words b").allInnerTexts();
  const first = await names();
  await page.getByRole("button", { name: /เปลี่ยนการ์ด/ }).click();
  await expect(page.getByRole("button", { name: /เปลี่ยนการ์ด/ })).toBeDisabled();
  await expect.poll(async () => (await names()).filter((x) => first.includes(x))).toEqual([]);
  for (const [w, h] of [[320, 640], [390, 760], [768, 1024], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    // Every card is on the screen, clear of the dock, and holds all of its words.
    const bad = () =>
      page.evaluate(() => {
        const dock = document.querySelector(".dock")!.getBoundingClientRect().top;
        return [...document.querySelectorAll<HTMLElement>(".power")].flatMap((e) => {
          const r = e.getBoundingClientRect(),
            words = e.querySelector(".words")!;
          return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > dock || (innerHeight > 700 && document.documentElement.scrollHeight > innerHeight + 4) || words.scrollHeight > words.clientHeight + 1 || words.scrollWidth > words.clientWidth + 1 ? [`${e.innerText} ${JSON.stringify(r)} ${dock}`] : [];
        });
      });
    await expect.poll(bad, { message: `${w}x${h}` }).toEqual([]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(4);
  const name = (await names())[0];
  await cards.first().click();
  await page.getByRole("button", { name: "เอาใบนี้" }).click();
  await expect(page.locator(".pairs .gift")).toContainText(name);
  await expect(page.locator(".shop .dragonCard").first()).toBeVisible();
  await page.getByRole("button", { name: "ดูทีมของ คุณ" }).click();
  await expect(page.locator(".spy .told")).toContainText(name);
});

test("the boss comes after round 4 and leaves a fighter behind", async ({ page }) => {
  test.setTimeout(150000);
  await open(page);
  await solo(page, 2, "ทีมแสง");
  await draft(page);
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  await button(/แสงเยียวยา/).click();
  await expect(button(/แสงเยียวยา/)).toHaveAttribute("aria-pressed", "true");
  for (let round = 1; round <= 4; round++) {
    if (round === 3) {
      await page.locator(".power").first().click();
      await button("เอาใบนี้").click();
    }
    if (round > 1) await buy(page);
    await button("พร้อมสู้!").click();
    await button("ข้าม").click();
  }
  const sizes = [[320, 640], [390, 760], [768, 1024], [1280, 800]];
  const fits = async (what: string) => {
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      const bad = () =>
        page.evaluate(() => {
          const wide = [...document.querySelectorAll(".unit.boss, .bossLife, .dragonCard, .deeds button, .say, .tell, .spoils, .verdict")].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width && (r.right > innerWidth + 1 || r.left < -1 || r.top < -1);
          });
          return [...wide.map((e) => e.className), ...(innerHeight > 700 && document.documentElement.scrollHeight > innerHeight + 4 ? ["scrolls"] : [])];
        });
      await expect.poll(bad, { message: `${what} ${w}x${h}` }).toEqual([]);
    }
  };
  await expect(page.locator('.play[data-boss="lair"] .unit.boss')).toBeVisible();
  await expect(button(/แสงเยียวยา/)).toHaveCount(0);
  const [a] = await grips(page);
  await drag(page, a, 24);
  await expect.poll(() => place(page, a)).toBe(24);
  await fits("lair");
  await button("พร้อมสู้!").click();
  await expect(page.locator(".bossLife")).toContainText("/ 1700");
  await expect(page.locator(".bossLife strong")).toBeVisible({ timeout: 12000 });
  await expect(page.locator(".verdict strong")).toHaveText(/บอส/, { timeout: 35000 });
  await fits("hunt");
  await button("รับรางวัล").click();
  await expect(page.locator(".spoils .dragonCard").first()).toBeVisible();
  await fits("loot");
  if ((await page.locator(".spoils .dragonCard").count()) > 1) await page.locator(".spoils .dragonCard").first().click();
  if (await button("ปล่อยตัวนี้").isVisible()) {
    await page.locator(".owned button").first().click();
    await button("ปล่อยตัวนี้").click();
  }
  await button("เอาตัวนี้").click();
  await expect(page.locator(".rounds .label")).toContainText("รอบ 5/8");
});

test("the order of picking is drawn first, and told as it is", async ({ page }) => {
  await open(page);
  for (const [w, h, bots] of [[320, 640, 5], [1280, 800, 1]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(url);
    await solo(page, bots);
    const roll = page.locator(".roll");
    await expect(roll).toBeVisible();
    await expect(roll.getByText(/คุณหยิบคนที่/)).toHaveCount(0); // not given away while they run
    await expect(roll.getByText(/คุณหยิบคนที่/)).toBeVisible();
    const place = Number((await roll.locator("strong").innerText()).match(/\d+/)![0]);
    expect(await roll.locator("li.me").getAttribute("data-place")).toBe(String(place));
    expect(await page.locator(".turns li").evaluateAll((l) => l.findIndex((e) => (e as HTMLElement).title === "คุณ"))).toBe(place - 1);
    const box = (await roll.locator("section").boundingBox())!;
    expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= w && box.y + box.height <= h).toBe(true);
    await expect(page.locator(".turns .past")).toHaveCount(0); // nobody picks meanwhile
    await expect(roll).toHaveCount(0);
    expect(Number(await page.locator(".say time").innerText())).toBeGreaterThanOrEqual(29); // a whole turn is left
    await page.getByRole("button", { name: "ออก", exact: true }).click();
    await page.getByRole("button", { name: "ออกจากเกม" }).click();
  }
});

test("going up a step is shown", async ({ page }) => {
  await open(page);
  await solo(page, 1);
  await draft(page);
  const [a] = await grips(page),
    grip = page.locator(`.grip[data-id="${a}"]`);
  await page.getByRole("button", { name: /เร่งโต/ }).click();
  await grip.click();
  await expect(page.locator(".rise")).toBeVisible();
  await expect(grip).toHaveAccessibleName(/2 ดาว|วัยรุ่น/);
  await expect(page.locator(".rise")).toHaveCount(0);
});

test("the first page greets with different teams, and shows the one chosen", async ({ page }) => {
  await open(page);
  const chosen = () => page.locator('.hero[aria-pressed="true"]').getAttribute("aria-label");
  const seen = new Set([await chosen()]);
  for (let i = 0; i < 9; i++) {
    await page.reload();
    seen.add(await chosen());
  }
  expect(seen.size).toBeGreaterThan(1);
  await page.getByRole("button", { name: "ทีมมืด", exact: true }).click();
  await expect(page.locator(".about")).toContainText("ทีมมืด");
  await expect(page.locator(".stage .mage")).toHaveAttribute("src", /dark-arms-mage/);
});

test("the guide opens on the first visit only", async ({ page }) => {
  await page.goto(url);
  await expect(page.getByRole("dialog", { name: "วิธีเล่น" })).toBeVisible();
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "ถัดไป" }).click();
  await page.getByRole("button", { name: "เข้าใจแล้ว" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "เล่นกับบอทเลย" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
