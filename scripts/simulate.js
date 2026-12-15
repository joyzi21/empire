const fs = require("node:fs");
const game = require("../tests/game");
const run = game(false);
function scenario(type, seed, strategy, days) {
  state = initial();
  state.seed = seed;
  const c = cat(type),
    low = strategy === 0,
    high = strategy === 2,
    fail = strategy === 3;
  const capital =
    openingReserve(c) +
    ({ ads: 300000, resale: 460000, eventrent: 102000, seller: 30000 }[type] ||
      0);
  const b = makeBusiness(type, seed, capital),
    o = b.op;
  state.businesses = [b];
  const act = (id) => operate(b, id);
  const choose = (k, i) => act("set-" + k + "-" + i);
  let qty = 1;
  document.querySelector = () => ({ value: qty });
  finish = toast = () => {};
  const shop = (a, id, n = 1) => {
    qty = n;
    shopAction("shop" + a, id, b);
  };
  let sales = 0,
    variable = 0,
    expenses = 0,
    profit = 0,
    capex = 0,
    halt = 0,
    trades = 0;
  for (let i = 0; i < days; i++) {
    if (!b.closed) {
      const book = o?.book || 0;
      if (fail) {
        if (o && i < 4) act("hire0");
        else if (type === "ads") b.ads = 25000;
        else if (type === "resale") b.ads = 50000;
      } else {
        if (o && o.wear >= 55) act("repair");
        if (o && high && i === 0) act("hire0");
        if (o && high && i % 10 === 0) {
          act("train");
          act("scale");
        }
        switch (type) {
          case "resale":
            if (autoUsed(b) < (low ? 1 : high ? 3 : 2)) shop("buy", "city");
            shop("queue");
            break;
          case "ads":
            if (i % 7 === 0 || high) {
              for (const client of agencyOffers(b)) {
                if (low && agency(b).contracts.length) break;
                if (!Object.keys(agencyMissing(b, client)).length)
                  agencyBid(b, client);
              }
            }
            break;
          case "seller":
            if (!i) {
              act("photo");
              if (!low) {
                act("photo");
                choose("delivery", 1);
              }
            }
            for (const id of low
              ? ["case"]
              : high
                ? ["case", "light", "headphones", "bag"]
                : ["case", "light"]) {
              const x = b.items.find((x) => x.id === id);
              if (!x || x.qty <= 4) shop("buy", id, low ? 6 : 10);
              if (!x) shop("list", id + "|vendo");
            }
            break;
          case "pickup":
            if (!i) {
              choose("zone", low ? 0 : high ? 2 : 1);
              act("open");
            }
            break;
          case "detail":
            if (o.kits < 10) act("kits");
            choose("job", low ? 0 : high ? 2 : 1);
            act("slot");
            break;
          case "eventrent":
            if (!i) {
              act("buy");
              if (!low) act("buy");
              if (high) act("lease");
              choose("insured", 1);
            }
            act("dispatch");
            break;
          case "fashion":
            if (!o.sample) {
              act("sample");
              if (!low) act("lookbook");
              if (high) act("influencer");
              act("pre");
            }
            if (!o.qty && !o.batch) act("batch");
            if (o.qty && !o.live) act("drop");
            break;
          case "factory":
            if (!i) {
              act("pattern");
              if (!low) choose("qc", 1);
            }
            if (o.fabric < 250) act("fabric");
            if (!o.order) act("order250");
            break;
          case "lounge":
            if (!i) {
              choose("checks", 1);
              if (!low) choose("interior", 1);
              act("venue");
              act("pipes");
            }
            for (const k of ["bar", "food", "tobacco"]) if (o[k] < 24) act(k);
            if (high && weekday(state.day) > 4) act("party");
            break;
          case "club":
            if (!i) {
              act("build");
              choose("vip", 1);
              if (high) choose("theme", 1);
            }
            if (high || weekday(state.day) >= (low ? 5 : 4)) act("book");
            break;
          case "label":
            if (!o.artists.length) {
              act("scout");
              act("sign");
            }
            for (const a of o.artists) {
              if (!a.release) {
                if (!low && i % 3) act("tour" + a.id);
                else act("record" + a.id);
              }
            }
            break;
          case "it":
            if (low || i % 18 < 6) act("outsource");
            else if (o.progress >= 6 && o.fit < 80) act("release");
            if (o.bugs > 5) choose("focus", 1);
            else choose("focus", 0);
            if (o.releaseNo && i % 5 === 0) act("campaign");
            break;
          case "logistics":
            if (!i) {
              act("truck");
              if (high) act("truck");
              if (!low) choose("back", 1);
              choose("insurance", 1);
            }
            act("route");
            break;
          case "platform":
            if (!i) {
              act("code");
              act("sellers");
              act("buyers");
              if (!low) {
                act("code");
                choose("ads", 2);
                choose("fraud", 1);
              }
            }
            if (o.merchants < 50) act("sellers");
            if (o.customers < 5000) act("buyers");
            break;
          case "bank":
            if (!i) {
              act("license");
              choose("funding", high ? 2 : 1);
              choose("policy", low ? 2 : 1);
              if (high) choose("risk", 1);
            }
            break;
          case "oil":
            if (!i) {
              act("grid");
              if (high) act("permit");
              act(high ? "thermal" : "wind");
            }
            if (!low && o.thermal + o.wind && !o.ppa) act("contract");
            break;
          case "orbit":
            if (!i) {
              act("license");
              act("build");
              choose("security", 1);
              choose("limits", low ? 1 : 0);
            }
            if (o.customers < (low ? 750 : high ? 2150 : 1750)) act("clients");
            break;
        }
      }
      capex += (o?.book || 0) - book;
    }
    advance(true);
    const f = b.last;
    if (
      !Number.isSafeInteger(b.account) ||
      !Number.isSafeInteger(f.profit) ||
      !Number.isSafeInteger(netWorth())
    )
      throw Error(type + " unsafe");
    if (i % 50 === 0 || i === days - 1) decodeSave(JSON.stringify(state));
    if (!halt && (b.closed || f.blocked || b.account < 0)) halt = i + 1;
    sales += f.revenue;
    variable += f.cost + (f.inventory || 0) + (f.fee || 0) + (f.ship || 0);
    expenses += f.revenue - f.profit - (f.tax || 0);
    profit += f.profit;
    if (f.revenue > 0) trades++;
  }
  return {
    type,
    seed,
    strategy,
    days,
    capital,
    start: c.cost + capital,
    sales,
    variable,
    expenses,
    profit,
    capex,
    halt,
    account: b.account,
    trades,
  };
}
run(scenario.toString());
const types = run("CATALOG.map(c=>c.id)");
const samples = [];
for (const type of types) {
  for (const strategy of [0, 1, 2, 3])
    for (const seed of [17, 29, 43])
      samples.push(run(`scenario("${type}",${seed},${strategy},100)`));
  samples.push(run(`scenario("${type}",17,1,1000)`));
}
const format = (x) => Math.round(x).toLocaleString("ru-RU");
const percent = (x) => (Number.isFinite(x) ? (x * 100).toFixed(1) + "%" : "—");
const table = [],
  results = [];
