require("./journey")(
  "orbit",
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
    const wallet = await read(() => JSON.stringify(state.chance));
    await jump("prepare");
    await sequence("license", "build", "clients", "clients");
    await jump("work");
    await sequence("audit", "set-limits-1", "set-security-1");
    await day(10);
    const b = await stat();
    expect(b.last.virtualTurnover - b.last.virtualPayout).toBe(b.last.revenue);
    expect(b.op.audit).toBe(20);
    expect(await read(() => JSON.stringify(state.chance))).toEqual(wallet);
    await snap();
  },
);
