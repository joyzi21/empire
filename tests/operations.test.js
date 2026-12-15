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
    if (type === "pickup") run('reportAction(b,"open",{place:0,network:0})');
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
test("IT contracts settle, product releases and venture equity is diluted", () => {
  const r = company("it");
  assert.ok(
    r('act("outsource");for(let i=0;i<6;i++)day();b.last.revenue===320000'),
  );
  assert.ok(r('for(let i=0;i<6;i++)day();act("release")&&act("campaign")'));
  assert.ok(
    r(
      'day();b.op.clients>=15&&act("venture")&&!act("venture")&&b.op.dilution===20',
    ),
  );
});
test("freight cash on delivery, fleet availability", () => {
  const r = company("logistics");
  assert.ok(
    r('act("truck")&&act("route");day();!b.last.revenue&&b.op.runs.length===1'),
  );
  assert.ok(
    r("day();if(!b.last.revenue) day();b.last.revenue>0&&!b.op.runs.length"),
  );
});
test("platform recognizes commission and services only", () => {
  const r = company("platform");
  assert.ok(
    r(
      '["code","buyers","sellers"].every(act);day();b.last.revenue>0&&b.last.revenue<=b.last.volume*300',
    ),
  );
});
test("bank reconciles equity, provision, interest, deposits and loans", () => {
  const r = company("bank");
  assert.ok(
    r(
      'act("license")&&act("set-funding-1");day();b.op.deposits>0&&!b.last.revenue&&distributable(b)<b.account-b.op.deposits',
    ),
  );
  assert.ok(
    r(
      'act("set-policy-1");day();if(!b.last.incident.includes("Кризис"))throw Error("expected liquidity shock");day();b.op.retail>0&&!b.last.revenue&&b.op.provision>0',
    ),
  );
  assert.ok(
    r(
      'for(let n=0;n<50;n++){const start=bankEquity(b);day();if(bankEquity(b)!==start+b.last.profit)throw Error("bank identity")}bankEquity(b)>0',
    ),
  );
});
test("energy building cannot sell power early", () => {
  const r = company("oil");
  assert.ok(
    r('act("grid")&&act("wind");for(let i=0;i<15;i++)day();!b.last.revenue'),
  );
  assert.ok(r("day();b.op.wind===1&&b.last.volume>0"));
});
test("virtual operator blocks activity without reserves", () => {
  const r = company("orbit");
  assert.ok(
    r('["license","build","clients"].every(act);day();b.last.volume>0'),
  );
  assert.ok(
    r("b.account=4000000;day();b.last.volume===0&&distributable(b)===0"),
  );
});
test("chance outcomes, loss cap and wallet isolation", () => {
  const r = game();
  assert.ok(
    r(
      'const cash=state.cash;chanceAction("small")&&chanceAction("half",()=>1)&&chanceAction("quarter",()=>0)',
    ),
  );
  assert.ok(
    r(
      'state.chance.balance===1020&&!chanceAction("large")&&!chanceAction("half")&&cash===state.cash',
    ),
  );
  assert.ok(
    r(
      'state.day++;chanceAction("normal")&&chanceAction("stop")&&!chanceAction("half")',
    ),
  );
});
test("scale requires successful operations, not cash alone", () => {
  const r = company("detail");
  assert.ok(r('b.account=1e8;act("train")&&!act("scale")'));
  assert.ok(
    r(
      'for(let i=0;i<6;i++){if(b.op.kits<10)act("kits");act("slot");day()}act("scale")&&act("manager")',
    ),
  );
  assert.ok(r('act("kits");day();b.last.volume>0'));
});
test("supplier premium reconciles unsold inventory and writeoffs", () => {
  const r = company("lounge");
  assert.ok(
    r(
      'const before=b.account;["set-supplier-1","food","bar","tobacco"].every(act)&&industryAssets(b)===before-b.account',
    ),
  );
  assert.ok(
    r(
      "day();industryAssets(b)+b.last.inventory===before-b.account+b.last.cashDelta",
    ),
  );
});
test("all active listings can be acquired and exit without instant arbitrage", () => {
  const r = game();
  r("state.cash=2e11");
  for (const key of r("companyOffers().map(x=>x.key)")) {
    assert.ok(
      r(
        `(()=>{const o=companyOffers().find(x=>x.key==="${key}");return companyBuy(o.key,o.price)&&companyBid(state.businesses.at(-1))<=o.price&&!companySell(state.businesses.at(-1).id,companyBid(state.businesses.at(-1)))})()`,
      ),
      key,
    );
  }
  assert.ok(
    r("advance(true);decodeSave(JSON.stringify(state)).businesses.length===16"),
  );
});
test("license is bounded and has a finite royalty term", () => {
  const r = company("label");
  assert.ok(r('act("rights")&&act("license")&&!act("license")'));
  assert.equal(r("for(let i=0;i<20;i++)day();b.op.catalog[0].license"), 0);
  assert.ok(r('act("license")'));
});
test("manager orders are cash purchases and preview is detached", () => {
  const r = company("seller");
  assert.ok(
    r(
      'b.items=[{id:"case",qty:0,value:0,prices:{vendo:690},listed:["vendo"]}];b.op.manager=true;forecast(b);b.items[0].qty===0',
    ),
  );
  assert.ok(
    r(
      "const cash=b.account;day();const f=b.last;f.principal<0&&cash+f.cashDelta===b.account&&b.stockValue+f.inventory===-f.principal",
    ),
  );
});
