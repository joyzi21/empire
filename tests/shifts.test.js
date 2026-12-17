const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("./game");

test("shift reconciles capital, costs and owner transfers separately from profit", () => {
  const r = game();
  r(
    'const b=makeBusiness("detail",1,500000);state.businesses=[b];const start=b.account;ownerMove(b,20000);operate(b,"kits");operate(b,"bay");operate(b,"slot");advance(true);const original=JSON.stringify(state);const row=shiftBreakdown(b,b.results[0])',
  );
  assert.equal(r("row.change"), r("b.account-start"));
  assert.equal(r("sumBy(row.lines,x=>x[1])"), r("b.last.profit"));
  assert.equal(r("row.transfers[3][1]"), 20000);
  assert.notEqual(r("row.profit"), r("row.change"));
  assert.ok(r("JSON.stringify(state)===original"));
});
test("missing costs or financing stay undisclosed, older days are never substituted", () => {
  const r = game();
  r(
    'const b=makeBusiness("it",1,1e6);state.businesses=[b];advance(true);const prior=copyData(b.results[0]);delete prior.inventory;delete b.financeHistory[0].financing',
  );
  assert.ok(
    r(
      "const partial=shiftBreakdown(b,prior);partial.lines===null&&partial.change===null",
    ),
  );
  assert.ok(r("shiftBreakdown(b,{...b.results[0],profit:123}).lines===null"));
  assert.equal(r('state.day++;shiftReview(b,[["work","Тест"]],"result")'), "");
});
