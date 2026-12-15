const journey = require("./journey");
journey(
  "pickup",
  async ({ jump, act, fill, select, fund, day, expect, read, snap, page }) => {
    await jump("cash");
    await fund(180000);
    for (const [i, name] of ["Сирень", "Пассаж", "Озеро"].entries()) {
      await jump("open");
      await fill("pointName", name);
      await select("place", [0, 2, 4][i]);
      await act("open");
    }
    await fill("workers1", 2);
    await act("shift-1");
    await act("manage-1");
    await day(3);
    expect(
      await read(() => state.businesses[0].op.locations[2].profit),
    ).toBeLessThan(0);
    await jump("result");
    await select("branch", 3);
    await act("filter");
    await snap();
    await jump("network");
    await act("close-3");
    await day();
    expect(await read(() => state.businesses[0].op.points)).toBe(2);
    expect(
      await read(() =>
        state.businesses[0].financeHistory.every(
          (r) => sumBy(r.locations, (x) => x[2]) === r.profit,
        ),
      ),
    ).toBe(true);
  },
);
