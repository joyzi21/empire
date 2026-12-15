const journey = require("./journey");
journey(
  "seller",
  async ({
    click,
    jump,
    fill,
    act,
    select,
    fund,
    day,
    read,
    expect,
    snap,
    page,
  }) => {
    await jump("cash");
    await fund(50000);
    await jump("stores");
    await act("rent2");
    expect(
      await read(() => sellerCapacity(state.businesses[0])),
    ).toBeGreaterThan(350);
    await jump("market");
    await click("shopchannel:velora");
    await fill("budget0", 140);
    await fill("budget1", 80);
    await act("allocate");
    await jump("products");
    await fill("qty-case", 30);
    await click("shopbuy:case");
    await jump("stores");
    await select("to", 1);
    await fill("units", 10);
    await act("move");
    await jump("stock");
    await click("shoplist:case|vendo");
    await click("shoplist:case|velora");
    await day(4);
    await jump("result");
    expect(
      await read(() => {
        const b = state.businesses[0];
        return b.financeHistory.every(
          (r) =>
            sumBy(r.sales, (x) => x[12]) === r.profit &&
            sumBy(r.sales, (x) => x[6]) === r.revenue,
        );
      }),
    ).toBeTruthy();
    for (const n of [30, 100, -1, 7]) {
      await page.locator('[data-period="' + n + '"]').click();
      await expect(page.locator('[data-period="' + n + '"]')).toHaveClass(
        "primary",
      );
      await expect(page.locator("[data-chart]")).toHaveCount(2);
    }
    for (const i of [1, 2]) {
      await select("channel", i);
      await act("filter");
      expect(await page.locator("[data-chart]").count()).toBe(2);
      expect(
        await read(() =>
          sumBy(
            industries.seller.report(state.businesses[0]).rows,
            (x) => x.revenue,
          ),
        ),
      ).toBeGreaterThan(0);
    }
    await snap();
  },
);
