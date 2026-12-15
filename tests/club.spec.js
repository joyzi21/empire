require("./journey")(
  "club",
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
    await sequence("build", "sound");
    await jump("work");
    await sequence("set-when-1", "set-admission-1", "set-vip-1", "book");
    await day(2);
    expect((await stat()).last.revenue).toBe(0);
    await day();
    const b = await stat(),
      x = b.op.shows[0];
    expect(x.n).toBeGreaterThan(0);
    expect(x.bar + x.vip + x.tickets).toBe(b.last.revenue);
    await snap();
    await jump("network");
    await expect(page.locator("#region")).toBeVisible();
  },
);
