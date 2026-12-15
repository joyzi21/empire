require("./journey")(
  "factory",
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
    await sequence("pattern", "fabric", "set-qc-1");
    await jump("work");
    await sequence("order250", "queue");
    await day(4);
    const b = await stat();
    expect(b.op.wip).toBe(137500);
    expect(b.last.revenue).toBeGreaterThan(0);
    await day(4);
    expect((await stat()).op.shipped).toHaveLength(2);
    await snap();
  },
);
