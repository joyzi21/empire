require("./journey")(
  "it",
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
    await op("outsource");
    await day(6);
    expect((await stat()).total).toBeGreaterThan(0);
    await sequence("research", "set-focus-2");
    await day(3);
    await op("set-focus-1");
    await day(2);
    await op("release");
    await jump("prepare");
    await sequence("set-plan-1", "cloud", "campaign");
    await day();
    const b = await stat();
    expect(b.op.clients).toBeGreaterThan(0);
    expect(b.last.revenue).toBe(b.op.clients * 576);
    await snap();
  },
);
