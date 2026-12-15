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
function transact(b, amount, reason, kind = "expense") {
  if (
    !b ||
    !validInt(amount, 0, 1e13) ||
    b.closed ||
    b.account < amount ||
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
  const rows = (b.cashJournal ??= []);
  rows.unshift([state.day, b.id, kind, reason, amount, b.account]);
  if (rows.length > 120) rows.length = 120;
  if (kind === "asset") b.invested = (b.invested || 0) - amount;
}
function postReport(b, r) {
  const row = {
    day: state.day,
    revenue: r?.revenue || 0,
    profit: r?.profit || 0,
  };
  if (r) {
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
  const step = Math.max(1, Math.ceil(rows.length / 120)),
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
              rows[i * step].day +
              " · " +
              money(v) +
              "</title></circle>",
          )
          .join("") +
        "</svg><small>Дни " +
        rows[0].day +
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
    liabilities =
      (b.op?.debt || 0) +
      (b.op?.deposits || 0) +
      (b.op?.finance || 0) + brandPreorderDebt(b.op?.house)+
      (b.type === "ads"
        ? sumBy(agency(b).contracts, (x) => x.advance || 0)
        : 0) +
      Math.max(0, -b.account);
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
            (n === -1 ? "Всё время" : n + " дн.") +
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
    line("На счёте сейчас", money(b.account)) +
    line(
      "Активы с деньгами",
      money(
        companyAssets(b) +
          b.account +
          liabilities -
          (b.type === "ads"
            ? sumBy(agency(b).contracts, (x) => x.advance || 0)
            : 0),
      ),
    ) +
    line("Обязательства", money(liabilities)) +
    line("Вложения с начала учёта", money(b.invested || 0)) +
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
 policy:"M4 5h16M4 12h16M4 19h16M8 3v4M16 10v4M10 17v4",
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  social:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
  design:'<path d="m4 17 12-12 3 3L7 20H4zm10-10 3 3"/>',
  launch:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  expansion:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18m0-18c-3 3-3 15 0 18"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>',
  archive:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16m-10 4h4"/>',
  staff:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12h18"/>',
  result:'<path d="M3 3v18h18M7 16l4-5 4 3 6-8"/>',
  cash:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-6 5h3"/>',
  create:'<path d="M12 4v16M4 12h16"/>'
};
function brandNavButton(id,label,active) {
  return '<button type="button" class="'+(active?"primary":"secondary")+'" data-action="jump:'+id+'" aria-current="'+(active?"page":"false")+'"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+(brandNavPaths[id]||"")+'</svg><span>'+esc(label)+'</span></button>';
}
function workbench(b, tabs, content) {
  const f = forecast(b),
    tab = ui(b).tab || tabs[0][0],
    model = industries[b.type];
  const menu = [...tabs,["policy","Поручения"], ["result", "Аналитика"], ["cash", "Счёт"]];
  const body =
    tab==="policy"?deskPolicy(b):tab === "result"
      ? analyticsPanel(b)
      : tab === "cash"
        ? accountPanel(b) +
          card(
            "Управление",
            line("Доступно для вывода", money(distributable(b))) +
              line("Оценка при продаже", money(companyBid(b))) +
              note(opLock(b)) +
              btn(b.closed ? "Возобновить" : "Пауза", "toggle", "secondary"),
          ) +
          projectPanel(b)
        : content(tab);
  return (
    '<div class="industry desk'+(b.type==="fashion"?" brand-desk":"")+'">' +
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
        b.type==="fashion"?brandNavButton(id,t,id===tab):btn(t, "jump:" + id, id === tab ? "primary" : "secondary"),
      )
      .join("") +
    "</nav>" +
    (tab === tabs[0][0] ? note(model.hint) : "") +
    body +
    (tab === "result" || tab === "cash"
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
  if(id==="policy"||id==="stopPolicy")return policyCommand(b,id,input);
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
