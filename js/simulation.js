"use strict";
function toast(msg, error = false) {
  const n = $("#toast");
  n.textContent = msg;
  n.className = "show" + (error ? " error" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (n.className = ""), 2900);
}
function log(text, amount) {
  state.ledger.unshift({ day: state.day, text, amount });
  state.ledger = state.ledger.slice(0, 100);
}
function businessChange(b, amount, text, kind = "operation") {
  amount = Math.round(amount);
  b.account = (b.account || 0) + amount;
  recordCash(b, amount, text, kind);
  log(b.name + ": " + text, amount);
}
function change(amount, text) {
  state.cash += Math.round(amount);
  log(text, Math.round(amount));
}
const cat = (id) => ALL_BUSINESSES.find((x) => x.id === id),
  prod = (id) => PRODUCTS.find((x) => x.id === id) || PRODUCTS[0],
  supplier = (id) => SUPPLIERS.find((x) => x.id === id) || SUPPLIERS[0],
  platform = (id) => PLATFORMS.find((x) => x.id === id) || PLATFORMS[0],
  isTrade = (b) => ["webshop"].includes(b.type),
  inventory = (b) => isTrade(b) && b.type !== "drop",
  owned = (id) => state.assets.includes(id),
  level = () =>
    Math.max(
      1,
      1 + Math.floor(Math.log10(Math.max(10000, netWorth()) / 10000) * 5),
    ),
  assetWorth = () =>
    state.assets.reduce(
      (n, id) => n + (ASSETS.find((a) => a.id === id)?.price || 0) * 0.8,
      0,
    ),
  agencyAdvances = (b) =>
    b.type === "ads"
      ? sumBy(b.agency?.contracts || [], (x) => x.advance || 0)
      : 0,
  businessWorth = () =>
    state.businesses.reduce(
      (n, b) =>
        n +
        (b.account || 0) +
        industryAssets(b) -
        agencyAdvances(b) +
        (b.entryCost ?? cat(b.type).cost) * 0.75 +
        (b.stockValue ?? (b.stock || 0) * (b.stockCost || 0)) +
        (b.foodLots || [])
          .filter((x) => x.expires > state.day)
          .reduce((a, x) => a + x.qty * x.unit, 0) +
        (b.op ? 0 : (b.level - 1) * cat(b.type).cost * 0.22),
      0,
    ),
  netWorth = () =>
    Math.round(
      state.cash + state.deposit + assetWorth() + businessWorth() - state.loan,
    ),
  living = () =>
    (owned("apartment") || owned("penthouse") ? 250 : 550) +
    state.assets.reduce(
      (n, id) => n + (ASSETS.find((a) => a.id === id)?.upkeep || 0),
      0,
    ),
  factor = (c) =>
    state.news.category === "all" || state.news.category === c
      ? state.news.factor
      : 1;
