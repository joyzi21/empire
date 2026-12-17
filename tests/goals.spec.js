const { test, expect } = require("@playwright/test");
test.beforeEach(async ({ page }) => {
  await page.route("https://telegram.org/**", (r) => r.abort());
  await page.goto("/#business");
  await page.evaluate(() => {
    state.paused = true;
    state.cash = 2e10;
  });
});
test("company goals, next steps and progress fit the catalog", async ({
  page,
}, info) => {
  test.setTimeout(60000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.evaluate(() => {
    for (const c of CATALOG) startBusiness(c.id);
  });
  for (const width of info.project.name === "mobile"
    ? [320, 360, 390, 430]
    : [1280]) {
    await page.setViewportSize({ width, height: 760 });
    const issues = await page.evaluate(() => {
      const problems = [];
      function check(b, screen) {
        if (document.documentElement.scrollWidth > innerWidth + 1)
          problems.push([b.type, screen, "overflow"]);
        if (
          [
            ...document.querySelectorAll(
              ".goal-guide button, .goal-choice button",
            ),
          ].some((n) => n.offsetHeight < 40)
        )
          problems.push([b.type, screen, "small"]);
      }
      for (const b of state.businesses) {
        delete b.goal;
        openDetail(b.id);
        document.querySelector('[data-action="jump:goals"]').click();
        if (document.querySelectorAll(".goal-choice").length !== 2)
          problems.push([b.type, "choices"]);
        check(b, "start");
        document.querySelector('[data-action="goal-start:1"]').click();
        check(b, "active");
        if (!document.querySelector(".goal-meter progress"))
          problems.push([b.type, "progress"]);
        const target = goalStep(b)[0];
        document.querySelector('[data-action="goal-step"]').click();
        if (
          ui(b).tab !== target ||
          !document.querySelector(
            '.desk-nav [data-action="jump:' + target + '"].primary',
          )
        )
          problems.push([b.type, "step"]);
        check(b, target);
      }
      return problems;
    });
    expect(issues, String(width)).toEqual([]);
  }
  expect(errors).toEqual([]);
});
test("day close, reload, backup and cancellation preserve company isolation", async ({
  page,
}) => {
  const click = (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .click({ timeout: 4000 });
  await page.evaluate(() => startBusiness("factory"));
  await click("jump:goals");
  await click("goal-start:0");
  await click("goal-step");
  await click("op:pattern");
  await click("op:fabric");
  await click("jump:work");
  await click("op:order250");
  for (let i = 0; i < 4; i++) await page.locator("#nextDay").click();
  await expect(page.locator(".goal-outcome")).toContainText("репутация +2");
  await page.reload();
  const outcome = await page.evaluate(() => {
    const b = state.businesses[0];
    openDetail(b.id);
    return [
      b.goal.status,
      decodeSave(localStorage.getItem(BACKUP)).businesses[0].goal.status,
    ];
  });
  expect(outcome).toEqual(["won", "active"]);
  await click("jump:goals");
  await expect(page.locator('[data-action="goal-start:0"]')).toHaveCount(0);
  await click("goal-start:1");
  await click("goal-cancel");
  await page.locator("#confirmModal").click();
  await expect(page.locator(".goal-outcome")).toContainText("Отменено");
  const values = await page.evaluate(() => {
    startBusiness("factory");
    return state.businesses.map((b) => b.goal?.earned[0] || 0);
  });
  expect(values).toEqual([4, 0]);
});
test("a quoted top-up needs confirmation and never creates profit or progress", async ({
  page,
}) => {
  const click = (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .click({ timeout: 4000 });
  await page.evaluate(() => startBusiness("resale"));
  const cash = await page.evaluate(() => state.cash);
  await click("jump:goals");
  await click("goal-start:0");
  await click("goal-step");
  await click("reserve-fund");
  await page.locator("#cancelModal").click();
  expect(await page.evaluate(() => state.cash)).toBe(cash);
  await click("reserve-fund");
  await page.locator("#confirmModal").click();
  await expect(page.locator('[data-action="reserve-fund"]')).toHaveCount(0);
  const updated = await page.evaluate(() => {
    const b = state.businesses[0];
    return [state.cash, b.account, b.total, b.goal.progress, goalStep(b)[0]];
  });
  expect(updated).toEqual([cash - 203000, 206000, 0, 0, "purchase"]);
  await click("jump:purchase");
  await page.locator("#qty-city").fill("1");
  await click("shopbuy:city");
  await click("jump:garage");
  await click("shopqueue");
  await page.locator("#nextDay").click();
  await page.locator("#nextDay").click();
  expect(await page.evaluate(() => state.businesses[0].goal.progress)).toBe(1);
});
