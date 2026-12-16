"use strict";
const dropSize = [30, 100, 300];
const textiles = ["Футболки", "Худи", "Куртки"];
function sewingCost(o) {
  return Math.round(
    [850, 1600, 2900][o.design] *
      (1 + o.material * 0.32) *
      (1 - o.deal * 0.06) *
      (o.studio ? 0.7 : 1),
  );
}
industries.fashion = {
  hint: "Выбери позиционирование и материал. Сделай образец, собери предзаказы и оплати тираж. Деньги поступят при отгрузке. Для смены дизайна распродай остатки.",
  roles: [
    ["Дизайнеры", 2100],
    ["Продажи", 1250],
  ],
  fixed: 900,
  initial: {
    sample: 0,
    deal: 0,
    batch: 0,
    waiting: 0,
    hype: 0,
    audience: 220,
    loyal: 0,
    qty: 0,
    value: 0,
    store: 0,
    studio: 0,
    drops: 0,
    pre: 0,
    live: 0,
  },
  options: [
    [
      "style",
      "Позиционирование",
      ["Лимитированный дроп", "Масс-маркет"],
      (o) => o.sample || o.qty,
    ],
    ["design", "Концепция", textiles, (o) => o.sample || o.qty],
    [
      "material",
      "Ткань",
      ["Базовая", "Плотная", "Премиум"],
      (o) => o.sample || o.qty,
    ],
    [
      "size",
      "Тираж",
      ["30 шт.", "100 шт.", "300 шт."],
      (o) => o.batch || o.qty,
    ],
    ["sale", "Продажа", ["Релиз", "Скидка 20%", "Архив −50%"]],
  ],
  assets: (o) => o.value,
  lock: (o) => (o.batch || o.pre ? "Заверши производство и предзаказы" : ""),
  actions(b, o, add) {
    add(
      "sample",
      "Лекала и прототип",
      6000 * (o.design + 1),
      !o.sample && !o.qty && o.team[0],
      () => (o.sample = 1),
    );
    add(
      "terms",
      "Согласовать скидку 6%",
      3000,
      o.deal < 2 && o.drops >= o.deal,
      () => o.deal++,
    );
    add(
      "lookbook",
      "Лукбук",
      7500,
      o.sample && o.hype < 80,
      () => (o.hype += 25),
    );
    add(
      "influencer",
      "Коллаборация с блогером",
      18000,
      o.sample && o.hype < 70,
      () => {
        o.hype += 35;
        o.audience += 100;
      },
    );
    add(
      "pre",
      "Собрать предзаказы",
      1000,
      o.sample && !o.pre && !o.live && !o.batch,
      () => (o.pre = Math.ceil(o.audience * (0.01 + o.hype / 1000))),
    );
    const n = dropSize[o.size];
    add(
      "batch",
      "Пошив · " + n + " шт.",
      n * sewingCost(o),
      o.sample && !o.batch && !o.qty,
      () => {
        o.batch = n;
        o.waiting = 2 + o.size;
        o.value = n * sewingCost(o);
      },
      "stock",
    );
    add("drop", "Выпустить коллекцию", 2000, o.qty && !o.live, () => {
      o.live = 1;
      o.drops++;
    });
    add(
      "shop",
      ["Открыть поп-ап", "Флагман", "Дистрибуция за рубежом"][o.store] ||
        "Международные продажи",
      [40000, 280000, 450000, 0][o.store],
      o.store < 3 && b.level > o.store,
      () => o.store++,
      "asset",
    );
    add(
      "studio",
      "Свой швейный цех",
      600000,
      b.level >= 2 && !o.studio,
      () => (o.studio = 1),
      "asset",
    );
  },
  day({ o, f, demand, staff, roll }) {
    if (o.batch && !--o.waiting) {
      o.qty = o.batch;
      o.batch = 0;
    }
    if (o.manager && o.qty && !o.live) {
      o.live = 1;
      o.drops++;
      f.fixed += 2000;
    }
    const quality = o.material + Math.min(2, staff(0));
    const price = Math.round(
      [2800, 5100, 8900][o.design] *
        (o.style ? 0.8 : 1.3) *
        [1, 0.8, 0.5][o.sale],
    );
    const fan =
      (o.audience / 85 + o.loyal / 20 + o.hype / 6) * (1 + 0.35 * o.store);
    const interest = Math.round(
      fan *
        (0.55 + quality * 0.25) *
        demand *
        (o.style ? 1.65 : o.size === 2 ? 0.55 : 1) *
        (1 + o.sale * 0.8),
    );
    const orders = o.live
      ? Math.min(o.qty, Math.floor(staff(1) * 20), o.pre + interest)
      : 0;
    const ret = Math.min(
      orders,
      Math.floor(orders * Math.max(0.025, 0.21 - quality * 0.05) + roll(4)),
    );
    const sold = orders - ret;
    f.inventory = o.qty ? Math.round((o.value * sold) / o.qty) : 0;
    o.qty -= sold;
    o.value -= f.inventory;
    o.pre = Math.max(0, o.pre - orders);
    o.hype = Math.max(0, o.hype - 3);
    o.audience = Math.min(
      20000,
      o.audience + Math.ceil(sold * (quality * 0.7 + o.hype / 50)),
    );
    o.loyal = clamp(o.loyal + Math.floor(sold * quality * 0.18) - ret, 0, 3000);
    f.volume = sold;
    f.revenue = price * sold;
    f.cost = orders * 250 + ret * 160;
    f.fixed += o.store * 2800 + o.studio * 5500;
    const soldout = o.live && !o.qty;
    if (soldout) {
      o.live = o.pre = o.sample = 0;
      o.hype += o.style ? 0 : 12;
    }
    f.metrics = {
      Статус: soldout
        ? "Sold out"
        : o.live
          ? "В продаже"
          : o.batch
            ? "Пошив · " + o.waiting + " дн."
            : o.qty
              ? "Готово к релизу"
              : o.sample
                ? "Образец готов"
                : "Нужен прототип",
      Цена: money(price),
      "Аудитория / лояльные": o.audience + " / " + o.loyal,
      Ажиотаж: o.hype,
      Предзаказы: o.pre,
      "Продано / возвраты": sold + " / " + ret,
      Остаток: o.qty,
    };
  },
};
industries.factory = {
  hint: "Купи ткань, утверди лекала и выбери контракт. Партия проходит четыре этапа. Срыв срока снижает оплату.",
  roles: [
    ["Раскрой", 3500],
    ["Швеи", 6000],
    ["Контроль и упаковка", 3400],
  ],
  fixed: 14500,
  initial: {
    fabric: 0,
    pattern: 0,
    lines: 1,
    order: 0,
    stage: 0,
    remaining: 0,
    due: 0,
    rejects: 0,
    wip: 0,
  },
  options: [
    ["qc", "Контроль", ["Выборочный", "Сплошной"]],
    ["shift", "Режим", ["Одна смена", "Сверхурочные"]],
  ],
  assets: (o) => o.fabric * 550 + o.wip,
  lock: (o) => (o.order || o.queued ? "Заказ в работе" : ""),
  actions(b, o, add) {
    add(
      "fabric",
      "Ткань · 500 м",
      275000,
      o.fabric < 15000,
      () => (o.fabric += 500),
      "stock",
    );
    add(
      "pattern",
      "Разработать лекала",
      25000,
      !o.pattern,
      () => (o.pattern = 1),
    );
    for (const n of [250, 1500, 5000])
      add(
        "order" + n,
        "Заказ · " +
          n +
          " шт. / " +
          (n === 250 ? 6 : n === 1500 ? 19 : 26) +
          " дн. · " +
          money(n === 250 ? 2040 : 1690) +
          "/шт.",
        0,
        o.pattern && !o.order && o.fabric >= n,
        () => {
          o.order = o.remaining = n;
          o.due = state.day + (n === 250 ? 6 : n === 1500 ? 19 : 26);
          o.stage = o.rejects = 0;
          o.fabric -= n;
          o.wip = n * 550;
        },
      );
    add(
      "queue",
      "Следующий заказ · 250 шт. через 10 дней",
      0,
      o.order && !o.queued && o.fabric >= 250,
      () => {
        o.queued = state.day + 10;
        o.fabric -= 250;
        o.wip += 137500;
      },
      "stock",
    );
    add(
      "line",
      "Новая линия",
      1200000,
      o.lines < 2 * b.level,
      () => o.lines++,
      "asset",
    );
  },
  day({ o, f, d, l, staff, b, roll }) {
    const speed = o.shift ? 1.55 : 1;
    const limits = [
      550 * staff(0),
      280 * staff(1),
      420 * staff(2),
      650 * staff(2),
    ].map((n) =>
      Math.floor(
        Math.min(n, 330 * o.lines) * speed * (o.services.eventrent ? 1.4 : 1),
      ),
    );
    const stages = ["Раскрой", "Пошив", "Отделка", "Упаковка"];
    f.fixed += o.lines * 4500;
    f.fixed += o.shift * 12500;
    if (o.manager && !o.order && o.pattern && o.fabric >= 250) {
      o.order = o.remaining = 250;
      o.due = d + 6;
      o.stage = o.rejects = 0;
      o.fabric -= 250;
      o.wip = 137500;
    }
    if (o.order) {
      const units = Math.min(o.remaining, limits[o.stage]);
      o.remaining -= units;
      f.cost = units * (o.services.oil ? 35 : 65) + o.qc * units * 20;
      if (o.stage === 2)
        o.rejects += Math.floor(
          units *
            (0.085 - 0.05 * o.qc + 0.045 * o.shift + 0.001 * b.op.wear) *
            (0.5 + roll(3)),
        );
      if (!o.remaining) {
        if (++o.stage === 4) {
          f.volume = o.order - o.rejects;
          f.revenue =
            f.volume * (o.order === 250 ? 2040 : 1690) * (d > o.due ? 0.5 : 1);
          if (d > o.due) f.incident = "Просрочка · оплата снижена вдвое";
          f.inventory = o.order * 550;
          o.wip -= f.inventory;
          (o.shipped ??= []).unshift({
            day: d,
            amount: o.order,
            rejects: o.rejects,
            revenue: f.revenue,
            due: o.due,
          });
          o.shipped.length = Math.min(30, o.shipped.length);
          o.order = o.stage = 0;
          if (o.queued) {
            o.order = o.remaining = 250;
            o.due = o.queued;
            o.queued = o.rejects = 0;
          }
        } else o.remaining = o.order;
      }
    }
    f.metrics = {
      "Мощность по стадиям, шт.": limits.join(" / "),
      "В очереди до дня": o.queued || "—",
      "Свободная ткань": o.fabric + " м",
      Этап: o.order ? stages[o.stage] : "Нет заказа",
      "Осталось на этапе": o.remaining,
      Дедлайн: o.order ? o.due : "—",
      "Узкое место": stages[limits.indexOf(Math.min(...limits))],
      Брак: o.rejects,
      Сдано: f.volume,
      Линии: o.lines,
    };
  },
};
industries.lounge = {
  hint: "Выбери площадку и интерьер до ремонта. Закупи смеси, напитки и продукты. Для работы нужен контроль возраста. Число гостей ограничено сменой, столами и оборудованием.",
  roles: [
    ["Кальянные мастера", 2300],
    ["Бармены", 1700],
    ["Официанты", 1400],
    ["Администраторы", 1800],
  ],
  fixed: 1600,
  initial: {
    venues: 0,
    pipes: 5,
    premium: 0,
    tobacco: 0,
    food: 0,
    bar: 0,
    regular: 0,
    booked: 0,
    party: 0,
  },
  options: [
    [
      "zone",
      "Площадка",
      ["Спальный район · 8 столов", "Центр · 14 столов"],
      (o) => o.venues,
    ],
    ["interior", "Интерьер", ["Лофт", "Премиум"], (o) => o.venues],
    ["menu", "Меню", ["Чай и выпечка", "Коктейли и кухня"]],
    ["supplier", "Поставщик", ["Базовый", "Премиум"]],
    ["hours", "Смена", ["6 ч", "10 ч"]],
    ["checks", "Вход", ["Закрыт", "Проверка 18+"]],
  ],
  actions(b, o, add) {
    add(
      "venue",
      "Ремонт и запуск",
      65000 * (1 + o.zone + o.interior),
      !o.venues,
      () => o.venues++,
      "asset",
    );
    add(
      "pipes",
      "5 комплектов",
      35000,
      o.pipes < 30 * b.level,
      () => (o.pipes += 5),
      "asset",
    );
    for (const [id, label, unit] of [
      ["tobacco", "Смеси", 280],
      ["food", "Кухня", 205],
      ["bar", "Бар", 155],
    ])
      add(
        id,
        label + " · 60 порций",
        unit * 60 * (1 + o.supplier * 0.3),
        o[id] < 1500,
        () => {
          o[id] += 60;
          o.premium += unit * 60 * o.supplier * 0.3;
        },
        "stock",
      );
    add(
      "tables",
      "Бронь 4 столов",
      600,
      !o.booked && o.venues,
      () => (o.booked = 4),
    );
    add(
      "party",
      "Тематический вечер",
      9000,
      !o.party && o.venues,
      () => (o.party = 1),
    );
  },
  assets: (o) => o.tobacco * 280 + o.food * 205 + o.bar * 155 + o.premium,
  day({ o, f, d, demand, staff, roll }) {
    if (o.manager && !o.booked && o.venues) {
      o.booked = 4;
      f.cost += 600;
    }
    const hours = o.hours ? 10 : 6,
      duration = 2 + o.menu * 0.5,
      capacity = Math.floor(
        (Math.min((8 + 6 * o.zone) * o.venues, o.pipes) * hours) / duration,
      );
    const guests = Math.round(
      (13 + o.zone * 7) *
        o.venues *
        demand *
        (weekday(d) >= 5 ? 1.65 : 1) *
        (1 + 0.4 * o.party + 0.16 * o.interior + 0.1 * o.hours) +
        o.booked +
        o.regular / 15,
    );
    const served = o.checks
      ? Math.min(
          capacity,
          guests,
          Math.floor(
            Math.min(
              staff(0) * 21,
              staff(1) * 24,
              staff(2) * 18,
              staff(3) * 35,
            ) *
              (1 + 0.5 * o.hours),
          ),
          o.tobacco,
          o.food,
          o.bar,
        )
      : 0;
    const waste = Math.ceil((o.food - served) * 0.08);
    const value = industries.lounge.assets(o) - o.premium;
    const quality = value ? o.premium / (value * 0.3) : 0;
    const premium = value
      ? Math.round(((served * 640 + waste * 205) * o.premium) / value)
      : 0;
    o.premium -= premium;
    o.food -= served + waste;
    o.bar -= served;
    o.tobacco -= served;
    const ticket = 2050 + 650 * o.menu + 900 * o.interior;
    f.revenue = ticket * served;
    f.inventory = served * 640 + waste * 205 + premium;
    f.volume = served;
    f.cost += served * 155 * o.menu;
    f.fixed +=
      o.venues * (4200 + o.zone * 4200 + o.interior * 1500) +
      o.pipes * 70 +
      o.hours * 3500 +
      o.checks * 500;
    if (!o.checks && o.venues)
      f.incident = "Зал закрыт до включения возрастного контроля";
    o.regular = clamp(
      o.regular +
        Math.floor(served * (0.13 + quality * 0.1)) -
        (served < guests * 0.6 ? 3 : 0),
      0,
      250,
    );
    o.party = o.booked = 0;
    f.metrics = {
      "Залы / комплекты": o.venues + " / " + o.pipes,
      "Спрос / визиты": guests + " / " + served,
      "Загрузка столов": pct(served / (capacity || 1)),
      "Оборотов на стол": (
        served / Math.max(1, (8 + 6 * o.zone) * o.venues)
      ).toFixed(1),
      "Обслужено от спроса": guests ? pct(served / guests) : "—",
      Отказано: guests - served,
      Визит: duration + " ч",
      Чек: money(ticket),
      "Постоянные гости": o.regular,
      "Смеси / еда / бар": [o.tobacco, o.food, o.bar].join(" / "),
      "Списано порций": waste,
    };
  },
};
industries.club = {
  hint: "После ремонта собери программу. Гонорар и продвижение оплачиваются при бронировании. Продажи билетов и расходы вечера фиксируются при смене дня.",
  roles: [
    ["Охрана", 5000],
    ["Бар", 4000],
    ["Промоутеры", 4500],
  ],
  fixed: 8000,
  initial: {
    sites: 0,
    sound: 0,
    booked: 0,
    budget: 0,
    nights: 0,
    production: 0,
  },
  options: [
    [
      "admission",
      "Билеты",
      ["Стандарт", "Ранние −25%", "Премиум +40%"],
      (o) => o.booked,
    ],
    [
      "when",
      "Дата",
      ["Сегодня", "Через 2 дня", "Через неделю"],
      (o) => o.booked,
    ],
    ["venue", "Клуб", ["Лофт · 180", "Центр · 350"], (o) => o.sites],
    ["theme", "Программа", ["Диджей", "Рейв", "Концерт"], (o) => o.booked],
    ["ad", "Продвижение", ["Афиша", "Кампания"], (o) => o.booked],
    ["vip", "Резерв VIP", ["Без столов", "10 столов"], (o) => o.booked],
  ],
  actions(b, o, add) {
    add(
      "build",
      "Ремонт площадки",
      380000 * (1 + o.venue),
      !o.sites,
      () => o.sites++,
      "asset",
    );
    add("sound", "Свет и звук", 220000, o.sound < 3, () => o.sound++, "asset");
    const budget = nightCost(o);
    add("book", "Забронировать артиста", budget, o.sites && !o.booked, () => {
      o.budget = budget;
      o.showDay = state.day + [0, 2, 7][o.when];
      o.booked = 1;
    });
    add(
      "produce",
      "Событийное бюро",
      450000,
      o.nights >= 5 && !o.production,
      () => (o.production = 1),
      "asset",
    );
  },
  lock: (o) => (o.booked ? "Дождись мероприятия" : ""),
  day({ o, f, d, demand, staff, roll, b }) {
    if (
      o.manager &&
      !o.booked &&
      o.sites &&
      weekday(d) >= 4 &&
      b.account >= nightCost(o)
    ) {
      o.booked = 1;
      o.budget = nightCost(o);
      f.cost += o.budget;
    }
    const cap = Math.min(
      (180 + 170 * o.venue) * o.sites,
      Math.floor(staff(0) * 200),
    );
    const audience = Math.round(
      (105 + o.theme * 38 + o.venue * 55) *
        demand *
        (weekday(d) >= 5 ? 1.45 : 0.75) *
        (0.6 + 0.4 * staff(2)) *
        (1 + 0.5 * o.ad + 0.1 * o.sound + 0.25 * !!o.services.eventrent) *
        (roll(8) < 0.2 ? 0.5 : 1),
    );
    const due = o.booked && (!o.showDay || d >= o.showDay),
      factor = [1, 0.75, 1.4][o.admission];
    const forecastN = Math.min(
      cap,
      Math.round(audience * marketWillingness(factor, 1)),
    );
    const n = due ? forecastN : 0;
    const tickets = Math.round(n * (1500 + o.theme * 400) * factor),
      bar = Math.min(n, Math.floor(190 * staff(1))) * 820,
      vip = o.vip * Math.min(10, Math.floor(n / 22)) * 6500;
    f.volume = n;
    f.revenue = tickets + bar + vip;
    f.cost += bar * 0.36 + 210 * n;
    f.fixed += o.sites * (15000 + o.venue * 12000) + o.sound * 1200;
    if (due) {
      (o.shows ??= []).unshift({
        day: d,
        tickets,
        bar,
        vip,
        n,
        net: Math.round(f.revenue - o.budget - f.fixed - bar * 0.36 - 210 * n),
      });
      o.shows.length = Math.min(30, o.shows.length);
      o.nights++;
      if (f.revenue < o.budget + f.fixed + bar * 0.36 + 210 * n)
        f.incident = "Вечер не окупился";
    }
    f.metrics = {
      Событие: o.booked ? ["Диджей", "Рейв", "Концерт"][o.theme] : "Нет брони",
      "Бюджет программы": money(o.budget),
      "Порог посещаемости": Math.ceil(
        (f.fixed + (o.budget || nightCost(o))) /
          ((1500 + o.theme * 400) * factor + 820 * 0.64 - 210),
      ),
      "Ожидается при показе сегодня": forecastN,
      Дата: o.booked ? o.showDay || d : "—",
      "Результат события": due
        ? signed(f.revenue - o.budget - f.fixed - bar * 0.36 - 210 * n)
        : "—",
      "Спрос / вместимость": audience + " / " + cap,
      Вход: n,
      Билеты: money(tickets),
      Бар: money(bar),
      Столы: money(vip),
      Событий: o.nights,
    };
    if (due) o.booked = o.budget = o.showDay = 0;
  },
};
function nightCost(o) {
  return Math.round(
    ([65000, 145000, 285000][o.theme] * (o.services.label ? 0.45 : 1) +
      o.ad * 60000) *
      (o.production ? 0.8 : 1),
  );
}
const talents = [
  "Иней",
  "Кассада",
  "Вечерний рейс",
  "Полюс 4",
  "Мира Лад",
  "Фиолет",
];
industries.label = {
  hint: "Найди артиста, выбери формат и дату. Запись занимает время. Доля мастер-прав приносит роялти и после ухода исполнителя.",
  roles: [
    ["Продюсеры", 5500],
    ["Звукорежиссёры", 4200],
  ],
  fixed: 9000,
  initial: { artists: [], catalog: [], promo: 0, scout: 0 },
  options: [
    ["format", "Формат", ["Сингл", "EP", "Альбом"]],
    ["distributor", "Дистрибуция", ["Агрегатор 20%", "Прямой договор 10%"]],
    ["campaign", "Промо", ["Пресса", "Клип", "Коллаборация"]],
    ["delay", "Премьера", ["После записи", "Отложить на 5 дней"]],
  ],
  invalid: (o) =>
    o.artists.some(
      (a) =>
        !a ||
        !talents[a.id] ||
        !Number.isFinite(a.pop) ||
        !Number.isInteger(a.until),
    ) ||
    o.catalog.some(
      (x) =>
        !x ||
        !Number.isFinite(x.streams) ||
        x.streams < 0 ||
        (x.license && (!Number.isSafeInteger(x.fee) || x.fee < 0)),
    ),
  assets: (o) => sumBy(o.catalog, (x) => Math.round(x.streams * 0.2)),
  actions(b, o, add) {
    add(
      "scout",
      "Поиск артиста",
      12000,
      !o.scout && o.artists.length < talents.length,
      () => (o.scout = 1),
    );
    const i = (state.day + b.id) % talents.length;
    add(
      "sign",
      "Подписать · " + talents[i] + " на 40 дней",
      75000 + 25000 * i,
      o.scout &&
        !o.artists.some((a) => a.id === i) &&
        o.artists.length <= b.level,
      () => {
        o.artists.push({
          id: i,
          pop: 15 + 6 * i,
          potential: 95 - i * 5,
          until: state.day + 40,
          release: 0,
          net: -(75000 + 25000 * i),
        });
        o.scout = 0;
      },
    );
    add(
      "rights",
      "Приобрести мастер-права",
      450000,
      o.catalog.length < 30,
      () => o.catalog.push({ streams: 340000, artist: -1 }),
      "stock",
    );
    add(
      "license",
      "Лицензировать трек на 20 дней",
      5000,
      o.catalog.some((t) => !t.license),
      () => {
        const track = o.catalog.find((t) => !t.license);
        track.license = 20;
        track.fee = Math.round(track.streams * 0.003);
      },
    );
    for (const a of o.artists) {
      add(
        "coach" + a.id,
        "Репетиции · до +4 к популярности",
        30000,
        !a.release &&
          !a.tour &&
          a.pop < a.potential &&
          a.practice !== state.day &&
          o.team[0],
        () => {
          a.pop = Math.min(a.potential, a.pop + 4);
          a.net -= 30000;
          a.practice = state.day;
        },
        "expense",
        talents[a.id],
      );
      add(
        "extend" + a.id,
        "Продлить на 40 дней",
        160000,
        a.until - state.day <= 7,
        () => {
          a.until += 40;
          a.net -= 160000;
        },
        "expense",
        talents[a.id],
      );
      const cost =
        [115000, 250000, 480000][o.format] + [20000, 110000, 65000][o.campaign];
      const length = 2 + o.format * 2 + o.delay * 5;
      add(
        "record" + a.id,
        "Запись · день " + (state.day + length),
        cost,
        !a.release &&
          !a.tour &&
          a.until > state.day + length &&
          o.team.every(Boolean),
        () => {
          a.release = state.day + length;
          a.power = (1 + o.format * 0.65) * (1 + 0.3 * o.campaign);
          a.net -= cost;
        },
        "expense",
        talents[a.id],
      );
      add(
        "tour" + a.id,
        "Гастроли",
        80000,
        !a.tour && !a.release && a.pop >= 25,
        () => {
          a.tour = true;
          a.net -= 80000;
        },
        "expense",
        talents[a.id],
      );
    }
  },
  lock: (o) =>
    o.artists.some((a) => a.release || a.tour)
      ? "Выпусти релиз и заверши тур"
      : "",
  day({ o, f, d, demand, roll, staff }) {
    if (o.distributor) f.fixed += 5500;
    let licensing = 0;
    let shows = 0,
      streams = 0;
    for (const a of o.artists) {
      if (a.release && a.release <= d) {
        const chance = roll(80 + a.id),
          viral = chance < 0.06 ? 5 : chance > 0.8 ? 0.15 : 1;
        const units = Math.round(
          a.pop * 6400 * a.power * viral * Math.min(staff(0), staff(1), 2),
        );
        o.catalog.push({ streams: units, artist: a.id });
        f.releases = (f.releases || 0) + 1;
        a.release = 0;
        a.pop = clamp(
          a.pop + (viral < 1 ? -6 : viral > 1 ? 20 : 6),
          1,
          a.potential,
        );
      }
      if (a.tour) {
        const income = Math.round(3500 * a.pop * demand);
        shows += income;
        a.net += income;
        a.tour = false;
      }
      f.metrics[talents[a.id] + " · до дня " + a.until] =
        "★ " +
        a.pop +
        " / " +
        a.potential +
        " · " +
        signed(a.net) +
        (a.release ? " · релиз " + a.release : "");
    }
    for (const track of o.catalog) {
      if (track.license) {
        licensing += track.fee;
        track.license--;
      }
      const plays = Math.round(
        track.streams * demand * (track.license ? 0.9 : 1),
      );
      streams += plays;
      const cash = Math.round(plays * 0.085 * (0.8 + 0.1 * o.distributor));
      f.revenue += cash;
      const artist = o.artists.find((a) => a.id === track.artist);
      if (artist) artist.net += cash;
      track.streams = Math.floor(track.streams * 0.95);
    }
    o.catalog = o.catalog.filter((x) => x.streams > 0 || x.license);
    f.revenue += licensing;
    f.metrics["Лицензии"] = money(licensing);
    for (const a of o.artists.filter((a) => a.until <= d)) {
      (o.departed ??= []).unshift({ id: a.id, day: d, net: a.net });
      f.incident =
        "Истёк контракт · " + talents[a.id] + ". Записи остались в каталоге.";
    }
    o.artists = o.artists.filter((a) => a.until > d);
    f.volume = streams;
    f.revenue += shows;
    Object.assign(f.metrics, {
      Треки: o.catalog.length,
      Прослушивания: streams,
      Гастроли: money(shows),
      "Стоимость каталога": money(industries.label.assets(o)),
    });
  },
};
