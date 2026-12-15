"use strict";
const mandateDefaults = {
  daily: 10000,
  reserve: 10000,
  low: 3,
  target: 15,
  marketing: 0,
  wear: 60,
  minPrice: 80,
  maxPrice: 110,
  expand: false,
  restock: false,
  staff: false,
  pricing: false,
  service: false,
};
const mandateLabels = {
  daily: "Лимит поручений в день, ₽",
  reserve: "Оставлять на счёте, ₽",
  low: "Заказать при остатке до",
  target: "Целевой запас",
  marketing: "Лимит продвижения в день, ₽",
  wear: "Обслуживание при износе, %",
  minPrice: "Нижняя цена, % от рынка",
  maxPrice: "Верхняя цена, % от рынка",
};
function validMandate(p) {
  return (
    Object.keys(mandateDefaults).every((k) =>
      typeof mandateDefaults[k] === "boolean"
        ? typeof p[k] === "boolean"
        : validInt(p[k], 0, 1e10),
    ) &&
    p.target >= p.low &&
    p.wear <= 100 &&
    p.minPrice >= 30 &&
    p.maxPrice >= p.minPrice &&
    p.maxPrice <= 250 &&
    p.marketing <= p.daily
  );
}
function policyCommand(b, id, v) {
  if (!b.op || b.closed) return false;
  const o = b.op;
  if (id === "stopPolicy" && o.mandate) {
    o.mandate.enabled = !o.mandate.enabled;
    return o.mandate.enabled
      ? "Поручения возобновлены"
      : "Поручения остановлены";
  }
  const p = { ...mandateDefaults };
  for (const k in p) if (v["policy_" + k] != null) p[k] = v["policy_" + k];
  if (!validMandate(p)) return false;
  p.enabled = true;
  o.mandate = p;
  return "Поручения действуют со следующего расчёта";
}
function deskPolicy(b) {
  const o = b.op,
    p = o.mandate || mandateDefaults;
  const which = {
    fashion: {
      restock: "Продюсер · повторять последнюю модель",
      staff: "Розница · пополнять полки и усиливать смену",
      pricing: "Продажи · корректировать цену",
      service: "Дизайн · проверять образцы",
    },
    seller: {
      restock: "Закупки · пополнять запас",
      pricing: "Менять цены карточек",
      expand: "Арендовать новый склад при нехватке мест",
      service: "Обслуживать оборудование",
    },
    pickup: {
      staff: "Усиливать смены с очередями",
      service: "Ремонтировать зал и сканеры",
    },
    scooter: {
      staff: "Перераспределять самокаты",
      service: "Заряжать, ремонтировать и менять батареи",
    },
  }[b.type] || { service: "Проводить обслуживание" };
  const keys = [
    "daily",
    "reserve",
    "wear",
    ...("restock" in which
      ? ["low", "target", "minPrice", "maxPrice", "marketing"]
      : []),
  ];
  return (
    card(
      "Распоряжение владельца",
      note(
        "Дневной лимит общий для поручений ниже. Зарплаты, аренда, действующие договоры, ручные кампании и прежние управляющие оплачиваются отдельно. Резерв проверяется перед решением и не страхует от убытка за день.",
      ) +
        keys
          .map((k) => field("policy_" + k, mandateLabels[k], p[k], 0, 1e10))
          .join("") +
        (keys.includes("marketing")
          ? note(
              "Продвижение распределяется между активными каналами. Ноль оставляет ручное управление. Цены не затрагивают оплаченные заказы.",
            )
          : "") +
        Object.entries(which)
          .map(
            ([k, label]) =>
              '<label class="check"><input type="checkbox" id="policy_' +
              k +
              '" ' +
              (p[k] ? "checked" : "") +
              ">" +
              label +
              "</label>",
          )
          .join("") +
        buttons(
          doBtn("Передать поручения", "policy") +
            (o.mandate
              ? doBtn(
                  p.enabled ? "Остановить" : "Возобновить",
                  "stopPolicy",
                  false,
                  "secondary",
                )
              : ""),
        ),
    ) +
    card(
      "Журнал решений",
      (o.activity || [])
        .slice(0, 20)
        .map((r) => line("День " + r.day + " · " + r.what, money(r.cost)))
        .join("") || note("Поручений ещё нет."),
    )
  );
}
function delegate(b, f, d) {
  const o = b.op,
    p = o.mandate;
  if (!p?.enabled) return;
  let rest = Math.min(
    p.daily,
    Math.max(0, distributable(b) - p.reserve - f.fixed),
  );
  const ceo = o.house && executiveSkill(o.house, 5);
  if (ceo && b.last?.profit < 0) rest = Math.floor(rest * (0.45 + 0.05 * ceo));
  const initialRoom = rest;
  const log = (what, cost = 0) => {
    const rows = (o.activity ??= []);
    if (rows[0]?.day === d && rows[0].what === what) {
      rows[0].cost += cost;
      return;
    }
    rows.unshift({ day: d, what, cost });
    rows.length = Math.min(60, rows.length);
  };
  const pay = (amount, label, kind = "expense") => {
    if (!validInt(amount, 0, 1e12) || amount > rest) {
      log(label + " · превышен лимит или резерв");
      return false;
    }
    rest -= amount;
    log(label, amount);
    if (kind === "expense") f.fixed += amount;
    else if (kind === "stock") f.principal -= amount;
    else if (kind === "asset") {
      f.principal -= amount;
      f.capex = (f.capex || 0) + amount;
      o.book += amount;
      b.invested = (b.invested || 0) + amount;
    }
    return true;
  };
  if (ceo && b.last?.profit < 0) log("Лимит снижен после убытка");
  if (b.type === "fashion" && o.house) {
    const h = o.house;
    if (p.service)
      for (const x of h.products)
        if (x.sample && !x.inspected) {
          x.inspected = true;
          log("Образец одобрен · " + x.name);
        }
    if (p.marketing >= 1000) {
      const i = h.social.reduce(
          (best, s, k, a) =>
            (
              executiveSkill(h, 2)
                ? s.engagement > a[best].engagement
                : s.followers < a[best].followers
            )
              ? k
              : best,
          0,
        ),
        s = h.social[i];
      const fee = Math.min(1000000, p.marketing);
      if (!s.campaign?.remaining && pay(fee, "Маркетинг · " + media[i])) {
        if (s.campaign) {
          (h.campaigns ??= []).push(s.campaign);
          h.campaigns = h.campaigns.slice(-30);
        }
        s.campaign = {
          budget: fee,
          remaining: 1,
          goal: 4,
          spent: 0,
          gained: 0,
          planned: fee,
          automatic: true,
        };
      }
    }
    const last = h.drops.findLast((x) => !x.cancelled && !x.funding);
    if (last) {
      const line = last.lines[0],
        sku = line.sku,
        item = h.products[sku];
      const inventory = sumBy(h.drops, (x) =>
        x.end || x.funding
          ? 0
          : sumBy(x.lines, (l) => (l.sku === sku ? l.qty - l.sold : 0)),
      );
      if (
        p.restock &&
        inventory <=
          p.low +
            Math.floor((p.target - p.low) * executiveSkill(h, 3) * 0.06) &&
        p.target > inventory &&
        item.inspected
      ) {
        const qty = p.target - inventory;
        const plan = {
          collection: "Повтор · " + item.name + " · " + d,
          mode: 4,
          production: qty < 70 ? 0 : qty < 400 ? 1 : qty < 1800 ? 2 : 4,
          channelBrand: last.channel,
          budget: 0,
          launch: 0,
          ["pick" + sku]: true,
          ["qty" + sku]: qty,
          ["price" + sku]: line.price,
        };
        const price = studioAction(b, "quote", plan);
        if (price && pay(price, "Повторный тираж · " + qty, "stock"))
          studioAction(b, "plan", plan, f);
        else if (!price) log("Нет свободного окна или объём вне диапазона");
      }
    }
    for (const x of h.drops)
      if (!x.end && !x.funding)
        for (const l of x.lines) {
          if (p.pricing && !x.paidPreorders && d >= x.launch) {
            const rate = d > x.launch + 7 ? p.minPrice : p.maxPrice;
            const price = Math.round(
              (h.products[l.sku].reference * rate) / 100,
            );
            if (l.price !== price) {
              l.price = price;
              log("Цена · " + money(price));
            }
          }
          if (p.staff)
            for (const [i, r] of (h.retail || []).entries())
              if (r.open) {
                const n = Math.min(
                  freeStock(l),
                  Math.max(0, outletCapacity(r) - (l.bins?.[i] || 0)),
                );
                if (
                  n &&
                  pay(n * (20 - executiveSkill(h, 4)), "Доставка · " + r.name)
                ) {
                  l.bins ??= [];
                  l.bins[i] = (l.bins[i] || 0) + n;
                }
                if (
                  r.last?.orders >= (r.staff || 1) * 55 &&
                  (r.staff || 1) < 10 &&
                  pay(3400, "Найм · " + r.name)
                )
                  r.staff = (r.staff || 1) + 1;
              }
        }
  } else if (b.type === "seller") {
    const stores = depots(b);
    if (p.marketing && b.channels.length) {
      const n = Math.floor(p.marketing / b.channels.length);
      if (pay(n * b.channels.length, "Размещение", "budget"))
        f.adPlan = channels.map((v) => (b.channels.includes(v.id) ? n : 0));
      else f.adPlan = [0, 0, 0];
    }
    for (const x of b.items) {
      if (!x.listed.length) continue;
      if (p.pricing)
        for (const ch of x.listed)
          x.prices[ch] = Math.round(
            (prod(x.id).price * (x.qty <= p.low ? p.maxPrice : p.minPrice)) /
              100,
          );
      const inbound = sumBy(o.inbound, (y) => (y.id === x.id ? y.qty : 0));
      if (!p.restock || x.qty + inbound > p.low) continue;
      const unit = vendorPrice(b, prod(x.id)),
        n = Math.min(p.target - x.qty - inbound, Math.floor(rest / unit));
      if (n < 1) {
        log("Закупка · нет свободного бюджета");
        continue;
      }
      if (
        occupiedAfterOrder(b, n) &&
        p.expand &&
        stores.length < 1 + o.team[1] * 3 &&
        pay(12500, "Коммерческий склад", "asset")
      ) {
        o.destination = stores.length;
        stores.push({
          cap: 1000,
          rent: 650,
          name: "Автосклад №" + stores.length,
        });
        o.warehouse++;
      }
      const count = Math.min(
        n,
        stores[o.destination].cap - occupied(b, o.destination),
      );
      if (
        count &&
        pay(
          count * unit,
          "Закупка · " + prod(x.id).name + " × " + count,
          "stock",
        )
      )
        procure(b, x, count, unit);
    }
  } else if (b.type === "pickup") {
    for (const x of points(o))
      if (!x.closed && x.opened <= d) {
        if (
          p.staff &&
          x.last?.arrivals > x.staff * 80 &&
          x.staff < 12 &&
          x.staff * 80 < (x.expanded ? 230 : 115) &&
          pay(2900, "Смена · " + x.name)
        )
          x.staff++;
        if (p.service)
          for (const [k, c] of [
            ["room", 3600],
            ["gear", 5000],
          ])
            if (
              x[k] < 100 &&
              100 - x[k] >= p.wear &&
              pay(c, "Ремонт · " + x.name)
            )
              x[k] = 100;
      }
  } else if (b.type === "scooter") {
    const zones = o.locations.map((a) => ({ a, list: fleetAt(o, a.id) }));
    if (p.staff && zones.length > 1) {
      const weighted = zones.sort(
        (x, y) =>
          x.list.length / cities[x.a.zone][2] -
          y.list.length / cities[y.a.zone][2],
      );
      const to = weighted[0],
        from = weighted.at(-1),
        limit = parkingSlots(to.a);
      const n = Math.min(
        Math.floor(from.list.length / 4),
        limit - to.list.length,
        o.team[1] * 8 - o.moved,
      );
      if (
        n > 0 &&
        from.list.length / cities[from.a.zone][2] >
          (1.4 * to.list.length) / cities[to.a.zone][2] &&
        pay(n * 180, "Переброска · " + to.a.name)
      ) {
        for (const t of from.list.splice(0, n)) {
          t.zone = to.a.id;
          to.list.push(t);
        }
        o.moved += n;
      }
    }
    if (p.service)
      for (const { a, list } of zones)
        for (const t of list) {
          if (o.jobs >= o.team[0] * 15) break;
          const fix = t.health < 100 && 100 - t.health >= p.wear,
            battery = t.used >= 80 && !fix;
          const charging = !(fix || battery) && t.battery < 35;
          const key = charging ? "charged" : "serviced",
            cost = charging ? 45 : fix ? 520 : 2800;
          if (
            !(charging || fix || battery) ||
            (a[key] || 0) >= (charging ? 6 * a.stations : 3 * a.workshops)
          )
            continue;
          if (!pay(cost, "Сервис · " + a.name)) continue;
          if (fix) t.health = 100;
          else t.battery = 100;
          if (battery) t.used = 0;
          a.repairs += cost;
          o.jobs++;
          a[key] = (a[key] || 0) + 1;
        }
  }
  if (
    !["scooter", "pickup", "fashion"].includes(b.type) &&
    p.service &&
    o.wear &&
    o.wear >= p.wear &&
    pay(Math.round(cat(b.type).cost * 0.004), "Обслуживание")
  )
    o.wear = 0;
  f.delegated = initialRoom - rest;
  if (o.activity?.[0]?.day !== d) log("Условия действий не выполнены");
}

