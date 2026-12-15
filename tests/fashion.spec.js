const journey = require("./journey");
journey(
  "fashion",
  async ({ page, jump, act, fill, select, day, expect, read, snap }) => {
    await fill("brandName", "Тихий район");
    await act("create");
    await expect(page.locator('[data-brand-chart="followers"]')).toBeVisible();
    await jump("social");
    await act("media-2");
    await select("media", 1);
    await act("media-4");
    expect(await read(() => state.businesses[0].op.audience)).toBeGreaterThan(
      220,
    );
    expect(
      await read(() => activeFans(state.businesses[0].op.house)),
    ).toBeGreaterThan(0);
    for (const [i, kind] of [1, 0].entries()) {
      await jump("design");
      await fill("pname", i ? "Контур" : "Север");
      await select("kind", kind);
      await act("design");
      await act("sample-" + i);
      await act("check-" + i);
    }
    for (const [i, mode] of [1, 2].entries()) {
      await jump("launch");
      await fill("collection", i ? "Вторая волна" : "Для своих");
      await select("mode", mode);
      await page.locator("#pick0").check();
      if (i) await page.locator("#pick1").check();
      await fill("launch", (await read(() => state.day)) + 2);
      await act("plan");
      await page.locator("#confirmModal").click();
      await day(4);
      expect(
        await read(() => state.businesses[0].op.house.drops.at(-1).revenue),
      ).toBeGreaterThan(0);
      if (!i)
        expect(
          await read(() => {
            const drop = state.businesses[0].op.house.drops[0];
            return drop.profit - drop.overhead;
          }),
        ).toBeGreaterThan(0);
    }
    expect(await read(() => state.businesses[0].op.house.drops.length)).toBe(2);
    await jump("overview");
    await expect(page.locator('[data-brand-chart="followers"] svg')).toBeVisible();
    await expect(page.locator('[data-brand-chart="profit"] svg')).toBeVisible();
    await snap();
  },
);
