"use strict";
function deliveryCost(o, v, n) {
  return Math.round(
    n * v.ship * (o.delivery ? 0.77 : 1) * (o.services.logistics ? 0.65 : 1),
  );
}
function vendorPrice(b, p) {
  const o = b.op;
  return o
    ? Math.round(
        supplyPrice(p, SUPPLIERS[o.source]) *
          (1 - o.discount * 0.03) *
          (1 + o.brand * 0.1),
      )
    : supplyPrice(p, SUPPLIERS[0]);
}
function sellerCapacity(b) {
  return 50 + 150 * b.op.warehouse;
}
industries.seller = {
  hint: "Закупи товар, включи канал и размести карточку. FBO ускоряет выдачу, FBS экономит на хранении. Не забывай про возвраты.",
  fixed: 75,
  roles: [
    ["Контент", 75],
    ["Сборщики", 100],
  ],
  initial: { discount: 0, brand: 0, warehouse: 0, content: 0, reviews: 40 },
  options: [
    ["source", "Закупки", ["Стандарт", "Опт · выше риск брака", "Премиум"]],
    [
      "delivery",
      "Схема отгрузки",
      ["FBS · свой склад", "FBO · склад площадки"],
    ],
  ],
  actions(b, o, add) {
    add(
      "deal",
      "Переговоры · скидка " + o.discount * 3 + "%",
      1000,
      o.discount < 3 && b.age >= o.discount * 5,
      () => o.discount++,
    );
    add("photo", "Переснять карточки", 700, o.content < 4, () => o.content++);
    add(
      "brand",
      "Собственная марка",
      6500,
      !o.brand && o.wins >= 3,
      () => (o.brand = 1),
    );
    add(
      "warehouse",
      "Склад +150 ед.",
      9000,
      o.warehouse < 2 * b.level,
      () => o.warehouse++,
      "asset",
    );
  },
  extra(b) {
    return (
      '<div id="products-section"></div>' +
      section("Ассортимент · " + autoUsed(b) + " / " + sellerCapacity(b)) +
      '<div class="panel"><label>Реклама, ₽ в сутки<input type="number" id="shopads" value="' +
      b.ads +
      '"></label>' +
      btn("Сохранить бюджет", "shopads") +
      "</div>" +
      shopDetail(b)
    );
  },
  day({ b, o, f, staff, demand, roll, l }) {
    let restock = 0;
    if (o.manager)
      for (const item of b.items) {
        if (
          item.qty > 2 ||
          !item.listed.length ||
          autoUsed(b) + 8 > sellerCapacity(b)
        )
          continue;
        const cost = 8 * vendorPrice(b, prod(item.id));
        if (b.account - restock < cost + f.fixed) continue;
        restock += cost;
        item.value += cost;
        item.quality =
          ((item.quality || 1) * item.qty + SUPPLIERS[o.source].quality * 8) /
          (item.qty + 8);
        item.qty += 8;
      }
    f.principal = -restock;
    const fbo = o.delivery,
      storage = autoUsed(b) * (fbo ? 4 : 1) + o.warehouse * 180;
    const ads = adPlan(b, f.fixed + storage + restock, 100000).ads;
    const reach =
      (0.7 + o.content * 0.16 + o.brand * 0.3 + Math.log1p(ads / 350) * 0.25) *
      (0.7 + 0.3 * staff(0)) *
      (0.75 + o.reviews / 150);
    let capacity = Math.floor((fbo ? 12 : 5) * staff(1) * l),
      returns = 0,
      defects = 0,
      fee = 0,
      ship = 0,
      lost = 0,
      views = 0;
    for (const x of b.items) {
      const p = prod(x.id);
      for (const id of x.listed.filter((id) => b.channels.includes(id))) {
        const v = platform(id),
          price = x.prices[id] || p.price,
          impressions = Math.round(
            16 * p.demand * v.demand * reach * demand * (1 + 0.25 * fbo),
          );
        views += impressions;
        const wanted = Math.round(
          impressions *
            0.04 *
            marketWillingness(price, p.price * (1 + 0.2 * o.brand)),
        );
        let orders = Math.min(capacity, x.qty, wanted);
        lost += wanted - orders;
        const ret = Math.min(
          orders,
          Math.floor(
            orders * (0.06 + (1 - (x.quality || 0.96)) * 0.42) +
              roll(40 + views),
          ),
        );
        const bad = Math.floor(
          ret * (1 - (x.quality || 0.96) * 0.75) + roll(22 + views),
        );
        const sold = orders - ret,
          unit = x.qty ? Math.round((x.value * (sold + bad)) / x.qty) : 0;
        x.qty -= sold + bad;
        x.value -= unit;
        capacity -= orders;
        f.inventory += unit;
        returns += ret;
        defects += bad;
        f.volume += sold;
        f.revenue += price * sold;
        fee += Math.round(price * sold * v.fee);
        ship += deliveryCost(o, v, orders + ret);
      }
    }
    b.stockValue = sumBy(b.items, (x) => x.value);
    o.reviews = clamp(
      o.reviews + Math.sign(f.volume) - defects * 4 - (lost > 2 ? 2 : 0),
      0,
      100,
    );
    f.cost = fee + ship + ads;
    f.fixed += storage;
    if (defects) f.incident = "Брак списан со склада";
    f.metrics = {
      Автозакупка: money(restock),
      Показы: views,
      Конверсия: pct(f.volume / (views || 1)),
      Продано: f.volume,
      "Возвраты / брак": returns + " / " + defects,
      "Упущено заказов": lost,
      Отзывы: o.reviews + "/100",
      Комиссия: money(fee),
      Доставка: money(ship),
      Хранение: money(storage),
      Реклама: money(ads),
      "Вклад на продажу": f.volume
        ? signed((f.revenue - f.inventory - f.cost) / f.volume)
        : "—",
    };
  },
};
industries.pickup = {
  hint: "Выбери район и сеть до ремонта. Выручка зависит от выкупленных посылок, тарифа и очередей. Каждая точка требует смену.",
  fixed: 120,
  roles: [["Операторы смен", 1450]],
  initial: { points: 0, rating: 70 },
  options: [
    [
      "zone",
      "Плотность района",
      ["Спальный · 65", "ЖК · 110", "Центр · 155"],
      (o) => o.points > 0,
    ],
    ["network", "Договор", ["VENDO", "VELORA", "NEXMART"], (o) => o.points > 0],
    ["hours", "График", ["10 часов", "14 часов", "24 часа"]],
  ],
  actions(b, o, add) {
    add(
      "open",
      "Ремонт и запуск точки",
      12000 * (1 + o.zone),
      o.points < b.level,
      () => o.points++,
      "asset",
    );
  },
  day({ o, f, staff, roll, demand }) {
    const z = PICKUP_ZONES[o.zone],
      net = PICKUP_NETWORKS[o.network],
      sites = o.points;
    const flow = Math.round(
      sites *
        z.traffic *
        net.traffic *
        demand *
        (0.65 + o.rating / 200) *
        (1 + o.hours * 0.15),
    );
    const served = Math.min(
      flow,
      z.capacity * sites,
      Math.floor(75 * staff(0)),
    );
    const returns = Math.round(served * (0.09 + 0.05 * o.network)),
      lost = served && roll(9) < 0.04 ? 1 : 0;
    const penalty = Math.max(0, flow - served) * 7 + lost * z.ticket;
    const kept = served - returns - lost;
    f.revenue =
      kept * Math.min(net.cap, z.ticket * net.rate) + returns * net.returnPay;
    f.volume = kept;
    f.cost = served * 4 + penalty;
    f.fixed += sites * (monthToDay(z.rent * 0.42) + o.hours * 500);
    o.rating = clamp(
      o.rating + (lost ? -8 : served < flow * 0.65 ? -3 : served ? 1 : 0),
      0,
      100,
    );
    if (lost) f.incident = "Утрата или повреждение посылки";
    f.metrics = {
      Точки: sites,
      "Посетители / обработано": flow + " / " + served,
      Выкуплено: kept,
      Оборот: money(kept * z.ticket),
      Возвраты: returns,
      "Потери и штрафы": money(penalty),
      Рейтинг: o.rating + "/100",
    };
  },
};
industries.detail = {
  hint: "Планируй запись в боксы. Мойка быстрая, полировка и керамика требуют больше времени и расходников.",
  fixed: 1400,
  roles: [
    ["Мастера", 2400],
    ["Приёмщики", 900],
  ],
  initial: { bays: 1, kits: 0, bookings: 0, regulars: 0 },
  options: [
    ["job", "Услуга", ["Уход", "Полировка", "Керамика"]],
    ["rate", "Прайс", ["Стандарт", "Скидка 20%", "Премиум +35%"]],
  ],
  actions(b, o, add) {
    add(
      "kits",
      "Автохимия · 30 порций",
      9000,
      o.kits <= 270,
      () => (o.kits += 30),
      "stock",
    );
    add(
      "slot",
      "Открыть запись на смену",
      400,
      !o.bookings,
      () => (o.bookings = 1),
    );
    add(
      "bay",
      "Оборудовать бокс",
      110000,
      o.bays < 2 * b.level,
      () => o.bays++,
      "asset",
    );
  },
  assets: (o) => o.kits * 300,
  day({ o, f, demand, staff }) {
    const p = [1900, 5200, 12500][o.job],
      factor = [1, 0.8, 1.35][o.rate],
      kits = [1, 3, 6][o.job];
    if (o.manager) {
      o.bookings = 1;
      f.fixed += 400;
    }
    const leads = o.bookings
      ? Math.round(
          ([10, 4, 2][o.job] * demand + o.regulars * 0.015) *
            marketWillingness(p * factor, p),
        )
      : 0;
    const jobs = Math.min(
      leads,
      Math.floor(o.kits / kits),
      Math.floor(Math.min(staff(0), staff(1) * 2, o.bays) * [8, 3, 2][o.job]),
    );
    o.bookings = 0;
    o.kits -= jobs * kits;
    o.regulars = clamp(o.regulars + jobs - (leads > jobs ? 2 : 1), 0, 120);
    f.inventory = jobs * kits * 300;
    f.volume = jobs;
    f.revenue = jobs * p * factor;
    f.cost = jobs * 220;
    f.metrics = {
      Заявки: leads,
      Обслужено: jobs,
      Боксы: o.bays,
      "Остаток химии": o.kits,
      "Постоянные клиенты": o.regulars,
    };
  },
};
const equipmentTypes = [
  ["Свет и звук", 48000, 3800],
  ["Строительная техника", 160000, 9300],
  ["Промышленные станки", 420000, 19300],
];
industries.eventrent = {
  hint: "Выбери специализацию до закупки. Договор оплачивается при выдаче. Забронируй доставку и учитывай возврат и ремонт.",
  fixed: 360,
  roles: [["Техники", 700]],
  initial: { leased: 0, dispatch: 0 },
  options: [
    [
      "kind",
      "Специализация",
      equipmentTypes.map((x) => x[0]),
      (o, b) => b.rental.qty > 0,
    ],
    ["term", "Договор", ["Сутки", "4 дня", "10 дней"]],
    ["price", "Тариф", ["Базовый", "−20%", "+30%"]],
    ["insured", "Страхование", ["Свой риск", "Полис"]],
  ],
  lock: (o, b) =>
    b.rental.contracts.length || o.leased ? "Закрой аренду и верни лизинг" : "",
  actions(b, o, add) {
    const r = b.rental,
      unit = equipmentTypes[o.kind][1],
      busy = sumBy(r.contracts, (x) => x.qty);
    const free = r.qty - busy;
    const share = Math.floor(b.stockValue / Math.max(1, r.qty - o.leased));
    add(
      "buy",
      "Купить",
      unit,
      r.qty < Math.min(40, 8 * b.level),
      () => {
        r.qty++;
        b.stockValue += unit;
      },
      "stock",
    );
    add(
      "lease",
      "Взять в лизинг · " + money(unit * 0.024) + "/д.",
      unit * 0.05,
      r.qty < Math.min(40, 8 * b.level),
      () => {
        r.qty++;
        o.leased++;
      },
    );
    add("return", "Вернуть лизинг", 0, o.leased && free, () => {
      r.qty--;
      o.leased--;
    });
    add(
      "used",
      "Продать б/у · " + money(share * 0.65),
      0,
      r.qty > o.leased && free,
      () => {
        r.qty--;
        b.stockValue -= share;
        businessChange(b, Math.round(share * 0.65), "Продажа оборудования");
        o.spent += share - Math.round(share * 0.65);
      },
    );
    add(
      "dispatch",
      "Принимать заказы сегодня",
      0,
      !o.dispatch,
      () => (o.dispatch = 1),
    );
  },
  day({ b, o, f, l, d, staff, demand, roll }) {
    const r = b.rental,
      [, unit, rate] = equipmentTypes[o.kind];
    const returned = r.contracts.filter((c) => c.until <= d);
    r.contracts = r.contracts.filter((c) => c.until > d);
    const busy = sumBy(r.contracts, (x) => x.qty),
      days = [1, 4, 10][o.term],
      price = rate * [1, 0.8, 1.3][o.price];
    const clients = Math.round(
      ((o.dispatch || o.manager ? 3 : 0) *
        demand *
        (o.kind === 0 && weekday(d) >= 5 ? 1.5 : 1) *
        marketWillingness(price, rate)) /
        Math.sqrt(days),
    );
    const n = Math.min(r.qty - busy, clients, Math.floor(staff(0) * 3));
    if (n)
      r.contracts.push({ qty: n, until: d + days, protected: !!o.insured });
    o.dispatch = 0;
    const damage = sumBy(returned, (x) =>
      !x.protected && roll(9) < 0.09 ? Math.round(unit * 0.25) * x.qty : 0,
    );
    if (damage) f.incident = "Повреждение при возврате";
    f.revenue = n * days * price * (days === 10 ? 0.72 : 1);
    f.volume = n;
    f.cost =
      damage +
      (n + sumBy(returned, (x) => x.qty)) * rate * 0.18 +
      n * days * rate * 0.07 * o.insured;
    f.fixed += o.leased * unit * 0.024 + r.qty * unit * 0.002;
    f.inventory = Math.min(
      b.stockValue,
      Math.ceil(((r.qty - o.leased) * unit) / 240),
    );
    b.stockValue -= f.inventory;
    f.metrics = {
      "Парк / лизинг": r.qty + " / " + o.leased,
      Загрузка: pct((busy + n) / (r.qty || 1)),
      Выдачи: n,
      "Ставка за сутки": money(price),
      Ремонт: money(damage),
      "Возврат по дням":
        r.contracts.map((c) => c.until + " · " + c.qty + " шт.").join(", ") ||
        "—",
    };
  },
};
