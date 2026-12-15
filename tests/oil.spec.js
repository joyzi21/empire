require("./journey")(
  "oil",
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
    await sequence("grid", "wind", "project");
    expect((await stat()).op.finance).toBe(140000000);
    await day(15);
    expect((await stat()).total).toBeLessThan(0);
    expect((await stat()).last.revenue).toBe(0);
    await day();
    await jump("work");
    await op("contract");
    await day(3);
    const b = await stat();
    expect(b.op.ppa).toBe(27);
    expect(b.last.revenue).toBeGreaterThan(0);
    expect(b.last.principal).toBe(-700000);
    await snap();
    await op("set-mode-1");
    await day();
    expect((await stat()).last.volume).toBe(0);
  },
);
