"use strict";
function go(s) {
  screen = s;
  detailId = null;
  location.hash = s;
  render();
  window.scrollTo(0, 0);
}
function openDetail(id) {
  shopCategory = "Все";
  detailId = Number(id);
  screen = "detail";
  location.hash = "business";
  render();
  window.scrollTo(0, 0);
}
function heading(a, b, c = "") {
  return `<div class="page-heading"><div><div class="eyebrow">EMPIRE / ${esc(a)}</div><h1>${esc(b)}</h1>${c ? `<p>${esc(c)}</p>` : ""}</div></div>`;
}
function btn(text, action, cls = "primary", disabled = false) {
  return `<button type="button" class="${cls}" data-action="${esc(action)}" ${disabled ? "disabled" : ""}>${esc(text)}</button>`;
}
const tileIcon = (k) => `<div class="icon-tile">${icon(k)}</div>`,
  stat = (label, val, cls = "") =>
    `<div class="stat"><small>${esc(label)}</small><strong class="${cls}">${esc(val)}</strong></div>`,
  section = (t, a = "") =>
    `<div class="section-head"><h2>${esc(t)}</h2>${a}</div>`,
  line = (label, val, cls = "") =>
    `<div class="list-row"><div class="copy">${esc(label)}</div><div class="value ${cls}">${esc(val)}</div></div>`;
