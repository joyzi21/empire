"use strict";
const districts = [
  ["Спальный район", 16500, 78, 1500, 12000, 1350, 0.92, 0.08],
  ["Новый ЖК", 25000, 92, 2300, 24000, 1650, 0.95, 0.65],
  ["Центр", 51000, 193, 4500, 36000, 1950, 0.79, 0.08],
  ["Торговый квартал", 36000, 180, 4200, 31000, 1850, 0.7, 0.19],
  ["Пригород", 8700, 32, 1150, 9000, 1200, 0.97, 0.12],
];
function makePoint(o, zone, network, name, staff = 1) {
  const id = o.locations.length + 1;
  return {
    id,
    name: name || districts[zone][0] + " №" + id,
    opened: state.day,
    zone,
    network,
    staff,
    hours: 0,
    rating: 70,
    room: 100,
    gear: 100,
    rent: districts[zone][3],
    renovation: districts[zone][4],
    manager: false,
    expanded: false,
    profit: 0,
    revenue: 0,
    parcels: 0,
  };
}
function points(o) {
  if (!o.locations) {
    o.locations = [];
    for (let i = 0; i < o.points; i++) {
      const x = makePoint(
        o,
        o.zone,
        o.network,
        "",
        Math.max(1, Math.floor(o.team[0] / o.points)),
      );
      Object.assign(x, {
        hours: o.hours,
        rating: o.rating,
        manager: o.manager,
        room: 100 - o.wear,
        gear: 100 - o.wear,
      });
      o.locations.push(x);
    }
    o.regional = 0;
  }
  return o.locations;
}
function pointLimit(o) {
  return (
    3 + o.regional * 6 + points(o).filter((x) => !x.closed && x.manager).length
  );
}
function pointPay(o) {
  return (
    sumBy(points(o), (x) =>
      x.closed || x.opened > state.day ? 0 : x.staff * 1450 + x.manager * 680,
    ) +
    o.regional * 3000
  );
}
function pointDay({ b, o, f, d, demand, roll }) {
  const list = points(o).filter((x) => !x.closed && x.opened <= d);
  const counts = new Map();
  for (const x of list) counts.set(x.zone, (counts.get(x.zone) || 0) + 1);
  f.fixed = 120 + 3000 * o.regional;
  f.locations = [];
  for (const x of list) {
    const [, population, flow, , , ticket, competition, growth] =
        districts[x.zone],
      net = PICKUP_NETWORKS[x.network];
    const rivals = counts.get(x.zone);
    const arrivals = Math.round(
      (flow *
        competition *
        net.traffic *
        demand *
        (1 + growth * Math.min(1, (d - x.opened) / 100)) *
        (0.6 + (0.4 * x.rating) / 100) *
        (1 + 0.15 * x.hours) *
        (0.7 + 0.003 * x.room)) /
        (1 + 0.32 * (rivals - 1)),
    );
    const cap = Math.floor(
      Math.min(x.expanded ? 230 : 115, 80 * x.staff) *
        (1 + 0.15 * x.manager) *
        (0.45 + 0.0055 * x.gear),
    );
    const parcels = Math.min(arrivals, cap),
      returns = Math.round(parcels * (0.09 + 0.04 * x.network)),
      lost =
        parcels && roll(800 + x.id) < 0.035 + (100 - x.gear) / 1000 ? 1 : 0;
    const penalty = (arrivals - parcels) * 6 + lost * ticket;
    const revenue = Math.round(
      (parcels - returns - lost) * Math.min(net.cap, net.rate * ticket) +
        returns * net.returnPay,
    );
    let fixed =
      x.rent +
      x.staff * 1450 +
      x.manager * 680 +
      x.hours * 450 +
      x.expanded * 600;
    x.room = Math.max(0, x.room - 1);
    x.gear = Math.max(0, x.gear - Math.ceil(parcels / 65));
    if (x.manager && x.gear < 60 && b.account > f.fixed + fixed + 5000) {
      fixed += 5000;
      x.gear = 100;
    }
    const cost = penalty + parcels * 4;
    x.rating = clamp(
      x.rating + (lost ? -8 : arrivals > parcels * 1.3 ? -3 : 1),
      0,
      100,
    );
    x.parcels += parcels;
    x.revenue += revenue;
    f.fixed += fixed;
    f.cost += cost;
    f.volume += parcels;
    f.revenue += revenue;
    x.last = {
      arrivals,
      parcels,
      returns,
      penalty,
      revenue,
      expense: fixed + cost,
      profit: revenue - fixed - cost,
    };
    f.locations.push([
      x.id,
      revenue,
      x.last.profit - (x.prepaid || 0),
      parcels,
      returns,
      penalty,
      cost,
    ]);
    x.prepaid = 0;
  }
  for (const x of o.locations.filter((x) => x.closed && x.prepaid)) {
    f.locations.push([x.id, 0, -x.prepaid, 0, 0, 0, 0]);
    x.prepaid = 0;
  }
  f.metrics = {
    Открыто: list.length,
    Посылок: f.volume,
    "Вместимость управления": pointLimit(o),
  };
}
function allocateSites(b, f) {
  if (!f.locations?.length) return;
  const sites = b.op.locations,
    charges = f.profit - sumBy(f.locations, (r) => r[2]);
  const count = f.locations.filter(
    (r) => !sites.find((x) => x.id === r[0]).closed,
  ).length;
  let i = 0;
  for (const r of f.locations) {
    const site = sites.find((x) => x.id === r[0]);
    if (count && site.closed) {
      site.profit += r[2];
      continue;
    }
    const divisor = count || f.locations.length;
    r[2] +=
      Math.round((charges * (i + 1)) / divisor) -
      Math.round((charges * i) / divisor);
    i++;
    site.profit += r[2];
    if (site.closed) continue;
    site.last.profit = r[2];
    site.last.expense = r[1] - r[2];
  }
}
function networkReport(b) {
  const sites = b.op.locations || [],
    selected = ui(b).branch || 0;
  const rows = reportRows(b).map((r) => {
    if (!selected) return r;
    const item = r.locations?.find((x) => x[0] === selected);
    return {
      day: r.day,
      revenue: item?.[1] || 0,
      profit: item?.[2] || 0,
      direct: item ? item[6] : r.locations ? 0 : undefined,
    };
  });
  const periodRows = reportRows(b);
  const totals = sites
    .map((x) => ({
      name: x.name,
      value: sumBy(
        periodRows,
        (r) => r.locations?.find((y) => y[0] === x.id)?.[2] || 0,
      ),
    }))
    .sort((a, z) => z.value - a.value);
  return {
    rows,
    html:
      choice(
        "branch",
        "Отчёт по адресу",
        ["Вся сеть", ...sites.map((x) => x.name)],
        selected,
      ) +
      doBtn("Показать", "filter") +
      line(
        b.type === "pickup" ? "Посылки за период" : "Поездки за период",
        sumBy(periodRows, (r) =>
          sumBy(r.locations || [], (x) =>
            !selected || x[0] === selected ? x[3] : 0,
          ),
        ),
      ) +
      (totals.length
        ? line("Лучший · " + totals[0].name, signed(totals[0].value)) +
          line("Худший · " + totals.at(-1).name, signed(totals.at(-1).value)) +
          line(
            "Средняя прибыль по адресам",
            signed(sumBy(totals, (x) => x.value) / totals.length),
          )
        : "") +
      note(
        "Общие затраты и налог распределены поровну между действующими адресами. Закрытые точки остаются в истории.",
      ),
  };
}
function pointCommand(b, id, v) {
  const o = b.op,
    locations = points(o);
  if (id === "open") {
    const z = districts[v.place];
    if (
      !z ||
      (v.opening && !validInt(v.opening, state.day, state.day + 365)) ||
      !PICKUP_NETWORKS[v.network] ||
      (v.pointName && locations.some((x) => x.name === v.pointName)) ||
      o.points >= pointLimit(o) ||
      !transact(b, z[4], "Ремонт перед открытием", "asset")
    )
      return false;
    locations.push(makePoint(o, v.place, v.network, v.pointName));
    locations.at(-1).opened = v.opening || state.day;
    o.points++;
    ui(b).tab = "network";
    return "Договор подписан. Первая смена в день " + locations.at(-1).opened;
  }
  if (id === "region") {
    if (!transact(b, 10000, "Региональный офис")) return false;
    o.regional++;
    return "Управление ещё шестью точками";
  }
  const [action, key] = id.split("-"),
    x = locations.find((t) => t.id === Number(key));
  if (!x || x.closed) return false;
  function localExpense(amount, reason) {
    if (!transact(b, amount, reason)) return false;
    x.prepaid = (x.prepaid || 0) + amount;
    return true;
  }
  if (
    action === "shift" &&
    validInt(v["hours" + key], 0, 2) &&
    validInt(v["workers" + key], 1, 12)
  ) {
    const n = v["workers" + key];
    if (!localExpense(Math.max(0, n - x.staff) * 2900, "Подбор операторов"))
      return false;
    x.staff = n;
    x.hours = v["hours" + key];
    return "График обновлён · " + x.name;
  }
  if (
    action === "manage" &&
    !x.manager &&
    localExpense(2500, "Назначение управляющего")
  ) {
    x.manager = true;
    return "Управляющий будет следить за оборудованием";
  }
  if (action === "close" && localExpense(x.rent * 2, "Расторжение аренды")) {
    x.closed = state.day;
    o.points--;
    return "Точка закрыта. История сохранена";
  }
  if (
    action === "extend" &&
    !x.expanded &&
    transact(b, 9000, "Расширение зоны хранения", "asset")
  ) {
    x.expanded = true;
    return "Вместимость увеличена до 230";
  }
  if (
    ["room", "gear"].includes(action) &&
    x[action] < 100 &&
    localExpense(action === "room" ? 3600 : 5000, "Ремонт · " + x.name)
  ) {
    x[action] = 100;
    return "Состояние восстановлено";
  }
}
function pointDesk(b) {
  const o = b.op,
    locations = points(o);
  return workbench(
    b,
    [
      ["network", "Мои точки"],
      ["open", "Подбор места"],
      ["region", "Дирекция"],
    ],
    (tab) => {
      if (tab === "region")
        return card(
          "Управление сетью",
          line("Точек / доступно", o.points + " / " + pointLimit(o)) +
            note(
              "Основатель ведёт три точки. Каждый местный управляющий освобождает одно место. Региональный офис обслуживает ещё шесть адресов за 3 000 ₽/д.",
            ) +
            doBtn("Открыть офис · 10 000 ₽", "region"),
        );
      if (tab === "open")
        return card(
          "Сравнение районов",
          districts
            .map(
              ([name, pop, flow, rent, price, , competition, growth]) =>
                "<h3>" +
                name +
                "</h3>" +
                note(
                  pop +
                    " жителей · " +
                    flow +
                    " посетителей до конкуренции. Конкуренты забирают " +
                    pct(1 - competition) +
                    " потока. Рост за год до " +
                    pct(growth),
                ) +
                line("Аренда/д. · ремонт", money(rent) + " · " + money(price)),
            )
            .join("") +
            note(
              "Дополнительная точка в том же районе делит спрос. Первый оператор включён в штат за 1 450 ₽/д.",
            ) +
            titleField("pointName", "Имя точки") +
            choice(
              "place",
              "Район",
              districts.map((z) => z[0] + " · " + money(z[4])),
            ) +
            choice(
              "network",
              "Договор",
              PICKUP_NETWORKS.map(
                (n) =>
                  n.id.toUpperCase() +
                  " · " +
                  pct(n.rate) +
                  " от чека, до " +
                  money(n.cap),
              ),
            ) +
            field("opening", "Первая смена · 0 = сегодня", 0) +
            note(
              "Ремонт оплачивается при подписании. Аренда и зарплаты начисляются с первой смены.",
            ) +
            doBtn(
              "Оплатить ремонт и открыть",
              "open",
              o.points >= pointLimit(o),
            ),
        );
      return (
        card(
          "Сеть",
          line(
            "Работают / планируются",
            locations.filter((x) => !x.closed && x.opened <= state.day).length +
              " / " +
              locations.filter((x) => !x.closed && x.opened > state.day).length,
          ) +
            line(
              "Обработано за всё время",
              sumBy(locations, (x) => x.parcels),
            ) +
            line("Зарплаты за смену", money(pointPay(o))) +
            btn("Подобрать адрес", "jump:open"),
        ) +
        locations
          .map((x) =>
            card(
              x.name,
              note(
                districts[x.zone][0] +
                  " · " +
                  PICKUP_NETWORKS[x.network].id.toUpperCase() +
                  " · с дня " +
                  x.opened +
                  (x.closed ? " · закрыт в день " + x.closed : ""),
              ) +
                line("Прибыль за всё время", signed(x.profit)) +
                (x.last
                  ? line(
                      "Заявки / выдано / возвраты",
                      [x.last.arrivals, x.last.parcels, x.last.returns].join(
                        " / ",
                      ),
                    ) +
                    line("Штрафы", money(x.last.penalty)) +
                    line(
                      "Выручка / затраты",
                      money(x.last.revenue) + " / " + money(x.last.expense),
                    ) +
                    line("Итог смены", signed(x.last.profit))
                  : "") +
                (x.closed
                  ? ""
                  : line("Оценка сервиса", x.rating + " / 100") +
                    line("Аренда в сутки", money(x.rent)) +
                    field(
                      "workers" + x.id,
                      "Операторы · найм 2 900 ₽/чел.",
                      x.staff,
                      1,
                      12,
                    ) +
                    choice(
                      "hours" + x.id,
                      "График",
                      ["10 часов", "14 ч · +450 ₽/д.", "24 ч · +900 ₽/д."],
                      x.hours,
                    ) +
                    doBtn("Назначить смену", "shift-" + x.id) +
                    note(
                      "Состояние зала " +
                        x.room +
                        "% · потеря потока " +
                        pct((100 - x.room) * 0.003) +
                        ". Сканеры " +
                        x.gear +
                        "% · потеря мощности " +
                        pct((100 - x.gear) * 0.0055) +
                        ". Износ повышает риск утраты.",
                    ) +
                    buttons(
                      doBtn("Зал · 3 600 ₽", "room-" + x.id, x.room === 100) +
                        doBtn(
                          "Сканеры · 5 000 ₽",
                          "gear-" + x.id,
                          x.gear === 100,
                        ),
                    ) +
                    buttons(
                      doBtn(
                        "Увеличить до 230 · 9 000 ₽ + 600 ₽/д.",
                        "extend-" + x.id,
                        x.expanded,
                      ) +
                        doBtn(
                          x.manager
                            ? "Управляющий назначен"
                            : "Управляющий · 2 500 ₽ + 680 ₽/д.",
                          "manage-" + x.id,
                          x.manager,
                        ),
                    ) +
                    note(
                      "Управляющий повышает мощность на 15% и ремонтирует сканеры ниже 60% за 5 000 ₽.",
                    ) +
                    doBtn(
                      "Закрыть точку · " + money(x.rent * 2),
                      "close-" + x.id,
                      false,
                      "danger",
                    )),
            ),
          )
          .join("")
      );
    },
  );
}
Object.assign(industries.pickup, {
  day: pointDay,
  finalize: allocateSites,
  desk: pointDesk,
  command: pointCommand,
  report: networkReport,
  hint: "Сначала сравни районы. Доход приносит выдача выкупленных заказов. Длинная очередь снижает рейтинг и ведёт к штрафам.",
});
