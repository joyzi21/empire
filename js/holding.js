"use strict";
// Directed supplier -> customer edges. Transfers are cleared outside revenue and earnings.
const supplyChain = {
  ads: [
    ["seller", "club", "fashion", "lounge"],
    "Промокампания",
    5000,
    (b) => (agency(b).team.marketing || 0) > (agencyLoad(b).marketing || 0),
  ],
  it: [
    ["platform"],
    "Устойчивость платформы",
    65000,
    (b) => b.op.team[0] && !b.op.work,
  ],
  logistics: [
    ["seller"],
    "Доставка со скидкой",
    1500,
    (b) =>
      b.op.fleet + b.op.leases > sumBy(b.op.runs, (r) => r.count) &&
      b.op.team[0],
  ],
  pickup: [
    ["platform"],
    "Местная выдача",
    3500,
    (b) => b.op.points && b.op.team[0],
  ],
  eventrent: [
    ["club", "factory"],
    "Прокат под проект",
    3800,
    (b, buyer) =>
      b.rental.qty > sumBy(b.rental.contracts, (c) => c.qty) &&
      (buyer.type === "club" ? b.op.kind === 0 : b.op.kind === 2),
  ],
  label: [
    ["club"],
    "Выступление артиста",
    40000,
    (b) =>
      b.op.artists.some(
        (a) => !a.release && !a.tour && a.until >= state.day + 3,
      ),
  ],
  oil: [
    ["factory"],
    "Договор на энергию",
    20000,
    (b) =>
      b.op.grid &&
      (b.op.wind || (b.op.thermal && b.op.permit)) &&
      b.op.mode !== 1,
  ],
  factory: [
    ["fashion"],
    "Пошив по себестоимости",
    0,
    (b, buyer) =>
      b.op.pattern &&
      !b.op.order &&
      b.op.team.every(Boolean) &&
      buyer.op.sample &&
      !buyer.op.batch &&
      !buyer.op.qty &&
      b.op.fabric >= dropSize[buyer.op.size],
  ],
};
function projectDeals(b) {
  const o = b.op,
    offers = [];
  if (o.debt) {
    const price = Math.min(o.debt, Math.max(0, b.account));
    offers.push({
      id: "repay",
      label: "Вернуть банку",
      price,
      ok: price > 0,
      run() {
        const lender = state.businesses.find((x) => x.id === o.bankId);
        if (!lender || lender.op.receivable < price) return false;
        moveInternal(b, lender, price, "Возврат долга");
        o.debt -= price;
        lender.op.receivable -= price;
        if (!o.debt) delete o.bankId;
        return true;
      },
    });
  }
  if (b.closed) return offers;
  for (const p of state.businesses) {
    if (
      p.id === b.id ||
      p.closed ||
      p.account < 0 ||
      (!p.op && p.type !== "ads")
    )
      continue;
    const title = p.name + " №" + p.id;
    if (p.type === "bank" && b.type !== "bank" && !o.debt) {
      const amount = Math.min(25000000, Math.floor(cat(b.type).cost * 0.15));
      offers.push({
        id: "loan" + p.id,
        label: title + " · кредит 15% годовых",
        price: amount,
        ok:
          p.op.licensed &&
          b.age >= 3 &&
          b.reputation >= 32 &&
          p.account - amount >= p.op.deposits * 0.3 + 1e7 &&
          bankEquity(p) >= Math.max(1e8, 0.15 * (bankRisk(p.op) + amount)),
        run() {
          moveInternal(p, b, amount, "Кредит на проект");
          o.debt = amount;
          o.bankId = p.id;
          p.op.receivable = (p.op.receivable || 0) + amount;
          return true;
        },
      });
      continue;
    }
    const spec = supplyChain[p.type];
    if (!spec || !spec[0].includes(b.type)) continue;
    const sewing = p.type === "factory",
      pieces = sewing ? dropSize[o.size] : 0;
    const price = sewing ? pieces * 550 : spec[2],
      expense = sewing ? 0 : Math.round(price * 0.2);
    offers.push({
      id: "order" + p.id,
      label:
        title +
        " · " +
        spec[1] +
        (sewing ? " · " + pieces + " шт." : " · 3 дн."),
      price: price + expense,
      ok:
        p.supplyDay !== state.day &&
        !o.services[p.type] &&
        spec[3](p, b) &&
        b.account >= price + expense,
      run() {
        moveInternal(b, p, price, spec[1]);
        p.supplyDay = state.day;
        o.internalDay = state.day;
        if (sewing) {
          p.op.fabric -= pieces;
          o.value = price;
          o.batch = pieces;
          o.waiting = 2 + o.size;
        } else {
          businessChange(b, -expense, "Материалы и сопровождение");
          o.spent += expense;
          o.services[p.type] = 3;
          if (p.type === "ads") o.boost = 3;
        }
        return true;
      },
    });
  }
  return offers;
}
function moveInternal(from, to, amount, reason) {
  businessChange(from, -amount, reason + " → №" + to.id, "internal");
  businessChange(to, amount, reason + " ← №" + from.id, "internal");
}
function deal(b, id) {
  if (!b?.op || saveProblem || !saveOK) return false;
  const option = projectDeals(b).find((x) => x.id === id);
  return !!(option?.ok && option.run());
}
function projectPanel(b) {
  const deals = projectDeals(b);
  if (!deals.length) return "";
  return (
    section("Внутри холдинга") +
    '<section class="panel"><p>Переводы исключены из выручки. Цена услуг включает 20% расходов сверх тарифа. Пошив переносит стоимость ткани. Проценты по кредиту начисляются ежедневно до возврата.</p><div class="row">' +
    deals
      .map((x) =>
        btn(
          x.label + " · " + money(x.price),
          "deal:" + x.id,
          "secondary",
          !x.ok,
        ),
      )
      .join("") +
    "</div></section>"
  );
}
function reconcileLoans(list) {
  const principals = new Map();
  for (const b of list) {
    if (!b.op?.debt) continue;
    const o = b.op;
    if (
      b.type === "bank" ||
      !Number.isSafeInteger(o.debt) ||
      o.debt < 0 ||
      !list.some((x) => x.id === o.bankId && x.type === "bank" && x.op)
    )
      throw Error("invalid loan");
    principals.set(o.bankId, (principals.get(o.bankId) || 0) + o.debt);
  }
  for (const b of list)
    if ((b.op?.receivable || 0) !== (principals.get(b.id) || 0))
      throw Error("loan mismatch");
}
function settleInterest() {
  for (const b of state.businesses) {
    if (!b.op?.debt) continue;
    const p = state.businesses.find((x) => x.id === b.op.bankId);
    const charge = Math.min(
      Math.max(0, b.account),
      Math.ceil((b.op.debt * 0.15) / YEAR_DAYS),
    );
    moveInternal(b, p, charge, "Процент по проекту");
  }
}
