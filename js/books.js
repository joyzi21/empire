"use strict";
const uiState = new WeakMap();
function ui(b) {
  if (!uiState.has(b)) uiState.set(b, {});
  return uiState.get(b);
}
const card = (title, body) =>
  '<section class="panel">' +
  (title ? "<h3>" + esc(title) + "</h3>" : "") +
  body +
  "</section>";
const note = (s) => '<p class="muted">' + esc(s) + "</p>";
const buttons = (html) => '<div class="row">' + html + "</div>";
const choice = (id, title, values, value = 0) =>
  "<label>" +
  esc(title) +
  '<select id="' +
  id +
  '">' +
  values
    .map(
      (v, i) =>
        '<option value="' +
        i +
        '" ' +
        (i === value ? "selected" : "") +
        ">" +
        esc(v) +
        "</option>",
    )
    .join("") +
  "</select></label>";
const field = (id, label, value, min = 0, max = 1e7) =>
  "<label>" +
  esc(label) +
  '<input type="number" id="' +
  id +
  '" min="' +
  min +
  '" max="' +
  max +
  '" value="' +
  value +
  '"></label>';
const titleField = (id, label) =>
  "<label>" +
  esc(label) +
  '<input id="' +
  id +
  '" maxlength="36" placeholder="Название"></label>';
