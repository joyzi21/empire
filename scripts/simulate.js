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
    ({ ads: 300000, resale: 460000, seller: 30000 }[type] || 0);
  const b = makeBusiness(type, seed, capital),
    o = b.op;
  state.businesses = [b];
  b.entryCost = openingCost(c);
  b.invested = b.entryCost;
  const checkpoints = [],
    cmd = (id, v = {}) => reportAction(b, id, v);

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
    halt = 0,
    trades = 0;
  for (let i = 0; i < days; i++) {
    if (!b.closed) {
      if (fail) {
        if (o && i < 4) act("hire0");
        else if (type === "ads") b.ads = 25000;
        else if (type === "resale") b.ads = 50000;
      } else {
        if (o && !["scooter", "pickup"].includes(type) && o.wear >= 55)
          act("repair");
        if (o && high && !["pickup", "fashion"].includes(type) && i === 0)
          act("hire0");
        if (o && high && industries[type].expansion && i % 10 === 0) {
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
                shop("channel", "velora");
              }
            }
            for (const id of low
              ? ["case"]
              : high
                ? ["case", "light", "headphones", "bag"]
                : ["case", "light"]) {
              const x = b.items.find((x) => x.id === id);
              if (!x || x.qty <= 4) shop("buy", id, low ? 6 : 10);
              if (!x) {
                shop("list", id + "|vendo");
                if (!low) shop("list", id + "|velora");
              }
            }
            break;
          case "pickup":
            if (!i) cmd("open", { place: low ? 4 : 0, network: 0 });
            if (high && i % 14 === 0 && o.points < 5 && b.account > 90000)
              cmd("open", { place: o.points % 4, network: 0 });
            for (const x of points(o)) {
              if (x.gear < 65) cmd("gear-" + x.id);
              if (x.room < 60) cmd("room-" + x.id);
              if (high && x.profit > 50000 && !x.manager) cmd("manage-" + x.id);
            }
            break;
          case "detail":
            if (o.kits < 10) act("kits");
            choose("job", low ? 0 : high ? 2 : 1);
            act("slot");
            break;
          case "scooter":
            if (!i) {
              cmd("permit", { city: 0 });
              cmd("buy-0", {
                model0: 0,
                count0: low ? 2 : high ? 10 : 5,
                credit0: high,
              });
            }
            for (const a of o.locations) {
              const k = a.id - 1;
              if (fleetAt(o, a.id).some((x) => x.health < 55))
                cmd("repair-" + k);
              if (fleetAt(o, a.id).some((x) => x.battery < 35))
                cmd("charge-" + k);
              if (
                fleetAt(o, a.id).length < (low ? 2 : high ? 10 : 5) &&
                b.account > 60000
              )
                cmd("buy-" + k, { model0: 0, count0: 1 });
            }
            if (
              high &&
              o.locations.length === 1 &&
              b.account > 250000 &&
              cmd("permit", { city: 2 })
            )
              cmd("buy-1", { model1: 0, count1: 6 });
            break;
          case "fashion":
            if (!i) {
              cmd("create", {
                brandName: "Двор",
                position: 0,
                visual: 0,
                target: 0,
                specialty: 1,
                seedMoney: 0,
              });
              cmd("design", { kind: 1, pname: "Тень", concept: 0, fabric: 0 });
              cmd("sample-0");
              cmd("check-0");
            }
            if (i % (low ? 7 : high ? 2 : 4) === 0)
              cmd("media-" + (high ? 2 : 0), { media: i % 3 });
            const last = o.house.drops.at(-1);
            if (!last || last.end)
              cmd("plan", {
                pick0: true,
                qty0: low ? 6 : high ? 25 : 12,
                price0: 4500,
                mode: i ? 2 : 1,
                channelBrand: 0,
                collection: "Выпуск " + i,
                budget: high ? 3000 : 0,
                launch: state.day + 2,
              });
            else if (state.day - last.launch > 6)
              cmd("discount-" + (o.house.drops.length - 1));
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
            for (const t of truckList(o))
              if (t.mileage >= 55) act("maintain" + t.id);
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
    }
    advance(true);
    const f = b.last;
    if (
      !Number.isSafeInteger(b.account) ||
      !Number.isSafeInteger(f.profit) ||
      !Number.isSafeInteger(netWorth())
    )
      throw Error(type + " unsafe");

    if (!halt && (b.closed || f.blocked || b.account < 0)) halt = i + 1;
    sales += f.revenue;
    variable +=
      f.direct ?? f.cost + (f.inventory || 0) + (f.fee || 0) + (f.ship || 0);
    expenses += f.revenue - f.profit - (f.tax || 0);
    profit += f.profit;
    if (f.revenue > 0) trades++;
    if ([100, 500, 1000, 1500].includes(i + 1)) {
      const saved = decodeSave(encodeSave(state));
      if (
        saved.businesses[0].account !== b.account ||
        b.items?.some((x) => x.qty < 0 || x.value < 0)
      )
        throw Error(type + " inventory/save");
      if (profit !== b.total || !Number.isSafeInteger(profit))
        throw Error(type + " profit " + profit + " vs " + b.total);
      checkpoints.push({
        type,
        seed,
        strategy,
        days: i + 1,
        capital,
        start: openingCost(c) + capital,
        sales,
        variable,
        expenses,
        profit,
        capex: b.invested - b.entryCost,
        halt,
        account: b.account,
        debt: financialPosition(b).liabilities,
        inventory: financialPosition(b).inventory,
        trades,
      });
    }
  }
  return checkpoints;
}
run(scenario.toString());
const types = run("CATALOG.map(c=>c.id)");
const samples = [];
for (const type of types) {
  for (const strategy of [0, 1, 2, 3])
    for (const seed of [17, 29, 43])
      samples.push(...run(`scenario("${type}",${seed},${strategy},1500)`));
  console.log("✓ " + type);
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
  const stress = samples.find(
    (x) => x.type === type && x.days === 1000 && x.strategy === 1,
  );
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

npm run simulate · 1 500 дней × 4 стратегии × 3 семени (17, 29, 43). Срезы одного прогона в дни 100, 500, 1 000 и 1 500. Один бизнес без конкурентов, дополнительных вливаний, личной зарплаты и расходов владельца в результате фирмы. Мир сбрасывается между сценариями. Семя задаёт также ID для исходных моделей. В runs.json приведены отдельные запуски и дни остановки.

Это отраслевой стенд с подготовленным капиталом. Действия с обычного старта и этапы роста приведены в [карьерах A–J](progression.md).

## Сбалансированный сценарий

Среднее по трём запускам. Старт включает оборотный счёт, иногда больше каталожного минимума. CAPEX — дополнительные вложения в амортизируемые активы, без закупки оборотных запасов. Расходы до налогов на день, включая износ. Валовая маржа после прямых затрат, операционная до налога. Порог выручки в день = прочие расходы / валовая маржа. ROI = прибыль после налога / старт. Срок в днях — линейная оценка по прибыли первого года, без ликвидационной стоимости. Прочерк при отсутствии положительной базы. Для банков и оператора показатель маржи зависит от определения выручки. Выплаты оператора уже вычтены. Если компания остановилась, средняя за 100 дней включает простой.

${md(["Тип", "Старт ₽", "Счёт ₽", "CAPEX ₽", "Расход/д.", "Валовая", "Операц.", "Порог ₽", "ROI", "Дни"], table)}

## Прибыль за 100 дней, ₽

Стратегии задают действия по каждому типу в scripts/simulate.js. Осторожный профиль ограничивает объём, сбалансированный регулярно обслуживает мощности, агрессивный расширяет штат и тестирует рост. Неудачный нанимает без продаж или тратит на рекламу. Остановка означает хотя бы один день блокировки, закрытия или отрицательного счёта. Крайние два столбца — день 1 000 базового прогона с семенем 17, результат и день первой остановки.

${md(["Тип", "Осторожный", "Базовый", "Рост", "Неудачный", "Остановки", "1000 д.", "Сбой в день"], results)}

## Накопленная прибыль по стратегиям, ₽

Для каждого горизонта приведено среднее трёх прогонов. Числа включают простои. Полные затраты, продажи, остаток денег, первый день остановки и вложения хранятся в runs.json.

${md(
  ["Тип", "Профиль", "100", "500", "1000", "1500"],
  types.flatMap((type) =>
    ["Осторожный", "Базовый", "Рост", "Неудачный"].map((profile, k) => [
      type,
      profile,
      ...[100, 500, 1000, 1500].map((days) =>
        format(
          samples
            .filter(
              (x) => x.type === type && x.strategy === k && x.days === days,
            )
            .reduce((n, x) => n + x.profit, 0) / 3,
        ),
      ),
    ]),
  ),
)}
`,
);
console.log(results.map((r) => r.join(" | ")).join("\n"));
