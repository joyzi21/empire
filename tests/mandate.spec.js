require("./journey")(
  "fashion",
  async ({ page, act, jump, day, read, expect, fill, snap }) => {
    await fill("brandName", "Мастерская");
    await act("create");
    await jump("policy");
    await fill("policy_daily", 6000);
    await fill("policy_marketing", 2500);
    await act("policy");
    await day();
    expect(await read(() => state.businesses[0].last.delegated)).toBe(2500);
    await snap("mandate");
    await act("stopPolicy");
    await page.reload();
    expect(await read(() => state.businesses[0].op.mandate.enabled)).toBe(
      false,
    );
  },
);
