const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
test.beforeEach(async ({ page }) => {
  await page.route("https://telegram.org/**", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: "window.Telegram={WebApp:{ready(){},expand(){},BackButton:{onClick(fn){window.back=fn},show(){window.shown=true},hide(){window.shown=false}}}}",
    }),
  );
  await page.goto("/");
});
test("catalog, navigation and analytics fit every screen width", async ({
  page,
}, info) => {
  test.setTimeout(65000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.evaluate(() => {
    state.paused = true;
    state.cash = 2e10;
    for (const c of CATALOG) startBusiness(c.id);
    advance(true);
  });
  for (const width of info.project.name === "mobile"
    ? [320, 360, 390, 430]
    : [1280]) {
    await page.setViewportSize({ width, height: 780 });
    const issues = await page.evaluate(() => {
      const issues = [];
      function check(id) {
        const n = document.documentElement.scrollWidth - innerWidth;
        if (n > 1) issues.push([id, n]);
        if (innerWidth < 500) {
          const nav = document
            .querySelector("#mobileNav")
            .getBoundingClientRect();
          if (nav.bottom > innerHeight + 1 || nav.width < innerWidth - 1)
            issues.push([id, "nav"]);
          const tiny = [...document.querySelectorAll("#view button")].find(
            (x) => x.offsetHeight && x.offsetHeight < 40,
          );
          if (tiny)
            issues.push([id, tiny.textContent.slice(0, 20), tiny.offsetHeight]);
        }
      }
      for (const s of [
        "home",
        "business",
        "holding",
        "bank",
        "calendar",
        "market",
        "profile",
        "work",
      ]) {
        screen = s;
        render();
        check(s);
      }
      for (const b of state.businesses) {
        openDetail(b.id);
        check(b.type);
        if (b.op && industries[b.type].desk) {
          ui(b).tab = "result";
          render();
          check(b.type + " charts");
          delete ui(b).tab;
        }
      }
      return issues;
    });
    expect(issues, String(width)).toEqual([]);
  }
  expect(errors).toEqual([]);
});
test("Telegram back, group allocation, alerts, charts and v1 file round trip", async ({
  page,
}, info) => {
  const click = (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .click({ timeout: 4000 });
  await click("go:business");
  await click("start:pickup");
  await page.evaluate(() => back());
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.evaluate(() => {
    state.paused = true;
    startBusiness("pickup");
    const b = state.businesses[0];
    reportAction(b, "open", { place: 0, network: 1, opening: 5 });
    advance(true);
    save();
    back();
  });
  await click("go:holding");
  await page.locator(".branch summary").first().click();
  await page.locator("#move1").fill("10000");
  const cash = await page.evaluate(() => state.cash);
  await click("allocate:1");
  expect(await page.evaluate(() => state.cash)).toBe(cash - 10000);
  if (process.env.CAPTURE && info.project.name === "mobile")
    await page.screenshot({
      path: "docs/screens/holding.png",
      fullPage: true,
      style: "#toast{visibility:hidden!important}",
    });
  await page.locator(".event-link").first().click();
  await click("jump:result");
  await page.locator(".book-plot svg").first().click();
  await expect(page.locator(".plot-cursor output").first()).toContainText(
    "День 1",
  );
  await page.evaluate(() => back());
  await page.evaluate(() => back());
  expect(await page.evaluate(() => shown)).toBe(false);
  await click("go:profile");
  const file = page.waitForEvent("download");
  await click("export");
  const path = await (await file).path(),
    buffer = fs.readFileSync(path);
  await page.evaluate(() => {
    advance(true);
    save();
  });
  await page
    .locator("#importSave")
    .setInputFiles({ name: "save.json", mimeType: "application/json", buffer });
  await page.locator("#confirmModal").click({ timeout: 3500 });
  await page.reload();
  expect(
    await page.evaluate(() => [
      state.day,
      state.cash,
      state.businesses[0].op.points,
      saveOK,
    ]),
  ).toEqual([2, cash - 10000, 1, true]);
});
test("localStorage holds 200 companies with 20,000 daily settlements and backup", async ({
  page,
}) => {
  const stats = await page.evaluate(() => {
    state.paused = true;
    state.cash = 1e12;
    for (let i = 1; i <= 200; i++) {
      const b = makeBusiness("pickup", state.nextId++, 1e8);
      state.businesses.push(b);
      reportAction(b, "open", { place: i % 4, network: 1 });
    }
    for (let i = 0; i < 100; i++) advance(true);
    if (!save(true)) return false;
    advance(true);
    return [
      save(true),
      localStorage.getItem(KEY).length,
      localStorage.getItem(BACKUP).length,
    ];
  });
  expect(stats[0]).toBe(true);
  console.log("200 companies, snapshot and backup", stats.slice(1));
  await page.reload();
  expect(
    await page.evaluate(() => [
      saveOK,
      state.businesses.length,
      state.day,
      state.businesses.at(-1).financeHistory.length,
    ]),
  ).toEqual([true, 200, 102, 101]);
});
