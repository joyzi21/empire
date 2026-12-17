"use strict";
const spaces = [
  ["Кладовая", 50, 0, 0],
  ["Арендуемый склад", 250, 3500, 220],
  ["Коммерческий склад", 1000, 12500, 650],
  ["Распределительный центр", 5000, 68000, 2600],
  ["Автоматизированный центр", 25000, 310000, 8400],
  ["Национальный хаб", 150000, 1600000, 28000],
];
const storeZones = ["Север", "Деловой район", "Пригород"];
const policies = [
  [0.06, 0.035, 1, 1, "Универсальный"],
  [0.15, 0.05, 1.35, 0.9, "Одежда получает приоритет"],
  [0.08, 0.08, 0.8, 0.8, "Нужен комплект карточек"],
];
function depots(b) {
  const o = b.op;
  if (!o.depots) {
    o.depots = [
      {
        name: "Кладовая",
        cap: 50 + 150 * o.warehouse,
        rent: 180 * o.warehouse,
      },
    ];
    o.inbound = [];
    o.reserve = [1, 1, 1];
    o.budgets = [b.ads || 0, 0, 0];
    o.destination = 0;
  }
  for (const x of b.items) x.bins ??= [x.qty];
  return o.depots;
}
function occupied(b, i) {
  return (
    sumBy(b.items, (x) => x.bins[i] || 0) +
    sumBy(b.op.inbound, (x) => (x.to === i ? x.qty : 0))
  );
}
function receive(b, x, n, to, unit, quality) {
  x.quality = ((x.quality || 1) * x.qty + quality * n) / (x.qty + n);
  x.qty += n;
  x.value += unit * n;
  x.bins[to] = (x.bins[to] || 0) + n;
}
function procure(b, x, n, price) {
  const o = b.op,
    to = o.destination,
    quality = SUPPLIERS[o.source].quality;
  x.bins ??= [x.qty];
  if (o.source === 1)
    o.inbound.push({
      id: x.id,
      to,
      qty: n,
      price,
      quality,
      due: state.day + 2,
    });
  else receive(b, x, n, to, price, quality);
}
function sellDay({ b, o, f, d, staff, demand, roll }) {
  const stores = depots(b);
  for (const lot of o.inbound.filter((x) => x.due <= d))
    receive(
      b,
      b.items.find((x) => x.id === lot.id),
      lot.qty,
      lot.to,
      lot.price,
      lot.quality,
    );
  o.inbound = o.inbound.filter((x) => x.due > d);
  const rent = sumBy(stores, (x) => x.rent);
  let spendable = b.account - f.fixed - rent + f.principal;
  if (o.manager && !o.mandate?.restock)
    for (const x of b.items) {
      const unit = vendorPrice(b, prod(x.id));
      if (
        x.qty <= 2 &&
        x.listed.length &&
        !o.inbound.some((l) => l.id === x.id) &&
        8 * unit <= spendable &&
        occupied(b, o.destination) + 8 <= stores[o.destination].cap
      ) {
        procure(b, x, 8, unit);
        spendable -= unit * 8;
        f.principal -= unit * 8;
      }
    }
  const robots = sumBy(stores, (x) =>
    x.cap >= 150000 ? 1200 : x.cap >= 25000 ? 250 : 0,
  );
  const storage = autoUsed(b) * (o.delivery ? 4 : 1) + rent;
  f.fixed += storage;
  spendable -= storage - rent;
  const lines = [],
    ads = (f.adPlan || o.budgets).map((v, i) => {
      if (!b.channels.includes(channels[i].id) || spendable < v) return 0;
      spendable -= v;
      return v;
    });
  let capacity = Math.floor(
      ((o.delivery ? 12 : 6) + robots) * staff(1) * (1 + o.warehouse * 0.15),
    ),
    lost = 0,
    views = 0,
    defects = 0;
  for (const x of b.items) {
    const p = prod(x.id),
      stock = x.qty,
      active = channels.map((v, i) =>
        b.channels.includes(v.id) &&
        x.listed.includes(v.id) &&
        (i !== 2 || o.content)
          ? o.reserve[i]
          : 0,
      );
    const weight = sumBy(active, (x) => x);
    let prefix = 0;
    for (const [i, v] of channels.entries()) {
      if (!active[i]) continue;
      const limit =
        Math.floor((stock * (prefix + active[i])) / weight) -
        Math.floor((stock * prefix) / weight);
      prefix += active[i];
      const [returns, cancel, adCost, rival] = policies[i];
      const visibility =
        (0.7 +
          o.content * 0.16 +
          o.brand * 0.3 +
          Math.log1p(ads[i] / (350 * adCost)) * 0.25) *
        (0.7 + 0.3 * staff(0)) *
        (0.75 + o.reviews / 150);
      x.ranks ??= {};
      const rating = x.ranks[v.id] ?? 50;
      const traffic = Math.round(
        (0.5 + rating / 100) *
          16 *
          p.demand *
          v.demand *
          visibility *
          demand *
          (1 + 0.25 * o.delivery) *
          rival *
          (i === 1 && p.category === "Одежда" ? 1.4 : 1),
      );
      views += traffic;
      const price = x.prices[v.id] || p.price,
        wanted = Math.round(
          traffic *
            0.04 *
            marketWillingness(price, p.price * (1 + 0.2 * o.brand)),
        );
      const orders = Math.min(capacity, limit, wanted),
        cancelled = Math.floor(orders * cancel + roll(202 + i + views)),
        sent = orders - cancelled;
      const ret = Math.min(
        sent,
        Math.floor(
          sent * (returns + (1 - (x.quality || 0.96)) * 0.42) +
            roll(40 + views),
        ),
      );
      const bad = Math.floor(
          ret * (1 - (x.quality || 0.96) * 0.75) + roll(22 + views),
        ),
        sold = sent - ret;
      const cost = x.qty ? Math.round((x.value * (sold + bad)) / x.qty) : 0,
        rev = sold * price,
        fee = Math.round(rev * v.fee),
        ship = deliveryCost(o, v, sent + ret);
      let need = sold + bad;
      for (let j = 0; j < stores.length && need; j++) {
        const n = Math.min(x.bins[j] || 0, need);
        x.bins[j] = (x.bins[j] || 0) - n;
        need -= n;
      }
      x.ranks[v.id] = clamp(
        rating + (sold ? 2 : 0) - (wanted > orders ? 3 : 0) - bad * 4,
        5,
        100,
      );
      lost += wanted - orders;
      capacity -= sent;
      x.qty -= sold + bad;
      x.value -= cost;
      defects += bad;
      f.inventory += cost;
      f.volume += sold;
      f.revenue += rev;
      f.cost += fee + ship;
      lines.push([
        i,
        x.id,
        orders,
        sold,
        ret,
        cancelled,
        rev,
        cost,
        fee,
        ship,
        0,
        0,
        0,
      ]);
    }
  }
  for (const [i, value] of ads.entries()) {
    if (!value) continue;
    let target = lines.filter((x) => x[0] === i);
    if (!target.length) {
      target = [[i, "", 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]];
      lines.push(...target);
    }
    distribute(target, 10, value);
    f.cost += value;
  }
  if (!lines.length) lines.push([-1, "", 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  distribute(lines, 11, storage);
  f.promotion=sumBy(ads,x=>x);
  f.sales = lines;
  b.stockValue = sumBy(b.items, (x) => x.value);
  o.reviews = clamp(
    o.reviews + Math.sign(f.volume) - defects * 4 - (lost > 2 ? 2 : 0),
    0,
    100,
  );
  if (defects) f.incident = "Списан брак · " + defects + " шт.";
  f.metrics = {
    Автозакупка: money(-f.principal),
    Показы: views,
    "Покупки от показов": pct(f.volume / (views || 1)),
    Продано: f.volume,
    "Спрос сверх запасов и мощности": lost,
    Отзывы: o.reviews + "/100",
    Хранение: money(storage),
    "Неиспользованный бюджет": money(
      sumBy(f.adPlan || o.budgets, (x) => x) - sumBy(ads, (x) => x),
    ),
  };
}
function distribute(rows, col, value) {
  const weight = sumBy(rows, (x) => x[6] || 1);
  let acc = 0;
  for (const r of rows) {
    const prev = acc;
    acc += r[6] || 1;
    r[col] =
      Math.round((value * acc) / weight) - Math.round((value * prev) / weight);
  }
}
function sellerReport(b) {
  const s = ui(b),
    cats = [...new Set(PRODUCTS.map((x) => x.category))];
  const channel = s.channel || 0,
    category = s.category || 0,
    product = s.reportProduct || 0;
  const matches = (x) =>
    (!product || x[1] === PRODUCTS[product - 1].id) &&
    (!channel || x[0] === channel - 1) &&
    (!category || (x[1] && prod(x[1]).category === cats[category - 1]));
  const list = reportRows(b),
    lines = list.flatMap((r) => r.sales || []).filter(matches);
  const total = (i) => sumBy(lines, (x) => x[i]);
  const rows = list.map((r) => {
    if (!channel && !category && !product) return r;
    const part = (r.sales || []).filter(matches);
    return {
      day: r.day,from:r.from,
      revenue: sumBy(part, (x) => x[6]),
      direct: sumBy(part, (x) => x[7] + x[8] + x[9]),
      profit: sumBy(part, (x) => x[12]),
    };
  });
  const summary = (name, arr) =>
    line(
      name + " · " + sumBy(arr, (r) => r[3]) + " шт.",
      signed(sumBy(arr, (r) => r[12])),
    );
  const inventory = sumBy(b.items, (x) =>
    (!product || x.id === PRODUCTS[product - 1].id) &&
    (!category || prod(x.id).category === cats[category - 1])
      ? x.value
      : 0,
  );
  const today = financeHistory(b).at(-1);
  return {
    rows,
    html:
      choice(
        "channel",
        "Площадка",
        ["Все", ...channels.map((v) => v.name)],
        channel,
      ) +
      choice("category", "Категория", ["Все", ...cats], category) +
      choice(
        "reportProduct",
        "Товар",
        ["Все", ...PRODUCTS.map((p) => p.name)],
        product,
      ) +
      doBtn("Применить фильтры", "filter") +
      (product
        ? sellerSupply(b, PRODUCTS[product - 1], channel, sumBy(rows,r=>1+r.day-(r.from??r.day)), total(3))
        : "") +
      line(
        "Продано за всё время учёта",
        sumBy(financeHistory(b), (r) =>
          sumBy((r.sales || []).filter(matches), (x) => x[3]),
        ),
      ) +
      line(
        "Сегодня · последний закрытый день",
        sumBy((today?.sales || []).filter(matches), (x) => x[3]),
      ) +
      line("Заказы / выкуплено", total(2) + " / " + total(3)) +
      line("Возвраты / отмены", total(4) + " / " + total(5)) +
      line("Комиссия", money(total(8))) +
      line("Логистика", money(total(9))) +
      line("Продвижение", money(total(10))) +
      line("Хранение", money(total(11))) +
      line("Запасы по категории", money(inventory)) +
      "<h3>Выкуплено и прибыль</h3>" +
      channels
        .map((v, i) =>
          summary(
            v.name,
            lines.filter((x) => x[0] === i),
          ),
        )
        .join("") +
      [...new Set(lines.map((x) => x[1]))]
        .map((id) =>
          summary(
            id ? prod(id).name : "Без карточки",
            lines.filter((x) => x[1] === id),
          ),
        )
        .join("") +
      note(
        "Общие расходы распределены по выручке с учётом строк без продаж. Детализация ведётся с обновления. Продажи текущего дня фиксируются при смене дня.",
      ),
  };
}
function sellerSupply(b, p, channel, days, sold) {
  const x = b.items.find((y) => y.id === p.id),
    stock = x?.qty || 0;
  const lots = b.op.inbound.filter((y) => y.id === p.id);
  const cover = sold ? (stock * days) / sold : null;
  return (
    line("Запас / в пути", stock + " / " + sumBy(lots, (y) => y.qty)) +
    line(
      "Обеспеченность",
      cover === null ? "Нет продаж" : cover.toFixed(1) + " дн.",
    ) +
    line(
      "Ближайшая поставка",
      lots.length ? "день " + Math.min(...lots.map((l) => l.due)) : "—",
    ) +
    (cover !== null && cover < 2
      ? note("Запаса меньше чем на два дня. Проверь поставки.")
      : "") +
    channels
      .map((v, i) =>
        !channel || i === channel - 1
          ? line(v.name + " · выдача", (x?.ranks?.[v.id] ?? 50) + "/100")
          : "",
      )
      .join("") +
    note(
      "Позиция карточки растёт после выкупов. Дефицит и брак уменьшают видимость. Дни запаса рассчитаны по выбранным продажам.",
    )
  );
}
function sellerDesk(b) {
  const o = b.op,
    stores = depots(b);
  return workbench(
    b,
    [
      ["market", "Продажи"],
      ["products", "Закупки"],
      ["stock", "Карточки"],
      ["stores", "Склады"],
      ["staff", "Команда"],
    ],
    (tab) => {
      if (tab === "products" || tab === "stock") {
        const [products, stock] = shopDetail(b).split(
          '<div id="stock-section"></div>',
        );
        return tab === "products"
          ? commandGroup(
              b,
              (c) => c.id === "deal" || c.id.startsWith("set-source"),
            ) +
              card(
                "Исследование спроса",
                note(
                  "Базовый спрос в день до скидок и рекламы. Оптовый поставщик доставляет за два дня, остальные сразу. Склад назначения выбирается в разделе «Склады».",
                ) +
                  choice(
                    "research",
                    "Товар",
                    PRODUCTS.map((p) => p.name),
                    ui(b).research,
                  ) +
                  doBtn("Оценить товар", "research") +
                  line(
                    "Спрос",
                    prod(PRODUCTS[ui(b).research || 0].id).demand + " шт./д.",
                  ) +
                  line(
                    "Ориентир цены",
                    money(PRODUCTS[ui(b).research || 0].price),
                  ),
              ) +
              products
          : stock;
      }
      if (tab === "stores")
        return (
          card(
            "Площадь и приёмка",
            line("На складе / мест", autoUsed(b) + " / " + sellerCapacity(b)) +
              stores
                .map((s, i) =>
                  line(
                    "№" +
                      (i + 1) +
                      " " +
                      s.name +
                      " · " +
                      money(s.rent) +
                      "/д.",
                    occupied(b, i) + " / " + s.cap,
                  ),
                )
                .join("") +
              note("В занятые места входят предоплаченные поставки.") +
              o.inbound
                .map((x) =>
                  line(prod(x.id).name + " × " + x.qty, "День " + x.due),
                )
                .join("") +
              choice(
                "dest",
                "Принимать закупки",
                stores.map((x) => x.name),
                o.destination,
              ) +
              doBtn("Назначить склад", "dest"),
          ) +
          card(
            "Открыть склад",
            choice("zone", "Район", storeZones) +
              note(
                "Деловой район дороже на 20%, пригород дешевле на 20%. Кладовщик входит в аренду.",
              ) +
              spaces
                .slice(1)
                .map(([name, cap, cost, rent], i) =>
                  buttons(
                    doBtn(
                      name +
                        " · " +
                        cap +
                        " мест · " +
                        money(cost) +
                        " + от " +
                        money(0.8 * rent) +
                        "/д.",
                      "rent" + (i + 1),
                    ),
                  ),
                )
                .join(""),
          ) +
          card(
            "Перемещение",
            choice(
              "item",
              "Товар",
              b.items.map((x) => prod(x.id).name),
            ) +
              choice(
                "from",
                "Откуда",
                stores.map((s) => s.name),
              ) +
              choice(
                "to",
                "Куда",
                stores.map((s) => s.name),
                1,
              ) +
              field("units", "Штук", 1, 1) +
              doBtn("Перевезти · 5 ₽/шт.", "move") +
              b.items
                .map((x) =>
                  line(
                    prod(x.id).name,
                    stores
                      .map((s, i) => "№" + (i + 1) + " · " + (x.bins[i] || 0))
                      .join(", "),
                  ),
                )
                .join(""),
          )
        );
      if (tab === "staff")
        return (
          note(
            "Управляющий заказывает по 8 штук выставленного товара, когда остаётся две или меньше. Он учитывает оплаченные поставки и свободные места. Опт приходит через два дня.",
          ) + teamDesk(b)
        );
      const f = forecast(b);
      return (
        commandGroup(
          b,
          (c) =>
            c.id.startsWith("set-delivery") ||
            ["photo", "brand"].includes(c.id),
        ) +
        card(
          "Каналы и бронирование",
          note(
            "Задай веса для каждого товара. При 2 / 1 / 0 первая площадка получает около двух третей доступных единиц. Ноль отключает отгрузку. Бюджет списывается ежедневно.",
          ) +
            channels
              .map(
                (v, i) =>
                  "<h3>" +
                  v.name +
                  "</h3>" +
                  note(
                    policies[i][4] +
                      " · комиссия " +
                      pct(v.fee) +
                      " · возвраты от " +
                      pct(policies[i][0]) +
                      " · доставка " +
                      money(deliveryCost(o, v, 1)),
                  ) +
                  btn(
                    b.channels.includes(v.id) ? "Отключить" : "Подключить",
                    "shopchannel:" + v.id,
                    "secondary",
                  ) +
                  field("weight" + i, "Вес запаса", o.reserve[i]) +
                  field("budget" + i, "Реклама в день, ₽", o.budgets[i]),
              )
              .join("") +
            doBtn("Распределить ресурсы", "allocate"),
        ) +
        metricCard(f)
      );
    },
  );
}
Object.assign(industries.seller, {
  day: sellDay,
  desk: sellerDesk,
  report: sellerReport,
  assets: (o) => sumBy(o.inbound || [], (x) => x.qty * x.price),
  finalize(b, f) {
    if (!f.sales) return;
    f.direct = sumBy(f.sales, (x) => x[7] + x[8] + x[9]);
    distribute(
      f.sales,
      12,
      f.profit -
        f.revenue +
        f.inventory +
        f.cost +
        f.sales.reduce((a, x) => a + x[11], 0),
    );
    for (const x of f.sales) x[12] += x[6] - x[7] - x[8] - x[9] - x[10] - x[11];
  },
  command(b, id, v) {
    const o = b.op,
      stores = depots(b);
    if (id === "research" && PRODUCTS[v.research]) {
      ui(b).research = v.research;
      return "Оценка по справочнику";
    }
    if (id === "allocate") {
      const weights = channels.map((_, i) => v["weight" + i]),
        budgets = channels.map((_, i) => v["budget" + i]);
      if (![...weights, ...budgets].every((n) => validInt(n, 0, 100000)))
        return false;
      o.reserve = weights;
      o.budgets = budgets;
      return "Резервы и реклама обновлены";
    }
    if (id === "dest" && stores[v.dest]) {
      o.destination = v.dest;
      return "Новые поставки → " + stores[v.dest].name;
    }
    if (/^rent[12345]$/.test(id) && storeZones[v.zone]) {
      const [name, cap, cost, rent] = spaces[Number(id.at(-1))];
      if (!transact(b, cost, name, "asset")) return false;
      stores.push({
        name: name + " · " + storeZones[v.zone] + " №" + (stores.length + 1),
        cap,
        rent: Math.round(rent * [1, 1.2, 0.8][v.zone]),
      });
      o.warehouse++;
      return "Добавлено " + cap + " мест";
    }
    if (id === "move") {
      const x = b.items[v.item];
      if (
        !x ||
        !stores[v.from] ||
        !stores[v.to] ||
        v.from === v.to ||
        !validInt(v.units, 1) ||
        !(x.bins[v.from] >= v.units) ||
        occupied(b, v.to) + v.units > stores[v.to].cap ||
        !transact(b, 5 * v.units, "Перемещение")
      )
        return false;
      x.bins[v.from] -= v.units;
      x.bins[v.to] = (x.bins[v.to] || 0) + v.units;
      return "Перевезено " + v.units + " шт.";
    }
  },
});
