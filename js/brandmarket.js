"use strict";
garments.push(["Брюки", 1700, 5900], ["Премиальная парка", 5900, 18800]);
campaigns.push(
  ["История основателя", 500, 12],
  ["Жизнь команды", 750, 18],
  ["Из цеха", 900, 21],
  ["Отзывы покупателей", 420, 11],
);
releases.push(
  "Сезонная коллекция",
  "Премиальная капсула",
  "Архивная распродажа",
);
brandMarkets.push(
  ["Северная Америка", 67000000, 178000, 1450000, 2800],
  ["Ближний Восток", 29000000, 89000, 800000, 1400],
);
brandStoreTypes.push(["Поп-ап", 65000, 1400, 20]);
brandAmbassadors.push(
  ["Блогер моды", 90000, 7000, 20, 180],
  ["Спортсмен", 180000, 14000, 25, 350],
  ["Иллюстратор", 65000, 3600, 15, 140],
  ["Медиаперсона", 650000, 45000, 35, 1400],
);
const profiles = [
  ["Город", 1, 1, 0, 0],
  ["База", 0.93, 1.12, 125, 1],
  ["Премиум", 1.24, 1.88, 450, 2],
  ["Эксперимент", 1.05, 1.54, 320, 3],
  ["Спорт", 1.3, 2.25, 560, 4],
  ["Люкс", 1.37, 2.1, 490, 5],
];
const rivals = [
  ["АРКА", "База", 2600, 74, 60, 8],
  ["СЛЕД", "Премиум", 8900, 90, 82, 13],
  ["КВАРЦ", "Эксперимент", 4900, 82, 64, 10],
];
function trend(d) {
  const index = Math.floor((d - 1) / 25) % rivals.length;
  return { rival: rivals[index], concept: index, peak: (d - 1) % 25 < 5 };
}
function regionalState(h, i) {
  return ((h.regions ??= {})[i] ??= {
    awareness: i === 0 ? h.awareness : 4,
    budget: 0,
    sold: 0,
    revenue: 0,
    expense: 0,
  });
}
function regionalDay(b, f, market) {
  const h = b.op.house,
    rows = [];
  for (const i of brandMarketIds(h)) {
    const a = regionalState(h, i),
      p = brandMarkets[i],
      q = profiles[i];
    const spend = Math.min(
      a.budget,
      Math.max(
        0,
        distributable(b) + Math.min(0, f.principal || 0) - f.fixed - f.cost,
      ),
    );
    a.awareness =
      i === 0
        ? h.awareness
        : Math.min(
            100,
            a.awareness +
              Math.sqrt(spend / 1000) / q[2] +
              (a.lastSold ? 0.25 : 0),
          );
    const quota = Math.floor(
      (p[4] * (0.06 + (0.94 * a.awareness) / 100) * q[1]) / (1 + 0.06 * q[4]),
    );
    a.lastSold = 0;
    a.expense += spend + p[2];
    f.promotion = (f.promotion || 0) + spend;
    f.fixed += spend;
    rows.push({ a, quota, i });
  }
  const total = sumBy(rows, (x) => x.quota);
  market.daily = Math.min(total, market.daily);
  return rows;
}
function allocateRegions(rows, qty, rev) {
  let sent = 0,
    shipping = 0,
    rest = sumBy(rows, (x) => x.quota);
  for (const [j, x] of rows.entries()) {
    const n =
      j === rows.length - 1
        ? qty - sent
        : Math.min(
            qty - sent,
            Math.round(((qty - sent) * x.quota) / Math.max(1, rest)),
          );
    rest -= x.quota;
    x.quota = Math.max(0, x.quota - n);
    const a = x.a,
      fee = profiles[x.i][3] * n;
    a.revenue +=
      Math.round(((sent + n) * rev) / qty) - Math.round((sent * rev) / qty);
    a.lastSold += n;
    a.sold += n;
    sent += n;
    a.expense += fee;
    shipping += fee;
  }
  return shipping;
}
const storeZonesBrand = ["Центр", "Торговый комплекс", "Жилой район"];
const retailLines = (h) =>
  h.drops
    .filter((d) => !d.end && !d.funding)
    .flatMap((d) => d.lines.map((l) => ({ l, d })));
