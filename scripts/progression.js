"use strict";
const game = require("../tests/game"),
  fs = require("node:fs");
function career(profile, days) {
  state = initial();
  if (DEV || state.cash !== 10000 || state.businesses.length)
    throw Error("normal start");
  // Only the browser adapters are stubbed. All decisions go through production commands.
  save = () => true;
  openDetail = finish = toast = () => {};
  let quantity = 1;
  document.querySelector = () => ({ value: quantity });
  const opened = {},
    milestones = {},
    samples = [],
    events = {};
  let revenue = 0,
    expenses = 0,
    tax = 0,
    lastProfit = 0,
    halt = 0,
    orders = 0;
  function count(k) {
    events[k] = (events[k] || 0) + 1;
  }
  const own = (id) => state.businesses.find((b) => b.type === id);
  function start(id, extra = 0) {
    if (
      own(id) ||
      !eligible(cat(id)) ||
      state.cash < openingCost(cat(id)) + openingReserve(cat(id)) + extra
    )
      return;
    startBusiness(id);
    const b = own(id);
    if (!b) throw Error(id);
    if (extra && !ownerMove(b, extra)) throw Error("fund");
    opened[id] = state.day;
  }
  function runBrand(b) {
    const o = b.op,
      cmd = (k, v = {}) => reportAction(b, k, v),
      act = (id) => operate(b, id);
    const low = profile === "C",
      fast = profile === "D",
      stress = profile === "I";
    if (!o.house) {
      cmd("create", {
        brandName: "Первая улица",
        position: 0,
        visual: 0,
        specialty: 1,
        target: 0,
        seedMoney: 0,
      });
      cmd("media-2", { media: 0 });
      cmd("design", { pname: "Свет", kind: 1, fabric: 0, concept: 0 });
      cmd("sample-0");
      cmd("check-0");
      const plan = {
        collection: "Старт",
        pick0: true,
        qty0: stress ? 100 : 10,
        price0: stress ? 26000 : 4500,
        mode: 3,
        channelBrand: 0,
        budget: 0,
        launch: 0,
        raise: true,
        windowDays: 6,
        autoConfirm: true,
      };
      if (stress) Object.assign(plan, { limit: 30, target: 1e6, price0: 4000 });
      if (!cmd("plan", plan)) throw Error("fundraising");
      if (stress || fast)
        cmd("campaign", {
          paidChannel: 0,
          paidBudget: fast ? 28000 : 5500,
          paidDays: 8,
          paidGoal: 4,
        });
    }
    const h = o.house,
      x = h.drops.at(-1),
      cash = distributable(b);
    if (stress) {
      if (state.day >= 300 && state.day % 9 === 0 && cash > 30000) {
        cmd("plan", {
          collection: "Восстановление " + state.day,
          pick0: true,
          qty0: Math.min(180, Math.floor(cash / 3000)),
          price0: 3950,
          mode: 2,
          channelBrand: 0,
          budget: 0,
          launch: 0,
        });
      }
      if (b.age === 7)
        cmd("plan", {
          collection: "Склад",
          pick0: true,
          qty0: 7,
          price0: 26000,
          mode: 0,
          channelBrand: 0,
          budget: 0,
          launch: 0,
        });
      return;
    }
    if (o.wear >= 45 && cash > 30000) act("repair");
    if (b.age && b.age % 3 === 0 && !h.smm?.enabled)
      cmd("media-0", { media: 0 });
    if (o.skill < 5 && cash > 200000) act("train");
    if (o.deal < 2 && cash > 44000) act("terms");
    if (!low && cash > 120000 && !h.smm)
      cmd("smm", { smmTier: 0, smmFocus: 1 });
    if (!low && cash > 450000 && !o.manager) act("manager");
    if (
      o.store < 3 &&
      b.level > o.store &&
      cash > [200000, 1200000, 2800000][o.store]
    )
      act("shop");
    if (o.store >= 2 && cash > 4e6 && !o.studio) act("studio");
    if (!low && cash > 2e6 && b.level > 2) {
      if (!h.creativeDirector) cmd("director-0");
      if (!h.commercialDirector) cmd("director-1");
      if (!h.retail?.length)
        cmd("retail", { retailKind: 0, retailName: "Студия" });
      if (!h.ambassadors?.length)
        cmd("ambassador", { ambassadorKind: 0, ambassadorChannel: 1 });
      for (let i = 1; i < brandMarkets.length; i++)
        if (
          !h.markets?.includes(i) &&
          cash > brandMarkets[i][1] * 2 &&
          cmd("market-" + i)
        ) {
          cmd("region-" + i, { ["local" + i]: 15000 });
          break;
        }
    }
    if (!low && cash > 150000 && !h.social[0].campaign?.remaining)
      cmd("campaign", {
        paidChannel: 0,
        paidBudget: Math.min(80000, Math.floor(cash / 120)),
        paidGoal: 0,
        paidDays: 15,
      });
    const scale = profile === "B" || profile === "J";
    if (scale && cash > 30000000 && h.products.length === 1 && b.level >= 4) {
      if (
        !cmd("design", { pname: "Ветер", kind: 3, fabric: 1, concept: 1 }) ||
        !cmd("sample-1") ||
        !cmd("check-1") ||
        !cmd("plan", {
          collection: "Ветер",
          pick1: true,
          qty1: 1600,
          price1: 11300,
          mode: 2,
          production: 2,
          budget: 20000,
          launch: 0,
          channelBrand: 1,
        })
      )
        throw Error("second collection");
      events.secondModel = state.day;
    }
    const cover = profile === "B" ? 9 : profile === "J" ? 5 : 4;
    const qty = low
      ? 14
      : Math.min(
          Math.floor(cash / (scale ? 6200 : 4200)),
          Math.max(14, Math.floor(brandMarketCapacity(b).daily * cover)),
          scale ? 40000 : 16000,
        );
    if (!low && cash > 4e5 && o.team[1] < Math.min(30, Math.ceil(qty / 190)))
      act("hire1");
    if (!low && b.level >= 3 && cash > 700000) {
      if (!o.mandate || o.mandate.target < qty * 0.8)
        cmd("policy", {
          policy_restock: true,
          policy_staff: true,
          policy_service: true,
          policy_daily: Math.ceil(qty * (scale ? 6000 : 3000)),
          policy_reserve: 60000,
          policy_low: Math.ceil(
            qty * (profile === "B" ? 0.76 : profile === "J" ? 0.58 : 0.48),
          ),
          policy_target: qty,
        });
    }
    if (!o.mandate?.enabled && (x.end || x.cancelled) && cash > 30000) {
      const size = Math.max(5, Math.min(qty, Math.floor(cash / 4000)));
      cmd("plan", {
        collection: "Релиз " + state.day,
        pick0: true,
        qty0: size,
        price0: 4900,
        mode: low ? 2 : 4,
        channelBrand: 0,
        budget: low ? 0 : 1000,
        launch: 0,
        production: size < 70 ? 0 : 1,
      });
    }
  }
  function runSeller(b) {
    const o = b.op,
      cmd = (k, v = {}) => reportAction(b, k, v);
    const shop = (k, id, n = 1) => {
      quantity = n;
      shopAction("shop" + k, id, b);
    };
    if (!b.age) {
      operate(b, "photo");
      operate(b, "set-delivery-1");
      shop("buy", "case", 8);
      shop("list", "case|vendo");
      cmd("policy", {
        policy_daily: 6000,
        policy_reserve: 800,
        policy_low: 4,
        policy_target: 12,
        policy_restock: true,
        policy_service: true,
      });
    }
    if (profile === "A") return;
    if (o.content < 4 && b.account > 16000) operate(b, "photo");
    if (o.skill < 5 && b.account > 60000) operate(b, "train");
    if (b.account > 40000 && !o.brand) operate(b, "brand");
    if (b.account > 30000 && o.discount < 3) operate(b, "deal");
    if (b.account > 50000 && o.warehouse === 0) cmd("rent2", { zone: 2 });
    if (o.warehouse && b.account > 90000 && b.channels.length === 1) {
      cmd("dest", { dest: 1 });
      shop("channel", "velora");
      shop("channel", "nexmart");
      for (const p of PRODUCTS.filter((x) =>
        ["watch", "keyboard", "shoes", "hoodie", "jacket", "tee"].includes(
          x.id,
        ),
      )) {
        if (!b.items.some((x) => x.id === p.id)) shop("buy", p.id, 3);
        const x = b.items.find((x) => x.id === p.id);
        for (const id of b.channels)
          if (x && !x.listed.includes(id)) shop("list", p.id + "|" + id);
      }
      cmd("policy", {
        policy_daily: 180000,
        policy_pricing: true,
        policy_minPrice: 120,
        policy_maxPrice: 136,
        policy_reserve: 6000,
        policy_marketing: 450,
        policy_low: 10,
        policy_target: 36,
        policy_restock: true,
        policy_service: true,
        policy_expand: false,
      });
    }
    if (b.account > 30000 && o.team[1] < 10) operate(b, "hire1");
    if (b.account > 42000 && o.team[0] < 9) operate(b, "hire0");
    if (b.account > 3600000 && !o.depots.some((x) => x.cap === 150000)) {
      cmd("rent5", { zone: 2 });
      cmd("dest", { dest: o.depots.length - 1 });
    }
  }
  function network(b) {
    const o = b.op,
      cmd = (k, v = {}) => reportAction(b, k, v);
    if (!o.mandate)
      cmd("policy", {
        policy_daily: 10000,
        policy_reserve: 5000,
        policy_service: true,
        policy_staff: true,
        policy_wear: 45,
      });
    if (b.type === "pickup") {
      if (
        !o.points ||
        (b.account > 110000 && o.points < 5 && b.age % 15 === 0)
      ) {
        if (o.points >= pointLimit(o)) cmd("region");
        const zone = [1, 2, 3, 0, 1][o.points];
        if (cmd("open", { place: zone, network: 1 })) {
          const id = o.locations.at(-1).id;
          cmd("extend-" + id);
          cmd("shift-" + id, { ["hours" + id]: 2, ["workers" + id]: 2 });
        }
      }
      for (const x of points(o))
        if (!x.closed) {
          if (x.profit > 100000 && !x.manager) cmd("manage-" + x.id);
          if (x.profit < -75000 && o.points > 1 && state.day - x.opened > 80)
            cmd("close-" + x.id);
        }
    } else {
      if (!o.locations.length) cmd("permit", { city: 2 });
      if (b.account > 410000 && o.locations.length < 4) {
        if (o.locations.length >= 2 + o.directors * 3) cmd("director");
        cmd("permit", { city: [2, 4, 0, 3][o.locations.length] });
      }
      for (const [i, x] of o.locations.entries()) {
        if (x.price === 8)
          cmd("rate-" + i, {
            ["minute" + i]: 11,
            ["start" + i]: 50,
            ["plan" + i]: 0,
          });
        if ((!b.age || b.account > 150000) && fleetAt(o, x.id).length < 7)
          cmd("buy-" + i, {
            ["model" + i]: 0,
            ["count" + i]: b.age ? 4 : 10,
            ["credit" + i]: !b.age,
          });
      }
      if (o.fleet.length > 8 * o.team[0]) operate(b, "hire0");
      if (o.lastUse > 14 && !o.software) cmd("software");
    }
  }
  for (let d = 1; d <= days; d++) {
    const job = JOBS.filter((x) => x.req <= state.experience).at(-1);
    if (job.id !== state.job) takeJob(job.id);
    if (profile === "J" && d >= 1000 && d % 100 === 0) {
      const b = own("fashion");
      if (distributable(b) > 2e8) ownerMove(b, -5e7);
    }
    if ("AEH".includes(profile) || (profile === "J" && d > 1000))
      start("seller", profile === "A" ? 0 : 25000);
    if ("BCDIJ".includes(profile)) start("fashion");
    if ("FH".includes(profile) || (profile === "J" && d > 1000))
      start("pickup", 60000);
    if (profile === "I" && d >= 180) start("scooter");
    if ("GH".includes(profile) || (profile === "J" && d > 1000))
      start("scooter");
    if (profile === "H" || (profile === "J" && d > 1000)) {
      start("ads", 500000);
      const seller = own("seller"),
        agencyCompany = own("ads");
      if (
        agencyCompany &&
        seller &&
        seller.account > 60000 &&
        d % 15 === 0 &&
        deal(seller, "order" + agencyCompany.id)
      )
        orders++;
      if (agencyCompany && !agencyCompany.closed && d % 7 === 0)
        for (const c of agencyOffers(agencyCompany))
          if (agencyCan(agencyCompany, c)) agencyBid(agencyCompany, c);
    }
    for (const b of state.businesses) {
      if (
        profile === "I" &&
        d >= 300 &&
        b.closed &&
        !events["recovery" + b.type] &&
        ownerMove(b, 350000) &&
        toggleOperation(b)
      )
        events["recovery" + b.type] = d;
      if (b.closed) continue;
      if (b.type === "fashion") runBrand(b);
      if (b.type === "seller") runSeller(b);
      if (["pickup", "scooter"].includes(b.type)) network(b);
    }
    advance(true);
    for (const b of state.businesses) {
      if (b.op?.finance) count("creditDays");
      if (b.last.incident) count("incidents");
      if (b.last.incident?.includes("Задержка подрядчика"))
        count("productionDelays");
      if (
        b.type === "fashion" &&
        b.op.house &&
        brandPreorderDebt(b.op.house) !==
          sumBy(
            b.op.house.drops,
            (x) => x.preReceived - x.preRefunded - x.applied,
          )
      )
        throw Error("advance mismatch");
      if (b.items?.some((x) => x.qty < 0 || x.value < 0)) throw Error("stock");
      if (b.last.delegated > (b.op?.mandate?.daily ?? 0))
        throw Error("daily budget");

      if (b.op?.house?.lastOutput?.output > 0) count("productionDays");
      if (b.last.cashDelta < 0) count("negativeCashDays");
    }
    for (const b of state.businesses) {
      const x = b.last;
      revenue += x.revenue;
      expenses += x.revenue - x.profit - (x.tax || 0);
      tax += x.tax || 0;
      lastProfit += x.profit;
      if (b.closed && !halt) halt = d;
    }
    if (
      sumBy(state.businesses, (x) => x.total) !== lastProfit ||
      revenue - expenses - tax !== lastProfit ||
      !Number.isSafeInteger(netWorth())
    )
      throw Error(profile + " reconciliation " + d);
    for (const k of [1e6, 1e7, 1e8, 1e9, 1e10])
      if (lastProfit >= k && !milestones[k]) milestones[k] = d;
    if (
      [100, 500, 1000, 1500, 2500, 5000, days, milestones[1e10]].includes(d)
    ) {
      const raw = encodeSave(state),
        loaded = decodeSave(raw);
      if (
        loaded.businesses.length !== state.businesses.length ||
        sumBy(loaded.businesses, (x) => x.total) !== lastProfit
      )
        throw Error("save failed");
      const firm = own("fashion"),
        h = firm?.op.house;
      samples.push({
        day: d,
        revenue,
        expenses,
        tax,
        profit: lastProfit,
        netWorth: netWorth(),
        cash: sumBy(state.businesses, (b) => b.account),
        debt: sumBy(
          state.businesses,
          (b) =>
            (b.op?.finance || 0) +
            brandPreorderDebt(b.op?.house) +
            (b.op?.deposits || 0) +
            (b.op?.debt || 0) +
            Math.max(0, -b.account) +
            (b.type === "ads"
              ? sumBy(agency(b).contracts, (x) => x.advance || 0)
              : 0),
        ),
        inventory: sumBy(
          state.businesses,
          (b) =>
            (b.stockValue || 0) +
            (b.op?.house
              ? industries.fashion.assets(b.op) + brandPreorderDebt(b.op.house)
              : 0),
        ),
        brands: h
          ? {
              level: firm.level,
              drops: h.drops.length,
              audience: firm.op.audience,
              markets: brandMarketIds(h).length,
              prepaid: sumBy(h.drops, (x) => x.preReceived),
              refunds: sumBy(h.drops, (x) => x.preRefunded),
              managers: !!firm.op.mandate,
              models: h.products.length,
            }
          : undefined,
        locations: own("pickup")?.op.points,
        profitableSites: own("pickup")?.op.locations?.filter(
          (x) => !x.closed && x.profit > 0,
        ).length,
        cities:
          own("scooter") &&
          new Set(
            own("scooter").op.locations.map((x) => x.name.split(" · ")[0]),
          ).size,
        zones: own("scooter")?.op.locations.length,
        rides: own("scooter")?.op.rides,
        capacity: own("seller") && sellerCapacity(own("seller")),
        orders,
        closed: state.businesses.filter((b) => b.closed).map((b) => b.type),
        saveChars: raw.length,
      });
    }
  }
  return { profile, opened, milestones, halt, events, samples };
}
const results = [];
for (const profile of process.argv[2] || "ABCDEFGHIJ") {
  const run = game(false);
  run(career.toString());
  if (!/^[A-J]$/.test(profile)) throw Error("Unknown profile");
  const data = run(`career("${profile}",${profile === "J" ? 5000 : 1500})`);
  results.push(data);
  console.log(
    profile,
    JSON.stringify([
      data.opened,
      data.milestones,
      data.halt,
      data.samples.at(-1),
    ]),
  );
}
if (!process.argv[2])
  fs.writeFileSync(
    "docs/careers.json",
    JSON.stringify(results, null, 2) + "\n",
  );
