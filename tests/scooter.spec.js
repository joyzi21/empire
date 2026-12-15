require("./journey")(
  "scooter",
  async ({ act, select, jump, day, fill, snap, read, expect }) => {
    await act("permit");
    await jump("park");
    await fill("count0", 3);
    await act("buy-0");
    await day();
    expect(
      await read(() => state.businesses[0].op.locations[0].revenue),
    ).toBeGreaterThan(0);
    await jump("service");
    await act("charge-0");
    await act("repair-0");
    expect(
      await read(() =>
        state.businesses[0].op.fleet.every(
          (x) => x.battery === 100 && x.health === 100,
        ),
      ),
    ).toBe(true);
    await jump("map");
    await select("city", 2);
    await act("permit");
    await jump("park");
    await select("target0", 1);
    await fill("move0", 2);
    await act("move-0");
    await day(2);
    expect(
      await read(() =>
        state.businesses[0].op.locations.every(
          (x) => x.last.rides > 0 && x.revenue > 0,
        ),
      ),
    ).toBe(true);
    await jump("result");
    await select("branch", 2);
    await act("filter");
    await snap();
  },
);