function noise(n, k = 0) {
  const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function supplyPrice(p, s) {
  return Math.round(
    p.cost *
      s.factor *
      (1 + 0.07 * Math.sin(state.day / 9 + PRODUCTS.indexOf(p) * 2)) *
      factor(p.category),
  );
}
const servicePrices = {
  ads: 6500,
  pickup: 180,
  cafe: 350,
  detail: 3500,
  fashion: 4500,
  lounge: 1700,
  restaurant: 2200,
  it: 55000,
  club: 2500,
  label: 30000,
  factory: 1200,
  dealer: 2300000,
  logistics: 4000,
  platform: 250,
  bank: 1200,
  oil: 4500,
};
function servicePrice(b) {
  return (
    b.servicePrice ??
    Math.round(((servicePrices[b.type] || 1000) * (b.priceFactor ?? 100)) / 100)
  );
}
function gates(c) {
  if (c.id === "scooter" || c.id === "eventrent")
    return { day: 18, experience: 8 };
  const i = ALL_BUSINESSES.indexOf(c);
  if (c.id === "seller") return { day: 1, experience: 0 };
  return {
    day: i < 2 ? 1 : i < 5 ? 12 : i < 9 ? 30 : i < 13 ? 60 : i < 17 ? 100 : 160,
    experience:
      i < 2 ? 0 : i < 5 ? 5 : i < 9 ? 12 : i < 13 ? 25 : i < 17 ? 45 : 70,
  };
}
function openingCost(c) {
  if (c.id === "fashion") return 60000;
  return c.cost;
}
function openingReserve(c) {
  if (c.id === "fashion") return 90000;
  if (c.id === "scooter") return 150000;
  return Math.ceil(c.cost * 0.2);
}
function eligible(c) {
  if (!CATALOG.includes(c)) return false;
  const g = gates(c);
  return (
    (DEV ||
      (state.day >= g.day &&
        Math.max(
          state.experience,
          state.businesses.reduce((n, b) => Math.max(n, b.age || 0), 0),
        ) >= g.experience)) &&
    state.cash >= openingCost(c) + openingReserve(c)
  );
}
function adPlan(b, reserve, cap = 100000000) {
  const requested = b.closed ? 0 : clamp(Number(b.ads) || 0, 0, cap);
  const adDeferred =
    requested > 0 && requested > Math.max(0, (b.account || 0) - reserve);
  return { ads: adDeferred ? 0 : requested, adDeferred };
}
const adNotice = (f) =>
  f.adDeferred
    ? '<div class="notice">Реклама пропущена: после обязательных расходов не хватает средств. Списание за рекламу: 0 ₽.</div>'
    : "";
function tradeTerms(b) {
  const p = prod(b.product),
    s = supplier(b.supplier),
    v = platform(b.platform),
    price = Math.max(1, b.price),
    buy = supplyPrice(p, s),
    unit =
      inventory(b) && b.stock > 0
        ? Math.round((b.stockValue ?? b.stock * b.stockCost) / b.stock)
        : buy,
    rate = clamp(0.1 + (1 - s.quality) * 0.35, 0.04, 0.24),
    fixed =
      100 +
      Math.round(b.level * 35) +
      (inventory(b) ? Math.ceil((b.stock || 0) * 2) : 0),
    ad = adPlan(b, fixed),
    contribution = price * (1 - v.fee - 0.06) - unit - v.ship / (1 - rate),
    breakEven = Math.ceil((unit + v.ship / (1 - rate)) / (1 - v.fee - 0.06));
  return {
    p,
    s,
    v,
    price,
    buy,
    unit,
    rate,
    fixed,
    ...ad,
    contribution,
    breakEven,
  };
}
function pickupForecast(b, actual = false) {
  const n = pickupNetwork(b),
    z = pickupZone(b),
    staff = clamp(b.pvzStaff ?? 2, 1, 4),
    rent = Math.ceil(z.rent / 30),
    wages = b.closed ? 0 : staff * 1600,
    utilities = b.closed ? 100 : 230 + 80 * b.level;
  const maturity = 0.45 + 0.55 * Math.min(1, (b.age || 0) / 30),
    rep = 0.65 + (0.35 * (b.reputation ?? 35)) / 100,
    variation = actual ? 0.82 + noise(state.day, b.id + 401) * 0.36 : 1;
  const wanted = b.closed
      ? 0
      : Math.round(z.traffic * n.traffic * maturity * rep * variation),
    capacity = Math.min(
      z.capacity + 25 * (b.level - 1),
      staff * 55 + 10 * (b.level - 1),
    );
  const arrivals = Math.min(wanted, capacity),
    unclaimed = Math.round(arrivals * 0.07),
    issued = arrivals - unclaimed,
    returns = Math.round(issued * (n.id === "velora" ? 0.16 : 0.08)),
    kept = issued - returns;
  const ticket = Math.round(
      z.ticket * (actual ? 0.9 + noise(state.day, b.id + 402) * 0.2 : 1),
    ),
    turnover = kept * ticket,
    issuePay = Math.round(kept * Math.min(ticket * n.rate, n.cap)),
    returnIncome = returns * n.returnPay,
    sellerParcels = b.closed
      ? 0
      : Math.min(Math.max(0, capacity - arrivals), Math.round(arrivals * 0.12)),
    sellerIncome = sellerParcels * n.sellerPay;
  const revenue = issuePay + returnIncome + sellerIncome,
    consumables = arrivals * 3 + sellerParcels * 2,
    penalty =
      actual &&
      !b.closed &&
      arrivals > 0 &&
      noise(state.day, b.id + 403) < 0.035
        ? 500
        : 0,
    tax = Math.round(revenue * 0.06),
    fixed = rent + wages + utilities,
    cost = consumables,
    profit = revenue - fixed - cost - penalty - tax;
  return {
    wanted,
    capacity,
    arrivals,
    unclaimed,
    issued,
    returns,
    kept,
    ticket,
    turnover,
    issuePay,
    returnIncome,
    sellerParcels,
    sellerIncome,
    revenue,
    rent,
    wages,
    utilities,
    cost,
    penalty,
    tax,
    fixed,
    profit,
  };
}
const FOOD = {
  beans: ["Кофе, порция 18 г", 28, 60],
  milk: ["Молоко, порция 200 мл", 19, 3],
  cups: ["Стаканы, шт.", 9, 365],
  pastry: ["Выпечка, шт.", 65, 2],
  tea: ["Чай, порция", 12, 90],
  bread: ["Хлеб, порция", 22, 3],
  meat: ["Мясо, порция", 145, 3],
  veg: ["Овощи, порция", 45, 4],
  rice: ["Гарнир, порция", 32, 7],
};
const MENUS = {
  cafe: [
    ["Эспрессо", 150, 12, { beans: 1, cups: 1 }],
    ["Капучино", 240, 24, { beans: 1, milk: 1, cups: 1 }],
    ["Латте", 270, 16, { beans: 1, milk: 2, cups: 1 }],
    ["Чай", 140, 8, { tea: 1, cups: 1 }],
    ["Круассан", 190, 18, { pastry: 1 }],
  ],
  restaurant: [
    ["Стейк с гарниром", 890, 18, { meat: 1, rice: 1, veg: 1 }],
    ["Салат", 390, 15, { veg: 2 }],
    ["Сэндвич", 350, 12, { bread: 2, meat: 1, veg: 1 }],
    ["Чай", 180, 15, { tea: 1 }],
  ],
};
const foodBusiness = (b) => !!MENUS[b.type];
function marketWillingness(price, reference) {
  const ratio = Number(price) / Math.max(1, reference);
  if (!Number.isFinite(ratio) || ratio <= 0 || ratio >= 3) return 0;
  const tail = ratio > 2 ? 3 - ratio : 1;
  return Math.min(1.8, Math.exp(-2.6 * (ratio - 1))) * tail;
}
function foodForecast(b, actual = false) {
  const menu = MENUS[b.type],
    lots = (b.foodLots || []).map((x) => ({ ...x })),
    expired = lots.filter((x) => x.expires <= state.day),
    waste = expired.reduce((n, x) => n + x.qty * x.unit, 0),
    stock = lots
      .filter((x) => x.expires > state.day)
      .sort((a, b) => a.expires - b.expires),
    rent = b.type === "cafe" ? 1800 : 6500,
    wages = b.closed ? 0 : b.staff * (b.type === "cafe" ? 1800 : 2500),
    utilities = b.closed ? 150 : 450,
    { ads, adDeferred } = adPlan(b, rent + wages + utilities);
  const byKey = new Map(),
    units = new Map();
  for (const lot of stock) {
    if (!byKey.has(lot.key)) byKey.set(lot.key, []);
    byKey.get(lot.key).push(lot);
    units.set(lot.key, (units.get(lot.key) || 0) + lot.qty);
  }
  let capacity = b.closed ? 0 : b.staff * 30 * b.level,
    revenue = 0,
    cost = 0,
    sold = 0,
    wanted = 0;
  const items = [];
  for (let i = 0; i < menu.length; i++) {
    const [name, base, traffic, recipe] = menu[i],
      price = b.menuPrices?.[i] ?? base;
    const demand = b.closed
      ? 0
      : Math.round(
          traffic *
            marketWillingness(price, base) *
            (0.6 + ((b.reputation ?? 35) / 100) * 0.5) *
            (1 + Math.log1p(ads / 500) * 0.15) *
            (actual ? 0.7 + noise(state.day, b.id + i) * 0.6 : 1),
        );
    wanted += demand;
    let count = Math.min(demand, capacity);
    for (const [k, q] of Object.entries(recipe))
      count = Math.min(count, Math.floor((units.get(k) || 0) / q));
    let itemCost = 0;
    for (const [k, q] of Object.entries(recipe)) {
      let need = q * count;
      units.set(k, (units.get(k) || 0) - need);
      for (const x of byKey.get(k) || []) {
        if (!need) break;
        const take = Math.min(need, x.qty);
        x.qty -= take;
        need -= take;
        itemCost += take * x.unit;
      }
    }
    capacity -= count;
    sold += count;
    revenue += count * price;
    cost += itemCost;
    items.push({ name, price, count, demand, cost: itemCost });
  }
  const tax = Math.round(revenue * 0.06),
    fixed = rent + wages + utilities + ads;
  return {
    revenue,
    cost,
    waste,
    rent,
    wages,
    utilities,
    ads,
    adDeferred,
    tax,
    fixed,
    profit: revenue - cost - waste - fixed - tax,
    sold,
    wanted,
    items,
    stock: stock.filter((x) => x.qty > 0),
  };
}
function foodReport(b, f = foodForecast(b)) {
  return `<div class="panel">${section("Продажи за день")}${adNotice(f)}${f.items.map((x) => line(x.name + " · " + x.count + " из " + x.demand + " порций", money(x.count * x.price))).join("")}${line("Выручка", money(f.revenue))}${line("Себестоимость проданного", money(f.cost))}${line("Списание просрочки", money(f.waste))}${line("Аренда", money(f.rent))}${line("Зарплаты", money(f.wages))}${line("Коммунальные", money(f.utilities))}${line("Реклама", money(f.ads))}${line("Налог", money(f.tax))}${line("Чистая прибыль", signed(f.profit), f.profit >= 0 ? "positive" : "negative")}</div>`;
}
function foodDetail(b) {
  const menu = MENUS[b.type],
    keys = [...new Set(menu.flatMap((x) => Object.keys(x[3])))];
  return (
    btn("← Все предприятия", "go:business", "secondary") +
    heading(
      "Управление",
      b.name,
      "Закупай продукты, устанавливай цены и управляй персоналом.",
    ) +
    `<div class="panel">${line("Репутация", (b.reputation ?? 35) + "/100")}${line("Сотрудники", String(b.staff))}${section("Склад и закупки")}${keys
      .map((k) => {
        const [name, unit, life] = FOOD[k],
          lots = (b.foodLots || []).filter(
            (x) => x.key === k && x.expires > state.day,
          ),
          qty = lots.reduce((n, x) => n + x.qty, 0);
        return `<div class="list-row"><div class="copy"><b>${name}</b><small>Остаток ${qty} · закупка ${money(unit)} · срок ${life} дн.${qty ? " · ближайшее списание: день " + Math.min(...lots.map((x) => x.expires)) : ""}</small><input type="number" id="food-${k}" min="1" max="10000" value="20"></div>${btn("Закупить", "foodbuy:" + k, "secondary")}</div>`;
      })
      .join(
        "",
      )}</div><form id="settings" class="panel">${section("Меню и цены")}${menu
      .map(
        ([name, price, , recipe], i) =>
          `<label>${name} · ингредиенты: ${Object.entries(recipe)
            .map(([k, q]) => FOOD[k][0] + " × " + q)
            .join(
              ", ",
            )} · базовая себестоимость ${money(Object.entries(recipe).reduce((n, [k, q]) => n + FOOD[k][1] * q, 0))}<input type="number" name="menu${i}" min="1" max="1000000" value="${b.menuPrices?.[i] ?? price}"></label>`,
      )
      .join(
        "",
      )}<label>Сотрудники<input name="staff" type="number" min="1" max="8" value="${b.staff}"></label><label>Реклама в день<input name="ads" type="number" min="0" value="${b.ads}"></label>${btn("Сохранить", "settings")}</form><div id="forecast">${foodReport(b)}</div>${b.last?.items ? section("Фактический отчёт") + foodReport(b, b.last) : ""}<div class="panel">${btn("Расширить · " + money(upgradeCost(b)), "upgrade", "secondary", !canUpgrade(b))}${btn(b.closed ? "Возобновить" : "Приостановить", "toggle", "secondary")}${btn("Продать предприятие", "sell", "secondary")}</div>`
  );
}
function marketplaceForecast(b, actual = false) {
  const level = Math.max(1, Math.min(100, Number(b.level) || 1)),
    rate = clamp((Number(b.servicePrice) || 250) / 2500, 0.03, 0.25),
    wages = 180000 + level * 55000,
    rent = 120000 + level * 35000,
    { ads, adDeferred } = adPlan(b, wages + rent),
    rep = clamp(Number(b.reputation) || 35, 10, 100);
  const age = Math.max(0, Number(b.age) || 0),
    sellers = Math.floor(500 + level * 350 + Math.min(age, 1500) * 8),
    traffic =
      (1800 + Math.min(age, 1500) * 45) *
      Math.sqrt(level) *
      (0.5 + rep / 200) *
      (1 + Math.log1p(ads / 250000) * 0.35),
    capacity = 3000 * level;
  const orders = Math.floor(
      Math.min(
        capacity,
        sellers * 4,
        traffic *
          Math.pow(0.1 / rate, 0.8) *
          (actual ? 0.75 + noise(state.day, b.id) * 0.5 : 1),
      ),
    ),
    returns = Math.floor(orders * 0.12),
    sold = orders - returns,
    turnover = sold * 2500,
    revenue = Math.round(turnover * rate),
    cost = orders * 65 + returns * 40,
    tax = Math.round(revenue * 0.06),
    profit = revenue - cost - wages - rent - ads - tax;
  return {
    orders,
    sold,
    returns,
    turnover,
    revenue,
    cost,
    wages,
    rent,
    fixed: wages + rent,
    ads,
    adDeferred,
    tax,
    profit,
    rate,
    sellers,
    capacity,
    units: orders,
    price: rate * 2500,
    unit: orders ? cost / orders : 0,
  };
}
const RENT = {
  unit: 48000,
  reference: 3800,
  capacity: 40,
  durations: [2, 4, 7],
  repair: 2500,
  repairChance: 0.08,
  cover: 240,
};
function rentModel(b, actual = false) {
  const park = b.rental || {
    qty: 0,
    contracts: [],
    days: 2,
    price: RENT.reference,
  };
  const returning = park.contracts.filter((x) => x.until <= state.day),
    due = returning.reduce((n, x) => n + x.qty, 0);
  const ongoing = park.contracts.filter((x) => x.until > state.day);
  const busy = ongoing.reduce((n, x) => n + x.qty, 0),
    free = Math.max(0, park.qty - busy);
  let sequence = 0,
    repairs = 0,
    coveredRepairs = 0;
  for (const contract of returning) {
    let cost = 0;
    for (let i = 0; i < contract.qty; i++, sequence++)
      if (
        actual &&
        noise(state.day, b.id * 97 + sequence * 37) < RENT.repairChance
      )
        cost += RENT.repair;
    if (!actual)
      cost = Math.round(contract.qty * RENT.repairChance * RENT.repair);
    if (contract.protected === true) coveredRepairs += cost;
    else repairs += cost;
  }
  const depreciation = Math.min(b.stockValue || 0, due * 240),
    fixed = 550 + park.qty * 60 + (b.closed ? 0 : 450);
  const reserve = (b.account || 0) - fixed - repairs,
    fee = park.protect === true ? RENT.cover : 0,
    financeLimit =
      reserve < 0 ? 0 : fee ? Math.floor(reserve / fee) : RENT.capacity,
    weekend = peakRentalDay(state.day) ? 1.65 : 1;
  const competitors = state.businesses.filter(
    (x) => x !== b && x.id !== b.id && x.type === "eventrent" && !x.closed,
  ).length;
  const durationFactor = { 2: 1, 4: 0.75, 7: 0.48 }[park.days] || 1;
  const demand = Math.max(
    0,
    Math.round(
      (4.5 *
        weekend *
        (0.55 + (b.reputation ?? 35) / 150) *
        durationFactor *
        marketWillingness(park.price, RENT.reference) *
        (actual ? 0.65 + noise(state.day, b.id) * 0.7 : 1)) /
        (1 + competitors * 0.55),
    ),
  );
  const booked = b.closed
    ? 0
    : Math.min(demand, free, Math.max(1, b.level * 3), financeLimit);
  const revenue = booked * park.days * park.price,
    tax = Math.round(revenue * 0.06),
    premium = fee * booked,
    cashDelta = revenue - tax - fixed - repairs - premium;
  return {
    due,
    busy,
    free,
    booked,
    sold: booked,
    demand,
    revenue,
    tax,
    repairs,
    coveredRepairs,
    premium,
    depreciation,
    fixed,
    cashDelta,
    profit: cashDelta - depreciation,
    ongoing,
  };
}
function rentalDetail(b) {
  const r = rentModel(b),
    p = b.rental;
  return (
    btn("← Все предприятия", "go:business", "secondary") +
    heading(
      "Услуги",
      "Прокат оборудования",
      "Продавай время аренды, а не сами комплекты. Длинные заказы загружают парк на несколько дней.",
    ) +
    '<div class="grid three">' +
    stat("Комплектов в парке", p.qty) +
    stat("В аренде сейчас", r.busy + r.due) +
    stat("Возвращаются сегодня", r.due) +
    "</div>" +
    '<div class="split rental-split"><section class="panel"><div class="eyebrow">ПАРК / ЗАКУПКИ</div><h3>Свет и звук</h3><p>Комплект стоит ' +
    money(RENT.unit) +
    '. Каждая единица в парке добавляет 60 ₽ хранения в день.</p><div class="row"><input id="rentQty" type="number" aria-label="Количество комплектов" min="1" max="40" value="1">' +
    btn("Купить комплекты", "rent-buy", "primary", p.qty >= RENT.capacity) +
    '</div><p class="muted">Свободно после возвратов: ' +
    r.free +
    " шт. · предел парка: " +
    RENT.capacity +
    " шт.</p></section>" +
    '<section class="panel"><div class="eyebrow">ТАРИФ / БРОНЬ</div><label>Цена за комплект в сутки, ₽<input id="rentPrice" type="number" min="1" max="1000000" value="' +
    p.price +
    '"></label><label>Срок аренды<select id="rentDays">' +
    RENT.durations
      .map(
        (n) =>
          '<option value="' +
          n +
          '"' +
          (n === p.days ? " selected" : "") +
          ">" +
          n +
          " дн.</option>",
      )
      .join("") +
    "</select></label>" +
    btn("Сохранить тариф", "rent-settings", "primary") +
    '<p class="muted">Ориентир рынка: ' +
    money(RENT.reference) +
    " / день. Спрос выше к выходным; с большой ценой и длинным сроком запросов меньше.</p></section></div>" +
    '<section class="panel"><div class="eyebrow">ЗАЩИТА ПАРКА</div><h3>' +
    (p.protect ? "Ремонт покрывается по новым броням" : "Ремонт за свой счёт") +
    "</h3><p>Защита стоит " +
    money(RENT.cover) +
    " за комплект при выдаче. Она покрывает поломку до " +
    money(RENT.repair) +
    ', но не обычный износ. Смена режима не меняет уже выданные комплекты.</p><div class="row">' +
    btn(
      p.protect ? "Выключить для новых броней" : "Подключить для новых броней",
      "rent-protect",
      "secondary",
    ) +
    "</div></section>" +
    '<section class="panel"><div class="eyebrow">ПРОГНОЗ НА ДЕНЬ</div>' +
    line("Запросы / новые брони", r.demand + " / " + r.booked) +
    line("Выручка", money(r.revenue)) +
    line("Хранение и работа", money(r.fixed)) +
    line("Ремонт за свой счёт", money(r.repairs)) +
    line("Покрывает партнёр", money(r.coveredRepairs)) +
    line("Защита новых броней", money(r.premium)) +
    line("Износ парка", money(r.depreciation)) +
    line("Прибыль", signed(r.profit)) +
    '<p class="muted">Деньги за заказ поступают при выдаче. Возвраты могут потребовать ремонта.</p><div class="row">' +
    btn(b.closed ? "Возобновить" : "На паузу", "toggle", "secondary") +
    btn(
      "Улучшить · " + money(upgradeCost(b)),
      "upgrade",
      "secondary",
      !canUpgrade(b),
    ) +
    btn("Продать предприятие", "sell", "danger", p.contracts.length > 0) +
    "</div></section>" +
    historyHTML(b)
  );
}
function forecast(b, actual = false) {
  if (b.op) return industryDay(b);
  if (b.type === "ads")
    return agencyForecast({ ...b, agency: b.agency && copyData(b.agency) });
  if (b.type === "eventrent") return rentModel(b, actual);
  if (special(b)) return shopForecast(b, actual);
  if (foodBusiness(b)) return foodForecast(b, actual);
  if (b.type === "pickup") return pickupForecast(b, actual);
  if (b.closed)
    return {
      orders: 0,
      sold: 0,
      revenue: 0,
      cost: 0,
      fee: 0,
      ship: 0,
      ads: 0,
      profit: 0,
      returns: 0,
      fixed: 0,
    };
  if (b.type === "platform") return marketplaceForecast(b, actual);
  if (isTrade(b)) {
    const t = tradeTerms(b),
      { p, s, v, price, buy, unit, rate, fixed, ads, adDeferred } = t;
    const rivals = state.businesses.filter(
      (x) =>
        x.id !== b.id &&
        !x.closed &&
        isTrade(x) &&
        x.product === b.product &&
        x.platform === b.platform,
    ).length;
    const rep = 0.4 + ((b.reputation ?? 35) / 100) * 0.8;
    const demand =
      (((p.demand + Math.log1p(ads / 180) * 1.3) *
        marketWillingness(price, p.price) *
        v.demand *
        rep *
        (1 + Math.log1p(b.level - 1) * 0.38) *
        s.quality) /
        (1 + rivals * 0.45)) *
      (b.platform === "velora" && p.category === "Одежда" ? 1.25 : 1);
    const cap = 5 + (b.level - 1) * 4,
      wanted = Math.max(
        0,
        Math.round(demand * (actual ? 0.55 + noise(state.day, b.id) * 0.9 : 1)),
      );
    const available = Math.max(0, b.account || 0),
      reservePer = (inventory(b) ? 0 : unit) + v.ship,
      financeLimit = Math.max(
        0,
        Math.floor((available - ads - fixed) / Math.max(1, reservePer)),
      );
    let orders = Math.min(
      wanted,
      cap,
      financeLimit,
      inventory(b) ? b.stock || 0 : Infinity,
    );
    const expectedReturns = orders * rate,
      returns = Math.min(
        orders,
        Math.floor(
          expectedReturns + (actual ? noise(state.day, b.id + 900) : 0.5),
        ),
      ),
      sold = orders - returns;
    const revenue = sold * price,
      cost =
        inventory(b) && b.stock > 0
          ? Math.round(
              ((b.stockValue ?? b.stock * b.stockCost) * sold) / b.stock,
            )
          : sold * unit,
      fee = Math.round(revenue * v.fee),
      ship = orders * v.ship,
      tax = Math.round(revenue * 0.06),
      profit = revenue - cost - fee - ship - ads - fixed - tax;
    return {
      orders,
      sold,
      returns,
      revenue,
      cost,
      fee,
      ship,
      ads,
      adDeferred,
      tax,
      fixed,
      profit,
      unit,
      wanted,
      cap,
      financeLimit,
      required: ads + fixed + orders * reservePer,
      buy,
    };
  }
  const c = cat(b.type),
    price = servicePrice(b),
    basePrice = servicePrices[b.type] || 1000,
    rep = 0.6 + ((b.reputation ?? 35) / 100) * 0.5,
    capacity = 1 + Math.log1p(b.level - 1) * 0.4,
    wages = Math.round(c.base * 0.07 * b.staff),
    rent = Math.round(c.base * 0.1 * capacity),
    { ads, adDeferred } = adPlan(b, wages + rent),
    volume =
      Math.min(capacity, b.staff / 2) *
      rep *
      (actual ? 0.65 + noise(state.day, b.id) * 0.7 : 1) *
      (1 + Math.log1p(ads / Math.max(100, c.base)) * 0.2),
    acceptedVolume = volume * marketWillingness(price, basePrice),
    units = (c.base * 0.64 * acceptedVolume) / basePrice,
    revenue = Math.round(units * price),
    cost = Math.round(c.base * 0.2 * acceptedVolume),
    tax = Math.round(revenue * 0.06),
    profit = revenue - cost - wages - rent - ads - tax;
  return {
    revenue,
    cost,
    wages,
    rent,
    fixed: wages + rent,
    ads,
    adDeferred,
    tax,
    profit,
    volume: acceptedVolume,
    price,
    units,
    unit: units ? cost / units : 0,
  };
}
function makeBusiness(id, businessId, reserve) {
  const c = cat(id),
    p = PRODUCTS[0];
  const b = {
    account: reserve,
    id: businessId,
    type: id,
    name: c.name,
    level: 1,
    product: p.id,
    supplier: "suplix",
    platform: id === "webshop" ? "own" : "vendo",
    price: p.price,
    servicePrice: servicePrices[id] || 1000,
    ads: 0,
    staff: 2,
    priceFactor: 100,
    stock: 0,
    stockCost: 0,
    stockValue: 0,
    closed: false,
    last: null,
    total: 0,
    age: 0,
    reputation: 35,
    results: [],
  };
  if (id === "pickup")
    Object.assign(b, {
      pvzNetwork: "vendo",
      pvzZone: "quiet",
      pvzStaff: 1,
      pvzLocked: false,
    });
  if (special(b)) initShop(b);
  if (id === "eventrent")
    b.rental = { qty: 0, contracts: [], days: 2, price: RENT.reference };
  initOperation(b);
  return b;
}
function startBusiness(id) {
  const c = cat(id);
  if (!c || !eligible(c))
    return toast("Нужны капитал с резервом и предпринимательский опыт", true);
  change(-openingCost(c), "Открытие: " + c.name);
  const p = PRODUCTS[0];
  const reserve = openingReserve(c);
  change(-reserve, "Стартовый капитал: " + c.name);
  const b = makeBusiness(id, state.nextId++, reserve);
  b.invested = openingCost(c);
  if (id === "fashion") b.entryCost = openingCost(c);
  recordCash(b, reserve, "Стартовый счёт", "equity");
  state.businesses.push(b);
  save();
  openDetail(b.id);
  toast("Компания открыта");
}
function advance(batch = false) {
  if (!batch && $("#modal").open) return;
  settleInterest();
  let total = 0;
  const j = JOBS.find((j) => j.id === state.job);
  if (j) {
    const pay = dailyWage(j);
    change(pay, "Зарплата: " + j.name);
    state.experience++;
    total += pay;
  }
  for (const b of state.businesses) {
    financeHistory(b);
    if (b.op) {
      total += postIndustry(b);
      continue;
    }
    if (b.type === "ads") {
      const auto = agencyAutoTick(b),
        f = agencyTick(b);
      businessChange(b, f.cashDelta, "Контракты и расходы");
      f.hireCost = auto.hireCost;
      f.expansionSpent = agency(b).expansionSpent;
      agency(b).expansionSpent = 0;
      f.profit -= auto.hireCost + f.expansionSpent;
      f.cashDelta += auto.advance - auto.hireCost;
      b.last = f;
      b.total += f.profit;
      b.results ??= [];
      b.results.unshift({ day: state.day, ...f });
      b.results = b.results.slice(0, 90);
      total += f.profit;
      continue;
    }
    if (b.type === "eventrent") {
      const { ongoing, ...f } = rentModel(b, true),
        r = b.rental;
      r.contracts = ongoing;
      if (f.booked)
        r.contracts.push({
          qty: f.booked,
          until: state.day + r.days,
          protected: r.protect === true,
        });
      b.stockValue = Math.max(0, (b.stockValue || 0) - f.depreciation);
      businessChange(b, f.cashDelta, "Оплата аренды минус расходы");
      b.last = f;
      b.total += f.profit;
      b.results.unshift({ day: state.day, ...f });
      b.results = b.results.slice(0, 90);
      total += f.profit;
      if (!b.closed) {
        b.age++;
        b.reputation = clamp(b.reputation + (f.booked > 0 ? 1 : 0), 10, 100);
      }
      continue;
    }
    if (special(b)) {
      if (b.type === "resale") carProcurement(b);
      const repairSpent = b.type === "resale" ? repairTick(b) : 0;
      const f = shopForecast(b, true);
      if (b.type === "resale") {
        f.repairSpent = repairSpent;
        carHistory(b, f);
        f.profit -= b.inspectSpent || 0;
        f.inspection = b.inspectSpent || 0;
        b.inspectSpent = 0;
        b.autoSoldTotal = (b.autoSoldTotal || 0) + f.sold;
      }
      const { items, breakdown, ...summary } = f;
      b.items = items;
      b.stockValue = items.reduce((n, x) => n + x.value, 0);
      businessChange(
        b,
        f.profit + f.cost + (f.inspection || 0),
        b.name + ": продажи и расходы",
      );
      b.last = { ...summary, breakdown };
      b.total += f.profit;
      if (!b.closed && !f.blocked) {
        b.age++;
        b.reputation = clamp(
          b.reputation + (f.sold > 0 ? 1 : 0) - f.returns,
          10,
          100,
        );
      }
      if (f.adDeferred && !b.results[0]?.adDeferred)
        log(b.name + ": рекламный бюджет не списан — не хватает средств", 0);
      b.results.unshift({ day: state.day, ...summary });
      b.results = b.results.slice(0, 90);
      total += f.profit;
      continue;
    }
    if (foodBusiness(b)) {
      let f = foodForecast(b, true);
      if (!b.closed && b.account < f.fixed) {
        const deferred = f.adDeferred;
        b.closed = true;
        f = { ...foodForecast(b, true), adDeferred: deferred };
      }
      b.foodLots = f.stock;
      businessChange(
        b,
        f.profit + f.cost + f.waste,
        b.name + ": продажи минус текущие расходы",
      );
      b.last = f;
      b.total += f.profit;
      if (!b.closed) {
        b.age++;
        b.reputation = clamp(
          b.reputation +
            (f.sold > 0 ? 1 : 0) -
            (f.sold < f.wanted * 0.6 ? 2 : 0),
          10,
          100,
        );
      }
      b.results.unshift({ day: state.day, ...f });
      b.results = b.results.slice(0, 90);
      total += f.profit;
      continue;
    }
    if (b.type === "pickup") {
      let f = pickupForecast(b, true);
      if (!b.closed && b.account < f.fixed + f.cost + f.penalty) {
        b.closed = true;
        f = pickupForecast(b, true);
        log(b.name + ": остановлен — нет резерва на работу", 0);
      }
      businessChange(b, f.profit, b.name + ": вознаграждение минус расходы");
      b.last = f;
      b.total += f.profit;
      b.pvzLocked = true;
      if (!b.closed) {
        b.age = (b.age || 0) + 1;
        b.reputation = clamp(
          (b.reputation ?? 35) +
            (f.arrivals > 0 ? 1 : 0) -
            (f.wanted > f.capacity ? 2 : 0) -
            (f.penalty ? 3 : 0),
          10,
          100,
        );
      }
      b.results ??= [];
      b.results.unshift({ day: state.day, ...f });
      b.results = b.results.slice(0, 90);
      total += f.profit;
      continue;
    }
    if (b.closed) continue;
    const f = forecast(b, true);
    let cashDelta = f.profit + (inventory(b) ? f.cost : 0);
    if (
      b.account + cashDelta < 0 ||
      (isTrade(b) && b.account < f.ads + f.fixed)
    ) {
      b.closed = true;
      b.last = { ...f, profit: 0, blocked: true };
      log(b.name + ": приостановлено — недостаточно средств", 0);
      continue;
    }
    if (inventory(b)) {
      b.stock = Math.max(0, b.stock - f.sold);
      b.stockValue = Math.max(0, (b.stockValue ?? 0) - f.cost);
      b.stockCost = b.stock ? Math.round(b.stockValue / b.stock) : 0;
    }
    businessChange(b, cashDelta, b.name + ": денежный поток");
    b.last = f;
    b.total += f.profit;
    b.age = (b.age || 0) + 1;
    b.reputation = clamp(
      (b.reputation ?? 35) +
        (isTrade(b)
          ? (f.sold > 0 ? 1 : 0) - f.returns * 2 - (f.wanted > f.orders ? 1 : 0)
          : f.profit > 0
            ? 1
            : -1),
      10,
      100,
    );
    b.results ??= [];
    b.results.unshift({ day: state.day, ...f });
    b.results = b.results.slice(0, 90);
    total += f.profit;
  }
  for (const b of state.businesses) {
    const rows = financeHistory(b);
    if (rows.at(-1)?.day !== state.day) {
      const r = b.results?.find((r) => r.day === state.day);
      if (b.goal) settleGoal(b, r);
      rows.push(postReport(b, r));
      rollupHistory(rows);
    }
  }
  advanceMentorship();
  const expenses = living();
  change(-expenses, "Личные расходы");
  total -= expenses;
  if (state.deposit) {
    const interest = Math.floor(state.deposit * 0.0002);
    state.deposit += interest;
    log("Проценты по вкладу", interest);
    total += interest;
  }
  if (state.loan) {
    const interest = Math.ceil(state.loan * 0.001);
    state.loan += interest;
    log("Проценты по кредиту", -interest);
    total -= interest;
  }
  state.day++;
  state.lastProfit = total;
  state.news = EVENTS[Math.floor(noise(state.day, 42) * EVENTS.length)];
  state.remaining = DAY;
  state.last = Date.now();
  state.history.push(netWorth());
  state.history = state.history.slice(-30);
  if (!batch) {
    save(true);
    render();
    toast("День " + state.day + " · результат " + signed(total));
  }
  return total;
}
function takeJob(id) {
  const job = JOBS.find((x) => x.id === id);
  if (!job || state.experience < job.req) return false;
  state.job = state.job === id ? null : id;
  return true;
}
function ownerMove(b, delta) {
  if (
    !state.businesses.includes(b) ||
    !Number.isSafeInteger(delta) ||
    !delta ||
    saveProblem ||
    !saveOK ||
    delta > state.cash ||
    (delta < 0 && -delta > distributable(b)) ||
    !Number.isSafeInteger(b.account + delta) ||
    !Number.isSafeInteger(state.cash - delta)
  )
    return false;
  state.cash -= delta;
  b.account += delta;
  recordCash(b, delta, "Перевод владельца", "equity");
  log(b.name + ": " + (delta > 0 ? "Пополнение" : "Вывод средств"), 0);
  return true;
}
function toggleOperation(b) {
  if (!b || (b.op && (b.closed ? b.account <= 0 : !!opLock(b)))) return false;
  b.closed = !b.closed;
  return true;
}
