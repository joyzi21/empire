require("./journey")(
  "label",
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
    await sequence("scout", "sign");
    const id = (await stat()).op.artists[0].id;
    await op("coach" + id);
    await jump("prepare");
    await op("set-campaign-1");
    await jump("work");
    await op("record" + id);
    await day(3);
    expect((await stat()).op.catalog.length).toBe(1);
    await jump("prepare");
    await op("license");
    await jump("work");
    await op("tour" + id);
    await day();
    expect((await stat()).last.revenue).toBeGreaterThan(0);
    expect((await stat()).op.catalog[0].license).toBe(19);
    await snap();
  },
);