const floorStock = (l) => sumBy(l.bins || [], (q) => q || 0);
const freeStock = (l) =>
  Math.max(0, made(l) - l.sold - (l.reserved || 0) - floorStock(l));
function outletCapacity(r) {
  return brandStoreTypes[r.kind][3] * (1 + (r.expanded || 0));
}
function outletRent(r) {
  return Math.round(
    brandStoreTypes[r.kind][2] *
      [1.4, 1.15, 0.85][r.zone ?? 1] *
      (1 + (r.expanded || 0) * 0.7),
  );
}
function prepareRetail(h, f, d) {
  for (const [i, r] of (h.retail || []).entries()) {
    if (!r.open) continue;
    const rent = outletRent(r),
      cost = rent + (r.staff || 1) * 1700;
    const traffic = Math.round(
      outletCapacity(r) * [7, 6, 4][r.zone ?? 1] * (weekday(d) >= 5 ? 1.25 : 1),
    );
    r.last = {
      day: d,
      traffic,
      orders: 0,
      cost,
      revenue: 0,
      capacity: Math.min(
        outletCapacity(r),
        (r.staff || 1) * (55 + 3 * executiveSkill(h, 4)),
        Math.floor((traffic * (r.rating ?? 75)) / 500),
      ),
    };
    f.storeWages = (f.storeWages || 0) + (r.staff || 1) * 1700;
    r.expense += cost;
    f.fixed += cost;
  }
}
function sellInStores(h, x, l, wanted, price, f) {
  let count = 0;
  for (const [i, r] of (h.retail || []).entries()) {
    const row = r.last;
    if (!r.open || !row || !l.bins?.[i]) continue;
    const n = Math.min(wanted - count, l.bins[i], row.capacity - row.orders);
    if (!n) continue;
    l.bins[i] -= n;
    const rev = n * price,
      cost = n * (l.unit + 110);
    row.orders += n;
    row.revenue += rev;
    row.cost += cost;
    r.sold += n;
    r.revenue += rev;
    r.expense += cost;
    l.sold += n;
    x.revenue += rev;
    x.profit += rev - cost;
    f.revenue += rev;
    f.volume += n;
    f.inventory += l.unit * n;
    f.cost += 110 * n;
    count += n;
  }
  return count;
}
function finishRetail(h) {
  for (const r of h.retail || [])
    if (r.open && r.last) {
      const x = r.last;
      r.rating = clamp(
        (r.rating ?? 75) + (x.orders === x.capacity ? -2 : x.orders ? 1 : -1),
        30,
        100,
      );
      x.profit = x.revenue - x.cost;
    }
}
function brandMarketAction(b, action, i, v) {
  const h = b.op.house,
    r = h.retail?.[i];
  if (
    action === "region" &&
    brandMarketIds(h).includes(i) &&
    validInt(v["local" + i], 0, 1e6)
  ) {
    regionalState(h, i).budget = v["local" + i];
    return "Лимит региона обновлён";
  }
  if (
    action === "content" &&
    validInt(v.postDay, state.day, state.day + 365) &&
    media[v.postChannel] &&
    campaigns[v.format] &&
    !h.content?.some((t) => t.day === v.postDay && t.channel === v.postChannel)
  ) {
    (h.content ??= []).push({
      day: v.postDay,
      channel: v.postChannel,
      format: v.format,
    });
    return "Публикация в календаре";
  }
  if (!r) return false;
  if (action === "moveStock") {
    const l = retailLines(h)[v["goods" + i]]?.l;
    const n = v["units" + i],
      back = v["back" + i];
    if (
      !l ||
      !validInt(n, 1, back ? l.bins?.[i] || 0 : freeStock(l)) ||
      !transact(b, 20 * n, "Доставка · " + r.name)
    )
      return false;
    l.bins ??= [];
    l.bins[i] = (l.bins[i] || 0) + (back ? -n : n);
    r.expense += 20 * n;
    return "Остатки пересчитаны";
  }
  if (
    action === "room" &&
    transact(b, brandStoreTypes[r.kind][1], "Расширение · " + r.name, "asset")
  ) {
    r.expanded = (r.expanded || 0) + 1;
    return "Площадь увеличена";
  }
  if (
    action === "outlet" &&
    validInt(v["people" + i], 1, 100) &&
    storeZonesBrand[v["area" + i]]
  ) {
    const zone = v["area" + i],
      staff = v["people" + i],
      cost =
        (zone !== (r.zone ?? 1) ? 35000 : 0) +
        3400 * Math.max(0, staff - (r.staff ?? 1));
    if (!transact(b, cost, "Смена · " + r.name)) return false;
    Object.assign(r, { zone, staff });
    r.expense += cost;
    return "Площадка настроена";
  }
  return false;
}
function brandExpansion(b) {
  const h = b.op.house,
    m = brandMarketCapacity(b),
    items = retailLines(h);
  const rival = trend(state.day);
  return (
    card(
      "Рынок · до " + m.daily + " заказов в день",
      line("Потенциальная аудитория", m.reachable.toLocaleString("ru-RU")) +
        note(
          "В тренде " +
            rival.rival[1] +
            ". " +
            (rival.peak
              ? "Новый выпуск конкурента снижает трафик."
              : "Цена и качество определяют спрос."),
        ) +
        rivals
          .map((z) =>
            line(
              z[0] + " · " + z[1],
              money(z[2]) + " · качество " + z[3] + " · охват " + z[4] + "/100",
            ),
          )
          .join(""),
    ) +
    brandMarkets
      .map((p, i) => {
        const a = h.regions?.[i],
          q = profiles[i];
        return (
          '<details class="panel"><summary>' +
          p[0] +
          " · " +
          (brandMarketIds(h).includes(i) ? "активен" : money(p[1])) +
          "</summary>" +
          note(
            q[0] +
              " · покупательная способность ×" +
              q[1] +
              " · цена продвижения ×" +
              q[2] +
              " · доставка " +
              money(q[3]) +
              "/шт. · содержание " +
              money(p[2]) +
              "/д.",
          ) +
          (brandMarketIds(h).includes(i)
            ? line(
                "Знают марку",
                pct((a?.awareness ?? (i ? 4 : h.awareness)) / 100),
              ) +
              line(
                "Продажи / выручка",
                (a?.sold || 0) + " / " + money(a?.revenue || 0),
              ) +
              line("Расходы региона", money(a?.expense || 0)) +
              field("local" + i, "Бюджет в день, ₽", a?.budget || 0) +
              doBtn("Сохранить бюджет", "region-" + i)
            : doBtn(
                "Выйти с этапа " + Math.min(5, i + 2),
                "market-" + i,
                b.level < Math.min(5, i + 2),
              )) +
          "</details>"
        );
      })
      .join("") +
    card(
      "Открыть точку",
      note(
        "Нужны товары на полке. Передача стоит 20 ₽/шт. Продавец стоит 1 700 ₽/д. и обслуживает до 55 заказов. При паузе остатки остаются в магазине.",
      ) +
        titleField("retailName", "Название") +
        choice(
          "retailKind",
          "Формат",
          brandStoreTypes.map((p) => p[0] + " · " + money(p[1])),
        ) +
        doBtn("Открыть с одним продавцом", "retail"),
    ) +
    (h.retail || [])
      .map((r, i) => {
        const x = r.last;
        return card(
          r.name,
          line(
            "На полке",
            sumBy(items, (y) => y.l.bins?.[i] || 0),
          ) +
            line("Аренда / день", money(outletRent(r))) +
            line("Удовлетворённость", (r.rating ?? 75) + "/100") +
            (x
              ? line(
                  "Посетители / конверсия",
                  x.traffic + " / " + pct(x.orders / x.traffic),
                ) +
                line("Выручка за смену", money(x.revenue)) +
                line(
                  "Расходы / итог до налога",
                  money(x.cost) + " / " + signed(x.profit),
                )
              : "") +
            line("Всего продано", r.sold) +
            line("Выручка за всё время", money(r.revenue)) +
            (items.length
              ? choice(
                  "goods" + i,
                  "Модель · склад / зал",
                  items.map(
                    ({ l, d }) =>
                      d.name +
                      " · " +
                      h.products[l.sku].name +
                      " · " +
                      freeStock(l) +
                      " / " +
                      (l.bins?.[i] || 0),
                  ),
                ) +
                field("units" + i, "Количество", 1, 1) +
                '<label><input id="back' +
                i +
                '" type="checkbox"> Вернуть на склад</label>' +
                doBtn("Перевезти", "moveStock-" + i)
              : "") +
            choice(
              "area" + i,
              "Переезд · 35 000 ₽",
              storeZonesBrand,
              r.zone ?? 1,
            ) +
            field(
              "people" + i,
              "Смена · найм 3 400 ₽/чел.",
              r.staff || 1,
              1,
              100,
            ) +
            buttons(
              doBtn("Применить", "outlet-" + i) +
                doBtn(
                  "Расширить · " + money(brandStoreTypes[r.kind][1]),
                  "room-" + i,
                ) +
                doBtn(
                  r.open ? "Приостановить" : "Открыть",
                  "retailtoggle-" + i,
                  false,
                  "secondary",
                ),
            ),
        );
      })
      .join("")
  );
}
function productIcon(k) {
  const path = [
    "M20 6 8 12 3 25 12 30 16 24V52H48V24L52 30 61 25 56 12 44 6Q32 17 20 6Z",
    "M21 13Q18 1 32 2Q46 1 43 13L54 19 60 49 51 51 45 32V57H19V32L13 51 4 49 10 19Z",
    "M20 6 10 14 4 51 13 54 18 31V56H46V31L51 54 60 51 54 14 44 6 32 14Z",
    "M16 5H48L53 56H37L32 24 27 56H11Z",
    "M16 8H48L52 40H34L32 24 30 40H12Z",
    "M15 30Q15 6 35 8T53 33L60 43 31 35 10 38Z",
  ];
  return (
    '<svg class="garment" viewBox="0 0 64 64" aria-hidden="true"><path d="' +
    path[[0, 1, 1, 2, 3, 4, 5, 3, 2][k]] +
    '"/><path d="' +
    ([2, 3, 8].includes(k)
      ? "M32 13V56M24 32H20M44 32H40"
      : k === 1
        ? "M22 46 25 39H39L42 46Z"
        : "M18 10H46") +
    '"/></svg>'
  );
}
const smmFees = [1800, 6500, 18000, 32000, 65000];
const campaignGoals = [
  "Рост аудитории",
  "К релизу",
  "Повторный контакт",
  "Узнаваемость",
  "Новые клиенты",
  "У автора",
];
const talentNames = [
  "Оля Мох",
  "Группа «Синий берег»",
  "Лина Реверс",
  "Тома Форма",
  "Игорь Бег",
  "Анна Линия",
  "Арсен Луч",
];
const talentEntry = [1, 2, 3, 2, 2, 1, 3];
const deals = [
  "Разовое размещение",
  "Амбассадор",
  "Эксклюзив",
  "Именная серия",
];
function reachLimit(b, amount) {
  return Math.max(
    0,
    Math.min(amount, brandMarketCapacity(b).reachable - b.op.audience),
  );
}
function publishScheduled(b, f, d) {
  const h = b.op.house;
  for (const t of h.content || [])
    if (t.day === d) {
      const cost = campaigns[t.format][1];
      if (
        h.social[t.channel].last !== d &&
        distributable(b) >= f.fixed + cost
      ) {
        brandOrganic(b, t.channel, t.format, d);
        f.fixed += cost;
      } else
        f.incident =
          "Публикация пропущена · проверь остаток и занятость канала";
    }
  if (h.content) h.content = h.content.filter((t) => t.day > d);
  for (const s of h.social) {
    const churn = Math.floor(s.followers * (s.last < d - 6 ? 0.004 : 0.0008));
    s.followers -= churn;
    b.op.audience -= churn;
    s.lost = (s.lost || 0) + churn;
  }
}
function attributeBuyers(h, buyers, revenue, d) {
  // The simulated funnel credits at most one source per new buyer.
  const sources = [
    ...h.social.map((s) => s.campaign),
    ...(h.ambassadors || []),
  ].filter((c) => c?.ran === d);
  let left = buyers;
  const denominator = activeFans(h) + sumBy(sources, (c) => c.clicks);
  for (const c of sources) {
    const n = Math.min(
      left,
      c.clicks,
      Math.floor((buyers * c.clicks) / Math.max(1, denominator)),
    );
    left -= n;
    c.customers = (c.customers || 0) + n;
    c.revenue =
      (c.revenue || 0) + Math.floor((revenue * n) / Math.max(1, buyers));
  }
}
function campaignStats(c) {
  return (
    (c.estimate != null
      ? line("Оценка на первый день", c.estimate + " показов")
      : "") +
    line("Охват / клиенты", (c.reach || 0) + " / " + (c.customers || 0)) +
    line("Конверсия", c.reach ? pct((c.customers || 0) / c.reach) : "—") +
    line("Цена клиента", c.customers ? money(c.spent / c.customers) : "—") +
    line("Выручка по источнику", money(c.revenue || 0)) +
    line(
      "Отдача рекламы",
      c.spent ? ((c.revenue || 0) / c.spent).toFixed(2) + "×" : "—",
    )
  );
}
function marketingPanel(b) {
  const h = b.op.house;
  return (
    card(
      "Календарь контента",
      choice("postChannel", "Канал", media) +
        choice(
          "format",
          "Формат",
          campaigns.map((x) => x[0] + " · " + money(x[1])),
        ) +
        field("postDay", "День выхода", state.day + 1) +
        doBtn("Запланировать", "content") +
        (h.content || [])
          .map((t) =>
            line(
              "День " + t.day + " · " + media[t.channel],
              campaigns[t.format][0],
            ),
          )
          .join(""),
    ) +
    card(
      "Источники",
      note(
        "Распределяем новых клиентов по переходам в день покупки. Выручка по каналу оценена по среднему чеку. Один новый клиент учитывается один раз. До обновления источники не записывались.",
      ) +
        h.social
          .map((s, i) =>
            line(
              media[i] +
                " · " +
                ["Визуальная мода", "Лояльные читатели", "Локальные группы"][i],
              (s.organic || 0) +
                " органических · " +
                (s.paid || 0) +
                " платных · " +
                (s.lost || 0) +
                " ушли",
            ),
          )
          .join("") +
        (h.campaigns || [])
          .slice(-6)
          .reverse()
          .map(
            (c) =>
              "<details><summary>" +
              campaignGoals[c.goal] +
              " · " +
              money(c.spent) +
              "</summary>" +
              campaignStats(c) +
              "</details>",
          )
          .join(""),
    )
  );
}
function brandBrief(b) {
  const h = b.op.house,
    stages = h.drops.filter(inProduction);
  return card(
    "Капитал и обязательства",
    line("Доступно к выводу", money(distributable(b))) +
      line("Авансы покупателей", money(brandPreorderDebt(h))) +
      line(
        "В запасах и пошиве",
        money(industries.fashion.assets(b.op) + brandPreorderDebt(h)),
      ) +
      line(
        "Новые клиенты / повторные покупки",
        sumBy(h.drops, (x) => x.newBuyers) +
          " / " +
          sumBy(h.drops, (x) => x.repeat || 0),
      ) +
      line("Репутация", b.reputation + "/100") +
      line("В производстве", stages.length) +
      line(
        "Ближайшая готовность",
        stages.length
          ? "день " +
              Math.min(
                ...stages.flatMap((x) =>
                  x.lines.filter(missing).map((l) => l.eta),
                ),
              )
          : "—",
      ) +
      h.drops
        .filter((x) => x.funding)
        .map((x) =>
          line(
            x.name + " · сбор до дня " + x.deadline,
            money(dueCustomers(x)) + " / " + money(x.target),
          ),
        )
        .join(""),
  );
}
function rivalFactor(p, l, price, d) {
  const t = trend(d),
    [, , anchor, quality, awareness, share] = t.rival;
  if (p.concept !== t.concept) return 1;
  const priceGap = clamp(price / anchor - 1, 0, 1),
    qualityGap = clamp((quality - l.quality) / 40, 0, 1);
  return (
    1.08 *
    (1 -
      (((((priceGap + qualityGap) * share) / 100) * awareness) / 100) *
        (t.peak ? 1 : 0.4))
  );
}

