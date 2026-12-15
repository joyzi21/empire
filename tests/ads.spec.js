require("./journey")(
  "ads",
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
    await fund(300000);
    await jump("terms");
    await fill("agrate", 100);
    await click("agsettings");
    await jump("tenders");
    await click("agaccept:0-0");
    await page.locator("#tenderClose").click({ timeout: 3500 });
    await click("agtab:active");
    await snap();
    const c = await read(() => agency(state.businesses[0]).contracts[0]);
    expect(c.advance).toBeGreaterThan(0);
    await day(c.days);
    await click("agtab:done");
    expect(await read(() => agency(state.businesses[0]).completed)).toBe(1);
    await jump("result");
    await expect(page.locator("[data-chart]")).toHaveCount(2);
  },
);
