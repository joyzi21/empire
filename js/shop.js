"use strict";
const special = (b) => ["seller", "resale"].includes(b.type);
const extraProducts = [
  ["charger", "Зарядное устройство", 390, 890, "Электроника", "🔌"],
  ["mouse", "Беспроводная мышь", 520, 1190, "Электроника", "🖱️"],
  ["keyboard", "Клавиатура", 1150, 2490, "Электроника", "⌨️"],
  ["speaker", "Колонка", 950, 1990, "Электроника", "🔊"],
  ["watch", "Смарт-часы", 1800, 3990, "Электроника", "⌚"],
  ["power", "Пауэрбанк", 780, 1690, "Электроника", "🔋"],
  ["tee", "Футболка", 450, 1190, "Одежда", "👕"],
  ["cap", "Кепка", 290, 790, "Одежда", "🧢"],
  ["socks", "Носки", 100, 290, "Одежда", "🧦"],
  ["shoes", "Кроссовки", 1700, 3490, "Одежда", "👟"],
  ["jacket", "Куртка", 2600, 4990, "Одежда", "🧥"],
  ["mug", "Кружка", 160, 490, "Дом", "☕"],
  ["pillow", "Подушка", 420, 990, "Дом", "🛏️"],
  ["pan", "Сковорода", 850, 1890, "Дом", "🍳"],
  ["plant", "Кашпо", 250, 690, "Дом", "🪴"],
  ["towel", "Полотенце", 240, 690, "Дом", "🧺"],
  ["mat", "Коврик для йоги", 550, 1290, "Спорт", "🧘"],
  ["ball", "Мяч", 420, 990, "Спорт", "⚽"],
  ["weights", "Гантели", 950, 2190, "Спорт", "🏋️"],
  ["brush", "Набор кистей", 310, 790, "Красота", "🖌️"],
  ["mirror", "Зеркало", 380, 990, "Красота", "🪞"],
  ["comb", "Расчёска", 130, 390, "Красота", "💈"],
  ["toy", "Плюшевая игрушка", 340, 890, "Дети", "🧸"],
  ["blocks", "Конструктор", 650, 1490, "Дети", "🧩"],
];
PRODUCTS.push(
  ...extraProducts.map(([id, name, cost, price, category, emoji]) => ({
    id,
    name,
    cost,
    price,
    category,
    emoji,
    demand: 2.5,
  })),
);
const cars = [
  ["city", "City Compact", 180000, 245000, 25000],
  ["sedan", "Nord Sedan", 320000, 410000, 35000],
  ["wagon", "Atlas Wagon", 480000, 620000, 45000],
  ["suv", "Terra SUV", 750000, 950000, 65000],
  ["sport", "Vortex GT", 1400000, 1750000, 100000],
].map(([id, name, cost, price, repair]) => ({
  id,
  name,
  cost,
  price,
  repair,
  category: "Автомобили",
  emoji: "🚘",
}));
const channels = PLATFORMS.slice(0, 3);
let shopCategory = "Все";
function autoUsed(b) {
  return (b.items || []).reduce((n, x) => n + x.qty, 0);
}
function autoSlots(b) {
  return Math.max(3, b.autoSlots || 3, autoUsed(b));
}
function autoExpandCost(b) {
  return 50000 + autoSlots(b) * 10000;
}
function initShop(b) {
  if (b.items) return;
  b.items = [];
  b.channels = ["vendo"];
  if (b.stock > 0 && b.type === "seller")
    b.items.push({
      id: b.product,
      qty: b.stock,
      value: b.stockValue || b.stock * b.stockCost,
      prices: { vendo: b.price },
      listed: ["vendo"],
    });
  else if (b.stockValue > 0)
    change(b.stockValue, "Возврат старого склада при обновлении");
  b.stock = 0;
  b.stockValue = b.items.reduce((n, x) => n + x.value, 0);
  b.name = cat(b.type).name;
}
// Daily buyer arrivals, independent of inventory size. Stable seeded draws for each day.
function autoAdMultiplier(budget) {
  return 1 + 2 * Math.log1p(Math.max(0, budget || 0) / 5000);
}
function autoTraffic(b) {
  return (b.items || []).reduce((n, x) => {
    const p = cars.find((y) => y.id === x.id);
    return n + (p && x.qty > 0 ? autoDemand(b, p, x) : 0);
  }, 0);
}
function autoDemand(b, p, x, actual = false) {
  if (!x.repaired || b.closed) return 0;
  const base =
    { city: 1.6, sedan: 1.1, wagon: 0.75, suv: 0.55, sport: 0.18 }[p.id] || 0.3;
  const priceFactor = marketWillingness(x.prices.auto || p.price, p.price);
  if (priceFactor === 0) return 0;
  const ads = autoAdMultiplier(b.ads);
  const reputation = 0.55 + (0.45 * (b.reputation ?? 35)) / 100;
  const lambda =
    base * priceFactor * ads * reputation * [1, 1.2, 1.4][x.channel || 0];
  if (!actual) return lambda;
  // Poisson arrivals, capped by a shared daily sales capacity below.
  const seed = b.id * 101 + cars.indexOf(p) * 31;
  let product = 1,
    k = 0;
  do {
    product *= Math.max(1e-12, noise(state.day, seed + k * 17));
    k++;
  } while (product > Math.exp(-lambda) && k < 40);
  return k - 1;
}
function autoTeam(b) {
  return {
    managers: b.autoManagers ?? Math.floor((b.level || 1) / 3),
    mechanics: b.autoMechanics ?? 0,
    bays: b.autoBays ?? 0,
  };
}
function autoDailyCapacity(b) {
  return Math.min(12, 2 + autoTeam(b).managers) + 2 * (b.lots || 0);
}
function autoRepairCapacity(b) {
  const t = autoTeam(b);
  return Math.min(1 + t.mechanics, 1 + t.bays) * 2;
}
function repairDays(p) {
  return p.repair <= 25000
    ? 1
    : p.repair <= 45000
      ? 3
      : p.repair <= 65000
        ? 5
        : 7;
}
function repairTick(b) {
  if (b.closed) return 0;
  let spent = 0;
  for (const x of b.items) {
    if (x.repairUntil && x.repairUntil <= state.day) {
      x.repaired = true;
      delete x.repairUntil;
      delete x.queued;
      const ready = b.items.find(
        (y) =>
          !x.serial &&
          !y.serial &&
          y !== x &&
          y.id === x.id &&
          y.repaired &&
          y.qty > 0,
      );
      if (ready) {
        ready.qty += x.qty;
        ready.value += x.value;
        x.qty = 0;
        x.value = 0;
      }
    }
  }
  b.items = b.items.filter((x) => x.qty > 0);
  let free =
    autoRepairCapacity(b) -
    b.items.reduce((n, x) => n + (x.repairUntil ? x.qty : 0), 0);
  const reserve =
    100 + autoSlots(b) * 100 + autoStaffCost(b) + autoUsed(b) * 100;
  for (const x of [...b.items]) {
    if (!x.queued || x.repaired || x.repairUntil || free <= 0) continue;
    const p = cars.find((y) => y.id === x.id);
    const repair = x.estimate ?? p.repair;
    const n = Math.min(
      x.qty,
      free,
      Math.max(0, Math.floor((b.account - reserve) / repair)),
    );
    if (!n) continue;
    const v = Math.round((x.value * n) / x.qty);
    x.qty -= n;
    x.value -= v;
    b.items.push({
      ...x,
      qty: n,
      value: v + n * repair,
      repairUntil: state.day + repairDays(p),
      queued: false,
    });
    businessChange(b, -n * repair, "Ремонт: " + p.name);
    spent += n * repair;
    free -= n;
  }
  b.items = b.items.filter((x) => x.qty > 0);
  b.stockValue = b.items.reduce((n, x) => n + x.value, 0);
  return spent;
}
function autoRepairPanel(b) {
  const a = b.items || [];
  return (
    section("Очередь ремонта") +
    `<div class="panel">${line("Ожидают", String(a.reduce((n, x) => n + (!x.repaired && !x.repairUntil ? x.qty : 0), 0)))}${line("На ремонте", String(a.reduce((n, x) => n + (x.repairUntil ? x.qty : 0), 0)))}${line("Готовы", String(a.reduce((n, x) => n + (x.repaired ? x.qty : 0), 0)))}${line("Продано всего", String(b.autoSoldTotal || 0))}${a
      .filter((x) => x.repairUntil)
      .map((x) =>
        line(
          cars.find((p) => p.id === x.id).name + " · " + x.qty + " авто",
          Math.max(0, x.repairUntil - state.day) + " дн.",
        ),
      )
      .join(
        "",
      )}${btn("Всю партию в очередь", "shopqueue", "primary", !a.some((x) => !x.repaired && !x.repairUntil && !x.queued))}<p>Ремонт занимает 1–7 дней по сложности модели. Новые машины запускаются автоматически при наличии денег и свободных мест.</p></div>`
  );
}
function autoFinance(b) {
  const r = b.last;
  if (!r || !Number.isFinite(r.revenue)) return "";
  return (
    section("Факт за прошлый день") +
    `<div class="panel">${line("Выручка", money(r.revenue))}${line("Себестоимость проданных авто", money(r.cost || 0))}${line("Валовая прибыль", signed(r.revenue - (r.cost || 0)))}${line("Комиссии и налоги", money((r.fee || 0) + (r.tax || 0)))}${line("Содержание и зарплаты", money(r.fixed || 0))}${line("Реклама", money(r.ads || 0))}${line("Чистая прибыль", signed(r.profit || 0))}${line("Оплачено ремонта (в стоимость склада)", money(r.repairSpent || 0))}${line("Денежный поток дня без ручных закупок", signed((r.profit || 0) + (r.cost || 0) - (r.repairSpent || 0)))}</div>`
  );
}
function autoStaffCost(b) {
  const t = autoTeam(b);
  return (
    (b.lots || 0) * 3000 + t.managers * 2500 + t.mechanics * 2000 + t.bays * 500
  );
}
function autoDevelopment(b) {
  const t = autoTeam(b);
  return (
    section("Развитие предприятия") +
    `<div class="panel"><p>Продажи: ${autoDailyCapacity(b)} сделок/день · ремонт: ${autoRepairCapacity(b)} авто одновременно · дополнительные расходы ${money(autoStaffCost(b))}/день</p>${[
      ["managers", "Менеджеры по продажам", 35000, 2500, 10],
      ["mechanics", "Автомеханики", 25000, 2000, 9],
      ["bays", "Ремонтные боксы", 120000, 500, 9],
    ]
      .map(
        ([k, n, c, w, m]) =>
          `<div class="listing"><b>${n}: ${t[k]}</b><p>${money(w)}/день за единицу</p>${btn("Добавить · " + money(c), "shopdevelop:" + k, "secondary", t[k] >= m || b.account < c)}</div>`,
      )
      .join(
        "",
      )}<p>Парковка расширяется выше, реклама настраивается ниже. Базовая команда обслуживает 2 сделки и 2 авто одновременно.</p></div>`
  );
}

