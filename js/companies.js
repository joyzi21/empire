"use strict";
function accountPanel(b, report) {
  const transition =
    !b.op && industries[b.type] && !retired.has(b.type)
      ? '<div class="notice">Правила 0.28 сохранены. Можно перейти на отраслевую модель со специализированной командой и новыми расходами. ' +
        btn("Перейти на новые правила", "convert", "secondary") +
        "</div>"
      : "";
  return (
    transition +
    reservePanel(b, report) +
    `<div class="panel account-panel"><div class="eyebrow">РАСЧЁТНЫЙ СЧЁТ · ${esc(b.name)}</div><div class="money ${b.account < 0 ? "negative" : ""}">${money(b.account || 0)}</div><p class="muted">Личные средства: ${money(state.cash)}</p><div class="row"><input id="bizAmount" type="number" min="1" placeholder="Сумма, ₽">${btn("Пополнить", "bizfund", "primary")}${btn("Вывести", "bizwithdraw", "secondary")}</div><small class="muted">Закупки и расходы списываются со счёта компании. Отрицательный остаток — задолженность по расходам.</small><div class="row" style="margin-top:12px">${btn("Оценить и продать", "market-sell:" + b.id, "secondary")}</div></div>`
  );
}
function detail() {
  const b = state.businesses.find((x) => x.id === detailId);
  if (!b) return businesses();
  if (b.op) return industryDetail(b);
  if (b.type === "resale") return shopDetail(b);
  if (b.type === "ads") return agencyDetail(b);
  if (b.type === "eventrent")
    return accountPanel(b) + analyticsPanel(b) + rentalDetail(b);
  if (special(b)) return accountPanel(b) + analyticsPanel(b) + shopDetail(b);
  if (foodBusiness(b))
    return accountPanel(b) + analyticsPanel(b) + foodDetail(b);
  if (b.type === "pickup")
    return accountPanel(b) + analyticsPanel(b) + pickupDetail(b);
  const c = cat(b.type),
    p = prod(b.product),
    inv = inventory(b),
    trade = isTrade(b),
    up = upgradeCost(b);
  return (
    accountPanel(b) +
    analyticsPanel(b) +
    `<div class="row" style="margin-bottom:18px">${btn("← Все предприятия", "go:business", "secondary")}</div><div class="detail-title">${tileIcon(c.icon)}<div><div class="eyebrow">${esc(c.category)} / УРОВЕНЬ ${b.level}</div><h1>${esc(b.name)}</h1><p>${esc(c.desc)}</p></div></div><div class="grid three">${stat("Всего заработано", money(b.total), b.total >= 0 ? "positive" : "negative")}${stat("Прошлый день", b.last ? signed(b.last.profit) : "—")}${stat("Статус", b.closed ? "Пауза" : "Активен", b.closed ? "muted" : "positive")}</div><div class="grid two" style="margin-top:12px">${stat("Репутация", Math.round(b.reputation ?? 35) + " / 100")}${stat("Дней работы компании", String(b.age || 0))}</div>${section("Операционное управление")}<div class="split"><div class="panel"><h3>Настройки бизнеса</h3><form class="form" id="settings" style="margin-top:16px">${trade ? `<label>Товар<select name="product" ${inv && b.stock > 0 ? "disabled" : ""}>${options(PRODUCTS, b.product, (p) => p.name)}</select></label><label>Поставщик<select name="supplier">${options(SUPPLIERS, b.supplier, (s) => s.name + " · " + s.desc)}</select></label><label>Канал продаж<select name="platform">${options(PLATFORMS, b.platform, (v) => v.name + " · " + Math.round(v.fee * 1000) / 10 + "%")}</select></label><label>Цена продажи, ₽<input type="number" min="1" max="1000000000" step="1" name="price" value="${b.price}"></label>` : `<label>Штат, от 1 до 8<input type="number" name="staff" min="1" max="8" value="${b.staff}"></label><label>${b.type === "platform" ? "Комиссия с заказа 2 500 ₽ (75–625 ₽)" : "Цена услуги / заказа, ₽"}<input type="number" name="servicePrice" min="${b.type === "platform" ? 75 : 1}" max="${b.type === "platform" ? 625 : 1000000000}" step="1" value="${b.type === "platform" ? clamp(servicePrice(b), 75, 625) : servicePrice(b)}"></label>`}<label>Рекламный бюджет в день, ₽<small>Реклама помогает получать заказы. Бюджет списывается ежедневно.</small><input type="number" name="ads" min="0" max="100000000" value="${b.ads}"></label>${btn("Сохранить настройки", "settings")}</form>${inv ? `<div class="notice">На складе: <strong>${b.stock} шт.</strong> ${b.stock ? `· средняя закупка ${money(b.stockCost)}` : ""}. Чтобы сменить товар, сначала распродай остаток.</div><div class="form"><label>Количество для закупки<input id="stockQty" type="number" min="1" max="10000" value="10"></label>${btn("Закупить товар", "stock", "secondary")}</div>` : ""}</div><div class="panel"><h3>Прогноз следующего дня</h3><p style="margin-top:5px">Расчёт обновляется при изменении настроек. Фактические продажи колеблются; ориентир не гарантия.</p><div id="forecast">${forecastHTML(b)}</div>${b.last ? `<div class="notice">Последний расчёт: ${b.last.blocked ? "пауза из-за нехватки денег" : money(b.last.revenue) + " выручки · " + signed(b.last.profit) + " прибыли"}</div>` : ""}</div></div>${section("История продаж")}${historyHTML(b)}${section("Развитие компании")}<div class="grid two"><div class="tile"><h3>Улучшение · уровень ${b.level + 1}</h3><p>Повышает мощность, но требует опыта и средств. Нужно ${b.level * 5} дней работы и репутация не ниже ${Math.min(90, 35 + b.level * 5)}.</p><div class="cost">${money(up)}</div>${btn("Улучшить", "upgrade", "primary", !canUpgrade(b))}</div><div class="tile"><h3>Управление активом</h3><p>Приостанови операции (новых продаж не будет) или продай компанию.</p>${btn(b.closed ? "Возобновить" : "Приостановить", "toggle", "secondary")}${btn("Продать предприятие", "sell", "danger")}</div></div>`
  );
}