function promotionPlan(b, v) {
  if (
    !validInt(v.paidChannel, 0, 2) ||
    !validInt(v.paidGoal, 0, 5) ||
    !validInt(v.paidBudget, 1000, 1e6) ||
    !validInt(v.paidDays, 1, 100)
  )
    return null;
  const n = campaignGrowth(b, v.paidChannel, v.paidBudget, v.paidGoal);
  return {
    paidChannel: v.paidChannel,
    paidGoal: v.paidGoal,
    paidBudget: v.paidBudget,
    paidDays: v.paidDays,
    estimate: n * (18 + 5 * v.paidChannel),
  };
}
function campaignGrowth(b, i, budget, goal) {
  return reachLimit(
    b,
    Math.floor(
      brandPaidGrowth(b, i, budget, goal) *
        [1, 0.9, 0.45, 1.15, 0.72, 0.93][goal] *
        (1 + 0.04 * executiveSkill(b.op.house, 2)),
    ),
  );
}
function planPreview(b, v) {
  const p = promotionPlan(b, v);
  return p
    ? "План на период " +
        money(p.paidBudget * p.paidDays) +
        ". Ориентир первого дня · " +
        p.estimate +
        " показов. Охват зависит от насыщения аудитории."
    : "Проверь дневной бюджет и срок.";
}
function marketingPresets(b) {
  const h = b.op.house;
  return (
    '<p class="muted" id="adEstimate">' +
    esc(
      planPreview(b, {
        paidChannel: 0,
        paidGoal: 0,
        paidDays: 7,
        paidBudget: 10000,
      }),
    ) +
    "</p>" +
    doBtn(
      "Сохранить настройки",
      "savepromo",
      (h.presets || []).length >= 6,
      "secondary",
    ) +
    (h.presets || [])
      .map(
        (x, i) =>
          "<details><summary>" +
          media[x.paidChannel] +
          " · " +
          campaignGoals[x.paidGoal] +
          " · " +
          money(x.paidBudget) +
          "/д. × " +
          x.paidDays +
          "</summary>" +
          note(planPreview(b, x)) +
          buttons(
            doBtn(
              "Запустить по шаблону",
              "runpromo-" + i,
              !!h.social[x.paidChannel].campaign?.remaining,
            ) + doBtn("Удалить", "delpromo-" + i, false, "secondary"),
          ) +
          "</details>",
      )
      .join("")
  );
}
function ambassadorAudience(i) {
  return {
    audience: brandAmbassadors[i][4] * 1000,
    engagement: [0.09, 0.06, 0.035, 0.075, 0.05, 0.08, 0.04][i],
    reputation: [68, 83, 94, 74, 89, 71, 86][i],
    channel: [0, 1, 2, 0, 2, 1, 0][i],
    risk: 0.05 + 0.01 * i,
  };
}
function ambassadorGrowth(b, i, j, deal, weak) {
  const h = b.op.house,
    a = ambassadorAudience(i),
    s = h.social[j];
  const target = j === h.target ? 1.2 : 0.85,
    match = j === a.channel ? 1.1 : 0.9;
  const contacts = a.audience * a.engagement * (0.5 + a.reputation / 150);
  return reachLimit(
    b,
    Math.min(
      Math.floor(a.audience / 25),
      Math.floor(
        ((contacts / 70) *
          (weak ? 0.15 : 1) *
          target *
          match *
          (1 + 0.3 * deal) *
          (0.65 + b.reputation / 100)) /
          (1 + s.followers / 300000),
      ),
    ),
  );
}
function talentBrief(b) {
  const h = b.op.house;
  return (
    "<details><summary>Аудитории и риски</summary>" +
    note(
      "Прогноз дневного охвата на основном канале при обычном договоре. Повторные показы и низкий отклик снижают результат.",
    ) +
    brandAmbassadors
      .map((p, i) => {
        const { audience, engagement, reputation, channel, risk } =
          ambassadorAudience(i);
        const reach = 25 * ambassadorGrowth(b, i, h.target, 1, false);
        return (
          line(
            talentNames[i] + " · аудитория " + audience.toLocaleString("ru-RU"),
            "до " + reach.toLocaleString("ru-RU") + " показов",
          ) +
          note(
            "Вовлечённость " +
              pct(engagement) +
              " · риск слабого отклика " +
              pct(risk) +
              " · рейтинг " +
              reputation +
              "/100. Подходит канал " +
              media[channel] +
              ".",
          )
        );
      })
      .join("") +
    "</details>"
  );
}
