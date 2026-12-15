require("./journey")(
  "bank",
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
    await sequence("license", "branch", "office0");
    await jump("work");
    await sequence("set-funding-1", "set-policy-1");
    await day(4);
    const b = await stat();
    expect(b.op.deposits).toBeGreaterThan(0);
    expect(b.last.revenue).toBeGreaterThan(0);
    expect(b.last.principal).toBe(
      b.last.funding - b.last.drawn + b.last.repaid - b.last.issued,
    );
    await sequence("set-policy-0", "set-funding-0");
    await day();
    expect((await stat()).op.retail).toBeLessThan(b.op.retail);
    await snap();
  },
);
