require("./journey")(
  "detail",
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
    await jump("prepare");
    await op("kits");
    await jump("work");
    for (let i = 0; i < 2; i++) {
      await op("slot");
      await day();
    }
    await sequence("set-job-2", "recall");
    const start = (await stat()).op.kits;
    await day();
    const b = await stat();
    expect(b.last.volume).toBeGreaterThan(0);
    expect(b.last.revenue).toBe(12500 * b.last.volume);
    expect(start - b.op.kits).toBe(6 * b.last.volume);
    await snap();
    await jump("network");
    await expect(page.locator("#region")).toBeVisible();
  },
);