const COMPANY_REFRESH = 10;
let marketMode = "companies",
  companyFilter = "all",
  companySort = "price";
const companyReasons = [
  "Смена направления владельца",
  "Переезд владельца",
  "Продажа доли с полным выходом",
  "Нужны средства для другого проекта",
];
function companyPeriod() {
  return Math.floor((state.day - 1) / COMPANY_REFRESH);
}
function companyAssets(b) {
  const c = cat(b.type);
  return Math.round(
    industryAssets(b) +
      (b.entryCost ?? c.cost) * (0.75 + (b.op ? 0 : 0.22 * (b.level - 1))) +
      (b.stockValue || 0) +
      (b.foodLots || [])
        .filter((x) => x.expires > state.day)
        .reduce((n, x) => n + x.qty * x.unit, 0),
  );
}
function companyEarnings(b) {
  if (b.op && (b.financeHistory || []).length < 10)
    return { profit: 0, basis: "До 10 дней · по активам" };
  const rows = (b.financeHistory || b.results || []).filter(
    (r) =>
      r.day < state.day && r.day >= state.day - 30 && Number.isFinite(r.profit),
  );
  return rows.length >= 10
    ? {
        profit: Math.round(
          rows.reduce((n, r) => n + r.profit, 0) / rows.length,
        ),
        basis: "Факт / день · " + rows.length + " дн.",
      }
    : { profit: Math.round(forecast(b).profit), basis: "Прогноз / день" };
}
function companyValue(b, earnings) {
  const assets = companyAssets(b);
  return assets + Math.min(assets * 2, Math.max(0, earnings.profit) * 40);
}
function companyOffer(type, index) {
  if (retired.has(type)) return null;
  const period = companyPeriod(),
    c = cat(type),
    r = (k) => noise(period + 1, index * 101 + k),
    lvl = 1 + Math.floor(r(2) * 3),
    account = Math.round(c.cost * (0.28 + r(4) * 0.45));
  const b = makeBusiness(type, -1000 - index, account);
  b.level = lvl;
  b.age = 30 + Math.floor(r(5) * 140);
  b.reputation = 42 + Math.floor(r(6) * 52);
  if (!b.op) b.staff = 2 + Math.floor(r(7) * 3);
  b.servicePrice = Math.round(
    (servicePrices[type] || 1000) * (0.82 + r(8) * 0.46),
  );
  b.ads = Math.round(c.base * 0.015 * r(9));
  if (type === "ads") {
    const a = agency(b);
    b.account = Math.max(account, 450000);
    a.team = { design: 1, marketing: 1, tender: 1 };
    a.auto = {
      enabled: true,
      strategy: "profit",
      minMargin: 5,
      hire: true,
      lastDay: 0,
      attempts: 0,
      wins: 0,
    };
    a.rate = 110;
    a.commission = 12;
    b.ads = 0;
  }
  if (type === "pickup") {
    b.pvzZone = PICKUP_ZONES[Math.floor(r(10) * PICKUP_ZONES.length)].id;
    b.pvzStaff = 2;
    b.pvzLocked = true;
  }
  if (type === "webshop") {
    b.stock = 30 + Math.floor(r(11) * 50);
    b.stockCost = prod(b.product).cost;
    b.stockValue = b.stock * b.stockCost;
  }
  if (type === "seller") {
    const p = PRODUCTS[0],
      qty = 20 + Math.floor(r(11) * 50);
    b.items = [
      {
        id: p.id,
        qty,
        value: qty * p.cost,
        prices: { vendo: p.price },
        listed: ["vendo"],
      },
    ];
    b.stockValue = qty * p.cost;
  }
  if (type === "resale") {
    const p = cars[0];
    b.items = [
      {
        id: p.id,
        qty: 1,
        value: p.cost,
        prices: { auto: p.price },
        listed: [],
        repaired: true,
        arrivalDay: Math.max(1,(period-1)*COMPANY_REFRESH+1),
      },
    ];
    b.stockValue = p.cost;
    b.account = Math.max(b.account, 45000);
  }
  if (foodBusiness(b)) {
    b.staff = 2;
    b.foodLots = [
      ...new Set(MENUS[type].flatMap((x) => Object.keys(x[3]))),
    ].map((key) => ({
      key,
      qty: 80,
      unit: FOOD[key][1],
      expires: state.day + FOOD[key][2],
    }));
  }
  if (type === "eventrent") {
    b.rental.qty = 3 + Math.floor(r(12) * 4);
    b.rental.protect = true;
    b.stockValue = b.rental.qty * RENT.unit;
  }
  if (type === "platform") b.servicePrice = 250;
  // Existing firms come with productive equipment, priced only once.
  if (b.op)
    Object.assign(
      b.op,
      {
        pickup: { points: 1 },
        detail: { kits: 30 },
        fashion: { sample: 1 },
        lounge: { venues: 1, checks: 1, tobacco: 60, bar: 60, food: 60 },
        factory: { pattern: 1, fabric: 500 },
        club: { sites: 1 },
        logistics: { fleet: 1 },
        it: { releaseNo: 1, clients: 40, fit: 45 },
        platform: { code: 1, merchants: 80, customers: 9500 },
        orbit: { license: 1, platform: 1, customers: 500 },
        oil: { grid: 1, wind: 1 },
        label: { catalog: [{ streams: 240000, artist: -1 }] },
      }[type] || {},
    );
  if (type === "scooter") {
    const o = b.op;
    o.locations.push({
      id: 1,
      zone: 0,
      name: cities[0][0],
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
    o.fleet = Array.from({ length: 4 }, () => ({
      id: ++o.serial,
      zone: 1,
      type: 0,
      battery: 80,
      health: 95,
      book: 21000,
      used: 30,
    }));
  }
  if (b.op && r(15) < 0.23) {
    b.op.wear = 76;
    b.account = Math.floor(b.account * 0.18);
  }
  const history = listingHistory(b, period);
  const distressed =
    b.closed ||
    b.account < 0 ||
    b.op?.wear > 70 ||
    (history.length && sumBy(history, (x) => x.profit) < 0);
  const earnings = history.length
      ? {
          profit: Math.round(sumBy(history, (x) => x.profit) / history.length),
          basis: "До выставления · среднее за день",
        }
      : companyEarnings(b),
    assets = companyAssets(b),
    value = companyValue(b, earnings),
    price = Math.max(
      1,
      companyBid(b) + 1,
      Math.ceil(b.account + value * (distressed ? 0.9 : 1.08 + r(13) * 0.14)),
    );
  return {
    history,
    distressed,
    key: period + "-" + type,
    b,
    earnings,
    assets,
    price,
    reason: distressed
      ? "Требуется реструктуризация"
      : companyReasons[Math.floor(r(14) * companyReasons.length)],
  };
}
function companyOffers() {
  const period = companyPeriod(),
    purchased = new Set(state.marketPurchases || []);
  return CATALOG.filter(
    (c) =>
      c.id !== "bank" &&
      (DEV ||
        (state.day >= gates(c).day &&
          Math.max(
            state.experience,
            state.businesses.reduce((n, b) => Math.max(n, b.age || 0), 0),
          ) >= gates(c).experience)),
  )
    .map((c) => companyOffer(c.id, ALL_BUSINESSES.indexOf(c)))
    .filter((o) => !purchased.has(o.key));
}
function companyBuy(key, expected) {
  const o = companyOffers().find((x) => x.key === key);
  if (
    !o ||
    o.price !== expected ||
    !Number.isSafeInteger(o.price) ||
    state.cash < o.price ||
    saveProblem ||
    !saveOK
  )
    return false;
  const b = o.b;
  b.id = state.nextId++;
  b.acquiredAt = state.day;
  b.acquisitionPrice = o.price;
  state.marketPurchases = (state.marketPurchases || []).filter((x) =>
    x.startsWith(companyPeriod() + "-"),
  );
  state.marketPurchases.push(key);
  change(-o.price, "Покупка готовой компании: " + b.name);
  b.invested = o.price;
  recordCash(b, b.account, "Покупка компании", "equity");
  state.businesses.push(b);
  return true;
}
function saleRestriction(b) {
  if (state.businesses.some((x) => x.parentId === b.id))
    return "Сначала продай филиалы";
  if (opLock(b)) return opLock(b);
  if (b.account < 0) return "Сначала погаси отрицательный остаток";
  if (b.type === "ads" && agency(b).contracts.length)
    return "Заверши активные проекты";
  if (b.type === "eventrent" && b.rental?.contracts.length)
    return "Дождись возврата оборудования";
  if (b.type === "resale" && b.items?.some((x) => x.repairUntil || x.queued))
    return "Заверши ремонт автомобилей";
  if (b.acquiredAt && state.day - b.acquiredAt < 10)
    return (
      "Повторная продажа доступна через " +
      (10 - state.day + b.acquiredAt) +
      " дн."
    );
  return "";
}
function companyBid(b) {
  return Math.max(
    0,
    Math.floor(
      (b.account + companyValue(b, companyEarnings(b)) * 0.8) *
        (1 - (b.op?.dilution || 0) / 100),
    ),
  );
}
function companySell(id, expected) {
  const b = state.businesses.find((x) => x.id === id);
  if (
    !b ||
    saleRestriction(b) ||
    companyBid(b) !== expected ||
    !Number.isSafeInteger(state.cash + expected) ||
    saveProblem ||
    !saveOK
  )
    return false;
  change(expected, "Продажа компании: " + b.name);
  state.businesses = state.businesses.filter((x) => x.id !== id);
  return true;
}
function askCompanySale(b) {
  const reason = saleRestriction(b);
  if (reason) return toast(reason, true);
  const price = companyBid(b);
  return confirmAction(
    "Продать " + b.name + "?",
    `Предложение покупателя: ${money(price)}. Сумма включает расчётный счёт ${money(b.account)}; компания, активы и настройки переходят покупателю.`,
    () => {
      if (!companySell(b.id, price))
        return toast("Сделка недоступна или цена изменилась", true);
      save();
      go("market");
      toast("Предприятие продано");
    },
  );
}
function marketTabs() {
  return `<div class="tabs" style="margin-bottom:16px">${btn("Готовые компании", "market-tab:companies", marketMode === "companies" ? "primary" : "secondary")}${btn("Товары и поставщики", "market-tab:goods", marketMode === "goods" ? "primary" : "secondary")}</div>`;
}

// Settle the prior listing window in isolation. Never seed the owner's history.
function listingHistory(b, period) {
  if (!period) return [];
  const player = state;
  try {
    state = {
      ...initial(),
      businesses: [b],
      day: period * COMPANY_REFRESH - COMPANY_REFRESH + 1,
      seed: player.seed || 0,
    };
    for (let i = 0; i < COMPANY_REFRESH; i++) advance(true);
    const rows = b.financeHistory;
    b.financeHistory = [];
    b.results = [];
    b.total = 0;
    b.last = null;
    b.cashJournal = [];
    delete b.cashDay;
    return rows;
  } finally {
    state = player;
  }
}
function diligence(o) {
  const b = o.b,
    p = financialPosition(b),
    net = o.history.length
      ? sumBy(o.history, (x) => x.profit) / o.history.length
      : forecast(b).profit;
  const roles = b.agency
    ? sumBy(Object.values(b.agency.team), (x) => x)
    : b.type === "pickup"
      ? sumBy(b.op.locations || [], (x) => x.staff)
      : b.staff;
  return (
    '<details class="audit"><summary>Проверить компанию</summary>' +
    line("Персонал", roles) +
    line("Товарные запасы", money(p.inventory)) +
    line("Обязательства", money(p.liabilities)) +
    line(
      "Контракты и заказы",
      (b.agency?.contracts.length || 0) +
        (b.op?.runs?.length || 0) +
        Number(!!b.op?.order),
    ) +
    line(
      "Окупаемость при таком результате",
      net > 0 ? Math.ceil(o.price / net) + " дн." : "Нет прибыли",
    ) +
    note(
      o.distressed
        ? "Риск остановки. Пополни оборотные средства, проверь износ и сократи убыточные операции."
        : industries[b.type]?.hint ||
            "Проверь текущие заказы и стоимость команды.",
    ) +
    (o.history.length
      ? reportChart(o.history, "revenue", "Выручка до выставления", "#e4bd79") +
        reportChart(o.history, "profit", "Прибыль до выставления", "#72d6a5")
      : note("Ещё нет закрытого периода. Окупаемость по прогнозу.")) +
    "</details>"
  );
}
