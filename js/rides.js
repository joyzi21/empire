"use strict";
const cities = [
  ["Лучинск · Вокзал", 58000, 86, 14, 460, 0.18, 1, 11000],
  ["Лучинск · Парк", 23000, 63, 20, 280, 0.1, 0.92, 7000],
  ["Речной · Набережная", 87000, 138, 28, 810, 0.29, 1.2, 18000],
  ["Северск · Университет", 41000, 115, 18, 430, 0.17, 0.67, 13000],
  ["Береговой · Курорт", 105000, 202, 35, 980, 0.35, 1.35, 28000],
];
const models = [
  ["Искра", 27000, 170, 11],
  ["Пульс", 43000, 270, 17],
  ["Контур", 58000, 350, 22],
];
const parkingSlots = (a) =>
  Math.min(cities[a.zone][3] * (1 + (a.permits || 0)), a.depots * 12);
const fleetAt = (o, id) => o.fleet.filter((x) => x.zone === id);
function rideAction(b, id, v) {
  const o = b.op,
    [action, index] = id.split("-"),
    area = o.locations[+index],
    units = area ? fleetAt(o, area.id) : [];
  if (action === "permit") {
    const z = cities[v.city];
    if (
      !z ||
      o.locations.some((x) => x.zone === v.city) ||
      o.locations.length >= 2 + o.directors * 3 ||
      (o.locations.length && (!o.rides || !o.lastUse)) ||
      !transact(b, z[7], "Разрешение · " + z[0])
    )
      return false;
    o.locations.push({
      id: o.locations.length + 1,
      zone: v.city,
      name: z[0],
      stations: 1,
      workshops: 1,
      depots: 1,
      manager: false,
      price: 8,
      start: 40,
      plan: 0,
      rides: 0,
      revenue: 0,
      profit: 0,
      repairs: 0,
    });
    return "Разрешение выдано. Теперь закупи технику";
  }
  if (action === "director" && transact(b, 18000, "Региональная дирекция")) {
    o.directors++;
    return "Ещё три района под управлением";
  }
  if (
    action === "software" &&
    transact(b, 25000, "Обновление приложения", "asset")
  ) {
    o.software++;
    return "Пропускная способность +250 поездок в день";
  }
  if (!area) return false;
  const z = cities[area.zone],
    slots = parkingSlots(area) - units.length;
  if (
    action === "district" &&
    area.rides > 0 &&
    transact(b, z[7] * 5 + 120000, "Районная база", "asset")
  ) {
    area.permits = (area.permits || 0) + 5;
    area.depots += 15;
    area.stations += 12;
    area.workshops += 3;
    return "Парковки и сервис района расширены";
  }
  if (action === "buy") {
    const n = v["count" + index],
      type = v["model" + index],
      m = models[type],
      credit = !!v["credit" + index];
    if (!m || !validInt(n, 1, slots)) return false;
    const debt = credit ? Math.floor(n * m[1] * 0.7) : 0;
    if (
      o.finance + debt > 250000 * (1 + o.directors) ||
      !transact(b, n * m[1] - debt, "Парк · " + area.name, "fleet")
    )
      return false;
    b.invested = (b.invested || 0) + n * m[1];
    o.finance += debt;
    if (debt) {
      // Account paid only the deposit. Gross asset cost and credit offset each other.
      b.cashDay.capex += debt;
      b.cashDay.financing = (b.cashDay.financing || 0) + debt;
    }
    for (let j = 0; j < n; j++)
      o.fleet.push({
        id: ++o.serial,
        zone: area.id,
        type,
        battery: 100,
        health: 100,
        book: m[1],
        used: 0,
      });
    return "Поступило самокатов · " + n;
  }
  if (action === "rate") {
    const start = v["start" + index],
      price = v["minute" + index],
      plan = v["plan" + index];
    if (
      !validInt(price, 1, 50) ||
      !validInt(start, 0, 250) ||
      !validInt(plan, 0, 2)
    )
      return false;
    Object.assign(area, { price, start, plan });
    return "Тариф сохранён";
  }
  const upgrades = {
    station: ["stations", 7000],
    workshop: ["workshops", 13000],
    depot: ["depots", 10000],
  };
  if (upgrades[action]) {
    const [k, price] = upgrades[action];
    if (!transact(b, price, "Инфраструктура · " + area.name, "asset"))
      return false;
    area[k]++;
    return "Мощность увеличена";
  }
  if (
    action === "appoint" &&
    !area.manager &&
    transact(b, 2400, "Местный управляющий")
  ) {
    area.manager = true;
    return "Автоматическое обслуживание включено";
  }
  if (action === "move") {
    const dest = o.locations[v["target" + index]],
      count = v["move" + index];
    if (
      !dest ||
      dest === area ||
      !validInt(count, 1, Math.min(units.length, o.team[1] * 8 - o.moved)) ||
      fleetAt(o, dest.id).length + count > parkingSlots(dest) ||
      !transact(b, count * 180, "Переброска самокатов")
    )
      return false;
    for (const x of units.slice(0, count)) x.zone = dest.id;
    o.moved += count;
    return "Техника перевезена";
  }
  if (action === "sell") {
    const x = units.at(-1);
    if (!x || b.closed) return false;
    const proceeds = Math.floor(x.book * x.health * 0.006);
    businessChange(b, proceeds, "Продажа самоката", "fleet");
    o.spent += x.book - proceeds;
    o.fleet.splice(o.fleet.indexOf(x), 1);
    return "Продан за " + money(proceeds);
  }
  if (action === "charge" || action === "repair" || action === "battery") {
    const charging = action === "charge",
      target = units
        .filter((x) =>
          charging
            ? x.battery < 100
            : action === "repair"
              ? x.health < 100
              : x.used >= 80,
        )
        .sort((a, b) =>
          charging ? a.battery - b.battery : a.health - b.health,
        )
        .slice(
          0,
          Math.min(
            (charging ? area.stations * 6 : area.workshops * 3) -
              (charging ? area.charged || 0 : area.serviced || 0),
            Math.max(0, o.team[0] * 15 - o.jobs),
          ),
        );
    const price = charging ? 45 : action === "repair" ? 520 : 2800;
    if (
      !target.length ||
      !transact(b, price * target.length, "Сервис · " + area.name)
    )
      return false;
    for (const x of target)
      if (charging) x.battery = 100;
      else if (action === "repair") x.health = 100;
      else {
        x.used = 0;
        x.battery = 100;
      }
    const key = charging ? "charged" : "serviced";
    area[key] = (area[key] || 0) + target.length;
    area.repairs += price * target.length;
    o.jobs += target.length;
    return "Обслужено · " + target.length;
  }
  return false;
}
function rideDay({ b, o, f, season, roll, demand, d }) {
  f.locations = [];
  let capacity = 150 + 250 * o.software,
    active = 0,
    minutes = 0;
  const interest = Math.ceil((o.finance * economy().rate) / YEAR_DAYS),
    payment = Math.min(o.finance, Math.ceil(o.finance * 0.025) + 500);
  o.finance -= payment;
  f.principal = -payment;
  f.financing = -payment;
  f.interest = interest;
  f.cost += interest;
  f.fixed += 3000 * o.directors + o.software * 460;
  for (const a of o.locations) {
    const z = cities[a.zone],
      units = fleetAt(o, a.id),
      weather = roll(61 + a.zone) < 0.22 ? "Дождь" : "Сухо";
    let repairs = a.repairs,
      depreciation = 0,
      ready = 0,
      energy = 0;
    a.repairs = 0;
    for (const x of units) {
      const m = models[x.type],
        loss = roll(1100 + x.id);
      if (loss < 0.001) {
        depreciation += x.book;
        x.health = 0;
        o.fleet.splice(o.fleet.indexOf(x), 1);
        f.incident = "Утрачен самокат №" + x.id;
        continue;
      }
      if (loss < 0.012) x.health = Math.max(0, x.health - 65);
      const dep = Math.min(x.book, Math.ceil(m[1] / m[2]));
      x.book -= dep;
      depreciation += dep;
      if (a.manager && o.jobs < o.team[0] * 15) {
        if (x.health < 55 && (a.serviced || 0) < a.workshops * 3) {
          x.health = 100;
          repairs += 520;
          f.cost += 520;
          o.jobs++;
          a.serviced = (a.serviced || 0) + 1;
        } else if (x.battery < 35 && (a.charged || 0) < a.stations * 6) {
          x.battery = 100;
          repairs += 45;
          f.cost += 45;
          o.jobs++;
          a.charged = (a.charged || 0) + 1;
        }
      }
      if (x.health >= 45 && x.battery >= 10) {
        energy += Math.min(9, Math.floor((x.battery * m[3]) / 100));
        ready++;
      }
    }
    const duration = 10 + Math.floor(roll(42 + a.zone) * 11),
      fare = a.start + a.price * duration;
    const local =
      z[2] *
      (1 + Math.sqrt(a.permits || 0)) *
      (1 - z[5]) *
      demand *
      (weather === "Дождь" ? 0.43 : 1) *
      clamp(z[6] + (season - 1) * 3, 0.12, 1.45);
    const wants = Math.round(
      local * marketWillingness(fare, 40 + 8 * duration) * (1 + 0.2 * a.plan),
    );
    const rides = Math.min(wants, capacity, energy);
    capacity -= rides;
    let left = rides;
    for (const x of units.filter((x) => x.health >= 45 && x.battery >= 10)) {
      const m = models[x.type],
        uses = Math.min(left, Math.floor((x.battery * m[3]) / 100), 9);
      if (!uses) continue;
      x.used += uses;
      x.battery = Math.max(
        0,
        x.battery - Math.ceil((uses * 100) / m[3]) * (x.used > 80 ? 1.4 : 1),
      );
      x.health = Math.max(0, x.health - Math.ceil((uses * 75) / m[2]));
      left -= uses;
      active++;
    }
    const revenue = Math.round(
      rides * fare * [1, 0.88, 0.75][a.plan] +
        (a.plan === 1 ? Math.min(rides, ready) * 45 : 0),
    );
    const overhead =
      z[4] * (1 + (a.permits || 0)) +
      a.manager * 900 +
      a.depots * 150 +
      a.workshops * 110 +
      a.stations * 95;
    f.fixed += overhead;
    f.cost += rides * 16;
    f.inventory += depreciation;
    f.revenue += revenue;
    f.volume += rides;
    minutes += duration * rides;
    a.rides += rides;
    a.revenue += revenue;
    a.last = {
      weather,
      ready,
      rides,
      revenue,
      duration,
      repairs,
      depreciation,
      expense: overhead + repairs + depreciation + rides * 16,
      profit: 0,
    };
    f.locations.push([
      a.id,
      revenue,
      revenue - a.last.expense,
      rides,
      0,
      0,
      rides * 16 + depreciation,
    ]);
    a.charged = a.serviced = 0;
  }
  o.jobs = o.moved = 0;
  o.lastUse = active;
  o.rides += f.volume;
  f.metrics = {
    "Парк / активны": o.fleet.length + " / " + active,
    Поездки: f.volume,
    "Среднее время": f.volume ? Math.round(minutes / f.volume) + " мин" : "—",
    "Выручка на самокат": money(f.revenue / (o.fleet.length || 1)),
    "Загрузка парка": pct(active / (o.fleet.length || 1)),
    "Долг за парк": money(o.finance),
    "Платёж с процентами": money(payment + interest),
    "Износ парка": money(f.inventory),
  };
}
function rideDesk(b) {
  const o = b.op;
  return workbench(
    b,
    [
      ["map", "Районы"],
      ["park", "Парк"],
      ["service", "Сервис"],
      ["staff", "Команда"],
    ],
    (tab) => {
      if (tab === "staff")
        return (
          commandGroup(b, (c) => /^(hire|fire)/.test(c.id)) +
          card(
            "Региональное управление",
            note(
              "Директор ведёт ещё три района за 3 000 ₽/д. Приложение обслуживает " +
                (150 + 250 * o.software) +
                " поездок за день.",
            ) +
              buttons(
                doBtn("Директор · 18 000 ₽", "director") +
                  doBtn("Приложение +250 · 25 000 ₽ и 460 ₽/д.", "software"),
              ),
          )
        );
      if (tab === "map")
        return (
          metricCard(forecast(b)) +
          card(
            "Открыть зону",
            cities
              .map((z) =>
                note(
                  z[0] +
                    " · " +
                    z[1] +
                    " жителей · до " +
                    z[2] +
                    " базовых поездок · конкуренты " +
                    pct(z[5]) +
                    " · " +
                    z[3] +
                    " парковок · " +
                    money(z[4]) +
                    "/д.",
                ),
              )
              .join("") +
              note(
                "Вторая зона доступна после поездок в последнюю смену, третья требует директора. Разрешение включает станцию, сервис и склад.",
              ) +
              choice(
                "city",
                "Локация",
                cities.map((z) => z[0] + " · " + money(z[7])),
              ) +
              doBtn("Получить разрешение", "permit"),
          ) +
          o.locations
            .map((a, i) =>
              card(
                a.name,
                (a.last
                  ? line(
                      a.last.weather + " · поездок " + a.last.rides,
                      signed(a.last.profit),
                    ) +
                    line("Ремонт и зарядка", money(a.last.repairs)) +
                    line("Готовы к началу смены", a.last.ready) +
                    line("Износ и потери", money(a.last.depreciation)) +
                    line("Расходы с налогом", money(a.last.expense))
                  : "") +
                  field("start" + i, "Разблокировка, ₽", a.start) +
                  field("minute" + i, "Минута, ₽", a.price, 1, 50) +
                  choice(
                    "plan" + i,
                    "План",
                    [
                      "Разовый",
                      "Абонемент · −12%, до 45 ₽/самокат в день",
                      "Промо −25%",
                    ],
                    a.plan,
                  ) +
                  doBtn("Обновить тариф", "rate-" + i),
              ),
            )
            .join("")
        );
      return (
        o.locations
          .map((a, i) => {
            const units = fleetAt(o, a.id),
              last = units.at(-1);
            return card(
              a.name,
              line(
                "На парковках / мест",
                units.length + " / " + parkingSlots(a),
              ) +
                (tab === "park"
                  ? choice(
                      "model" + i,
                      "Модель · цена и ресурс",
                      models.map(
                        (m) =>
                          m[0] + " · " + money(m[1]) + " · " + m[2] + " дн.",
                      ),
                    ) +
                    field("count" + i, "Количество", 3, 1) +
                    '<label><input type="checkbox" id="credit' +
                    i +
                    '"> В кредит 70% под плавающую ставку ' +
                    pct(economy().rate) +
                    " годовых. Погашение 2,5% остатка + 500 ₽/д.</label>" +
                    doBtn("Купить парк", "buy-" + i) +
                    doBtn(
                      "Расширить район · " +
                        money(cities[a.zone][7] * 5 + 120000),
                      "district-" + i,
                      !a.rides,
                      "secondary",
                    ) +
                    note(
                      "Нужны первые поездки. Расширение добавит пять парковочных зон, 180 мест хранения, 12 станций и 3 мастерские. Аренда растёт быстрее спроса.",
                    ) +
                    (last
                      ? buttons(
                          doBtn(
                            "Продать №" +
                              last.id +
                              " за " +
                              money(
                                Math.floor(last.book * last.health * 0.006),
                              ),
                            "sell-" + i,
                            false,
                            "secondary",
                          ),
                        )
                      : "") +
                    (o.locations.length > 1
                      ? choice(
                          "target" + i,
                          "Куда",
                          o.locations.map((t) => t.name),
                        ) +
                        field("move" + i, "Перевезти, шт.", 1) +
                        doBtn("Перебросить · 180 ₽/шт.", "move-" + i)
                      : "")
                  : note(
                      "Заряд ниже 10% или исправность ниже 45% запрещают выдачу. Станция заряжает 6, мастерская обслуживает 3 самоката в день. Техник выполняет 15 работ за день. Курьер перевозит 8 самокатов.",
                    ) +
                    note(
                      "Показано до 20 самокатов с минимальным зарядом. Сервис работает со всем парком.",
                    ) +
                    units
                      .sort((a, b) => a.battery - b.battery)
                      .slice(0, 20)
                      .map((x) =>
                        line(
                          "№" + x.id + " " + models[x.type][0],
                          Math.floor(x.battery) +
                            "% заряд · " +
                            x.health +
                            "% исправность",
                        ),
                      )
                      .join("") +
                    buttons(
                      doBtn("Заряд · 45 ₽/шт.", "charge-" + i) +
                        doBtn("Ремонт · 520 ₽/шт.", "repair-" + i) +
                        doBtn(
                          "Батарея после 80 поездок · 2 800 ₽/шт.",
                          "battery-" + i,
                        ),
                    ) +
                    buttons(
                      doBtn("Станция +6 · 7 000 ₽", "station-" + i) +
                        doBtn("Сервис +3 · 13 000 ₽", "workshop-" + i) +
                        doBtn("Склад +12 · 10 000 ₽", "depot-" + i) +
                        doBtn(
                          "Управляющий · 2 400 ₽ + 900 ₽/д.",
                          "appoint-" + i,
                          a.manager,
                        ),
                    )),
            );
          })
          .join("") || note("Сначала получи разрешение на вкладке «Районы».")
      );
    },
  );
}
industries.scooter = {
  hint: "Выбери район, купи парк, настрой стоимость минуты. Следи за зарядом и спросом. Управляющий заряжает и ремонтирует технику за счёт компании.",
  roles: [
    ["Техники", 760],
    ["Перевозчики", 620],
  ],
  fixed: 300,
  initial: {
    fleet: [],
    locations: [],
    serial: 0,
    finance: 0,
    rides: 0,
    lastUse: 0,
    jobs: 0,
    moved: 0,
    directors: 0,
    software: 0,
  },
  assets: (o) => sumBy(o.fleet, (x) => x.book) - o.finance,
  lock: (o) => (o.finance ? "Погаси финансирование парка" : ""),
  day: rideDay,
  desk: rideDesk,
  command: rideAction,
  report: networkReport,
  finalize: allocateSites,
};
