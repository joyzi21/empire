require("./journey")(
  "fashion",
  async ({ page, act, jump, select, day, read, expect, fill, snap }) => {
    await fill("brandName", "Май");
    await act("create");
    await jump("social");
    await act("media-2");
    await jump("design");
    await fill("pname", "Ветер");
    await select("kind", 1);
    await act("design");
    await act("sample-0");
    await act("check-0");
    await jump("launch");
    await fill("collection", "Первая");
    await select("mode", 3);
    await page.locator(".funding summary").click();
    await page.locator("#raise").check();
    await select("depositRate", 1);
    await fill("target", 1000);
    await fill("price0", 4000);
    await page.locator("#pick0").check();
    await act("plan");
    await page.locator("#confirmModal").click();
    await day();
    await act("horizon-365");
    await snap("funding");
    expect(
      await read(() => brandPreorderDebt(state.businesses[0].op.house)),
    ).toBeGreaterThan(0);
    await act("confirm-0");
    await act("horizon-14");
    await snap("calendar");
    await day(7);
    expect(
      await read(() => state.businesses[0].op.house.drops[0].preFulfilled),
    ).toBeGreaterThan(0);
  },
);