function shopForecast(b, actual = false) {
  const items = (b.items || []).map((x) => ({ ...x }));
  let revenue = 0,
    cost = 0,
    fee = 0,
    ship = 0,
    sold = 0,
    returns = 0;
  const fixed =
    b.type === "seller"
      ? 150 + items.reduce((n, x) => n + x.qty * 2, 0)
      : 100 +
        autoSlots(b) * 100 +
        autoStaffCost(b) +
        items.reduce((n, x) => n + x.qty * 100, 0);
  const requestedAds = Math.round(Math.max(0, b.ads || 0)),
    funded = (b.account || 0) >= fixed,
    blocked = !b.closed && !funded,
    ads =
      !b.closed && funded && requestedAds <= (b.account || 0) - fixed
        ? requestedAds
        : 0;
  const adDeferred = !b.closed && requestedAds > ads;
  const marketBusiness = { ...b, ads };
  let budget = Math.max(0, (b.account || 0) - fixed - ads),
    capacity = b.type === "resale" ? autoDailyCapacity(b) : 8 * b.level;
  const breakdown = [],
    used = new Map();
  if (!b.closed && funded)
    for (const x of items) {
      const p = (b.type === "resale" ? cars : PRODUCTS).find(
        (y) => y.id === x.id,
      );
      if (!p) continue;
      for (const id of b.type === "resale"
        ? ["auto"]
        : x.listed.filter((k) => b.channels.includes(k))) {
        const v =
          id === "auto"
            ? { fee: [0.02, 0.04, 0.05][x.channel || 0], ship: 0, demand: 1 }
            : platform(id);
        const wanted =
          id === "auto"
            ? actual
              ? autoDemand(marketBusiness, p, x, true)
              : Math.round(autoDemand(marketBusiness, p, x))
            : Math.max(
                0,
                Math.round(
                  (p.demand * 0.55 + Math.log1p(ads / 500) * 0.3) *
                    marketWillingness(x.prices[id] || p.price, p.price) *
                    v.demand *
                    (actual
                      ? 0.65 +
                        noise(state.day, b.id + sold + PRODUCTS.indexOf(p)) *
                          0.7
                      : 1),
                ),
              );
        const orders = Math.min(
          x.qty,
          capacity,
          id === "auto" ? Math.max(0, wanted - (used.get(x.id) || 0)) : wanted,
          v.ship ? Math.floor(budget / v.ship) : capacity,
        );
        const ret =
          id === "auto"
            ? 0
            : Math.min(
                orders,
                Math.floor(
                  orders * 0.08 +
                    (actual ? noise(state.day, b.id + sold + 99) : 0.5),
                ),
              );
        const n = orders - ret,
          unit = x.qty ? Math.round((x.value * n) / x.qty) : 0,
          r = n * (x.prices[id] || p.price),
          f = Math.round(r * v.fee),
          sh =
            orders * v.ship +
            (x.channel === 2 &&
            n &&
            actual &&
            noise(state.day, x.serial + 184) < (x.warranty ? 0.48 : 0.05)
              ? 18000
              : 0);
        if (id === "auto") used.set(x.id, (used.get(x.id) || 0) + n);
        x.qty -= n;
        x.value -= unit;
        capacity -= orders;
        budget -= sh;
        revenue += r;
        cost += unit;
        fee += f;
        ship += sh;
        sold += n;
        returns += ret;
        breakdown.push({
          id,
          product: p.name,
          arrival: x.arrivalDay ?? state.day,
          cost: unit,
          sold: n,
          revenue: r,
          fee: f,
          ship: sh,
        });
      }
    }
  const tax = Math.round(revenue * 0.06);
  return {
    items,
    revenue,
    cost,
    fee,
    ship,
    sold,
    orders: sold + returns,
    returns,
    fixed,
    ads,
    adDeferred,
    blocked,
    tax,
    profit: revenue - cost - fee - ship - fixed - ads - tax,
    breakdown,
  };
}
function shopDetail(b) {
  initShop(b);
  const auto = b.type === "resale",
    catalog = auto ? cars : PRODUCTS,
    f = shopForecast(b),
    cats = ["Все", ...new Set(catalog.map((p) => p.category))];
  const hero = b.op
    ? ""
    : `<div class="row">${btn("← Все предприятия", "go:business", "secondary")}</div><div class="shophero"><div class="eyebrow">EMPIRE / ${auto ? "AUTO TRADER" : "SELLER STUDIO"}</div><h1>${esc(b.name)}</h1><p>${auto ? "Покупай машины, ремонтируй и выставляй на продажу." : "Один склад. Три площадки. Твои цены."}</p><div class="grid three">${stat("Товары на складе", String(b.items.reduce((n, x) => n + x.qty, 0)))}${stat("Вложено в склад", money(b.stockValue))}${stat("Прибыль вчера", signed(b.last?.profit || 0))}</div></div>`;
  const lot = `${auto ? `<div class="panel"><div class="eyebrow">АВТОПЛОЩАДКА</div><h2>${autoUsed(b)} / ${autoSlots(b)} мест занято</h2><p>Свободно: ${autoSlots(b) - autoUsed(b)} · содержание места 100 ₽/день · максимум ${autoDailyCapacity(b)} сделок в день</p>${btn("Добавить " + Math.min(5, 100 - autoSlots(b)) + " мест · " + money(autoExpandCost(b)), "shopexpand", "primary", autoSlots(b) >= 100 || b.account < autoExpandCost(b))}</div>` : section("Каналы продаж") + `<div class="grid three">${channels.map((v, i) => `<div class="channel channel${i}"><h2>${v.name}</h2><p>Комиссия ${v.fee * 100}% · доставка ${money(b.op ? deliveryCost(b.op, v, 1) : v.ship)}</p>${btn(b.channels.includes(v.id) ? "Подключён · отключить" : "Подключить", "shopchannel:" + v.id, b.channels.includes(v.id) ? "secondary" : "primary")}</div>`).join("")}</div>`}`;
  const garage = `${auto ? autoDevelopment(b) + autoRepairPanel(b) + autoFinance(b) : ""}`;
  const traffic = `${auto ? section("Реклама и поток покупателей") + `<div class="panel"><div class="grid three">${stat("Без рекламы / день", autoTraffic({ ...b, ads: 0 }).toFixed(1))}${stat("С рекламой / день", autoTraffic({ ...b, ads: f.ads }).toFixed(1))}${stat("Множитель спроса", autoAdMultiplier(f.ads).toFixed(2) + "×")}</div><p>Бюджет ${money(b.ads || 0)} в день. Измените его в разделе финансов ниже. Поток рассчитан для готовых авто; продажи ограничены запасом и мощностью. Сначала оплачивается содержание площадки. Если на рекламу не хватает средств, она не запускается и не списывается.</p></div>` : ""}${f.adDeferred ? '<div class="notice">Реклама пропущена: не хватает средств после обязательных расходов. Списание за рекламу: 0 ₽.</div>' : ""}`;
  const purchase = `${section("Закупки")}<div class="tabs">${cats.map((c) => btn(c, "shopcat:" + c, shopCategory === c ? "primary" : "secondary")).join("")}</div><div class="shopgrid">${catalog
    .filter((p) => shopCategory === "Все" || p.category === shopCategory)
    .map(
      (p) =>
        `<div class="productcard"><div class="productart">${p.emoji || { case: "📱", light: "💡", headphones: "🎧", bag: "🎒", bottle: "🧴", hoodie: "👕" }[p.id] || "📦"}</div><div class="productbody"><small>${p.category}</small><h3>${p.name}</h3><div class="cost">${money(auto ? p.cost : vendorPrice(b, p))}</div>${auto ? `<p>Ремонт за авто: ${money(p.repair)}</p><small>Новые авто поступают без ремонта</small><label>Количество<input id="qty-${p.id}" type="number" min="1" max="${Math.max(1, autoSlots(b) - autoUsed(b))}" value="1"></label>` : `<input id="qty-${p.id}" type="number" min="1" max="1000" value="5" aria-label="Количество">`}${btn("Закупить", "shopbuy:" + p.id, "primary")}</div></div>`,
    )
    .join("")}</div>`;
  const stock = `${b.op ? '<div id="stock-section"></div>' : ""}${section("Мой склад и карточки продаж")}<div class="shopgrid">${
    b.items
      .filter((x) => x.qty > 0)
      .map((x) => {
        const p = catalog.find((p) => p.id === x.id);
        return `<div class="productcard"><div class="productbody"><h3>${p.name}</h3><p>${x.qty} шт. · себестоимость ${money(x.value / x.qty)}</p>${auto ? `${x.repaired ? `Готово к продаже · ожидаемый поток ${autoDemand({ ...b, ads: f.ads }, p, x).toFixed(2)} покупателей/день<br><small>Ориентир цены: ${money(p.price)} · маржа за авто до постоянных расходов: ${signed(Math.round((x.prices.auto || p.price) * 0.92 - x.value / x.qty))} · ${marketWillingness(x.prices.auto || p.price, p.price) === 0 ? "при этой цене спроса нет" : "спрос зависит от цены"}</small>` : x.repairUntil ? "На ремонте · " + Math.max(0, x.repairUntil - state.day) + " дн." : x.queued ? "В очереди" : btn("В очередь ремонта", "shoprepair:" + x.id, "secondary")}${x.repaired ? `<label>Цена авто<input id="price-${x.id}-auto" type="number" value="${x.prices.auto}"></label>${btn("Сохранить цену", "shopprice:" + x.id + "|auto")}` : "<p>Ожидает ремонта · продажи недоступны</p>"}` : channels.map((v) => `<div class="listing"><b>${v.name}</b><p>${b.channels.includes(v.id) ? "Канал подключён" : "Канал отключён"}</p><label>Цена, ₽<input id="price-${x.id}-${v.id}" type="number" value="${x.prices[v.id] || p.price}"></label><small>${b.op ? "С продажи до возвратов и налога: " + signed((x.prices[v.id] || p.price) * (1 - v.fee) - x.value / x.qty - deliveryCost(b.op, v, 1)) : "Маржа: " + money((x.prices[v.id] || p.price) * (1 - v.fee - 0.06) - x.value / x.qty - v.ship)}</small>${btn("Сохранить цену", "shopprice:" + x.id + "|" + v.id, "secondary")}${btn(x.listed.includes(v.id) ? "Снять с продажи" : "Выставить", "shoplist:" + x.id + "|" + v.id, "secondary")}</div>`).join("")}</div></div>`;
      })
      .join("") || "<p>Склад пуст. Закупи первый товар.</p>"
  }</div>`;
  const store = lot + garage + traffic + purchase + stock;
  if (b.op) return store;
  const forecastPanel = `${section("Финансы и управление")}<div class="panel">${line("Выручка", money(f.revenue))}${line("Себестоимость", money(f.cost))}${line("Комиссии", money(f.fee))}${line("Логистика", money(f.ship))}${line("Хранение и расходы", money(f.fixed))}${line("Налог", money(f.tax))}${line("Реклама", money(f.ads))}${line("Прогноз прибыли", signed(f.profit))}${auto ? "<p>Прогноз округлён; реальные сделки случайны. Цена, реклама и репутация влияют на поток покупателей. При цене от трёх рыночных ориентиров спрос исчезает. Размер склада не увеличивает спрос.</p>" : ""}<label>Реклама в день<input id="shopads" type="number" value="${b.ads || 0}"></label>${btn("Сохранить бюджет", "shopads")}${btn(b.closed ? "Возобновить" : "Пауза", "toggle", "secondary")}${auto ? "" : btn("Расширить мощность · " + money(upgradeCost(b)), "upgrade", "secondary", !canUpgrade(b))}${btn("Продать предприятие", "sell", "danger")}</div>${section("История")}${historyHTML(b)}`;
  if (auto)
    return benchmark(b, [
      ["purchase", "Закупка", lot + purchase],
      ["sourcing", "Выкуп", sourcingPanel(b) + buyerDesk(b)],
      ["garage", "Ремонт", garage],
      ["stock", "Продажи", stock],
      ["traffic", "Реклама", traffic + forecastPanel],
    ]);
  return hero + store + forecastPanel;
}
function shopAction(a, arg, b) {
  initShop(b);
  const auto = b.type === "resale",
    catalog = auto ? cars : PRODUCTS;
  if (a === "shopbuyer" && auto) {
    if (arg === "stop") delete b.buyPolicy;
    else {
      const { budget, reserve, margin } = formValues();
      if (
        !autoTeam(b).managers ||
        ![budget, reserve, margin].every((n) => validInt(n))
      )
        return toast("Нужен менеджер и корректные лимиты", true);
      b.buyPolicy = { budget, reserve, margin };
    }
    return finish("Поручение обновлено");
  }
  if (a === "shopdeal" && auto) {
    const result = sourceCar(b, arg, formValues());
    if (!result) return toast("Проверь цену, бюджет и свободные места", true);
    return finish(typeof result === "string" ? result : "Решение принято");
  }
  if (a === "shopqueue" && auto) {
    for (const x of b.items) if (!x.repaired && !x.repairUntil) x.queued = true;
    return finish("Очередь сохранена");
  }
  if (a === "shopdevelop" && auto) {
    const t = autoTeam(b),
      spec = {
        managers: ["autoManagers", 35000, 10],
        mechanics: ["autoMechanics", 25000, 9],
        bays: ["autoBays", 120000, 9],
      }[arg];
    if (!spec || t[arg] >= spec[2] || b.account < spec[1])
      return toast("Улучшение недоступно", true);
    b[spec[0]] = t[arg] + 1;
    businessChange(b, -spec[1], "Развитие: " + arg);
    return finish("Улучшение добавлено");
  }
  if (a === "shopexpand" && auto) {
    const slots = autoSlots(b),
      cost = autoExpandCost(b);
    if (slots >= 100 || b.account < cost)
      return toast("Расширение недоступно", true);
    b.autoSlots = Math.min(100, slots + 5);
    businessChange(b, -cost, "Расширение автоплощадки");
    return finish("Места добавлены");
  }
  if (a === "shopcat") {
    shopCategory = arg;
    return render();
  }
  if (a === "shopchannel") {
    if (!channels.some((v) => v.id === arg)) return;
    b.channels = b.channels.includes(arg)
      ? b.channels.filter((x) => x !== arg)
      : [...b.channels, arg];
    return finish("Канал обновлён");
  }
  if (a === "shopads") {
    b.ads = Math.round(clamp(Number($("#shopads").value) || 0, 0, 100000));
    return finish("Бюджет сохранён");
  }
  const [id, ch] = (arg || "").split("|"),
    p = catalog.find((y) => y.id === id);
  if (!p) return;
  let x = b.items.find(
    (y) =>
      y.id === id &&
      (!auto ||
        (a === "shopprice"
          ? y.repaired
          : !y.serial && !y.repaired && !y.repairUntil && !y.queued)),
  );
  if (a === "shopbuy") {
    const n = amount("#qty-" + id),
      unit = auto ? p.cost : vendorPrice(b, p);
    if (
      !n ||
      n > 1000 ||
      b.account < n * unit ||
      (auto && n > autoSlots(b) - autoUsed(b)) ||
      (b.op && occupiedAfterOrder(b, n))
    )
      return toast("Проверь баланс или остаток", true);
    if (!x) {
      x = {
        id,
        qty: 0,
        value: 0,
        prices: auto ? { auto: p.price } : {},
        listed: [],
        repaired: false,
        arrivalDay: state.day,
      };
      b.items.push(x);
    }
    if (auto && !x.qty) x.repaired = false;
    if (b.op) procure(b, x, n, unit);
    else {
      x.qty += n;
      x.value += n * unit;
    }
    businessChange(b, -n * unit, "Закупка: " + p.name, "stock");
  } else if (x && a === "shoprepair" && auto && !x.repaired) {
    x.queued = true;
  } else if (x && a === "shopprice") {
    const n = amount("#price-" + id + "-" + ch);
    if (!n || n > 1000000000) return toast("Некорректная цена", true);
    x.prices[ch] = n;
  } else if (x && a === "shoplist" && !auto) {
    x.listed = x.listed.includes(ch)
      ? x.listed.filter((k) => k !== ch)
      : [...x.listed, ch];
  } else return toast("Операция недоступна", true);
  b.stockValue = b.items.reduce((n, x) => n + x.value, 0);
  return finish(
    a === "shopbuy" && b.op?.source === 1
      ? "Предоплата принята. Поставка через 2 дня"
      : "Сохранено",
  );
}

