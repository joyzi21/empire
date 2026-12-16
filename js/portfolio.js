"use strict";
function groupBalance(list = state.businesses) {
  const t = { cash: 0, profit: 0, revenue: 0, assets: 0, liabilities: 0 };
  for (const b of list) {
    const pos = financialPosition(b),
      row = b.financeHistory?.at(-1);
    t.cash += b.account;
    if (row?.day === state.day - 1) {
      t.profit += row.profit;
      t.revenue += row.revenue;
    }
    t.assets += pos.assets - (b.op?.receivable || 0);
    t.liabilities += pos.liabilities - (b.op?.debt || 0);
  }
  return t;
}
const eventOrder = (x, y) =>
  x.urgency - y.urgency || x.at - y.at || x.b.id - y.b.id;
function priorityEvents(list = state.businesses) {
  const entries = [],
    d = state.day;
  for (const b of list) {
    const o = b.op,
      h = o?.house,
      local = [];
    function add(text, at = d, urgency = 1) {
      if (at >= d && at < d + 7) local.push({ text, at, urgency, b });
    }
    if (b.closed || b.account < 0)
      add("Проверь счёт и возобновление работы", d, 0);
    else if (distributable(b) < (b.last?.fixed || 0))
      add("Свободных средств меньше затрат на смену", d, 0);
    if (b.last?.incident && !b.closed) add(b.last.incident);
    if (b.goal?.status === "active") {
      const due = goalDeadline(b);
      add(
        "Срок цели «" + companyGoals[b.type][b.goal.kind].title + "»",
        due,
        due === d ? 0 : 1,
      );
    }
    if (b.type === "seller") {
      const empty = b.items.filter((x) => x.listed.length && !x.qty).length;
      if (empty) add("Карточек без запаса · " + empty);
      for (const lot of o?.inbound || [])
        add("Поставка · " + prod(lot.id).name, lot.due);
    }
    for (const x of h?.drops || []) {
      if (x.end) continue;
      if (x.funding) {
        if (dueCustomers(x) >= x.target)
          add("Цель сбора достигнута · " + x.name, d, 0);
        else add("Окончание сбора · " + x.name, x.deadline);
      } else {
        if (inProduction(x))
          add(
            "Ожидается партия · " + x.name,
            Math.max(...x.lines.map((l) => l.eta || x.launch)),
          );
        add("Релиз · " + x.name, x.launch, 2);
      }
    }
    for (const [i, s] of (h?.social || []).entries())
      if (s.campaign?.remaining)
        add(
          "Заканчивается кампания · " + media[i],
          d + s.campaign.remaining - 1,
          2,
        );
    for (const x of h?.retail || [])
      if (x.open && x.last?.profit < 0) add("Убыток магазина · " + x.name);
    for (const x of o?.locations || [])
      if (!x.closed) {
        if (x.opened) add("Открытие · " + x.name, x.opened);
        if (x.last?.profit < 0) add("Убыток · " + x.name, d, 2);
      }
    for (const c of b.agency?.contracts || [])
      add(
        "Сдать проект · " + (c.name || c.client || "агентство"),
        d + c.left - 1,
      );
    if (!local.length && b.last?.profit < 0)
      add("Убыток за смену · " + money(-b.last.profit), d, 2);
    const seen = new Set();
    for (const e of local.sort(eventOrder))
      if (!seen.has(e.text) && seen.size < 3) {
        entries.push(e);
        seen.add(e.text);
      }
  }
  return entries.sort(eventOrder);
}
function alertPanel(limit = 12) {
  const items = priorityEvents();
  const row = ({ b, at, text, urgency }) =>
    '<button class="event-link" data-action="detail:' +
    b.id +
    '"><small class="' +
    (!urgency ? "negative" : "") +
    '">' +
    (at === state.day ? "Сегодня" : "День " + at) +
    " · " +
    esc(b.name) +
    " №" +
    b.id +
    "</small><span>" +
    esc(text) +
    "</span></button>";
  return card(
    "Ближайшие 7 дней",
    items.length
      ? items.slice(0, limit).map(row).join("") +
          (items.length > limit
            ? screen === "calendar"
              ? "<details><summary>Все события</summary>" +
                items.slice(limit).map(row).join("") +
                "</details>"
              : btn(
                  "Ещё " + (items.length - limit) + " событий",
                  "go:calendar",
                  "secondary",
                )
            : "")
      : note("Срочных дел по компаниям нет."),
  );
}
function portfolio() {
  const t = groupBalance(),
    world = economy();
  const children = new Map();
  for (const x of state.businesses)
    if (x.parentId) {
      if (!children.has(x.parentId)) children.set(x.parentId, []);
      children.get(x.parentId).push(x);
    }
  function node(b) {
    const p = financialPosition(b);
    return (
      '<li><details class="branch"><summary>' +
      esc(b.name) +
      " №" +
      b.id +
      '<strong class="' +
      (b.last?.profit < 0 ? "negative" : "positive") +
      '">' +
      (b.last ? signed(b.last.profit) : "—") +
      "</strong></summary>" +
      (b.goal?.status === "active" ? goalMeter(b) : "") +
      line("Деньги", money(b.account)) +
      line("Выручка за день", money(b.last?.revenue || 0)) +
      line("Активы", money(p.assets)) +
      line("Обязательства", money(p.liabilities)) +
      line("Предложение при продаже", money(companyBid(b))) +
      line(
        "Прибыль к вложениям",
        b.invested ? pct(b.total / b.invested) : "—",
      ) +
      line("Доступно к выводу", money(distributable(b))) +
      field("move" + b.id, "Сумма, ₽", 0, 0, 1e13) +
      buttons(
        btn("Внести", "allocate:" + b.id, "secondary") +
          btn("Дивиденды", "dividend:" + b.id, "secondary") +
          btn("Управлять", "detail:" + b.id),
      ) +
      "</details>" +
      (children.has(b.id)
        ? "<ul>" + children.get(b.id).map(node).join("") + "</ul>"
        : "") +
      "</li>"
    );
  }
  return (
    heading(
      "Группа компаний",
      "Холдинг",
      "Последняя закрытая смена. Взаимные займы исключены из активов и обязательств группы.",
    ) +
    '<div class="grid two">' +
    stat("На счетах", money(t.cash)) +
    stat(
      "Чистая прибыль",
      signed(t.profit),
      t.profit < 0 ? "negative" : "positive",
    ) +
    stat("Выручка", money(t.revenue)) +
    stat("Капитал", signed(t.assets - t.liabilities)) +
    "</div>" +
    card(
      "Структура группы",
      line("Личные средства", money(state.cash)) +
        line("Активы / долги", money(t.assets) + " / " + money(t.liabilities)) +
        (state.businesses.length
          ? '<ul class="org">' +
            state.businesses
              .filter((x) => !x.parentId)
              .map(node)
              .join("") +
            "</ul>"
          : note("Здесь появятся твои компании и филиалы.")) +
        note(
          "Раскрой компанию для перевода. Кредиты, совместные заказы и услуги доступны в её разделе счёта.",
        ) +
        buttons(
          btn("Приобрести", "go:market") +
            btn("Каталог", "go:business", "secondary"),
        ),
    ) +
    alertPanel(5) +
    card(
      "Экономика · " + world.phase,
      line("Индекс спроса", pct(world.demand)) +
        line("Цены поставщиков", pct(world.supply)) +
        line("Ставка финансирования парка", pct(world.rate)) +
        note(
          "Индексы сравниваются с базовым уровнем. Сезон и конкуренция действуют дополнительно.",
        ),
    )
  );
}
function openingGuide(c) {
  const m = industries[c.id],
    hint =
      m?.hint ||
      (c.id === "resale"
        ? "Начни с одной машины и ремонта. Зарезервируй деньги на стоянку и зарплаты."
        : "Выбери проект по силам команде. Аванс нужно вернуть при срыве.");
  const fixed = m ? m.fixed + sumBy(m.roles, (x) => x[1]) : 0;
  const quote = ["resale", "ads"].includes(c.id)
    ? companyReserve(makeBusiness(c.id, state.nextId, openingReserve(c)))
    : null;
  return (
    c.desc +
    " Вход " +
    money(openingCost(c)) +
    ", резерв " +
    money(openingReserve(c)) +
    ". " +
    (fixed && c.id !== "pickup"
      ? "Базовые расходы с командой " +
        money(fixed) +
        "/д. до запуска операций. "
      : "") +
    (quote
      ? quote.purpose + ". К стартовому резерву стоит добавить " + money(quote.gap) + ". "
      : "") +
    hint +
    " При недостатке денег работа может остановиться. Расширяйся после устойчивой прибыли."
  );
}
function syncBack() {
  const tg = window.Telegram?.WebApp;
  if (!tg?.BackButton || (tg.isVersionAtLeast && !tg.isVersionAtLeast("6.1")))
    return;
  if (screen === "home" && !$("#modal").open) tg.BackButton.hide?.();
  else tg.BackButton.show?.();
}
function goBack() {
  if ($("#modal").open) {
    $("#modal").close();
    return;
  }
  go(["detail", "holding"].includes(screen) ? "business" : "home");
}