function formValues() {
  return Object.fromEntries(
    [...document.querySelectorAll("#view input[id],#view select[id]")].map(
      (n) => [
        n.id,
        n.type === "checkbox"
          ? n.checked
          : n.type === "number" || n.tagName === "SELECT"
            ? Number(n.value)
            : n.value.trim().replace(/[<>"\\]/g, ""),
      ],
    ),
  );
}
const validInt = (n, min = 0, max = 1e7) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const doBtn = (label, id, disabled = false, style = "primary") =>
  btn(label, "do:" + id, style, disabled);
function transact(b, amount, reason, kind = "expense", funded = 0) {
  if (
    !b ||
    !validInt(amount, 0, 1e13) ||
    b.closed ||
    b.account < amount ||
    (b.op?.house && amount > distributable(b) + funded) ||
    saveProblem ||
    !saveOK
  )
    return false;
  businessChange(b, -amount, reason, kind);
  if (kind === "expense") b.op.spent += amount;
  if (kind === "asset") b.op.book += amount;
  return true;
}
function occupiedAfterOrder(b, n) {
  const s = depots(b);
  return occupied(b, b.op.destination) + n > s[b.op.destination].cap;
}
function recordCash(b, amount, reason, kind) {
  if (b.cashDay?.day !== state.day)
    b.cashDay = { day: state.day, flow: 0, capex: 0, internal: 0, owner: 0 };
  const day = b.cashDay;
  if (["asset", "fleet"].includes(kind)) day.capex -= amount;
  else if (kind === "loan" || kind === "investment")
    day.financing = (day.financing || 0) + amount;
  else if (kind === "internal") day.internal += amount;
  else if (kind === "equity") day.owner += amount;
  else day.flow += amount;
  const rows = (b.cashJournal ??= []);
  rows.unshift([state.day, b.id, kind, reason, amount, b.account]);
  if (rows.length > 120) rows.length = 120;
  if (kind === "asset") b.invested = (b.invested || 0) - amount;
}
function financialPosition(b) {
  const o = b.op,
    advances = brandPreorderDebt(o?.house) + agencyAdvances(b);
  const liabilities =
    (o?.debt || 0) +
    (o?.finance || 0) +
    (o?.deposits || 0) +
    advances +
    Math.max(0, -b.account);
  const equity =
    companyAssets(b) + b.account - (b.type === "ads" ? advances : 0);
  const inventory =
    (b.stockValue || 0) +
    (o?.house ? industries.fashion.assets(o) + advances : 0) +
    sumBy(o?.inbound || [], (x) => x.qty * x.price);
  return {
    assets: equity + liabilities,
    liabilities,
    advances,
    equity,
    inventory,
    working: Math.max(0, b.account) + inventory - liabilities,
  };
}
function rollupHistory(rows) {
  // Keep the most recent 100+ daily observations, aggregate complete earlier years.
  if (rows.length < 200 || rows.at(-200).from != null) return;
  const first = rows.length - 200,
    part = rows.slice(first, first + 100);
  if (part.at(-1).day - part[0].day !== 99) return;
  const block = { from: part[0].day, day: part.at(-1).day };
  for (const k of [
    "revenue",
    "profit",
    "direct",
    "tax",
    "payroll",
    "promotion",
    "flow",
    "capex",
    "internal",
    "owner",
    "financing",
    "operating",
  ])
    if (part.every((r) => Number.isSafeInteger(r[k])))
      block[k] = sumBy(part, (r) => r[k]);
  if (block.profit == null || block.revenue == null) return;
  for (const [key, n] of [
    ["sales", 2],
    ["locations", 1],
  ]) {
    const buckets = new Map();
    for (const r of part)
      for (const x of r[key] || []) {
        const id = JSON.stringify(x.slice(0, n)),
          prev = buckets.get(id);
        if (!prev) buckets.set(id, x.slice());
        else for (let i = n; i < x.length; i++) prev[i] += x[i];
      }
    if (buckets.size) block[key] = [...buckets.values()];
  }
  rows.splice(first, 100, block);
}
function reportExtras(b, rows, period) {
  const complete = rows.length && rows.every((r) => r.flow != null);
  const delta =
    period > 0 && rows.length === period && rows[0]?.flow != null
      ? financeHistory(b).filter(
          (x) => x.day >= state.day - 2 * period && x.day < state.day - period,
        )
      : [];
  const total = (k) => sumBy(rows, (x) => x[k]);
  return (
    (delta.length === period && !delta.some((x) => x.from)
      ? line(
          "Выручка к прошлому периоду",
          signed(total("revenue") - sumBy(delta, (x) => x.revenue)),
        ) +
        line(
          "Прибыль к прошлому периоду",
          signed(total("profit") - sumBy(delta, (x) => x.profit)),
        )
      : "") +
    (complete
      ? line("Операционный поток", signed(total("flow"))) +
        line("Капитальные затраты", money(total("capex"))) +
        line("Внутренние переводы", signed(total("internal"))) +
        line("Переводы владельца", signed(total("owner"))) +
        (rows.every((r) => r.financing != null)
          ? line("Кредиты и инвестиционные раунды", signed(total("financing")))
          : "") +
        ["payroll", "promotion", "operating"]
          .map((k, i) =>
            rows.every((r) => r[k] != null)
              ? line(
                  ["Оплата труда", "Продвижение", "Операционная прибыль"][i],
                  signed(total(k)),
                )
              : "",
          )
          .join("")
      : "") +
    (rows.some((x) => x.from)
      ? note(
          "Старые периоды сведены в блоки по 100 дней. Итоги включают все операции.",
        )
      : "")
  );
}
function postReport(b, r) {
  const row = {
    day: state.day,
    revenue: r?.revenue || 0,
    profit: r?.profit || 0,
  };
  if (r) {
    const t = b.cashDay;
    if (t?.day === state.day) {
      row.flow = t.flow - (r.financing || 0) + (r.capex || 0);
      row.capex = t.capex + (r.capex || 0);
      row.internal = t.internal;
      row.owner = t.owner;
      row.financing = (t.financing || 0) + (r.financing || 0);
    }
    if (r.payroll != null || r.wages != null)
      row.payroll = Math.round(r.payroll ?? r.wages);
    if (r.promotion != null || Number.isFinite(r.ads))
      row.promotion = Math.round(r.promotion ?? r.ads);
    if (b.op) row.operating = r.profit + (r.tax || 0) + (r.interest || 0);
    row.direct =
      r.direct ??
      Math.round(
        (r.inventory || 0) + (r.cost || 0) + (r.fee || 0) + (r.ship || 0),
      );
    row.tax = r.tax || 0;
    if (r.sales) row.sales = r.sales;
    if (r.locations) row.locations = r.locations;
  }
  return row;
}
function reportChart(rows, key, label, color) {
  const step = Math.max(1, Math.ceil(rows.length / 60)),
    data = [];
  for (let i = 0; i < rows.length; i += step)
    data.push(sumBy(rows.slice(i, i + step), (r) => r[key]));
  const hi = Math.max(1, ...data),
    lo = Math.min(0, ...data),
    y = (n) => 95 - (80 * (n - lo)) / (hi - lo);
  const x = (i) =>
    data.length === 1 ? 150 : 6 + (288 * i) / (data.length - 1);
  const values = data.map((v, i) => x(i) + "," + y(v)).join(" ");
  return (
    '<figure class="book-plot" data-chart="' +
    key +
    '"><figcaption>' +
    esc(label) +
    " <strong>" +
    money(sumBy(data, (x) => x)) +
    "</strong></figcaption>" +
    (data.length
      ? '<svg viewBox="0 0 300 108" role="img" aria-label="' +
        esc(label) +
        '"><path d="M6 ' +
        y(0) +
        'H294" stroke="#596576"/><polyline points="' +
        values +
        '" fill="none" stroke="' +
        color +
        '" stroke-width="2"/>' +
        data
          .map(
            (v, i) =>
              '<circle fill="' +
              (v < 0 ? "#ff8787" : color) +
              '" cx="' +
              x(i) +
              '" cy="' +
              y(v) +
              '" r="2.6"><title>День ' +
              (rows[i * step].from ?? rows[i * step].day) +
              (step > 1 || rows[i * step].from
                ? "–" + rows[Math.min((i + 1) * step, rows.length) - 1].day
                : "") +
              " · " +
              money(v) +
              "</title></circle>",
          )
          .join("") +
        '</svg><label class="plot-cursor"><output aria-live="polite">Проведи по шкале</output><input type="range" min="0" max="' +
        (data.length - 1) +
        '" value="0" aria-label="Период · ' +
        esc(label) +
        '"></label><small>Дни ' +
        (rows[0].from ?? rows[0].day) +
        "–" +
        rows.at(-1).day +
        " · от " +
        money(Math.min(...data)) +
        " до " +
        money(Math.max(...data)) +
        (step > 1 ? " · блоки по " + step + " дн." : "") +
        "</small>"
      : note("Нет закрытых дней")) +
    "</figure>"
  );
}
function reportRows(b) {
  const period = analyticsPeriods[b.id] || 30;
  return financeHistory(b).filter(
    (r) => r.day < state.day && (period < 0 || r.day >= state.day - period),
  );
}
function analyticsPanel(b) {
  const period = analyticsPeriods[b.id] || 30,
    model = b.op && industries[b.type],
    report = model?.report?.(b);
  const rows = report?.rows || reportRows(b),
    sales = sumBy(rows, (r) => r.revenue),
    net = sumBy(rows, (r) => r.profit),
    direct = sumBy(rows, (r) => r.direct || 0),
    pos = financialPosition(b);
  const tax = sumBy(rows, (x) => x.tax || 0);
  const taxes = rows.length && rows.every((x) => x.tax !== undefined);
  const full = rows.every((r) => r.direct !== undefined);
  return (
    '<section class="panel analytics"><h3>Результаты по закрытым дням</h3>' +
    buttons(
      [7, 30, 100, -1]
        .map(
          (n) =>
            '<button class="' +
            (period === n ? "primary" : "secondary") +
            '" data-period="' +
            n +
            '">' +
            (n === -1
              ? "Всё время"
              : n === 100
                ? "100 дн. · год"
                : n + " дн.") +
            "</button>",
        )
        .join(""),
    ) +
    (report?.html || "") +
    reportChart(rows, "revenue", "Выручка", "#76a9fa") +
    reportChart(rows, "profit", "Чистая прибыль", "#72d6a5") +
    (full
      ? line("Прямые затраты", money(direct)) +
        line("Валовая прибыль", signed(sales - direct)) +
        (taxes
          ? line(
              "Прочие расходы до налога",
              money(sales - direct - net - tax),
            ) +
            line("Прибыль до налога", signed(net + tax)) +
            line("Налог", money(tax))
          : line("Остальные расходы и налог", money(sales - direct - net)))
      : note(
          "Для части дней или выбранного среза детализация затрат недоступна.",
        )) +
    (full && sales
      ? line("Валовая маржа", pct((sales - direct) / sales))
      : "") +
    reportExtras(b, rows, period) +
    line("На счёте сейчас", money(b.account)) +
    line("Активы с деньгами", money(pos.assets)) +
    line("Товары и партии в работе", money(pos.inventory)) +
    line("Обязательства", money(pos.liabilities)) +
    line("В том числе авансы", money(pos.advances)) +
    line("Оборотный капитал¹", signed(pos.working)) +
    line("Собственный капитал", signed(pos.equity)) +
    line("Вложения с начала учёта", money(b.invested || 0)) +
    (b.invested
      ? line("Прибыль к вложениям за всё время", pct(b.total / b.invested))
      : "") +
    note(
      "¹ Деньги и учтённые товарные запасы за вычетом обязательств. Оценка приближённая. Операционный поток исключает капитальные затраты, переводы, внешние займы компании и инвестиционные раунды.",
    ) +
    note(
      "Прибыль учитывает расходы и износ. Закупки, ввод капитала, займы и переводы меняют остаток на счёте. Баланс показан по всей компании.",
    ) +
    "<details><summary>Движение денег · последние 120 операций</summary>" +
    (b.cashJournal || [])
      .map(([d, id, kind, name, amount]) =>
        line("День " + d + " · №" + id + " · " + name, signed(amount)),
      )
      .join("") +
    "</details></section>"
  );
}
function commandGroup(b, match) {
  const groups = new Map();
  for (const c of operationCommands(b).filter(match)) {
    if (!groups.has(c.group)) groups.set(c.group, []);
    groups
      .get(c.group)
      .push(
        btn(
          c.label + (c.price ? " · " + money(c.price) : ""),
          "op:" + c.id,
          c.disabled ? "secondary" : "primary",
          c.disabled,
        ),
      );
  }
  return [...groups].map(([g, v]) => card(g, buttons(v.join("")))).join("");
}
const brandNavPaths = {
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  policy: "M4 5h16M4 12h16M4 19h16M8 3v4M16 10v4M10 17v4",
  overview:
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  social:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
  design: '<path d="m4 17 12-12 3 3L7 20H4zm10-10 3 3"/>',
  launch: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  expansion:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18m0-18c-3 3-3 15 0 18"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>',
  archive:
    '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16m-10 4h4"/>',
  staff:
    '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12h18"/>',
  result: '<path d="M3 3v18h18M7 16l4-5 4 3 6-8"/>',
  cash: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-6 5h3"/>',
  create: '<path d="M12 4v16M4 12h16"/>',
};
function brandNavButton(id, label, active) {
  return (
    '<button type="button" class="' +
    (active ? "primary" : "secondary") +
    '" data-action="jump:' +
    id +
    '" aria-current="' +
    (active ? "page" : "false") +
    '"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    (brandNavPaths[id] || "") +
    "</svg><span>" +
    esc(label) +
    "</span></button>"
  );
}
function workbench(b, tabs, content) {
  const f = forecast(b),
    tab = ui(b).tab || tabs[0][0];
  const menu = [
    ...tabs,
    goalTab(b),
    ["policy", "Поручения"],
    ["result", "Аналитика"],
    ["cash", "Счёт"],
  ];
  const body =
    tab === "policy"
      ? deskPolicy(b)
      : tab === "result"
        ? analyticsPanel(b)
        : tab === "cash"
          ? accountPanel(b, f) +
            card(
              "Управление",
              line("Доступно для вывода", money(distributable(b))) +
                line("Оценка при продаже", money(companyBid(b))) +
                note(opLock(b)) +
                btn(b.closed ? "Возобновить" : "Пауза", "toggle", "secondary"),
            ) +
            projectPanel(b)
          : tab === "goals"
            ? goalsPanel(b, menu, f)
            : content(tab);
  return (
    '<div class="industry desk' +
    (b.type === "fashion" ? " brand-desk" : "") +
    '">' +
    btn("← Компании", "go:business", "secondary") +
    heading("Компания №" + b.id, b.name) +
    '<div class="desk-stats">' +
    stat("Счёт", money(b.account)) +
    stat(
      "Итог прошлого дня",
      b.last ? signed(b.last.profit) : "—",
      b.last?.profit < 0 ? "negative" : "positive",
    ) +
    "</div>" +
    (b.closed || b.last?.incident
      ? '<div class="notice">' +
        esc(
          b.closed
            ? "Работа остановлена. Проверь счёт и возобнови работу."
            : b.last.incident,
        ) +
        "</div>"
      : "") +
    '<nav class="desk-nav">' +
    menu
      .map(([id, t]) =>
        b.type === "fashion"
          ? brandNavButton(id, t, id === tab)
          : btn(t, "jump:" + id, id === tab ? "primary" : "secondary"),
      )
      .join("") +
    "</nav>" +
    goalSummary(b, menu, tab, f) +
    shiftReview(b, menu, tab) +
    body +
    (tab === "result" || tab === "cash" || tab === "goals"
      ? ""
      : card(
          "Если завершить день сейчас",
          line("Ожидаемая выручка", money(f.revenue)) +
            line("Ожидаемая прибыль", signed(f.profit)) +
            line("Изменение счёта при расчёте", signed(f.cashDelta)) +
            note(f.incident || "Спрос и непредвиденные расходы изменят итог."),
        )) +
    "</div>"
  );
}
function reportAction(b, id, input) {
  if (id === "filter") {
    Object.assign(ui(b), input);
    return "Отчёт обновлён";
  }
  if (saveProblem || !saveOK) return false;
  if (id === "policy" || id === "stopPolicy")
    return policyCommand(b, id, input);
  if (id === "outlet") return openSite(b, input);
  return industries[b.type].command?.(b, id, input);
}
function metricCard(f) {
  return card(
    "Расчёт смены",
    Object.entries(f.metrics)
      .map(([k, v]) => line(k, v))
      .join(""),
  );
}
function teamDesk(b) {
  return (
    card(
      "Смена и оплата",
      note(
        "Найм стоит два дневных оклада. Сокращение — один. Затраты на команду списываются каждый день.",
      ),
    ) +
    commandGroup(b, (c) => /^(hire|fire)/.test(c.id)) +
    card(
      "Производительность",
      note(
        "Обучение даёт +10% к производительности. Каждый процент износа снижает её на 0,5%. Обслуживание устраняет износ. Управляющий организует ремонт при износе 60%. Для найма управляющего нужно пять прибыльных смен. Для каждого следующего обучения нужны ещё две такие смены.",
      ),
    ) +
    commandGroup(b, (c) => ["train", "repair", "manager"].includes(c.id))
  );
}
