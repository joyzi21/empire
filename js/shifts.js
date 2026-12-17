"use strict";

// Read the posted shift, never a forecast. Signed contributions must add up
// exactly to the booked result. Older reports may contain totals only.
function shiftBreakdown(b, r) {
  if (!r || ![r.day, r.revenue, r.profit].every(Number.isSafeInteger))
    return null;
  const lines = [
    ["Выручка", r.revenue],
    ["Постоянные расходы", -r.fixed],
    [
      b.type === "resale"
        ? "Себестоимость проданных авто"
        : "Переменные расходы",
      -r.cost,
    ],
    ["Налог", -r.tax],
  ];
  if (b.op) {
    const inventory =
      { bank: "Потери и изменение резервов", scooter: "Износ парка" }[b.type] ||
      "Списание запасов";
    lines.push(
      [inventory, -r.inventory],
      ["Расходы до закрытия смены", -r.expenses],
      ["Амортизация", -r.depreciation],
    );
  } else if (b.type === "resale") {
    lines.push(
      ["Комиссия площадки", -r.fee],
      ["Доставка и гарантия", -r.ship],
      ["Осмотр", -(r.inspection ?? 0)],
      ["Реклама", -r.ads],
    );
  } else if (b.type === "ads") {
    lines.push(
      ["Найм", -(r.hireCost ?? 0)],
      ["Развитие филиалов", -(r.expansionSpent ?? 0)],
      ["Реклама", -r.ads],
    );
  }
  const exact =
    lines.every(([, x]) => Number.isSafeInteger(x)) &&
    sumBy(lines, ([, x]) => x) === r.profit;
  const ledger = b.financeHistory?.findLast((x) => x.day === r.day && !x.from);
  const transfers =
    ledger &&
    [
      ledger.flow,
      ledger.capex,
      ledger.internal,
      ledger.owner,
      ledger.financing,
    ].every(Number.isSafeInteger)
      ? [
          ["Операции", ledger.flow],
          ["Покупка активов", -ledger.capex],
          ["Между компаниями", ledger.internal],
          ["Взносы и вывод владельца", ledger.owner],
          ["Финансирование", ledger.financing],
        ]
      : null;
  return {
    day: r.day,
    profit: r.profit,
    lines: exact ? lines : null,
    transfers,
    change: transfers ? sumBy(transfers, ([, x]) => x) : null,
  };
}

function shiftReview(b, tabs, current) {
  if (current !== "result" && current !== tabs[0][0]) return "";
  const result = b.results?.[0];
  if (result?.day !== state.day - 1) return "";
  const latest = shiftBreakdown(b, result);
  if (!latest) return "";
  const prev =
    b.results[1]?.day === result.day - 1
      ? shiftBreakdown(b, b.results[1])
      : null;
  const rows = (list) =>
    list
      .filter(([, x], i) => !i || x)
      .map(([name, value]) => line(name, signed(value)))
      .join("");
  let comparison = "";
  if (prev) {
    const delta = latest.profit - prev.profit;
    comparison = line(
      "К прошлому дню",
      signed(delta),
      delta < 0 ? "negative" : delta > 0 ? "positive" : "muted",
    );
    if (latest.lines && prev.lines) {
      const impacts = latest.lines.map(([name, value], i) => [
        name,
        value - prev.lines[i][1],
      ]);
      const [name, impact] = impacts.sort(
        (a, b) => Math.abs(b[1]) - Math.abs(a[1]),
      )[0];
      if (impact)
        comparison += note(
          "Сильнее всего на изменение прибыли повлияла статья «" +
            name +
            "». Её вклад в разницу " +
            signed(impact) +
            ".",
        );
    }
  }
  return (
    '<details class="shift-review"' +
    (current === "result" ? " open" : "") +
    "><summary>Разбор дня " +
    result.day +
    '<strong class="' +
    (latest.profit < 0 ? "negative" : "positive") +
    '">' +
    signed(latest.profit) +
    "</strong></summary>" +
    '<div class="shift-body"><div class="eyebrow">Вся компания · прибыль</div>' +
    (latest.lines
      ? rows(latest.lines)
      : line("Выручка", money(result.revenue)) +
        note("Разбивка расходов за этот день недоступна.")) +
    line(
      "Чистая прибыль",
      signed(latest.profit),
      latest.profit < 0 ? "negative" : "positive",
    ) +
    comparison +
    (latest.transfers
      ? '<div class="eyebrow">Деньги на счёте</div>' +
        rows(latest.transfers) +
        line("Изменение за день", signed(latest.change))
      : "") +
    (current === "result"
      ? goalGuide(b, tabs, current)
      : btn("К аналитике", "jump:result", "secondary")) +
    "</div></details>"
  );
}
