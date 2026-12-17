"use strict";
// Called before loading a save, when the UI scripts have not yet been evaluated.
function checkRegisters(b, list) {
  const o = b.op;
  const nat = (n) => Number.isSafeInteger(n) && n >= 0;
  const rows = (a, test) =>
    Array.isArray(a) && a.every((x) => x != null && test(x));
  const unique = (a) => new Set(a.map((x) => x.id)).size === a.length;
  const ok = (v) => {
    if (!v) throw Error("invalid register " + b.type);
  };
  if (b.parentId != null)
    ok(
      b.parentId !== b.id &&
        industries[b.type]?.outlet &&
        territories[b.region] &&
        list.some(
          (x) =>
            x.id === b.parentId && !x.parentId && x.type === b.type && x.op,
        ),
    );
  if (b.cashJournal != null)
    ok(
      rows(
        b.cashJournal,
        (r) =>
          Array.isArray(r) &&
          nat(r[0]) &&
          r[1] === b.id &&
          typeof r[3] === "string" &&
          r.slice(4).every(Number.isSafeInteger),
      ),
    );
  if (b.cashDay != null)
    ok(
      nat(b.cashDay.day) &&
        (b.cashDay.financing == null ||
          Number.isSafeInteger(b.cashDay.financing)) &&
        ["flow", "capex", "internal", "owner"].every((k) =>
          Number.isSafeInteger(b.cashDay[k]),
        ),
    );
  for (const r of b.financeHistory || []) {
    if (r.from != null) ok(nat(r.from) && r.day - r.from === 99);
    for (const k of [
      "payroll",
      "promotion",
      "flow",
      "capex",
      "internal",
      "owner",
      "financing",
      "operating",
    ])
      if (r[k] != null) ok(Number.isSafeInteger(r[k]));
    if (r.direct != null) ok(Number.isSafeInteger(r.direct));
    if (r.locations)
      ok(
        rows(
          r.locations,
          (x) =>
            Array.isArray(x) && x.length >= 4 && x.every(Number.isSafeInteger),
        ),
      );
    if (r.sales)
      ok(
        rows(
          r.sales,
          (x) =>
            Array.isArray(x) &&
            x.length === 13 &&
            Number.isInteger(x[0]) &&
            typeof x[1] === "string" &&
            x.slice(2).every(Number.isSafeInteger),
        ),
      );
  }
  if (b.agency?.accountLead != null) {
    const x = b.agency.accountLead;
    ok(
      b.type === "ads" &&
        [x.reserve, x.margin, x.budget, x.renewals].every(nat) &&
        x.margin <= 100,
    );
  }
  if (b.buyPolicy != null)
    ok(
      b.type === "resale" &&
        [b.buyPolicy.margin, b.buyPolicy.budget, b.buyPolicy.reserve].every(
          nat,
        ),
    );
  if (b.type === "resale") {
    for (const k of ["lots", "inspectSpent", "inspected", "usedDeal"])
      if (b[k] != null) ok(nat(b[k]));
    if (b.salesLog != null)
      ok(
        b.salesLog.length <= 60 &&
          rows(
            b.salesLog,
            (x) =>
              typeof x.name === "string" &&
              nat(x.day) &&
              nat(x.days) &&
              Number.isSafeInteger(x.margin),
          ),
      );
    for (const x of b.items || [])
      if (x.serial != null || x.channel != null || x.estimate != null)
        ok(
          nat(x.serial) &&
            [0, 1, 2].includes(x.channel) &&
            nat(x.estimate) &&
            x.estimate > 0 &&
            typeof x.warranty === "boolean" &&
            x.qty <= 1,
        );
  }
  if (!o) return;
  // Early development builds stored mandates under the bank's portfolio key.
  if (b.type !== "bank" && o.policy && typeof o.policy === "object") {
    o.mandate ??= o.policy;
    delete o.policy;
  }
  if (o.mandate != null)
    ok(typeof o.mandate.enabled === "boolean" && validMandate(o.mandate));
  if (o.activity)
    ok(
      o.activity.length <= 60 &&
        rows(
          o.activity,
          (x) => nat(x.day) && nat(x.cost) && typeof x.what === "string",
        ),
    );
  if (b.type === "club") {
    o.admission ??= 0;
    o.when ??= 0;
  }
  if (b.type === "seller" && o.depots) {
    ok(
      rows(o.depots, (x) => nat(x.cap) && nat(x.rent)) &&
        o.depots[o.destination],
    );
    ok(
      rows(
        o.inbound,
        (x) =>
          o.depots[x.to] &&
          b.items.some((i) => i.id === x.id) &&
          [x.qty, x.price, x.due].every(nat) &&
          Number.isFinite(x.quality),
      ),
    );
    for (const x of b.items)
      ok(
        Array.isArray(x.bins) &&
          x.bins.every((q) => q === null || nat(q)) &&
          sumBy(x.bins, (q) => q || 0) === x.qty,
      );
    for (const a of [o.budgets, o.reserve])
      ok(Array.isArray(a) && a.length === 3 && a.every(nat));
  }
  if (b.type === "pickup" && o.locations)
    ok(
      rows(
        o.locations,
        (x) =>
          districts[x.zone] &&
          PICKUP_NETWORKS[x.network] &&
          [x.id, x.staff, x.room, x.gear, x.hours, x.parcels, x.rent].every(
            nat,
          ) &&
          Number.isSafeInteger(x.profit),
      ) &&
        unique(o.locations) &&
        o.points === o.locations.filter((x) => !x.closed).length,
    );
  if (o.routeStats != null)
    ok(
      b.type === "logistics" &&
        o.routeStats.length === 3 &&
        rows(o.routeStats, (x) =>
          [x.count, x.late, x.received, x.cost].every(nat),
        ),
    );
  if (b.type === "logistics")
    for (const x of o.runs)
      if (x.direct != null) ok(nat(x.direct) && [0, 1, 2].includes(x.route));
  if (b.type === "scooter") {
    ok(rows(o.locations, (x) => x.permits == null || nat(x.permits)));

    ok(
      rows(
        o.locations,
        (x) =>
          cities[x.zone] &&
          [
            x.id,
            x.plan,
            x.price,
            x.start,
            x.stations,
            x.workshops,
            x.depots,
            x.rides,
            x.repairs,
          ].every(nat) &&
          Number.isSafeInteger(x.profit),
      ) && unique(o.locations),
    );
    ok(
      rows(
        o.fleet,
        (t) =>
          models[t.type] &&
          o.locations.some((x) => x.id === t.zone) &&
          [t.id, t.book, t.used, t.health].every(nat) &&
          Number.isFinite(t.battery) &&
          t.battery >= 0 &&
          t.battery <= 100,
      ) && unique(o.fleet),
    );
  }
  if (o.house) {
    const h = o.house;
    checkProduction(h, ok, nat);
    for (const [key] of directors)
      if (h[key] != null) ok(typeof h[key] === "boolean");
    if (h.leaders != null)
      ok(
        typeof h.leaders === "object" &&
          !Array.isArray(h.leaders) &&
          Object.entries(h.leaders).every(
            ([i, x]) =>
              directors[i] &&
              nat(x.days) &&
              nat(x.score) &&
              typeof x.paused === "boolean",
          ),
      );
    for (const c of [
      ...(h.campaigns || []),
      ...h.social.map((x) => x.campaign).filter(Boolean),
      ...(h.ambassadors || []),
    ]) {
      for (const k of [
        "reach",
        "customers",
        "clicks",
        "revenue",
        "ran",
        "estimate",
        "planned",
      ])
        if (c[k] != null) ok(nat(c[k]));
      if (c.automatic != null) ok(typeof c.automatic === "boolean");
    }
    if (h.presets != null)
      ok(
        h.presets.length <= 6 &&
          rows(
            h.presets,
            (x) =>
              [0, 1, 2].includes(x.paidChannel) &&
              campaignGoals[x.paidGoal] &&
              validInt(x.paidBudget, 1000, 1e6) &&
              validInt(x.paidDays, 1, 100) &&
              nat(x.estimate),
          ),
      );
    if (h.content)
      ok(
        rows(
          h.content,
          (t) => nat(t.day) && media[t.channel] && campaigns[t.format],
        ),
      );
    if (h.regions)
      ok(
        rows(
          Object.entries(h.regions),
          ([i, a]) =>
            brandMarkets[i] &&
            Number.isFinite(a.awareness) &&
            [a.sold, a.revenue, a.expense, a.budget].every(nat),
        ),
      );
    if (h.campaigns)
      ok(
        rows(
          h.campaigns,
          (c) => campaignGoals[c.goal] && nat(c.spent) && nat(c.gained),
        ) && h.campaigns.length <= 30,
      );
    for (const d of h.drops)
      for (const l of d.lines)
        if (l.bins)
          ok(
            Array.isArray(l.bins) &&
              l.bins.every((n, i) => n === null || (nat(n) && h.retail?.[i])) &&
              floorStock(l) + l.sold + (l.reserved || 0) <= made(l),
          );

    if (h.smm != null)
      ok(
        typeof h.smm.enabled === "boolean" &&
          [0, 1, 2, 3, 4].includes(h.smm.tier) &&
          [0, 1, 2].includes(h.smm.focus) &&
          [h.smm.spent, h.smm.gained, h.smm.posts].every(nat),
      );
    if (h.ambassadors != null)
      ok(
        rows(
          h.ambassadors,
          (x) =>
            brandAmbassadors[x.kind] &&
            [0, 1, 2].includes(x.channel) &&
            [x.remaining, x.spent, x.gained].every(nat) &&
            (x.deal == null || [0, 1, 2, 3].includes(x.deal)) &&
            x.remaining <= brandAmbassadors[x.kind][3],
        ),
      );
    if (h.markets != null)
      ok(
        Array.isArray(h.markets) &&
          h.markets.every((i) => [1, 2, 3, 4, 5].includes(i)) &&
          new Set(h.markets).size === h.markets.length,
      );
    if (h.retail != null)
      ok(
        rows(
          h.retail,
          (r) =>
            brandStoreTypes[r.kind] &&
            typeof r.name === "string" &&
            typeof r.open === "boolean" &&
            (r.zone == null || [0, 1, 2].includes(r.zone)) &&
            (r.staff == null ||
              (nat(r.staff) && r.staff >= 1 && r.staff <= 100)) &&
            (r.expanded == null || nat(r.expanded)) &&
            (!r.last ||
              [
                r.last.traffic,
                r.last.capacity,
                r.last.orders,
                r.last.cost,
                r.last.revenue,
              ].every(nat)) &&
            [r.sold, r.revenue, r.expense].every(nat),
        ) && h.retail.length <= 100,
      );
    if (h.creativeDirector != null) ok(typeof h.creativeDirector === "boolean");
    if (h.commercialDirector != null)
      ok(typeof h.commercialDirector === "boolean");
    if (h.history != null)
      ok(
        rows(
          h.history,
          (r) =>
            [r.day, r.followers, r.fans, r.awareness, r.heat].every(nat) &&
            nat(r.revenue) &&
            Number.isSafeInteger(r.profit),
        ) && h.history.length <= 100,
      );
    ok(
      positioning[h.position] &&
        rows(
          h.social,
          (x) =>
            nat(x.followers) &&
            nat(x.engagement) &&
            Number.isInteger(x.last) &&
            (x.campaign == null ||
              (x.campaign.budget >= 1000 &&
                x.campaign.budget <= 1000000 &&
                [
                  x.campaign.budget,
                  x.campaign.remaining,
                  x.campaign.spent,
                  x.campaign.gained,
                ].every(nat) &&
                x.campaign.remaining <= 100 &&
                campaignGoals[x.campaign.goal])),
        ) &&
        h.social.length === 3,
    );
    ok(
      rows(
        h.products,
        (p) =>
          garments[p.kind] &&
          typeof p.name === "string" &&
          [p.unit, p.reference, p.development, p.sample, p.quality].every(nat),
      ),
    );
    ok(
      rows(
        h.drops,
        (d) =>
          releases[d.mode] &&
          nat(d.launch) &&
          Number.isSafeInteger(d.profit) &&
          (d.collab == null || [0, 1, 2, 3].includes(d.collab)) &&
          (d.paidPreorders == null || typeof d.paidPreorders === "boolean") &&
          (!d.paidPreorders ||
            [d.preReceived, d.preRefunded, d.preFulfilled, d.pre].every(nat)) &&
          rows(
            d.lines,
            (x) =>
              h.products[x.sku] &&
              [x.qty, x.sold, x.price, x.unit, x.returns].every(nat) &&
              x.qty >= x.sold &&
              (x.reserved == null ||
                (nat(x.reserved) &&
                  x.reserved <= x.qty - x.sold &&
                  d.paidPreorders === true)),
          ),
      ),
    );
  }
  if (o.trucks)
    ok(
      rows(o.trucks, (x) => nat(x.id) && nat(x.mileage)) &&
        unique(o.trucks) &&
        o.fleet + o.leases === o.trucks.length &&
        rows(
          o.runs,
          (r) =>
            rows(r.ids, (id) => o.trucks.some((t) => t.id === id)) &&
            r.ids.length === r.count,
        ),
    );
  if (o.offices)
    ok(
      rows(
        o.offices,
        (x) => [1, 2].includes(x.staff) && nat(x.inflow) && nat(x.expense),
      ) && o.offices.length === o.branches,
    );
  if (o.warehouses)
    ok(
      rows(
        o.warehouses,
        (x) => [1, 2].includes(x.shifts) && nat(x.expense) && nat(x.orders),
      ) && o.warehouses.length === o.centers,
    );
  if (o.finance) ok(nat(o.finance) && (b.type !== "oil" || nat(o.tranche)));
  for (const key of ["shows", "versions", "departed", "shipped"])
    if (o[key] != null) ok(rows(o[key], (x) => nat(x.day)));
}
