"use strict";
// Keep the first three contractor indices stable for saved releases.
productionOptions.push(
  ["Профессиональное ателье · 150 шт./день", 150, 2, 10000, 1.05],
  ["Международный подрядчик · 4 000 шт./день", 4000, 6, 150000, 1.14],
  ["Собственный цех · 500 шт./день", 500, 1, 50000, 0.7],
);
const supplierMinimum = [1, 30, 100, 10, 1000, 1],
  reliability = [0.98, 0.96, 0.95, 0.99, 0.91, 0.99];
const paidUnit = (l) => l.deposit ?? l.price;
const dueCustomers = (d) =>
  sumBy(d.lines, (l) => (l.reserved || 0) * paidUnit(l));
const made = (l) => l.made ?? l.qty;
const missing = (l) => l.qty - made(l);
const inProduction = (d) => !d.end && !d.funding && d.lines.some(missing);
function scheduleLines(h, lines, mode, start, exclude) {
  const cap = productionOptions[mode][1],
    used = new Map();
  const allocate = (l, commit) => {
    let need = l.qty - (l.made || 0),
      day = Math.max(state.day, l.start);
    while (need > 0 && day <= state.day + 730) {
      const booked = used.get(day) || 0,
        fill = Math.min(cap - booked, need);
      used.set(day, booked + fill);
      need -= fill;
      day++;
    }
    if (commit) l.eta = day - 1;
    return need === 0;
  };
  for (const d of h.drops)
    if (d !== exclude && inProduction(d) && d.productionMode === mode)
      for (const l of d.lines) if (missing(l)) allocate(l, false);
  for (const l of lines) {
    l.made = 0;
    l.rework = 0;
    l.start = start + l.lead - Math.ceil(l.qty / cap) + 1;
    if (!allocate(l, true)) return false;
  }
  return true;
}
function fundOrder(b, x, f) {
  const h = b.op.house;
  if (!x?.funding || x.end || dueCustomers(x) < x.target || b.closed)
    return false;
  const free =
    b.account +
    (f?.principal || 0) -
    (b.op.debt || 0) -
    brandPreorderDebt(h) +
    dueCustomers(x);
  if (
    free < x.production ||
    !scheduleLines(h, x.lines, x.productionMode, Math.max(state.day, x.slot), x)
  )
    return false;
  if (f) f.principal -= x.production;
  else if (
    !transact(
      b,
      x.production,
      "Подтверждение пошива · " + x.name,
      "stock",
      dueCustomers(x),
    )
  )
    return false;
  x.funding = false;
  x.confirmed = state.day;
  return true;
}
function refundOrder(b, x, f) {
  if (!x?.funding || x.end) return false;
  const amount = dueCustomers(x);
  if (f) f.principal -= amount;
  else businessChange(b, -amount, "Возврат предзаказов · " + x.name, "refund");
  for (const l of x.lines) l.reserved = 0;
  x.preRefunded += amount;
  x.pre = 0;
  x.cancelled = true;
  x.end = state.day;
  x.funding = false;
  if (!f && b.account < 0) b.closed = true;
  return true;
}
function produce({ b, o, d, roll, f }) {
  const h = o.house,
    room = productionOptions.map((p) => p[1]);
  let output = 0;
  for (const x of h.drops) {
    if (x.end) continue;
    if (x.funding && d > x.deadline) {
      if (!x.autoConfirm || !fundOrder(b, x, f)) {
        refundOrder(b, x, f);
        f.incident = "Сбор завершён · авансы возвращены";
        continue;
      }
    }
    if (x.funding) continue;
    for (const l of x.lines) {
      if (l.made == null) continue;
      const i = x.productionMode;
      l.today = 0;
      if (missing(l) && d >= l.start && room[i]) {
        if (roll(700 + i) > reliability[i]) {
          f.incident = "Задержка подрядчика · " + x.name;
          room[i] = 0;
        } else {
          const n = Math.min(room[i], missing(l));
          const redo =
            n >= 50
              ? Math.floor(
                  n *
                    Math.max(0, 88 - l.quality - 2 * executiveSkill(h, 3)) *
                    0.0006,
                )
              : 0;
          room[i] -= n;
          l.today = n - redo;
          l.rework += redo;
          l.made += l.today;
          output += l.today;
        }
        if (missing(l) && l.eta <= d) l.eta = d + 1;
      }
      if (d > x.launch && l.reserved && missing(l)) {
        const lost = Math.min(
          l.reserved,
          Math.floor(
            l.reserved * Math.min(0.35, 0.03 * (d - x.launch)) +
              roll(424 + l.sku),
          ),
        );
        l.reserved -= lost;
        x.pre -= lost;
        f.principal -= lost * paidUnit(l);
        x.preRefunded += lost * paidUnit(l);
      }
    }
  }
  h.lastOutput = { day: d, room, output };
}
function collectOrders(b, x, f, room, share) {
  const h = b.op.house;
  for (const l of x.lines) {
    const item = h.products[l.sku],
      want = Math.floor(
        (garmentDemand(b, { ...item, quality: l.quality }, l.price) * 0.12) /
          Math.max(1, share * x.lines.length),
      );
    const n = Math.max(
      0,
      Math.min(
        room,
        (x.limit ?? Infinity) - x.pre,
        l.qty - l.sold - (l.reserved || 0),
        want,
      ),
    );
    l.reserved = (l.reserved || 0) + n;
    const paid = n * paidUnit(l);
    x.preReceived += paid;
    f.principal += paid;
    x.pre += n;
    room -= n;
  }
  if (x.funding && x.autoConfirm) fundOrder(b, x, f);
  return room;
}
function preorderControls() {
  return (
    '<details class="funding"><summary>Сбор средств до пошива · для предзаказов</summary>' +
    '<label><input id="raise" type="checkbox"> Сначала собрать авансы</label>' +
    note(
      "Подрядчик получает деньги после подтверждения. Аванс входит в долг до отгрузки. В конце срока неподтверждённая заявка отменяется с возвратом.",
    ) +
    choice("depositRate", "Предоплата", ["100%", "50%", "30%"]) +
    field("target", "Цель, ₽ · 0 = стоимость пошива", 0, 0, 1e10) +
    field("limit", "Лимит предзаказов · 0 = тираж", 0, 0, 1e6) +
    field("windowDays", "Срок сбора, дн.", 5, 1, 90) +
    '<label><input id="autoConfirm" type="checkbox"> Оплатить пошив автоматически при достижении цели</label></details>'
  );
}
function productionSummary(b, v, x) {
  const h = b.op.house,
    n = sumBy(x.lines, (l) => l.qty),
    gross = sumBy(x.lines, (l) => l.qty * l.price);
  const dev = sumBy(x.lines, (l) => {
    const p = h.products[l.sku];
    return p.development + p.sample - (p.assigned || 0);
  });
  const demand = Math.min(
    brandMarketCapacity(b).daily,
    sumBy(x.lines, (l) => garmentDemand(b, h.products[l.sku], l.price)) /
      x.lines.length,
  );
  const fee = 190 + v.channelBrand * 95;
  const cost = x.production + dev + x.ad + fee * n;
  const price = gross / n;
  return (
    (x.funding
      ? "До пошива собираем " + money(x.target) + " до дня " + x.deadline + ". "
      : "") +
    "Сейчас спишется " +
    money(x.ad + (x.funding ? 0 : x.production)) +
    ". Пошив " +
    money(x.production) +
    ", реклама " +
    money(x.ad) +
    ", разработка " +
    money(dev) +
    ". При полном выкупе выручка " +
    money(gross) +
    ", маржа до налогов, возвратов и штата " +
    pct((gross - cost) / gross) +
    ". Покрытие вложений " +
    (price > fee
      ? Math.ceil((x.production + dev + x.ad) / (price - fee)) + " шт."
      : "невозможно") +
    ". Ориентир спроса за день " +
    Math.floor(demand * 0.6) +
    "–" +
    Math.ceil(demand * 1.4) +
    " шт. Срок с очередью " +
    (x.ready - state.day) +
    " дн. Выход в день " +
    x.launch +
    ". Свободный остаток после оплаты " +
    money(distributable(b) - x.ad - (x.funding ? 0 : x.production)) +
    ". Оценка может измениться."
  );
}
function productionProjection(h, horizon, today = state.day) {
  const days = Array.from({ length: horizon }, () => ({
    planned: 0,
    launches: 0,
    room: productionOptions.map((x) => x[1]),
  }));
  for (const x of h.drops) {
    if (x.end || x.funding) continue;
    const launch = days[x.launch - today];
    if (launch) launch.launches++;
    for (const l of x.lines) {
      let need = missing(l);
      for (let i = Math.max(0, l.start - today); i < horizon && need > 0; i++) {
        const row = days[i],
          n = Math.min(need, row.room[x.productionMode]);
        row.room[x.productionMode] -= n;
        row.planned += n;
        need -= n;
      }
    }
  }
  return days;
}
function productionTimeline(plan, n, today) {
  const period = plan.slice(0, n),
    step = Math.ceil(n / 10),
    groups = [];
  for (let i = 0; i < n; i += step) {
    const rows = period.slice(i, i + step);
    groups.push({
      day: today + i,
      last: today + i + rows.length - 1,
      units: sumBy(rows, (x) => x.planned),
      launches: sumBy(rows, (x) => x.launches),
    });
  }
  const top = Math.max(1, ...groups.map((g) => g.units));
  return (
    '<div class="production-timeline">' +
    groups
      .map(
        (g) =>
          "<div><span>" +
          g.day +
          (g.last > g.day ? "–" + g.last : "") +
          '</span><meter min="0" max="' +
          top +
          '" value="' +
          g.units +
          '"></meter><b>' +
          g.units +
          (g.launches ? " · ◆ " + g.launches : "") +
          "</b></div>",
      )
      .join("") +
    "</div>" +
    note(
      "Дни и план пошива в штуках. ◆ обозначает число релизов. План учитывает частичные партии до брака и задержек.",
    ) +
    "<details><summary>Свободные места по дням</summary>" +
    productionOptions
      .map(([name, cap], k) => {
        const days = period.flatMap((v, i) =>
          v.room[k] < cap ? ["д. " + (today + i) + " · " + v.room[k]] : [],
        );
        return line(
          name,
          days.length
            ? days.slice(0, 20).join(", ") + (days.length > 20 ? " …" : "")
            : "свободно",
        );
      })
      .join("") +
    note(
      "Первые 20 занятых дней у каждого подрядчика. В остальные свободные дни доступна полная мощность.",
    ) +
    "</details>"
  );
}
function brandCalendar(b) {
  const h = b.op.house,
    today = state.day,
    n = ui(b).horizon || 30;
  const active = h.drops.filter((x) => !x.end);
  const lines = active.filter((x) => !x.funding).flatMap((x) => x.lines);
  const plan = productionProjection(h, Math.max(30, n));
  const horizon = (q) => sumBy(plan.slice(0, q), (r) => r.planned);
  const last = h.lastOutput;
  return (
    card(
      "План выпуска · день " + today,
      buttons(
        [7, 14, 30, 60, 90, 365]
          .map((i) =>
            doBtn(
              String(i),
              "horizon-" + i,
              false,
              n === i ? "primary" : "secondary",
            ),
          )
          .join(""),
      ) +
        productionTimeline(plan, n, today) +
        (n === 30
          ? ""
          : line("В течение 30 дн. · план", horizon(30) + " шт.")) +
        line("В течение " + n + " дн.", horizon(n) + " шт.") +
        line("Осталось произвести", sumBy(lines, missing)) +
        line(
          "Готовый остаток",
          sumBy(lines, (l) => made(l) - l.sold),
        ) +
        line("Долг покупателям", money(brandPreorderDebt(h))) +
        (last
          ? "<details><summary>Смена " +
            last.day +
            " · " +
            last.output +
            " шт.</summary>" +
            last.room
              .map((r, i) => line(productionOptions[i][0], "свободно " + r))
              .join("") +
            "</details>"
          : "") +
        h.products
          .filter((p) => !p.inspected)
          .map((p) => line(p.name, p.sample ? "На проверке" : "Эскиз"))
          .join("") +
        h.social
          .map((s, i) =>
            s.campaign?.remaining
              ? line(
                  media[i] + " · реклама",
                  "до дня " + (today + s.campaign.remaining - 1),
                )
              : "",
          )
          .join("") +
        (h.content || [])
          .filter((t) => t.day < today + n)
          .map((t) => line("Пост · " + media[t.channel], "день " + t.day))
          .join(""),
    ) +
    (active.length
      ? active
          .slice()
          .sort((a, z) => a.launch - z.launch)
          .map((x) => {
            const i = h.drops.indexOf(x),
              qty = sumBy(x.lines, (l) => l.qty),
              ready = x.funding ? 0 : sumBy(x.lines, made);
            return card(
              x.name,
              line("Обещанный выпуск", "день " + x.launch) +
                (x.paidPreorders
                  ? line(
                      "Собрано / возвращено",
                      money(x.preReceived) + " / " + money(x.preRefunded),
                    ) +
                    line(
                      "К выдаче / исполнено",
                      x.pre + " / " + x.preFulfilled,
                    ) +
                    line("Обязательства", money(dueCustomers(x))) +
                    line(
                      "Доля возвратов",
                      x.preReceived ? pct(x.preRefunded / x.preReceived) : "—",
                    )
                  : "") +
                (x.funding
                  ? brandMeter(
                      "До дня " + x.deadline + " · сбор",
                      dueCustomers(x),
                      x.target,
                    ) +
                    line("Пошив", money(x.production)) +
                    line(
                      "До цели",
                      money(Math.max(0, x.target - dueCustomers(x))),
                    ) +
                    buttons(
                      doBtn(
                        "Оплатить пошив",
                        "confirm-" + i,
                        dueCustomers(x) < x.target,
                      ) +
                        doBtn(
                          "Отменить и вернуть",
                          "refund-" + i,
                          false,
                          "secondary",
                        ),
                    )
                  : brandMeter("Готовность", ready, qty) +
                    x.lines
                      .map(
                        (l) =>
                          line(
                            h.products[l.sku].name,
                            made(l) +
                              " / " +
                              l.qty +
                              (missing(l) ? " · план " + l.eta : " · готово"),
                          ) +
                          line(
                            "За день / на доработке",
                            (l.today || 0) + " / " + (l.rework || 0),
                          ),
                      )
                      .join("")),
            );
          })
          .join("")
      : card("Нет партий", btn("Создать выпуск", "jump:launch")))
  );
}
function checkProduction(h, ok, nat) {
  ok(Array.isArray(h.drops));
  for (const d of h.drops) {
    ok(d && Array.isArray(d.lines) && d.lines.length > 0);
    if (d.funding != null)
      ok(
        typeof d.funding === "boolean" &&
          typeof d.autoConfirm === "boolean" &&
          [
            d.target,
            d.deadline,
            d.slot,
            d.limit,
            d.applied,
            d.production,
          ].every(nat) &&
          d.target > 0 &&
          productionOptions[d.productionMode] &&
          (!d.funding || (d.paidPreorders && !d.end)) &&
          d.lines.every((l) => l && l.made != null) &&
          (!d.paidPreorders || d.applied <= d.preReceived),
      );
    for (const l of d.lines)
      if (l?.made != null)
        ok(
          [l.start, l.made, l.eta, l.rework, l.deposit].every(nat) &&
            l.made >= l.sold &&
            l.made <= l.qty &&
            l.deposit > 0 &&
            l.deposit <= l.price &&
            (!d.funding || l.made === 0),
        );
    if (d.paidPreorders && d.applied != null)
      ok(
        d.preReceived === dueCustomers(d) + d.preRefunded + d.applied &&
          d.pre === sumBy(d.lines, (l) => l.reserved || 0) &&
          d.production === sumBy(d.lines, (l) => l.qty * l.unit),
      );
  }
  if (h.lastOutput)
    ok(
      nat(h.lastOutput.day) &&
        nat(h.lastOutput.output) &&
        Array.isArray(h.lastOutput.room) &&
        h.lastOutput.room.every(nat),
    );
}
