require("./journey")(
  "platform",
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
    await sequence("code", "code", "center", "shift0", "set-fraud-1");
    await jump("work");
    await sequence("sellers", "buyers", "set-ads-2");
    await day(2);
    const b = await stat();
    expect(b.last.gmv).toBeGreaterThan(b.last.revenue);
    expect(b.last.commission + b.last.serviceFees).toBe(b.last.revenue);
    await jump("prepare");
    expect(b.op.warehouses[0].orders).toBeGreaterThan(0);
    await snap();
  },
);