function chart() {
  let a = state.history.slice(-12);
  if (a.length === 1) a = [a[0], a[0]];
  let min = Math.min(...a),
    max = Math.max(...a),
    span = Math.max(100, max - min);
  const coords = a.map((n, i) => [
    (i / (a.length - 1)) * 300,
    88 - ((n - min) / span) * 70,
  ]);
  const d = coords
    .map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1))
    .join(" ");
  return `<svg viewBox="0 0 300 105" role="img" aria-label="История капитала"><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#72d6a5" stop-opacity=".27"/><stop offset="1" stop-color="#72d6a5" stop-opacity="0"/></linearGradient></defs><path d="M0 25H300M0 55H300M0 85H300" stroke="#ffffff16" stroke-dasharray="3 5"/><path d="${d} L300 105H0Z" fill="url(#fill)"/><path d="${d}" stroke="#72d6a5" fill="none" stroke-width="2.5" stroke-linecap="round"/><circle cx="${coords.at(-1)[0]}" cy="${coords.at(-1)[1]}" r="3" fill="#72d6a5"/></svg>`;
}
function businessRow(b) {
  const f = forecast(b),
    c = cat(b.type);
  return `<div class="list-row">${tileIcon(c.icon)}<div class="copy"><b>${esc(b.name)}</b><small>Счёт: ${money(b.account || 0)}</small><small>Ур. ${b.level} · ${b.closed ? "Приостановлен" : c.category}</small></div><div class="value ${f.profit >= 0 ? "positive" : "negative"}">${signed(f.profit)}<div class="tiny muted">/ день, прогноз</div></div>${btn("→", "detail:" + b.id, "secondary")}</div>`;
}
function liquiditySummary() {
  const job = JOBS.find((j) => j.id === state.job),
    wages = dailyWage(job),
    personalDelta = wages - living(),
    rows = [];
  for (const b of state.businesses) {
    const f = forecast(b),
      cashDelta = Number.isFinite(f.cashDelta)
        ? f.cashDelta
        : f.profit +
          (special(b) || inventory(b) || foodBusiness(b)
            ? (f.cost || 0) + (foodBusiness(b) ? f.waste || 0 : 0)
            : 0);
    const outflow = Math.max(0, -cashDelta),
      dayCount = outflow ? Math.floor(Math.max(0, b.account) / outflow) : null;
    const minOp = (f.fixed || 0) + (foodBusiness(b) ? 0 : f.ads || 0);
    if (
      (!b.closed && (f.blocked || f.adDeferred || b.account < minOp)) ||
      b.account < 0 ||
      (dayCount !== null && dayCount < 4)
    ) {
      rows.push({
        id: b.id,
        name: b.name,
        days: dayCount,
        adDeferred: !!f.adDeferred,
        account: b.account,
        closed: b.closed,
        blocked: !!f.blocked,
        underfunded: b.account < minOp,
      });
    }
  }
  rows.sort(
    (a, b) =>
      (a.days ?? Infinity) - (b.days ?? Infinity) ||
      a.account - b.account ||
      a.id - b.id,
  );
  return {
    wages,
    personalDelta,
    personalDays:
      personalDelta < 0
        ? Math.floor(Math.max(0, state.cash) / -personalDelta)
        : null,
    rows,
  };
}
function treasuryPanel() {
  const t = liquiditySummary(),
    note =
      t.personalDays === null
        ? "Текущая зарплата покрывает личные расходы."
        : t.personalDays === 0
          ? "Личных денег не хватит на следующий день."
          : "Личного резерва приблизительно на " + t.personalDays + " дн.";
  return (
    '<section class="panel treasury"><div class="eyebrow">КАЗНАЧЕЙСТВО / СЛЕДУЮЩИЙ ДЕНЬ</div><h3>Личные деньги и счета компаний</h3>' +
    '<div class="grid three">' +
    stat("Зарплата с учётом совмещения", money(t.wages)) +
    stat(
      "Личный поток / день",
      signed(t.personalDelta),
      t.personalDelta < 0 ? "negative" : "positive",
    ) +
    stat("Риск по счетам", t.rows.length + " комп.") +
    "</div>" +
    '<p class="muted">' +
    note +
    " Деньги компаний сюда не включены, проценты по вкладам и кредитам считаются отдельно.</p>" +
    (t.rows.length
      ? t.rows
          .slice(0, 4)
          .map(
            (x) =>
              '<div class="list-row"><div class="copy"><b>' +
              esc(x.name) +
              "</b><small>" +
              (x.account < 0
                ? "Счёт в минусе"
                : x.adDeferred
                  ? "Реклама не профинансирована"
                  : x.blocked || x.underfunded
                    ? "Не хватает на операционные расходы"
                    : x.days + " дн. при текущем потоке") +
              " · " +
              money(x.account) +
              "</small></div>" +
              btn("Открыть", "detail:" + x.id, "secondary") +
              "</div>",
          )
          .join("")
      : '<p class="muted">По прогнозу срочных пополнений нет.</p>') +
    '<small class="muted">Прогноз не гарантирует продажи. Закупки и переводы не включены.</small></section>'
  );
}
function home() {
  const current = JOBS.find((j) => j.id === state.job);
  return (
    heading(
      "Обзор",
      "Твоя империя",
      "От первой зарплаты до международного холдинга.",
    ) +
    `<div class="hero"><div><div class="eyebrow">ДОСТУПНЫЕ СРЕДСТВА</div><div class="money">${money(state.cash)}</div><div class="${state.lastProfit >= 0 ? "positive" : "negative"} small">${signed(state.lastProfit)} <span class="muted">за прошлый день</span></div><div class="hero-foot"><div><small>Чистый капитал</small><strong>${money(netWorth())}</strong></div><div><small>Уровень</small><strong>${level()}</strong></div></div></div><div class="hero-chart">${chart()}<div class="chart-caption"><span>ИСТОРИЯ КАПИТАЛА</span><span>ДЕНЬ ${state.day}</span></div></div></div>${section("Показатели")}<div class="grid four">${stat("Предприятия", String(state.businesses.length))}${stat("Долг", money(state.loan))}${stat("Депозит", money(state.deposit))}${stat("Расходы на жизнь / день", money(living()))}</div>${treasuryPanel()}${timeSkipPanel()}<section class="panel agenda-card"><div><h2>Календарь</h2><p>Ближайшие возвраты проката и даты династии.</p></div>${btn("Открыть календарь", "go:calendar", "secondary")}</section>${section("Управление")}<div class="grid four">${[
      [
        "work",
        "Работа",
        current ? current.name : "Первый стабильный доход",
        "work",
      ],
      ["business", "Бизнес", "Открывай предприятия", "business"],
      ["market", "Маркетплейсы", "Товары и поставщики", "market"],
      ["bank", "Банк", "Кредиты и вклады", "bank"],
    ]
      .map(
        ([i, n, d, a]) =>
          `<div class="tile">${tileIcon(i)}<h3>${n}</h3><p>${esc(d)}</p>${btn("Открыть", "go:" + a, "secondary")}</div>`,
      )
      .join(
        "",
      )}</div>${section("Мои предприятия", btn("Каталог", "go:business", "secondary"))}<div class="panel">${state.businesses.length ? state.businesses.slice(0, 5).map(businessRow).join("") : `<div class="empty">У тебя пока нет компаний.<br>${btn("Открыть первый бизнес", "go:business")}</div>`}</div>${section("Новости рынка")}<div class="panel news"><div class="eyebrow">ДЕНЬ ${state.day} / ЭКОНОМИКА</div><h3>${esc(state.news.title)}</h3><p>${esc(state.news.text)}</p></div>`
  );
}
function businesses() {
  const categories = ["Все", ...new Set(CATALOG.map((c) => c.category))];
  return (
    heading(
      "Предприятия",
      "Бизнес",
      "Открой компанию и управляй её операционной прибылью.",
    ) +
    `<div class="panel"><h3>Готовый бизнес</h3><p>Приобретай действующие компании и собирай холдинг.</p>${btn("На рынок компаний", "go:market", "secondary")}</div>` +
    (state.businesses.length
      ? section("Мои компании") +
        `<div class="panel">${state.businesses.map(businessRow).join("")}</div>`
      : "") +
    section("Каталог предприятий") +
    `<div class="tabs">${categories.map((c) => `<button data-action="filter:${esc(c)}" class="${filter === c ? "active" : ""}">${esc(c)}</button>`).join("")}</div><div class="grid three">${CATALOG.filter(
      (c) => filter === "Все" || c.category === filter,
    )
      .map(
        (c) =>
          `<div class="tile"><div class="tile-top">${tileIcon(c.icon)}<span class="tag ${eligible(c) ? "good" : ""}">${eligible(c) ? "Доступно" : c.category}</span></div><h3>${c.name}</h3><p>${c.desc}</p><div class="cost">${money(openingCost(c))}</div><p>${DEV && c.id === "bank" ? "DEV: бесплатное открытие и стартовый резерв" : `Резерв ${money(openingReserve(c))} · с дня ${gates(c).day} · опыт ${gates(c).experience} дн.`}</p>${btn("Открыть", "start:" + c.id, "primary", !eligible(c))}</div>`,
      )
      .join(
        "",
      )}</div>${section("Дополнения")}<div class="grid two"><div class="tile locked"><div class="tile-top">${tileIcon("lock")}<span class="tag lock">DLC · концепция</span></div><h3>Entertainment</h3><p>Управление вымышленной развлекательной компанией, включая симуляцию бизнеса онлайн-казино. Без ставок и выигрышей.</p>${btn("Пока недоступно", "noop", "secondary", true)}</div><div class="tile locked">${tileIcon("globe")}<h3>Global Trade</h3><p>Новые международные рынки и производственные цепочки.</p>${btn("В разработке", "noop", "secondary", true)}</div></div>`
  );
}
function options(items, value, label) {
  return items
    .map(
      (x) =>
        `<option value="${esc(x.id)}" ${value === x.id ? "selected" : ""}>${esc(label(x))}</option>`,
    )
    .join("");
}
function draftFromForm(b) {
  if (special(b)) return { ...b };
  const form = $("#settings");
  if (!form) return { ...b };
  const d = { ...b };
  if (foodBusiness(b)) {
    d.menuPrices = MENUS[b.type].map((x, i) =>
      Math.round(
        clamp(
          Number(
            form.elements?.["menu" + i]?.value ?? b.menuPrices?.[i] ?? x[1],
          ) || 1,
          1,
          1000000,
        ),
      ),
    );
    d.staff = Math.round(
      clamp(Number(form.elements?.staff?.value ?? b.staff) || 1, 1, 8),
    );
    d.ads = Math.round(
      clamp(Number(form.elements?.ads?.value ?? b.ads) || 0, 0, 1000000),
    );
    return d;
  }
  if (b.type === "pickup") {
    if (!b.pvzLocked) {
      if (PICKUP_NETWORKS.some((x) => x.id === form.elements.pvzNetwork?.value))
        d.pvzNetwork = form.elements.pvzNetwork.value;
      if (PICKUP_ZONES.some((x) => x.id === form.elements.pvzZone?.value))
        d.pvzZone = form.elements.pvzZone.value;
    }
    const n = Number(form.elements.pvzStaff?.value);
    d.pvzStaff = Number.isFinite(n) ? Math.round(clamp(n, 1, 4)) : b.pvzStaff;
    return d;
  }
  for (const k of ["product", "supplier", "platform"])
    if (form.elements[k]) d[k] = form.elements[k].value;
  for (const k of ["price", "ads", "staff", "servicePrice"])
    if (form.elements[k]) {
      const n = Number(form.elements[k].value);
      d[k] = Math.round(
        clamp(
          Number.isFinite(n) ? n : 0,
          ["price", "servicePrice"].includes(k) ? 1 : k === "staff" ? 1 : 0,
          ["price", "servicePrice"].includes(k)
            ? 1000000000
            : k === "staff"
              ? 8
              : 100000000,
        ),
      );
    }
  if (b.type === "platform") d.servicePrice = clamp(d.servicePrice, 75, 625);
  return d;
}
function pickupReport(b, f = pickupForecast(b)) {
  const n = pickupNetwork(b),
    z = pickupZone(b),
    pct = Math.round(n.rate * 1000) / 10;
  return `<div class="forecast"><div class="unit-panel"><div class="eyebrow">ТАРИФ МАРКЕТПЛЕЙСА · ${esc(n.name)}</div>${line("Вознаграждение за выдачу", pct + "% · до " + money(n.cap) + " / заказ")}${line("Обработка возврата", money(n.returnPay) + " / шт.")}${line("Приём отправления продавца", money(n.sellerPay) + " / шт.")}${line("Средняя стоимость заказа", money(f.ticket))}</div><h3 style="margin:20px 0 7px">Операции за день</h3>${line("Поступило / мощность", f.arrivals + " / " + f.capacity)}${line("Не выкуплено", String(f.unclaimed))}${line("Выдано покупателям", String(f.issued))}${line("Возвраты после выдачи", String(f.returns))}${line("Осталось выкуплено", String(f.kept))}${line("Отправления продавцов", String(f.sellerParcels))}${line("Оборот выкупленных заказов (не твоя выручка)", money(f.turnover))}${f.wanted > f.capacity ? '<div class="notice">Не хватает мощности: часть заказов перенаправлена в другие пункты.</div>' : ""}<h3 style="margin:20px 0 7px">Доходы и расходы</h3>${line("Вознаграждение за выдачу", money(f.issuePay), "positive")}${line("Возвраты", money(f.returnIncome))}${line("Приём отправлений", money(f.sellerIncome))}${line("Выручка ПВЗ", money(f.revenue), "positive")}${line("Аренда / день", "−" + money(f.rent))}${line("Зарплаты", "−" + money(f.wages))}${line("Коммунальные и связь", "−" + money(f.utilities))}${line("Расходники", "−" + money(f.cost))}${line("Удержания за ошибки", "−" + money(f.penalty))}${line("Игровой налог 6% с вознаграждения", "−" + money(f.tax))}${line("Чистая прибыль", signed(f.profit), f.profit >= 0 ? "positive" : "negative")}${line("Ориентир за 30 дней при текущей загрузке", signed(f.profit * 30))}<p class="tiny muted">Расчёт за один игровой день. Выплаты ежедневные — игровое упрощение.</p></div>`;
}
function forecastHTML(b) {
  if (b.type === "ads") return agencyReport(b);
  if (foodBusiness(b)) return foodReport(b, foodForecast(b));
  if (b.type === "pickup") return pickupReport(b);
  const f = forecast(b),
    t = isTrade(b) ? tradeTerms(b) : null;
  if (b.type === "platform")
    return `<div class="forecast">${adNotice(f)}${line("Комиссия платформы", ((f.rate || 0) * 100).toFixed(1) + "%")}${line("Активные продавцы", String(f.sellers || 0))}${line("Заказы / мощность", String(f.orders || 0) + " / " + String(f.capacity || 0))}${line("Возвраты", String(f.returns || 0))}${line("Оборот продавцов (GMV)", money(f.turnover || 0))}${line("Выручка платформы", money(f.revenue || 0))}${line("Обработка заказов", "−" + money(f.cost || 0))}${line("Зарплаты", "−" + money(f.wages || 0))}${line("Инфраструктура", "−" + money(f.rent || 0))}${line("Реклама", "−" + money(f.ads || 0))}${line("Налог", "−" + money(f.tax || 0))}${line("Чистая прибыль", signed(f.profit))}</div>`;
  return `<div class="forecast">${adNotice(f)}${t ? `<div class="unit-panel"><div class="eyebrow">ЭКОНОМИКА ОДНОЙ ПРОДАЖИ</div>${line("Твоя цена продажи / шт.", money(t.price))}${line("Закупка у поставщика / шт.", money(t.buy))}${line("Себестоимость товара / шт.", money(t.unit))}${line("Комиссия площадки / шт.", money(t.price * t.v.fee))}${line("Логистика с учётом возвратов / шт.", money(t.v.ship / (1 - t.rate)))}${line("Налог / шт.", money(t.price * 0.06))}${line("Маржа / шт. до рекламы и постоянных расходов", signed(t.contribution), t.contribution >= 0 ? "positive" : "negative")}${line("Минимальная цена без убытка на товаре", money(t.breakEven))}${line("Продаж для покрытия рекламы и расходов", t.contribution > 0 ? Math.ceil((t.ads + t.fixed) / t.contribution) + " шт." : "Невозможно при этой цене")}${line("Ожидаемые возвраты (товар возвращается поставщику / на склад)", Math.round(t.rate * 100) + "%")}</div><h3 style="margin:20px 0 7px">План на игровые сутки</h3>${line("Лимит обработки", String(f.cap || 0) + " шт.")}${line("Лимит оборотных денег", String(f.financeLimit || 0) + " шт.")}${line("Заказы / успешные продажи", String(f.orders || 0) + " / " + String(f.sold || 0))}${line("Возвраты", String(f.returns || 0))}${line("Необходимый оборотный капитал", money(f.required || 0))}${f.wanted > f.orders ? '<div class="notice">Количество заказов ограничено оборотными средствами, товаром или мощностью.</div>' : ""}` : line("Твоя цена услуги / заказа", money(f.price || servicePrice(b))) + line("Ожидаемый объём заказов", Number(f.units || 0).toFixed(1)) + line("Переменная себестоимость / заказ", money(f.unit || 0))}${line("Выручка", money(f.revenue || 0), "positive")}${line("Себестоимость проданных товаров / услуг", "−" + money(f.cost || 0))}${t ? line("Комиссия", "−" + money(f.fee || 0)) + line("Доставка всех заказов", "−" + money(f.ship || 0)) + line("Постоянные расходы / склад", "−" + money(f.fixed || 0)) : line("Зарплаты", "−" + money(f.wages || 0)) + line("Аренда", "−" + money(f.rent || 0))}${line("Реклама", "−" + money(f.ads || 0))}${line("Игровой налог 6%", "−" + money(f.tax || 0))}${line("Чистая прибыль (прогноз)", signed(f.profit), f.profit >= 0 ? "positive" : "negative")}${inventory(b) ? line("Денежный поток (закупка оплачена ранее)", signed(f.profit + f.cost)) : ""}</div>`;
}
function upgradeCost(b) {
  return Math.round(cat(b.type).cost * 0.45 * Math.pow(1.48, b.level - 1));
}
function canUpgrade(b) {
  return (
    b.account >= upgradeCost(b) * 1.2 &&
    b.level < 15 &&
    (b.age || 0) >= b.level * 5 &&
    (b.reputation ?? 35) >= Math.min(90, 35 + b.level * 5)
  );
}
function historyHTML(b) {
  return `<div class="panel">${
    (b.results || []).length
      ? b.results
          .slice(0, 7)
          .map((r) =>
            line(
              "День " +
                r.day +
                " · " +
                (b.type === "pickup" && Number.isFinite(r.turnover)
                  ? r.kept + " выкуплено · оборот " + money(r.turnover) + " · "
                  : isTrade(b)
                    ? (r.sold || 0) + " продаж · "
                    : "") +
                money(r.revenue) +
                " выручка",
              signed(r.profit),
              r.profit >= 0 ? "positive" : "negative",
            ),
          )
          .join("")
      : "<p>Пока нет завершённых торговых суток.</p>"
  }</div>`;
}
function pickupDetail(b) {
  const n = pickupNetwork(b),
    z = pickupZone(b),
    up = upgradeCost(b),
    last = b.last && Number.isFinite(b.last.turnover) ? b.last : null;
  return `<div class="row" style="margin-bottom:18px">${btn("← Все предприятия", "go:business", "secondary")}</div><div class="detail-title">${tileIcon("box")}<div><div class="eyebrow">ЛОГИСТИКА / УРОВЕНЬ ${b.level}</div><h1>Пункт выдачи · ${esc(n.name)}</h1><p>Ты не продаёшь товары: площадка платит тебе за обслуживание заказов.</p></div></div><div class="grid three">${stat("Прибыль за всё время", money(b.total), b.total >= 0 ? "positive" : "negative")}${stat("Репутация", Math.round(b.reputation) + " / 100")}${stat("Дней работы", String(b.age))}</div>${section("Управление пунктом")}<div class="split"><div class="panel"><h3>Договор и помещение</h3><form class="form" id="settings" style="margin-top:16px"><label>Маркетплейс<select name="pvzNetwork" ${b.pvzLocked ? "disabled" : ""}>${options(PICKUP_NETWORKS, n.id, (x) => x.name + " · " + Math.round(x.rate * 1000) / 10 + "%")}</select></label><label>Расположение<select name="pvzZone" ${b.pvzLocked ? "disabled" : ""}>${options(PICKUP_ZONES, z.id, (x) => x.name + " · аренда " + money(x.rent) + "/мес.")}</select></label><p class="tiny muted">${b.pvzLocked ? "Договор и адрес зафиксированы. Для другой локации открой новый ПВЗ." : "Выбери договор и адрес до первого расчётного дня."}</p><label>Сотрудники (1–4)<small>1 600 ₽ за сотрудника в день. Штат определяет мощность обработки.</small><input type="number" name="pvzStaff" min="1" max="4" value="${b.pvzStaff ?? 1}"></label>${btn("Сохранить настройки", "settings")}</form><div class="notice">Пункт набирает клиентов в первые 30 дней. Репутация влияет на загрузку. Тариф устанавливает площадка, а не владелец.</div><div class="notice">${b.closed ? "Пункт закрыт на паузу. Аренда и минимальные коммунальные расходы продолжают списываться." : "На паузе прекращается выдача и зарплаты, но аренда остаётся."}</div></div><div class="panel"><h3>План следующего дня</h3><div id="forecast">${pickupReport(b)}</div></div></div>${last ? section("Фактический отчёт за прошлый день") + '<div class="panel">' + pickupReport(b, last) + "</div>" : ""}${section("История операций")}${historyHTML(b)}${section("Развитие пункта")}<div class="grid two"><div class="tile"><h3>Расширение · уровень ${b.level + 1}</h3><p>Дополнительные стеллажи и рабочие места: +25 к вместимости, +10 к мощности обработки. Требуются опыт и репутация.</p><div class="cost">${money(up)}</div>${btn("Расширить", "upgrade", "primary", !canUpgrade(b))}</div><div class="tile"><h3>Управление активом</h3><p>Останови выдачу или продай точку, чтобы прекратить арендные расходы.</p>${btn(b.closed ? "Возобновить" : "Приостановить", "toggle", "secondary")}${btn("Продать предприятие", "sell", "danger")}</div></div>`;
}
const analyticsPeriods = {};
function financeHistory(b) {
  if (!Array.isArray(b.financeHistory))
    b.financeHistory = (b.results || [])
      .filter(
        (r) =>
          Number.isSafeInteger(r.day) &&
          Number.isFinite(r.revenue) &&
          Number.isFinite(r.profit),
      )
      .map(({ day, revenue, profit }) => ({ day, revenue, profit }))
      .sort((a, b) => a.day - b.day);
  return b.financeHistory;
}
function analyticsPanel(b) {
  const period = analyticsPeriods[b.id] || 30,
    all = financeHistory(b).filter((r) => r.day < state.day),
    start =
      period === -1
        ? all[0]?.day || state.day
        : Math.max(1, state.day - period),
    rows = all.filter((r) => r.day >= start),
    previous =
      period === -1
        ? []
        : all.filter(
            (r) =>
              r.day >= state.day - 2 * period && r.day < state.day - period,
          ),
    sum = (a, k) => a.reduce((n, r) => n + r[k], 0),
    rev = sum(rows, "revenue"),
    profit = sum(rows, "profit"),
    fmt = (n) =>
      new Intl.NumberFormat("ru-RU", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(n),
    growth = (k) => {
      if (!previous.length || !rows.length)
        return "Нет данных за предыдущий период";
      const old = sum(previous, k),
        now = sum(rows, k);
      return old === 0
        ? "База сравнения — 0 ₽"
        : signed(now - old) +
            " · " +
            (((now - old) / Math.abs(old)) * 100).toFixed(1) +
            "% к предыдущему периоду";
    };
  const chunk = Math.max(1, Math.ceil(rows.length / 365)),
    points = [];
  for (let i = 0; i < rows.length; i += chunk) {
    const batch = rows.slice(i, i + chunk);
    points.push({
      day: batch[0].day,
      end: batch.at(-1).day,
      revenue: sum(batch, "revenue"),
      profit: sum(batch, "profit"),
    });
  }
  const graph = () => {
    const lo = Math.min(0, ...points.map((r) => Math.min(r.revenue, r.profit))),
      hi = Math.max(1, ...points.map((r) => Math.max(r.revenue, r.profit))),
      y = (v) => 155 - ((v - lo) / (hi - lo)) * 130,
      x = (i) =>
        76 + (points.length === 1 ? 290 : (i / (points.length - 1)) * 580),
      coords = (key) => points.map((r, i) => [x(i), y(r[key])]),
      path = (key) =>
        coords(key)
          .map(([px, py], i) => {
            if (!i) return `M${px},${py}`;
            const [ax, ay] = coords(key)[i - 1],
              mid = (ax + px) / 2;
            return `C${mid},${ay} ${mid},${py} ${px},${py}`;
          })
          .join(" "),
      id = "clip-" + b.id + "-profit",
      stroke = (key, color, extra = "") =>
        `<path d="${path(key)}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" ${extra}/>`;
    return `<div class="fin-graph"><div class="row fin-graph-head"><div class="row fin-legend"><strong style="color:#76a9fa">● Выручка</strong><strong style="color:#72d6a5">● Чистая прибыль</strong><strong style="color:#f18787">● Убыток</strong></div><small class="muted">${chunk > 1 ? "Сумма за " + chunk + " дн." : "За игровой день"}</small></div><div class="fin-readout muted" aria-live="polite">Выбери день: выручка и прибыль</div><svg viewBox="0 0 680 184" class="analytics-chart" role="img" aria-label="Выручка и чистая прибыль на единой шкале">${Array.from(
      { length: 5 },
      (_, i) => {
        const v = lo + ((hi - lo) * i) / 4;
        return `<line x1="76" x2="656" y1="${y(v)}" y2="${y(v)}" stroke="#343d48" stroke-dasharray="3 5"/><text x="69" y="${y(v) + 4}" text-anchor="end" fill="#a5afbc" font-size="11">${fmt(v)}</text>`;
      },
    ).join(
      "",
    )}<line x1="76" x2="656" y1="${y(0)}" y2="${y(0)}" stroke="#8993a0"/><defs><clipPath id="${id}"><rect x="0" y="${y(0)}" width="680" height="184"/></clipPath></defs>${stroke("revenue", "#76a9fa")}${stroke("profit", "#72d6a5")}${stroke("profit", "#f18787", `clip-path="url(#${id})"`)}${points
      .map((r, i) => {
        const px = x(i),
          w = points.length === 1 ? 580 : 580 / (points.length - 1),
          tip =
            (r.day === r.end ? "День " + r.day : "Дни " + r.day + "–" + r.end) +
            " · Выручка: " +
            money(r.revenue) +
            " · Чистая прибыль: " +
            signed(r.profit);
        return `<circle cx="${px}" cy="${y(r.revenue)}" r="${points.length > 60 ? 1.5 : 3}" fill="#76a9fa"/><circle cx="${px}" cy="${y(r.profit)}" r="${points.length > 60 ? 1.5 : 3}" fill="${r.profit < 0 ? "#f18787" : "#72d6a5"}"/><rect class="fin-hit" x="${Math.max(76, px - w / 2)}" y="20" width="${Math.max(1, Math.min(656, px + w / 2) - Math.max(76, px - w / 2))}" height="140" fill="transparent" tabindex="0" data-fin-tip="${esc(tip)}" aria-label="${esc(tip)}"><title>${esc(tip)}</title></rect>`;
      })
      .join(
        "",
      )}<text x="76" y="177" fill="#a5afbc" font-size="11">День ${points[0].day}</text><text x="656" y="177" text-anchor="end" fill="#a5afbc" font-size="11">День ${points.at(-1).end}</text></svg></div>`;
  };
  return `<section class="panel analytics"><div class="row analytics-head"><div><div class="eyebrow">ФИНАНСЫ / АНАЛИТИКА</div><h3>Выручка и прибыль</h3></div><div class="row fin-periods">${[7, 30, 90, YEAR_DAYS, -1].map((n) => `<button type="button" class="quiet ${period === n ? "analytics-active" : ""}" data-period="${n}">${n === -1 ? "Всё время" : n === YEAR_DAYS ? "Год (100 дн.)" : n + " дн."}</button>`).join("")}</div></div><div class="grid three analytics-stats">${stat("Выручка", money(rev))}${stat("Чистая прибыль", signed(profit), profit >= 0 ? "positive" : "negative")}${stat("Рентабельность", rev ? ((profit / rev) * 100).toFixed(1) + "%" : "—")}</div>${rows.length ? `<div class="fin-comparison"><small>Выручка: ${esc(growth("revenue"))}</small><small>Прибыль: ${esc(growth("profit"))}</small></div>${graph()}` : '<p class="muted">График появится после первого завершённого рабочего дня.</p>'}<small class="muted">Доступно ${rows.length} дней истории. Переводы между счетами не учитываются. История до обновления доступна только в пределах сохранённых отчётов.</small></section>`;
}
function showFinTip(e) {
  const target = e.target.closest?.("[data-fin-tip]");
  if (!target) return;
  const readout = target.closest(".fin-graph")?.querySelector(".fin-readout");
  if (readout) readout.textContent = target.dataset.finTip;
}
for (const event of ["pointerover", "focusin", "click"])
  document.addEventListener(event, showFinTip);
