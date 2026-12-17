const { test, expect } = require("@playwright/test");
test("closed shift, comparison and next step in every company", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("https://telegram.org/**", (r) => r.abort());
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  const problems = await page.evaluate(() => {
    state.paused = true;
    state.cash = 1e11;
    for (const c of CATALOG) startBusiness(c.id);
    advance(true);
    advance(true);
    const faults = [];
    for (const b of state.businesses) {
      openDetail(b.id);
      if (!document.querySelector(".shift-review:not([open])"))
        faults.push([b.type, "summary"]);
      document.querySelector('[data-action="jump:result"]').click();
      const panel = document.querySelector(".shift-review[open]");
      for (const key of [
        "Изменение за день",
        "К прошлому дню",
        "Чистая прибыль",
        "Следующий шаг",
      ])
        if (!panel?.innerText.includes(key)) faults.push([b.type, key]);
      if (document.documentElement.scrollWidth > innerWidth + 1)
        faults.push([b.type, "overflow"]);
      panel?.querySelector('[data-action="goal-step"]')?.click();
      if (ui(b).tab === "result") faults.push([b.type, "link"]);
    }
    return faults;
  });
  expect(problems).toEqual([]);
  expect(errors).toEqual([]);
});
