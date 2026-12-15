const { test } = require("node:test");
const assert = require("node:assert/strict");
const game = require("./game");
function company(type) {
  const run = game();
  run(
    `const b=makeBusiness("${type}",1,openingReserve(cat("${type}")));state.businesses=[b];const act=id=>operate(b,id),day=()=>advance(true)`,
  );
  return run;
}
for (const type of game()("Object.keys(industries)")) {
  test(type + " · forecast purity, payroll, save and insolvency", () => {
    const run = company(type);
    assert.ok(
      run(
        "const snapshot=JSON.stringify(b);forecast(b);snapshot===JSON.stringify(b)",
      ),
    );
    assert.ok(
      run('b.account=1e10;act("hire0")&&b.op.team[0]===2&&act("fire0")'),
    );
    assert.ok(
      run("day();Number.isSafeInteger(b.last.profit)&&b.last.payroll>0"),
    );
    assert.ok(
      run(
        "JSON.stringify(decodeSave(JSON.stringify(state)).businesses[0].op)===JSON.stringify(b.op)",
      ),
    );
    assert.ok(
      run(
        'b.account=-1e9;day();b.closed&&!act("train")&&!companySell(1,companyBid(b))',
      ),
    );
  });
}
test("leasing and return lock until contract ends", () => {
  const run = company("eventrent");
  assert.ok(
    run(
      'act("lease")&&act("dispatch");day();b.rental.contracts.length===1&&!act("return")',
    ),
  );
  assert.ok(run('day();act("return")&&!act("used")'));
});
test("pickup agreements lock on renovation", () => {
  const run = company("pickup");
  assert.ok(run('act("set-zone-1")&&act("open")&&!act("set-zone-0")'));
  assert.ok(run("day();b.last.volume>0"));
});
test("detailing consumes supplies only for booked jobs", () => {
  const run = company("detail");
  assert.ok(run('act("kits");day();b.op.kits===30'));
  assert.ok(
    run('act("slot");day();b.op.kits+b.last.volume===30&&b.last.inventory>0'),
  );
});
test("seller stock is reconciled at weighted cost", () => {
  const run = company("seller");
  assert.ok(
    run(
      'b.items=[{id:"case",qty:20,value:5800,prices:{vendo:690},listed:["vendo"]}];day();b.last.inventory+b.stockValue===5800&&b.last.volume>0',
    ),
  );
});
test("prototype to limited drop reconciles inventory", () => {
  const r = company("fashion");
  assert.ok(
    r(
      '!act("batch")&&act("sample")&&act("lookbook")&&act("batch")&&!act("set-design-1")',
    ),
  );
  assert.ok(
    r(
      'day();day();act("drop");day();b.op.qty+b.last.volume===30&&b.last.volume>0',
    ),
  );
});
test("factory books sale only after four stages", () => {
  const r = company("factory");
  assert.ok(r('act("fabric")&&act("pattern")&&act("order250")'));
  assert.ok(r("day();day();day();!b.last.revenue&&b.op.wip===137500"));
  assert.ok(
    r("day();b.last.revenue>0&&b.last.inventory===137500&&b.op.wip===0"),
  );
});
test("lounge checks, consumables and spoilage", () => {
  const r = company("lounge");
  assert.ok(
    r(
      '["venue","tobacco","bar","food"].every(act);day();b.op.food<60&&!b.last.volume',
    ),
  );
  assert.ok(
    r(
      'act("set-checks-1");day();b.last.volume>0&&b.op.tobacco+b.last.volume===60',
    ),
  );
});
test("night budget expensed once, no unsolicited event", () => {
  const r = company("club");
  assert.ok(r('act("build")&&act("book")&&!act("book")'));
  assert.ok(r("day();b.last.expenses===65000&&b.last.revenue>0"));
  assert.ok(r("day();!b.last.revenue&&!b.last.expenses"));
});
test("artist leaves but master rights persist", () => {
  const r = company("label");
  assert.ok(r('act("scout")&&act("sign")&&act("record2")'));
  assert.ok(r("day();day();!b.last.revenue"));
  assert.ok(
    r(
      "for(let n=0;n<39;n++)day(); !b.op.artists.length&&b.op.catalog.length===1&&b.last.revenue>0",
    ),
  );
});
