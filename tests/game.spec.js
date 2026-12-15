const { test, expect } = require("@playwright/test");
test.beforeEach(async ({ page }) => {
  await page.route("https://telegram.org/js/telegram-web-app.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'window.calls=[];window.Telegram={WebApp:{ready(){calls.push("ready")},expand(){calls.push("expand")}}}',
    }),
  );
});
test("Telegram, navigation and day persistence", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => calls)).toEqual(["ready", "expand"]);
  for (const key of ["business", "market", "bank", "profile", "home"]) {
    await page
      .locator('.nav-button[data-action="go:' + key + '"]:visible')
      .first()
      .click({ timeout: 3000 });
    await expect(page).toHaveURL(new RegExp("#" + key + "$"));
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      key,
    ).toBeLessThanOrEqual(1);
  }
  await page.locator("#nextDay").click();
  await page.reload();
  expect(await page.evaluate(() => state.day)).toBe(2);
  expect(errors).toEqual([]);
});
test("all businesses survive daily settlement and reload", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    state.cash = 10000000000;
  });
  const ids = await page.evaluate(() => CATALOG.map((c) => c.id));
  for (const id of ids) await page.evaluate((id) => startBusiness(id), id);
  await page.evaluate(() => advance());
  await page.reload();
  expect(
    await page.evaluate(() => state.businesses.map((b) => b.type)),
  ).toEqual(ids);
  expect(
    await page.evaluate(() =>
      state.businesses.every(
        (b) => Number.isFinite(b.account) && financeHistory(b).length > 0,
      ),
    ),
  ).toBe(true);
});
// Synthetic save and balances generated with the original ec59717 simulation.
test("v0.28 portfolio retains ten-day economics", async ({ page }) => {
  await page.addInitScript(
    (data) => localStorage.setItem("empire_dev_v07", JSON.stringify(data)),
    require("./v028.json"),
  );
  await page.goto("/");
  expect(
    await page.evaluate(() => {
      for (let i = 0; i < 10; i++) advance(true);
      return [
        state.cash,
        state.lastProfit,
        state.businesses.map((b) => [b.type, b.account, b.total]),
      ];
    }),
  ).toEqual(require("./day11.json"));
});
test("operational cards fit viewport, actions persist and chance is isolated", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.evaluate(() => {
    state.cash = 1e10;
    state.paused = true;
  });
  for (const id of await page.evaluate(() =>
    Object.keys(industries).filter(
      (k) => (!industries[k].command || k === "seller") && !retired.has(k),
    ),
  )) {
    await page.evaluate((id) => startBusiness(id), id);
    await expect(page.locator(".industry h1")).toBeVisible();
    if (await page.evaluate((id) => !!industries[id].desk, id))
      await page.locator('[data-action="jump:staff"]').click();
    await page.locator('[data-action="op:hire0"]').click({ timeout: 3000 });
    expect(
      await page.evaluate(() => state.businesses.at(-1).op.team[0]),
      id,
    ).toBe(2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      id,
    ).toBeLessThanOrEqual(1);
  }
  await page.reload();
  expect(
    await page.evaluate(() =>
      state.businesses.every((b) => b.op.team[0] === 2),
    ),
  ).toBe(true);
  await page.evaluate(() => go("profile"));
  const balance = await page.evaluate(() => state.cash);
  await page.locator("#chance summary").click();
  await page.locator('[data-action="chance:half"]').click();
  expect(await page.evaluate(() => state.cash)).toBe(balance);
  expect(await page.evaluate(() => state.chance.history.length)).toBe(1);
  expect(errors).toEqual([]);
});
test("legacy conversion is opt-in and creates a restorable backup", async ({
  page,
}) => {
  await page.addInitScript((data) => {
    if (!localStorage.getItem("empire_dev_v07"))
      localStorage.setItem("empire_dev_v07", JSON.stringify(data));
  }, require("./v028.json"));
  await page.goto("/");
  await page.evaluate(() => openDetail(3));
  await page.locator('[data-action="convert"]').click();
  await page.locator("#cancelModal").click();
  expect(await page.evaluate(() => state.businesses[2].op)).toBeUndefined();
  await page.locator('[data-action="convert"]').click();
  await page.locator("#confirmModal").click();
  await page.reload();
  expect(await page.evaluate(() => state.businesses[2].op.version)).toBe(1);
  expect(
    await page.evaluate(
      () =>
        decodeSave(localStorage.getItem(KEY + "_before_replace")).businesses[2]
          .op,
    ),
  ).toBeUndefined();
});
test("seller procures, lists and closes the day through controls", async ({
  page,
}) => {
  await page.goto("/#business");
  const click = (id) =>
    page
      .locator('[data-action="' + id + '"]')
      .first()
      .click({ timeout: 4000 });
  await click("start:seller");
  await page.locator("#confirmModal").click();
  await click("op:set-delivery-1");
  await click("jump:products");
  await page.locator("#qty-case").fill("10");
  await click("shopbuy:case");
  await click("jump:stock");
  await click("shoplist:case|vendo");
  await page.locator("#nextDay").click();
  await click("jump:result");
  expect(
    await page.evaluate(() => state.businesses[0].last.volume),
  ).toBeGreaterThan(0);
  await page.reload();
  expect(
    await page.evaluate(() => state.businesses[0].items[0].qty),
  ).toBeLessThan(10);
});
