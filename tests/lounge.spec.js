require("./journey")(
  "lounge",
  async ({ op, jump, act, fund, fill, read, expect, day, click, snap }) => {
    await jump("prepare");
    for (const id of [
      "set-interior-1",
      "venue",
      "pipes",
      "food",
      "bar",
      "tobacco",
    ])
      await op(id);
    await jump("work");
    await op("set-checks-1");
    await op("tables");
    await day(2);
    expect(await read(() => state.businesses[0].last.volume)).toBeGreaterThan(
      0,
    );
    await jump("cash");
    await fund(2400000);
    await jump("network");
    await fill("siteName", "Луна");
    await act("outlet");
    expect(await read(() => state.businesses[1]?.name)).toBe("Луна");
    await snap();
    await click("detail:2");
    await jump("staff");
    await op("hire0");
    await day();
    expect(await read(() => state.businesses.map((x) => x.op.team[0]))).toEqual(
      [1, 2],
    );
  },
);
