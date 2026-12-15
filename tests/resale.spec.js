require("./journey")(
  "resale",
  async ({
    op,
    jump,
    act,
    fund,
    fill,
    select,
    read,
    expect,
    day,
    click,
    snap,
    page,
  }) => {
    const sequence = async (...ids) => {
      for (const id of ids) await op(id);
    };
    const stat = () => read(() => state.businesses[0]);
    await jump("cash");
    await fund(460000);
    await jump("purchase");
    await fill("qty-city", 1);
    await click("shopbuy:city");
    await jump("garage");
    await click("shopqueue");
    await day();
    expect((await stat()).items[0].repairUntil).toBeTruthy();
    await snap();
    await day();
    expect((await stat()).last.sold).toBe(1);
    expect((await stat()).total).toBe(19400);
    await jump("result");
    await expect(page.locator("[data-chart]")).toHaveCount(2);
  },
);