for (const type of types) {
  const batch = samples.filter((x) => x.type === type && x.days === 100);
  const means = [0, 1, 2, 3].map((i) => {
    const rows = batch.filter((x) => x.strategy === i);
    return Object.fromEntries(
      Object.keys(rows[0]).map((k) => [
        k,
        rows.reduce((n, x) => n + x[k], 0) / rows.length,
      ]),
    );
  });
  const { start, capital, sales, variable, expenses, profit, capex } = means[1];
  const gross = (sales - variable) / sales;
  const stress = samples.find((x) => x.type === type && x.days === 1000);
  table.push([
    type,
    format(start),
    format(capital),
    format(capex),
    format(expenses / 100),
    percent(gross),
    percent((sales - expenses) / sales),
    gross > 0 ? format((expenses - variable) / 100 / gross) : "—",
    percent(profit / start),
    profit > 0 ? Math.ceil((start * 100) / profit) : "—",
  ]);
  results.push([
    type,
    ...means.map((m) => format(m.profit)),
    batch.filter((x) => x.halt).length + "/12",
    format(stress.profit),
    stress.halt || "—",
  ]);
}
const md = (headers, rows) =>
  [headers, headers.map(() => "---"), ...rows]
    .map((r) => "| " + r.join(" | ") + " |")
    .join("\n");
fs.writeFileSync("docs/runs.json", JSON.stringify(samples, null, 2) + "\n");
fs.writeFileSync(
  "docs/balance.md",
  `# Воспроизводимый расчёт

npm run simulate · 100 дней × 4 стратегии × 3 семени (17, 29, 43) и 1 000 дней с семенем 17. Один бизнес без конкурентов, дополнительных вливаний, личной зарплаты и расходов владельца в результате фирмы. Мир сбрасывается между сценариями. Семя задаёт также ID для исходных моделей. В runs.json приведены отдельные запуски и дни остановки.

## Сбалансированный сценарий

Среднее по трём запускам. Старт включает оборотный счёт, иногда больше каталожного минимума. CAPEX — дополнительные вложения в амортизируемые активы, без закупки оборотных запасов. Расходы до налогов на день, включая износ. Валовая маржа после прямых затрат, операционная до налога. Порог выручки в день = прочие расходы / валовая маржа. ROI = прибыль после налога / старт. Срок в днях — линейная оценка по прибыли первого года, без ликвидационной стоимости. Прочерк при отсутствии положительной базы. Для банков и оператора показатель маржи зависит от определения выручки. Выплаты оператора уже вычтены. Если компания остановилась, средняя за 100 дней включает простой.

${md(["Тип", "Старт ₽", "Счёт ₽", "CAPEX ₽", "Расход/д.", "Валовая", "Операц.", "Порог ₽", "ROI", "Дни"], table)}

## Прибыль за 100 дней, ₽

Стратегии задают действия по каждому типу в scripts/simulate.js. Осторожный профиль ограничивает объём, сбалансированный регулярно обслуживает мощности, агрессивный расширяет штат и тестирует рост. Неудачный нанимает без продаж или тратит на рекламу. Остановка означает хотя бы один день блокировки, закрытия или отрицательного счёта. Крайние два столбца — отдельный длинный прогон, результат и день первой остановки.

${md(["Тип", "Осторожный", "Базовый", "Рост", "Неудачный", "Остановки", "1000 д.", "Сбой в день"], results)}
`,
);
console.log(results.map((r) => r.join(" | ")).join("\n"));
