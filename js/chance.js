"use strict";
// No path between these points, the company ledger, payments or personal cash.
function bonusState() {
  return (
    state.chance || { balance: 1000, day: 0, spent: 0, limit: 50, history: [] }
  );
}
function checkChance(x) {
  if (!x) return;
  if (
    ![x.balance, x.spent, x.day, x.limit].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    !Array.isArray(x.history) ||
    x.history.some(
      (h) => !h || ![h.day, h.net, h.sides].every(Number.isSafeInteger),
    )
  )
    throw Error("invalid points");
}
function chanceAction(
  id,
  draw = () => crypto.getRandomValues(new Uint32Array(1))[0],
) {
  if (saveProblem || !saveOK) return false;
  const x = (state.chance ??= bonusState());
  if (x.day !== state.day) {
    x.day = state.day;
    x.spent = 0;
  }
  const limit = { stop: 0, small: 20, normal: 50, large: 100 }[id];
  if (Number.isInteger(limit)) {
    if (x.spent && limit > x.limit) return false;
    x.limit = limit;
    return true;
  }
  const sides = id === "half" ? 2 : id === "quarter" ? 4 : 0;
  if (!sides || x.spent + 10 > x.limit || x.balance < 10 || x.balance > 1e12)
    return false;
  // 2 and 4 divide 2^32 exactly.
  const net = draw() % sides === 0 ? 10 * (sides - 1) : -10;
  x.balance += net;
  x.spent += 10;
  x.history.unshift({ day: state.day, net, sides });
  x.history.length = Math.min(50, x.history.length);
  return true;
}
function chancePanel() {
  const x = bonusState(),
    spent = x.day === state.day ? x.spent : 0,
    disabled = spent + 10 > x.limit || x.balance < 10;
  return (
    '<details class="panel"><summary>Необязательно · эксперимент с вероятностью</summary><p>1 000 бесплатных очков на всё прохождение. Очки нельзя покупать, переводить или обменивать. При нуле игра заканчивается. К личным деньгам и кассе оператора доступа нет.</p>' +
    line("Очки", x.balance) +
    line("Потрачено / лимит за день", spent + " / " + x.limit) +
    '<p>До первого раунда дня можно менять лимит, затем только снижать. Каждый ход стоит 10 очков. Показан чистый результат.</p><div class="row">' +
    [
      ["stop", "Стоп"],
      ["small", "20"],
      ["normal", "50"],
      ["large", "100"],
    ]
      .map(([id, name]) => btn(name, "chance:" + id, "secondary"))
      .join("") +
    '</div><div class="row">' +
    btn("50% +10 · 50% −10", "chance:half", "primary", disabled) +
    btn("25% +30 · 75% −10", "chance:quarter", "primary", disabled) +
    "</div><p>Последние 50 раундов</p>" +
    x.history
      .map((h) =>
        line(
          "День " + h.day + " · шанс 1/" + h.sides,
          (h.net > 0 ? "+" : "") + h.net,
        ),
      )
      .join("") +
    "</details>"
  );
}