const directors = [
  ["creativeDirector", "Креативный", 18000, "Качество образца", "образцов"],
  [
    "commercialDirector",
    "Коммерческий",
    24000,
    "Пропускная способность продаж",
    "единиц продано",
  ],
  [
    "marketingDirector",
    "Маркетинг",
    22000,
    "Выбор аудитории по отклику и усиление платной рекламы",
    "платных подписок",
  ],
  [
    "productionDirector",
    "Производство",
    26000,
    "Снижение брака и более ранний заказ при низком остатке",
    "изделий принято",
  ],
  [
    "retailDirector",
    "Розница",
    19000,
    "Усиление смены и снижение цены доставки",
    "покупок в магазинах",
  ],
  [
    "chief",
    "Генеральный",
    49000,
    "Ограничение поручений при убытке и сохранение резерва",
    "прибыльных смен",
  ],
];
function executiveSkill(h, i) {
  const key = directors[i][0];
  if (!h[key] || h.leaders?.[i]?.paused) return 0;
  return Math.min(5, 1 + Math.floor((h.leaders?.[i]?.days || 0) / 30));
}
function directorBudget(b, f) {
  const h = b.op.house;
  if (!h) return;
  for (const [key, , wage] of directors)
    if (h[key]) {
      f.fixed += wage;
      f.executives = (f.executives || 0) + wage;
    }
}
function scoreExecutives(b, f) {
  const h = b.op.house;
  for (const [i, [key]] of directors.entries())
    if (h[key] && executiveSkill(h, i)) {
      const r = ((h.leaders ??= {})[i] ??= {
        days: 0,
        score: 0,
        paused: false,
      });
      r.days++;
      r.score += [
        0,
        f.volume,
        f.paidFollowers || 0,
        h.lastOutput?.output || 0,
        sumBy(h.retail || [], (x) => (x.open ? x.last?.orders || 0 : 0)),
        Number(f.profit > 0),
      ][i];
    }
}
function executivePanel(b) {
  const h = b.op.house;
  return card(
    "Руководители",
    note(
      "Найм с третьей стадии за 120 000 ₽. Навык растёт каждые 30 рабочих дней до 5. При отзыве полномочий оклад сохраняется. Расходы делегируются отдельно в поручениях. Генеральный при убытке сокращает лимит на 30–50%.",
    ) +
      directors
        .map(([key, title, wage, role, units], i) => {
          const t = h.leaders?.[i];
          return (
            "<details><summary>" +
            title +
            " · " +
            money(wage) +
            "/д.</summary>" +
            note(role) +
            (h[key]
              ? line(
                  "Навык / смены",
                  (executiveSkill(h, i) || "Пауза") + " / " + (t?.days || 0),
                ) +
                line("С начала учёта · " + units, t?.score || 0) +
                doBtn(
                  t?.paused ? "Вернуть полномочия" : "Отозвать полномочия",
                  "authority-" + i,
                  false,
                  "secondary",
                )
              : "") +
            doBtn(
              h[key] ? "Уволить" : "Нанять",
              "director-" + i,
              !h[key] && b.level < 3,
              h[key] ? "secondary" : "primary",
            ) +
            "</details>"
          );
        })
        .join(""),
  );
}