// One independent seller per day. Buying a second lot cannot create extra demand for the same model.
function usedCarOffer(b) {
  const d = state.day,
    k = b.id * 31,
    p = cars[Math.floor(noise(d, k) * cars.length)];
  const risk = noise(d, k + 1),
    source = b.autoSoldTotal && d % 3 === 0 ? "Трейд-ин" : "Владелец";
  const buy = Math.round(p.cost * (source === "Трейд-ин" ? 0.9 : 0.98));
  const floor = Math.round(buy * (0.91 + 0.08 * noise(d, k + 2)));
  const repair = Math.round(p.repair * (0.8 + 1.4 * risk));
  return { p, buy, floor, repair, source, risk };
}
function sourceCar(b, action, v) {
  if (b.closed || saveProblem || !saveOK) return false;
  const a = usedCarOffer(b),
    p = a.p;
  if (action === "branch") {
    if (b.account < 450000 || autoTeam(b).managers <= (b.lots || 0))
      return false;
    b.lots = (b.lots || 0) + 1;
    b.autoSlots = autoSlots(b) + 8;
    businessChange(b, -450000, "Площадка №" + (b.lots + 1), "asset");
    return true;
  }
  if (b.usedDeal === state.day) return false;
  if (action === "inspect") {
    if (b.inspected === state.day || b.account < 2500) return false;
    b.inspected = state.day;
    businessChange(b, -2500, "Диагностика авто");
    b.inspectSpent = (b.inspectSpent || 0) + 2500;
    return true;
  }
  if (action !== "offer") return false;
  const bid = v.carBid;
  if (
    !validInt(bid, 1, a.buy) ||
    !validInt(v.carChannel, 0, 2) ||
    b.account < bid ||
    autoSlots(b) <= autoUsed(b)
  )
    return false;
  b.usedDeal = state.day;
  if (bid < a.floor) return "Продавец отклонил цену";
  businessChange(b, -bid, a.source + " · " + p.name, "stock");
  b.items.push({
    id: p.id,
    qty: 1,
    value: bid,
    arrivalDay: state.day,
    serial: state.day,
    channel: v.carChannel,
    estimate: a.repair,
    warranty: a.risk > 0.7,
    listed: [],
    prices: { auto: p.price },
    repaired: false,
    queued: true,
  });
  b.stockValue += bid;
  return true;
}
function sourcingPanel(b) {
  const a = usedCarOffer(b),
    checked = b.inspected === state.day;
  return (
    card(
      "Прямой выкуп · " + a.source,
      b.usedDeal === state.day
        ? note("Переговоры завершены.")
        : line(a.p.name, money(a.buy)) +
            line(
              "Сервис",
              checked
                ? money(a.repair)
                : money(a.p.repair * 0.8) + " – " + money(a.p.repair * 2.2),
            ) +
            (checked
              ? line("Гарантийный риск", a.risk > 0.7 ? "Высокий" : "Обычный")
              : btn("Диагностика · 2 500 ₽", "shopdeal:inspect", "secondary")) +
            field("carBid", "Предложение продавцу", a.buy, 1, a.buy) +
            choice("carChannel", "Размещение", [
              "Прямое · 2%",
              "Доска объявлений · 4%",
              "С гарантией · 5%",
            ]) +
            note(
              "Одна попытка торга. Объявление повышает спрос на 20%, гарантия на 40%. Гарантийная претензия при продаже может стоить 18 000 ₽.",
            ) +
            btn("Предложить цену и поставить в ремонт", "shopdeal:offer"),
    ) +
    card(
      "Сеть площадок",
      line("Площадки", 1 + (b.lots || 0)) +
        note(
          "На новую площадку нужен менеджер. Восемь мест и ещё две продажи в день. Содержание 3 800 ₽ в день с учётом мест.",
        ) +
        btn("Открыть · 450 000 ₽", "shopdeal:branch", "secondary"),
    ) +
    card(
      "Последние 60 проданных авто",
      note(
        "Результат после ремонта, комиссии, гарантии и налога до общих расходов.",
      ) +
        ((b.salesLog || [])
          .map((x) => line(x.name + " · " + x.days + " дн.", signed(x.margin)))
          .join("") || note("Продаж пока нет.")),
    )
  );
}
function carHistory(b, f) {
  const list = (b.salesLog ??= []);
  for (const x of f.breakdown)
    if (x.sold) {
      const sum =
        x.revenue - x.cost - x.fee - x.ship - Math.round(x.revenue * 0.06);
      for (let i = 0; i < Math.min(x.sold, 60); i++)
        list.unshift({
          name: x.product,
          day: state.day,
          days: state.day - x.arrival + 1,
          margin:
            Math.round((sum * (i + 1)) / x.sold) -
            Math.round((sum * i) / x.sold),
        });
    }
  list.length = Math.min(60, list.length);
}
function carProcurement(b) {
  const policy = b.buyPolicy;
  if (!policy || b.closed || !autoTeam(b).managers || b.usedDeal === state.day)
    return;
  const offer = usedCarOffer(b);
  const margin = Math.round(0.92 * offer.p.price) - offer.buy - offer.repair;
  if (
    offer.buy + offer.repair + 2500 >
      Math.min(policy.budget, b.account - policy.reserve) ||
    autoUsed(b) >= autoSlots(b)
  )
    return;
  if (b.inspected !== state.day && !sourceCar(b, "inspect")) return;
  if (margin >= policy.margin)
    sourceCar(b, "offer", { carBid: offer.buy, carChannel: 0 });
}
function buyerDesk(b) {
  return card(
    "Закупщик",
    note(
      "Нужен менеджер. До одной диагностики в день за 2 500 ₽. Лимит включает будущий ремонт. Порог прибыли задан до общих расходов.",
    ) +
      field("budget", "Бюджет на авто", b.buyPolicy?.budget ?? 350000) +
      field("reserve", "Остаток", b.buyPolicy?.reserve ?? 50000) +
      field("margin", "Порог прибыли", b.buyPolicy?.margin ?? 25000) +
      buttons(
        btn("Поручить", "shopbuyer:set") +
          (b.buyPolicy ? btn("Остановить", "shopbuyer:stop", "secondary") : ""),
      ),
  );
}
