"use strict";
industries.it = {
  hint: "Собирай MVP или выполняй проекты на заказ. Проекты отнимают время у продукта. Перед релизом устрани ошибки. Доля инвестора уменьшает цену выхода и доход собственника.",
  fixed: 6500,
  roles: [
    ["Разработчики", 6000],
    ["Дизайнеры", 3200],
    ["Продакт-менеджеры", 4500],
    ["Продажи", 3800],
  ],
  initial: {
    work: 0,
    due: 0,
    progress: 0,
    releaseNo: 0,
    bugs: 0,
    fit: 10,
    clients: 0,
    debtTech: 0,
    dilution: 0,
    groups: 0,
    marketing: 0,
  },
  options: [
    ["focus", "Спринт", ["Разработка", "Поддержка", "Ускоренный релиз"]],
    ["plan", "Подписка в месяц", ["2 400 ₽", "4 800 ₽", "9 000 ₽"]],
  ],
  lock: (o) => (o.work ? "Заверши проект" : ""),
  reserve: (o) => (o.dilution ? 900000 : 0),
  actions(b, o, add) {
    add(
      "cloud",
      "Кластер · ещё 600 клиентов и 4 000 ₽/д.",
      160000,
      o.releaseNo > 0,
      () => {
        o.clusters = (o.clusters || 0) + 1;
      },
      "asset",
    );
    add("outsource", "B2B · 320 000 ₽ за 6 дней", 12000, !o.work, () => {
      o.work = 500;
      o.due = state.day + 5;
    });
    add(
      "release",
      o.releaseNo ? "Опубликовать обновление" : "Запустить MVP",
      85000,
      o.progress >= 6 && o.team[2],
      () => {
        (o.versions ??= []).push({
          day: state.day,
          bugs: o.bugs,
          clients: o.clients,
        });
        o.releaseNo++;
        o.progress = 0;
        o.fit = clamp(o.fit + 15 - o.bugs, 0, 95);
      },
    );
    add(
      "research",
      "Интервью с пользователями",
      25000,
      o.fit < 70 && o.team[2],
      () => (o.fit += 5),
    );
    add(
      "campaign",
      "Привлечь подписчиков",
      30000,
      o.releaseNo && !o.marketing,
      () => (o.marketing = 1),
    );
    add(
      "venture",
      "900 000 ₽ за 20% компании",
      0,
      o.releaseNo && !o.dilution && o.clients >= 15,
      () => {
        o.dilution = 20;
        businessChange(b, 900000, "Раунд инвестиций", "investment");
      },
      "none",
    );
    add(
      "global",
      "Локализация за рубежом",
      550000,
      b.level >= 3 && o.releaseNo && !o.global,
      () => (o.global = true),
      "asset",
    );
    add(
      "acquire",
      "Купить студию и 120 подписок",
      2200000,
      o.releaseNo && o.groups < b.level,
      () => {
        o.groups++;
        o.clients += 120;
      },
      "asset",
    );
  },
  day({ o, f, b, d, demand, staff, roll }) {
    if (o.manager && !o.work && !o.releaseNo) {
      o.work = 500;
      o.due = d + 5;
      f.cost += 12000;
    }
    let dev = staff(0) + o.groups;
    if (o.work) {
      const used = Math.min(dev, o.work / 100);
      dev -= used;
      o.work = Math.round(o.work - used * 100);
      if (o.work <= 0) {
        f.revenue += 320000;
        f.delivered = 1;
        f.volume++;
      } else if (d >= o.due) {
        o.work = 0;
        f.cost += 55000;
        f.incident = "Срыв срока контракта";
      }
    }
    if (o.focus === 1) {
      o.bugs = Math.max(0, o.bugs - Math.ceil(dev * 3));
      o.debtTech = Math.max(0, o.debtTech - Math.floor(dev * 3));
    } else if (dev > 0) {
      o.progress = Math.min(
        20,
        o.progress + Math.round(dev * (o.focus ? 3 : 1)),
      );
      o.debtTech = Math.min(100, o.debtTech + (o.focus ? 3 : 1));
      o.bugs = Math.min(
        100,
        o.bugs +
          Math.floor(
            (o.debtTech / 45 + (o.focus ? 1 : 0) + roll(2)) /
              Math.max(0.5, staff(1)),
          ),
      );
    }
    const price = [2400, 4800, 9000][o.plan];
    const leads = o.releaseNo
      ? Math.floor(
          (demand *
            staff(3) *
            (10 + o.marketing * 90 + o.groups * 4 + (o.global ? 10 : 0)) *
            o.fit) /
            100 /
            (1 + o.plan * 0.65),
        )
      : 0;
    const churn = Math.min(
      o.clients,
      Math.floor(
        o.clients *
          (0.012 + 0.009 * o.plan + 0.003 * o.bugs + 0.0004 * (100 - o.fit)) +
          roll(9),
      ),
    );
    const capacity = 300 + 600 * (o.clusters || 0) + 120 * o.groups;
    const rejected = Math.max(
      0,
      leads - Math.max(0, capacity - o.clients + churn),
    );
    o.clients += leads - churn - rejected;
    if (rejected)
      f.incident =
        "Отказано в подключении · " + rejected + ". Расширь кластер.";
    f.fixed += (o.clusters || 0) * 4000;
    if (o.releaseNo && o.fit === 0 && !o.clients) {
      o.releaseNo = 0;
      f.incident = "Продукт закрыт · исследуй рынок и подготовь новый MVP";
    }
    const mrr = o.clients * price;
    if (o.releaseNo && o.bugs > 45) {
      o.fit = Math.max(0, o.fit - 2);
      f.incident = "Сбой релиза · продукт теряет аудиторию";
    }
    f.revenue += monthToDay(mrr);
    if (o.global) f.fixed += 13000;
    f.volume += o.clients;
    f.cost += o.clients * 65 + o.groups * 12000 + o.bugs * 250;
    f.cost += (Math.max(0, f.revenue - f.fixed - f.cost) * o.dilution) / 100;
    f.metrics = {
      "Срок проекта": o.work ? o.due : "—",
      "До сдачи · трудодни": o.work / 100,
      "Релиз / прогресс": o.releaseNo + " · " + o.progress + "/6",
      "Ошибки / техдолг": o.bugs + " / " + o.debtTech,
      "Спрос на продукт": pct(o.fit / 100),
      Подписчики: o.clients,
      "Новые / ушли": leads - rejected + " / " + churn,
      "Ёмкость серверов": capacity,
      "Не подключились": rejected,
      "Месячная выручка подписок": money(mrr),
      "Затраты на привлечение клиента":
        leads > rejected
          ? money((o.marketing * 30000 + 3800 * o.team[3]) / (leads - rejected))
          : "—",
      "Затраты на инфраструктуру": money(
        o.clients * 65 + o.groups * 12000 + o.bugs * 250,
      ),
      "Ваша доля": pct(1 - o.dilution / 100),
    };
    o.marketing = 0;
  },
};
function truckList(o) {
  const trucks =
    o.trucks ||
    Array.from({ length: o.fleet + o.leases }, (_, i) => ({
      id: i + 1,
      lease: i >= o.fleet,
      mileage: 0,
    }));
  return trucks;
}
function ensureTrucks(o) {
  if (o.trucks) return;
  o.trucks = truckList(o);
  o.serial = o.trucks.length;
  let i = 0;
  for (const r of o.runs) {
    r.ids = o.trucks.slice(i, i + r.count).map((t) => t.id);
    i += r.count;
  }
}
function addTruck(o, lease) {
  ensureTrucks(o);
  o.trucks.push({ id: ++o.serial, lease, mileage: 0 });
  o[lease ? "leases" : "fleet"]++;
}
industries.logistics = {
  hint: "Купи или арендуй машину и возьми рейс. Дальние рейсы занимают несколько дней. Обратная загрузка сокращает порожний пробег, страхование ограничивает убыток.",
  roles: [
    ["Водители", 7200],
    ["Диспетчеры", 5500],
  ],
  fixed: 19000,
  initial: { fleet: 0, leases: 0, hubs: 0, runs: [], order: 0 },
  options: [
    [
      "route",
      "Плечо",
      ["Последняя миля", "Межгород", "За границу"],
      (o) => o.order,
    ],
    ["back", "Обратный рейс", ["Порожний", "Искать груз"], (o) => o.order],
    ["insurance", "Страхование", ["Без полиса", "Полис"], (o) => o.order],
    ["tariff", "Ставка", ["Рынок", "−15%", "+25%"], (o) => o.order],
  ],
  lock: (o) =>
    o.runs.length || o.leases ? "Заверши рейсы и верни лизинг" : "",
  invalid: (o) =>
    o.runs.some(
      (r) => !r || ![r.end, r.count, r.pay].every(Number.isSafeInteger),
    ),
  actions(b, o, add) {
    add(
      "truck",
      "Купить грузовик",
      3700000,
      o.fleet < 6 * b.level,
      () => addTruck(o, false),
      "asset",
    );
    add("lease", "Лизинг · 26 000 ₽/д.", 150000, o.leases < 4 * b.level, () =>
      addTruck(o, true),
    );
    add(
      "return",
      "Вернуть лизинг",
      0,
      o.leases && !o.runs.length && !o.order,
      () => {
        ensureTrucks(o);
        o.leases--;
        o.trucks.splice(
          o.trucks.findIndex((x) => x.lease),
          1,
        );
      },
    );
    add(
      "hub",
      "Распределительный центр",
      5200000,
      o.hubs < b.level,
      () => o.hubs++,
      "asset",
    );
    for (const t of truckList(o)) {
      const free = !o.runs.some((x) => x.ids?.includes(t.id));
      const group =
        "Машина №" +
        t.id +
        (t.lease ? " · лизинг" : "") +
        " · " +
        t.mileage +
        " из 60 дней до ТО";
      add(
        "dispatch" + t.id,
        "Назначить на маршрут",
        0,
        free && !o.order && t.mileage < 60 && (o.route < 2 || o.hubs),
        () => {
          o.order = 1;
          o.assigned = t.id;
        },
        "none",
        group,
      );
      add(
        "maintain" + t.id,
        "ТО и сброс пробега",
        95000,
        free && t.mileage > 0,
        () => {
          ensureTrucks(o);
          o.trucks.find((x) => x.id === t.id).mileage = 0;
        },
        "expense",
        group,
      );
    }
    add(
      "route",
      "Подписать заявку",
      0,
      !o.order && o.fleet + o.leases && (o.route < 2 || o.hubs),
      () => (o.order = 1),
    );
  },
  day({ o, f, d, staff, demand, roll }) {
    ensureTrucks(o);
    let damage = 0;
    o.runs = o.runs.filter((r, i) => {
      if (r.end > d) return true;
      if (!r.late && roll(i + 2) < 0.09) {
        r.end++;
        r.late = true;
        f.incident = "Задержка доставки";
        return true;
      }
      const loss=roll(i+11)<.05?(r.insured?20000:260000):0;
      damage+=loss;
      if(r.direct!=null){
        const row=(o.routeStats??=Array.from({length:3},()=>({count:0,late:0,received:0,cost:0})))[r.route];
        row.count+=r.count;
        if(r.late)row.late+=r.count;
        row.received+=Math.round(r.pay*(r.late?.75:1));
        row.cost+=r.direct+loss;
      }
      f.revenue += r.pay * (r.late ? 0.75 : 1);
      f.volume += r.count;
      if (!r.late) f.onTime = (f.onTime || 0) + r.count;
      return false;
    });
    const total = o.fleet + o.leases,
      busy = sumBy(o.runs, (r) => r.count),
      route = o.route;
    const tar = [1, 0.85, 1.25][o.tariff],
      days = [1, 3, 6][route];
    const offers = Math.round(
      2.5 * demand * (1 + 0.25 * o.hubs) * (1 - (tar - 1) * 2),
    );
    const available = o.trucks.filter(
      (t) => !o.runs.some((r) => r.ids.includes(t.id)),
    );
    if (o.manager)
      for (const t of available)
        if (t.mileage >= 55) {
          t.mileage = 0;
          damage += 95000;
        }
    const ready = available.filter(
      (t) => t.mileage < 60 && (!o.assigned || o.assigned === t.id),
    );
    const count =
      (o.order || o.manager) && (route < 2 || o.hubs)
        ? Math.max(
            0,
            Math.min(
              ready.length,
              Math.floor(staff(0) - busy + 0.4),
              Math.floor(staff(1) * 5),
              offers,
            ),
          )
        : 0;
    const loaded = o.back && roll(19) < 0.55 + 0.08 * o.hubs;
    const pay = Math.round(
      count * [151000, 445000, 940000][route] * tar * (loaded ? 1.35 : 1),
    );
    if (count) {
      const selected = ready.slice(0, count);
      for (const t of selected) t.mileage += days;
      o.runs.push({
        end: d + days,
        direct:count*(days*(30000+route*8000)+o.insurance*15500+o.back*9500),
        count,
        pay,
        insured: !!o.insurance,
        route,
        ids: selected.map((t) => t.id),
      });
    } else if (o.order)
      f.incident = "Рейс не состоялся. Проверь спрос, водителей и ТО.";
    o.assigned = 0;
    const fuel = count * days * (30000 + route * 8000);
    f.cost = fuel + damage + count * (o.insurance * 15500 + o.back * 9500);
    f.fixed += total * 6500 + o.leases * 26000 + o.hubs * 15000;
    f.metrics = {
      Транспорт: total,
      "В рейсе": busy + count,
      Загрузка: pct((busy + count) / (total || 1)),
      "Тонн в рейс": count * [2, 12, 20][route],
      "Новый контракт": money(pay),
      "Сроки рейсов":
        o.runs.map((x) => "д. " + x.end + " · " + money(x.pay)).join(", ") ||
        "—",
      "Порожних возвратов": loaded ? 0 : count,
      Топливо: money(fuel),
      Повреждения: money(damage),
    };
    o.order = 0;
  },
};
function fulfillmentSites(o) {
  return (
    o.warehouses ||
    Array.from({ length: o.centers }, () => ({
      shifts: 1,
      orders: 0,
      expense: 0,
    }))
  );
}
industries.platform = {
  hint: "Привлеки обе стороны рынка. Высокая комиссия отпугивает магазины. GMV показывает сумму заказов, платформа оставляет комиссию и плату за сервисы.",
  roles: [
    ["Инженеры", 16000],
    ["Поддержка", 9400],
    ["Партнёры", 11000],
  ],
  fixed: 87000,
  initial: { customers: 0, merchants: 0, centers: 0, network: 0, code: 0 },
  options: [
    ["fee", "Комиссия", ["12%", "8%", "18%"]],
    [
      "ads",
      "Инструменты продавцов",
      ["Бесплатно", "Подписка", "Подписка и реклама"],
    ],
    ["fraud", "Проверки", ["Базовые", "Расширенные"]],
  ],
  actions(b, o, add) {
    add(
      "code",
      "Разработка платформы",
      350000,
      o.code < 6 && o.team[0] > 0,
      () => o.code++,
      "asset",
    );
    add(
      "sellers",
      "Подключить магазины",
      210000,
      o.code && o.merchants < 3000 * b.level && o.team[2],
      () => (o.merchants += 80 * o.team[2]),
    );
    add(
      "buyers",
      "Кампания для покупателей",
      580000,
      o.code && o.customers < b.level * 150000,
      () => (o.customers += 9500),
    );
    add(
      "center",
      "Фулфилмент-центр",
      6000000,
      o.centers < o.team[2] * 3,
      () => {
        o.warehouses = fulfillmentSites(o);
        o.warehouses.push({ shifts: 1, orders: 0, expense: 0 });
        o.centers++;
      },
      "asset",
    );
    fulfillmentSites(o).forEach((x, i) =>
      add(
        "shift" + i,
        (x.shifts === 1 ? "Две смены · +15 000 ₽/д." : "Оставить одну смену") +
          " · склад №" +
          (i + 1),
        0,
        true,
        () => {
          o.warehouses = fulfillmentSites(o);
          o.warehouses[i].shifts = 3 - x.shifts;
        },
        "none",
        "Складские смены",
      ),
    );
    add(
      "delivery",
      "Сеть доставки",
      3500000,
      o.network < b.level,
      () => o.network++,
      "asset",
    );
  },
  day({ o, f, staff, demand, b, roll, l }) {
    const rate = [0.12, 0.08, 0.18][o.fee],
      listings = o.merchants * 34;
    const reliability = clamp(
      0.82 +
        o.code * 0.03 +
        0.025 * staff(0) +
        (o.services.it ? 0.08 : 0) -
        o.customers / (220000 * (1 + o.code)),
      0.3,
      0.995,
    );
    const outage = roll(5) > reliability;
    const orders = Math.min(
      Math.floor(1800 * staff(1)),
      Math.round(
        Math.min(o.customers * 0.14, listings * 0.52) *
          demand *
          (outage ? 0.2 : 1),
      ),
    );
    const refunds = Math.floor(orders * (0.08 + (outage ? 0.12 : 0)));
    const gmv = orders * 2500,
      commission = Math.round((orders - refunds) * 2500 * rate);
    const subs = o.ads ? monthToDay(Math.min(o.merchants, orders) * 1000) : 0,
      ads = o.ads === 2 ? orders * 60 : 0;
    o.warehouses = fulfillmentSites(o);
    let left = orders,
      saving = 0;
    for (const depot of o.warehouses) {
      depot.today = Math.min(left, 900 * depot.shifts);
      left -= depot.today;
      depot.orders += depot.today;
      depot.fixed = 28000 + (depot.shifts - 1) * 15000;
      depot.expense += depot.fixed;
      saving += depot.today * 40;
    }
    const fulfillment = Math.max(
      orders * 50,
      orders * (130 - o.network * 18 - (o.services.pickup ? 30 : 0)) - saving,
    );
    f.gmv = gmv;
    f.commission = commission;
    f.serviceFees = subs + ads;
    const payment = gmv * 0.019,
      loss = gmv * (o.fraud ? 0.003 : 0.012);
    f.revenue = commission + subs + ads;
    f.volume = orders;
    f.cost = fulfillment + payment + loss + refunds * 105;
    f.fixed +=
      o.fraud * 14000 +
      o.customers * 1.4 +
      sumBy(o.warehouses, (x) => x.fixed) +
      o.network * 19000;
    const buyers = o.customers,
      merchants = o.merchants;
    const retention = clamp(
      0.94 + Math.min(0.045, listings / 240000) - (outage ? 0.09 : 0),
      0,
      1,
    );
    o.customers = Math.min(
      150000 * l,
      Math.floor(buyers * retention + orders * 0.45),
    );
    o.merchants = clamp(
      Math.floor(
        merchants * (0.98 - 0.04 * (rate > 0.15) - 0.01 * o.ads) +
          orders * 0.009 * staff(2),
      ),
      0,
      l * 3000,
    );
    if (outage) f.incident = "Сбой платформы · падение заказов";
    f.metrics = {
      "Продавцы / покупатели": merchants + " / " + buyers,
      Карточки: listings,
      "Заказы / возвраты": orders + " / " + refunds,
      GMV: money(gmv),
      Комиссия: money(commission),
      "Подписки и реклама": money(subs + ads),
      "Заказов у подрядчиков": left,
      "Доля выручки в обороте": pct(f.revenue / (gmv || 1)),
      Фулфилмент: money(fulfillment),
      Эквайринг: money(payment),
      Удержание: pct(retention),
      Доступность: pct(reliability),
    };
  },
};
function bankEquity(b) {
  const o = b.op;
  return (
    b.account +
    o.retail +
    o.corporate -
    o.deposits -
    o.provision +
    (o.receivable || 0)
  );
}
function bankRisk(o) {
  return o.retail + 0.8 * o.corporate + (o.receivable || 0);
}
function branches(o) {
  return (
    o.offices ||
    Array.from({ length: o.branches }, () => ({
      staff: 1,
      inflow: 0,
      expense: 0,
    }))
  );
}
industries.bank = {
  hint: "Оформи лицензию. Вклады подлежат возврату, выдача займа уменьшает кассу. Норматив капитала 14%, ликвидности 25%. Все ставки и нормативы условные.",
  roles: [
    ["Риск-аналитики", 35000],
    ["Клиентский отдел", 30000],
  ],
  fixed: 65000,
  initial: {
    licensed: 0,
    deposits: 0,
    retail: 0,
    corporate: 0,
    provision: 0,
    branches: 0,
    digital: 0,
  },
  options: [
    ["funding", "Депозиты", ["Закрыть приём", "6% годовых", "9% годовых"]],
    [
      "policy",
      "Кредитный портфель",
      ["Погашение", "Розница · 24%", "Бизнес · 19%"],
    ],
    ["risk", "Скоринг", ["Строгий", "Ускоренный"]],
  ],
  assets: (o) => o.retail + o.corporate - o.deposits - o.provision,
  reserve: (o, b) =>
    Math.max(
      Math.ceil(0.25 * o.deposits),
      b.account -
        bankEquity(b) +
        Math.max(100000000, Math.ceil(0.14 * bankRisk(o))),
    ),
  lock: (o) =>
    o.deposits || bankRisk(o)
      ? "Погаси обязательства и дождись возврата кредитов"
      : "",
  actions(b, o, add) {
    add(
      "license",
      "Банковская лицензия",
      10000000,
      !o.licensed && bankEquity(b) >= 115000000,
      () => (o.licensed = 1),
    );
    add(
      "branch",
      "Отделение",
      8500000,
      o.licensed && o.branches < 4 * o.team[1],
      () => {
        o.offices = branches(o);
        o.offices.push({ staff: 1, inflow: 0, expense: 0 });
        o.branches++;
      },
      "asset",
    );
    branches(o).forEach((x, i) =>
      add(
        "office" + i,
        (x.staff === 1 ? "Усилить смену · +25 000 ₽/д." : "Сократить смену") +
          " · офис №" +
          (i + 1),
        0,
        true,
        () => {
          o.offices = branches(o);
          o.offices[i].staff = 3 - x.staff;
        },
        "none",
        "Сеть банка",
      ),
    );
    add(
      "digital",
      "Цифровой банк",
      20000000,
      o.licensed && !o.digital,
      () => (o.digital = 1),
      "asset",
    );
  },
  day({ b, o, f, d, staff, roll }) {
    const crisis = roll(2) < 0.025;
    let equity = bankEquity(b);
    const ok =
      o.licensed &&
      equity >= Math.max(1e8, 0.14 * bankRisk(o)) &&
      b.account >= 0.25 * o.deposits;
    o.offices = branches(o);
    const scale = 1 + sumBy(o.offices, (x) => x.staff * 0.5) + o.digital * 1.8;
    const deposits =
      ok && o.funding && !crisis
        ? Math.max(
            0,
            Math.floor(
              Math.min(
                equity * 4 - o.deposits,
                8000000 * scale * staff(1) * o.funding,
              ),
            ),
          )
        : 0;
    const withdrawals = Math.min(
      o.deposits,
      Math.max(0, b.account),
      Math.ceil(o.deposits * (crisis ? 0.32 : o.funding && ok ? 0.025 : 0.32)) +
        (o.funding ? 0 : 10000),
    );
    const expense = Math.ceil(
      (o.deposits * [0, 0.06, 0.09][o.funding || 1]) / YEAR_DAYS,
    );
    const income = Math.floor(
      (o.retail * 0.24 + o.corporate * 0.19) / YEAR_DAYS,
    );
    o.deposits += deposits - withdrawals;
    let principal = 0,
      defaults = 0;
    for (const key of ["retail", "corporate"]) {
      const loss = Math.min(
        o[key],
        Math.ceil(
          (o[key] * (crisis ? 0.018 : 0.00022) * (1 + o.risk * 2)) /
            (1 + staff(0)),
        ),
      );
      const repay = Math.min(
        o[key] - loss,
        Math.ceil(o[key] * 0.035) + (o.policy ? 0 : 100000),
      );
      defaults += loss;
      principal += repay;
      o[key] -= repay + loss;
    }
    const liquid = b.account + deposits - withdrawals + principal;
    const issue =
      ok && o.policy && !crisis
        ? Math.max(
            0,
            Math.floor(
              Math.min(
                liquid - 0.3 * o.deposits - 1e7,
                equity / 0.15 - bankRisk(o),
                14000000 * staff(0) * (1 + o.risk) * scale,
              ),
            ),
          )
        : 0;
    o[o.policy === 1 ? "retail" : "corporate"] += issue;
    const provision = Math.ceil(
      (o.retail * 0.025 + o.corporate * 0.015) * (1 + o.risk),
    );
    f.inventory = defaults + provision - o.provision;
    o.provision = provision;
    f.principal = deposits - withdrawals + principal - issue;
    f.revenue = income;
    f.cost = expense;
    f.volume = bankRisk(o);
    for (const x of o.offices) {
      x.today = Math.floor((deposits * x.staff * 0.5) / scale);
      x.inflow += x.today;
      const daily = 10000 + 25000 * x.staff;
      x.expense += daily;
      f.fixed += daily;
    }
    f.fixed += o.digital * 45000;
    f.funding = deposits;
    f.drawn = withdrawals;
    f.issued = issue;
    f.repaid = principal;
    f.defaults = defaults;
    if (!ok && o.licensed) {
      f.incident = "Нарушен норматив · выдача остановлена";
      if (d % 10 === 0) f.cost += 2500000;
    }
    if (crisis) f.incident = "Кризис · отток вкладов и дефолты";
    f.metrics = {
      Лицензия: o.licensed ? "Да" : "Нет",
      "Капитал на начало": money(equity),
      Достаточность: bankRisk(o) ? pct(equity / bankRisk(o)) : "—",
      Ликвидность: o.deposits ? pct((liquid - issue) / o.deposits) : "—",
      "Новые кредиты": money(issue),
      "Привлечено вкладов": money(deposits),
      Вклады: money(o.deposits),
      Снятия: money(withdrawals),
      Розница: money(o.retail),
      Бизнес: money(o.corporate),
      Дефолты: money(defaults),
      "Резерв потерь": money(provision),
      "Процентный расход": money(expense),
      "Касса до процентов": money(liquid - issue),
    };
  },
};
industries.oil = {
  hint: "Сначала подключи сеть и закажи строительство. Ветер зависит от погоды, ТЭС от топлива. Долгий договор сглаживает колебания биржи. При высокой задолженности следи за кассой.",
  roles: [
    ["Энергетики", 125000],
    ["Сервис", 85000],
  ],
  fixed: 155000,
  initial: {
    grid: 0,
    thermal: 0,
    wind: 0,
    building: 0,
    until: 0,
    ppa: 0,
    modern: 0,
    permit: 0,
  },
  options: [["mode", "Загрузка", ["Полная", "Ремонт", "Половина"]]],
  assets: (o) => -(o.finance || 0),
  reserve: (o) => o.finance || 0,
  lock: (o) =>
    o.finance
      ? "Заверши выплаты по проекту"
      : o.building || o.ppa
        ? "Заверши строительство и поставки"
        : "",
  actions(b, o, add) {
    add(
      "project",
      "Возместить 40% стройки в кредит",
      0,
      o.building && !o.finance && !o.financed,
      () => {
        o.finance = [0, 140000000, 232000000][o.building];
        o.tranche = o.finance / 200;
        o.financed = true;
        businessChange(b, o.finance, "Проектный кредит", "loan");
      },
      "none",
    );
    add("grid", "Выход в сеть", 65000000, !o.grid, () => (o.grid = 1), "asset");
    add(
      "permit",
      "Экологический допуск",
      15000000,
      !o.permit,
      () => (o.permit = 1),
    );
    for (const [id, name, cost, time] of [
      ["wind", "Ветер · 15 дней", 350000000, 15],
      ["thermal", "ТЭС · 25 дней", 580000000, 25],
    ])
      add(
        id,
        name,
        cost,
        !o.building && o.wind + o.thermal < 3 * b.level,
        () => {
          o.financed = false;
          o.building = id === "wind" ? 1 : 2;
          o.until = state.day + time;
        },
        "asset",
      );
    add(
      "contract",
      "Фиксировать 60% на 30 дней",
      500000,
      o.grid && !o.ppa && o.wind + o.thermal,
      () => (o.ppa = 30),
    );
    add(
      "modern",
      "Модернизация",
      90000000,
      o.modern < 3 && o.wind + o.thermal,
      () => o.modern++,
      "asset",
    );
  },
  day({ b, o, f, d, staff, roll, demand }) {
    if (o.building && d >= o.until) {
      o[o.building === 1 ? "wind" : "thermal"]++;
      o.building = 0;
    }
    const cap = o.wind * 1200 + o.thermal * 2000;
    const outage =
      roll(3) <
      0.015 + (o.wear * 0.001) / (1 + staff(1)) + (staff(1) ? 0 : 0.25);
    const potential =
      o.wind * 1200 * (0.22 + roll(2) * 0.67) +
      (o.permit ? o.thermal * 2000 : 0);
    const load = o.mode === 0 ? 1 : o.mode === 1 ? 0 : 0.5;
    const units =
      o.grid && !outage
        ? Math.floor(Math.min(potential * load, 3400 * staff(0), 3200 * demand))
        : 0;
    const spot = Math.round(2200 + roll(7) * 3500);
    const contract = o.ppa ? Math.min(units, Math.floor(0.6 * cap)) : 0;
    f.revenue = contract * 3800 + (units - contract) * spot;
    f.volume = units;
    f.contracted = contract;
    f.cost =
      units *
      (420 + (o.thermal * 1600) / Math.max(1, o.wind + o.thermal)) *
      (1 - 0.08 * o.modern);
    const interest = Math.ceil(((o.finance || 0) * 0.11) / YEAR_DAYS);
    if (o.finance) {
      const payment = o.building ? 0 : Math.min(o.finance, o.tranche);
      o.finance -= payment;
      f.principal -= payment;
      f.financing=-payment;
      f.interest=interest;
      f.cost += interest;
    }
    f.fixed += o.grid * 140000 + cap * 185;
    if (o.ppa) o.ppa--;
    if (o.mode === 1) {
      o.wear = 0;
      f.fixed += 550000;
    }
    if (outage && cap) f.incident = "Аварийный простой";
    if (o.thermal && !o.permit) f.incident = "Нет допуска для ТЭС";
    f.metrics = {
      Сеть: o.grid ? "Подключена" : "Нет",
      "Проектный долг": money(o.finance || 0),
      Проценты: money(interest),
      Погашение: money(-f.principal),
      "Стройка до дня": o.building ? o.until : "—",
      "Ветер / ТЭС": o.wind + " / " + o.thermal,
      "Мощность, МВт·ч/д.": cap,
      "Отдано в сеть": units,
      "Спот за МВт·ч": money(spot),
      "По договору": contract,
      "Осталось дней": o.ppa,
    };
  },
};
industries.orbit = {
  hint: "Вымышленный оператор. Проведи проверку и создай платформу. Резерв покрывает колебания виртуальных выплат. Личный игровой счёт с компанией не связан.",
  roles: [
    ["Поддержка", 8500],
    ["Контроль рисков", 12000],
  ],
  fixed: 29000,
  initial: { license: 0, platform: 0, customers: 0 },
  options: [
    ["limits", "Лимиты и самоисключение", ["Базовые", "Усиленные"]],
    ["security", "Контроль операций", ["Обычный", "Расширенный"]],
  ],
  reserve: () => 5000000,
  actions(b, o, add) {
    add(
      "license",
      "Симуляция лицензии",
      1700000,
      !o.license,
      () => (o.license = 1),
    );
    add(
      "build",
      "Разработка",
      1200000,
      o.platform < 4,
      () => o.platform++,
      "asset",
    );
    add(
      "audit",
      "Независимая проверка на 30 дней",
      280000,
      o.license && !o.audit && o.team[1],
      () => {
        o.audit = 30;
      },
    );
    add(
      "clients",
      "Подключить 500 виртуальных клиентов",
      180000,
      o.license && o.platform && o.customers < 4000 * b.level,
      () => (o.customers += 500),
    );
  },
  day({ b, o, f, roll, staff, demand, d }) {
    const active =
      o.platform && o.license && b.account >= 5e6
        ? Math.min(
            o.customers,
            Math.floor(2300 * staff(0) * demand),
            o.platform * 2200,
          )
        : 0;
    const turnover = active * (o.limits ? 1600 : 2000);
    const payouts = Math.round(turnover * (0.94 + (roll(7) - 0.5) * 0.17));
    f.revenue = turnover - payouts;
    f.volume = active;
    f.cost =
      turnover * (0.015 + (o.security ? 0.002 : 0.009)) +
      o.platform * 6500 +
      o.security * 6500;
    if (
      o.license &&
      d % 10 === 0 &&
      roll(3) > 0.77 + 0.1 * o.limits + 0.05 * staff(1) + (o.audit ? 0.14 : 0)
    ) {
      f.cost += 650000;
      f.incident = "Проверка · штраф";
    }
    if (b.account < 5e6)
      f.incident = "Резерв ниже 5 млн · операции остановлены";
    f.virtualTurnover = turnover;
    f.virtualPayout = payouts;
    if (o.audit) o.audit--;
    o.customers = Math.floor(o.customers * (o.limits ? 0.994 : 0.98));
    f.metrics = {
      Клиенты: active,
      "Оборот симуляции": money(turnover),
      "Виртуальные выплаты": money(payouts),
      "Результат до расходов": signed(f.revenue),
      "Обязательный резерв": money(5000000),
      "Покрытие на начало": pct(Math.max(0, b.account) / 5000000),
      "Аудит ещё, дней": o.audit || 0,
      "Обработка и контроль": money(f.cost),
    };
  },
};
