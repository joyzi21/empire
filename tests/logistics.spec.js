require("./journey")(
  "logistics",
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
    await sequence("truck", "lease", "hub");
    await jump("work");
    await sequence("set-route-1", "set-insurance-1", "dispatch2");
    await day();
    const b = await stat();
    expect(b.op.runs[0].ids).toEqual([2]);
    expect(b.last.revenue).toBe(0);
    await day(4);
    const after = await stat();
    expect(after.results.filter((x) => x.revenue > 0)).toHaveLength(1);
    const receipt = after.results.find((x) => x.revenue > 0);
    expect([b.op.runs[0].pay, Math.round(0.75 * b.op.runs[0].pay)]).toContain(
      receipt.revenue,
    );
    expect(after.account - b.account).toBe(
      after.results.slice(0, 4).reduce((a, x) => a + x.cashDelta, 0),
    );
    await jump("prepare");
    await op("maintain2");
    expect((await stat()).op.trucks[1].mileage).toBe(0);
    await snap();
    await op("return");
    expect((await stat()).op.trucks.length).toBe(1);
  },
);
