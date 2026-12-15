const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("./game");
function pair(provider, client) {
  const r = game();
  r(
    `const p=makeBusiness("${provider}",1,1e9),b=makeBusiness("${client}",2,1e8);state.businesses=[p,b];const total=()=>b.account+p.account`,
  );
  return r;
}
test("fabric transfer conserves cash and assets, cannot be replayed", () => {
  const r = pair("factory", "fashion");
  assert.ok(
    r('operate(p,"fabric")&&operate(p,"pattern")&&operate(b,"sample")'),
  );
  assert.ok(
    r(
      'const before=[total(),businessWorth()]; deal(b,"order1")&&!deal(b,"order1")&&!deal(p,"order2")',
    ),
  );
  assert.ok(
    r(
      "p.op.fabric===470&&b.op.batch===30&&total()===before[0]&&businessWorth()===before[1]",
    ),
  );
  assert.ok(r("advance(true);advance(true);b.op.qty===30&&p.last.revenue===0"));
});
test("lending is cash limited and mirrored through interest, import and repayment", () => {
  const r = pair("bank", "oil");
  assert.ok(r('operate(p,"license")&&!deal(b,"loan1")'));
  assert.ok(
    r(
      'b.age=8;const start=total(),capital=netWorth();deal(b,"loan1")&&!deal(b,"loan1")&&total()===start&&netWorth()===capital',
    ),
  );
  assert.ok(
    r(
      "settleInterest();p.op.receivable===b.op.debt&&total()===start&&saleRestriction(b)&&saleRestriction(p)",
    ),
  );
  assert.ok(
    r("decodeSave(JSON.stringify(state)).businesses[1].op.debt===25000000"),
  );
  assert.throws(() =>
    r(
      "const bad=copyData(state);bad.businesses[0].op.receivable=0;decodeSave(JSON.stringify(bad))",
    ),
  );
  assert.ok(
    r('deal(b,"repay")&&total()===start&&!p.op.receivable&&!b.op.debt'),
  );
});
for (const [source, customer, setup] of [
  ["ads", "fashion", ""],
  ["logistics", "seller", 'operate(p,"truck")'],
  ["it", "platform", ""],
  ["pickup", "platform", 'operate(p,"open")'],
  ["eventrent", "club", 'operate(p,"buy")'],
  ["oil", "factory", "p.op.wind=p.op.grid=1"],
  ["label", "club", 'operate(p,"scout");operate(p,"sign")'],
]) {
  test(
    source + " -> " + customer + " · no circular profit or repeated sale",
    () => {
      const r = pair(source, customer);
      if (setup) r(setup);
      assert.ok(
        r(
          'const start=total(); deal(b,"order1")&&!deal(p,"order2")&&!deal(b,"order1")&&total()<start',
        ),
      );
      assert.ok(
        r(
          "const fixed=total();advance(true);state.lastProfit===p.last.profit+b.last.profit-550&&total()===fixed+p.last.cashDelta+b.last.cashDelta",
        ),
      );
    },
  );
}
