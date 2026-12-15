const { test } = require("node:test");
const assert = require("node:assert/strict");
const game = require("./game");
test("wage and business discount", () => {
  const run = game();
  assert.equal(run("dailyWage(JOBS[0])"), 1000);
  assert.equal(
    run("state.businesses=[{closed:false}]; dailyWage(JOBS[0])"),
    800,
  );
});
test("valuation caps earnings at twice assets", () => {
  const run = game();
  assert.equal(run("companyValue({type:'ads',level:1},{profit:99999})"), 67500);
});
test("regular day settles wage, expenses and asymmetric interest rounding", () => {
  const run = game(false);
  assert.equal(
    run(
      'state.job="courier";state.deposit=10001;state.loan=1001;advance(true)',
    ),
    450,
  );
  assert.equal(
    run("JSON.stringify([KEY,state.day,state.cash,state.deposit,state.loan])"),
    '["empire_save_v1",2,10450,10003,1003]',
  );
});
test("purchase and sale guard price, duplicates and holding period", () => {
  const run = game();
  run(
    "const offer=companyOffers()[0], buy=()=>companyBuy(offer.key,offer.price)",
  );
  assert.equal(run("companyBuy(offer.key,offer.price+1)"), false);
  assert.equal(run("buy()"), true);
  assert.equal(run("buy()"), false);
  run(
    "const firm=state.businesses[0],sell=()=>companySell(firm.id,companyBid(firm));state.day+=9",
  );
  assert.equal(run("sell()"), false);
  assert.equal(run("state.day++;const bid=companyBid(firm);sell()"), true);
  assert.equal(run("sell()"), false);
  assert.equal(run("state.cash===1000000000-offer.price+bid"), true);
});
test("legacy v1 defaults and mode isolation", () => {
  const run = game();
  run("const legacy={version:1,cash:4321,businesses:[]}");
  assert.equal(run("decodeSave(JSON.stringify(legacy)).cash"), 4321);
  assert.throws(() =>
    run('decodeSave(JSON.stringify({...legacy,saveMode:"play"}))'),
  );
});

test("retirement preserves ownership and prevents new purchases", () => {
  const run = game();
  const old = JSON.stringify(require("./v028.json"));
  run("state=decodeSave(" + JSON.stringify(old) + ")");
  assert.equal(run("state.businesses.length"), 20);
  assert.equal(
    run(
      "[...retired].every(id=>!eligible(cat(id)) && !companyOffers().some(o=>o.b.type===id))",
    ),
    true,
  );
  assert.equal(run("state.cash=1000000000;eligible(cat('bank'))"), false);
  assert.equal(run("openingCost(cat('bank'))"), 1000000000);
  for (const b of JSON.parse(old).businesses)
    assert.equal(
      run("companyAssets(state.businesses.find(b=>b.id===" + b.id + "))"),
      run("companyAssets(" + JSON.stringify(b) + ")"),
    );
});
test("opt-in conversion conserves old accounts, inventory, assets and high levels", () => {
  const run = game();
  run(
    "state=decodeSave(" +
      JSON.stringify(JSON.stringify(require("./v028.json"))) +
      ")",
  );
  assert.equal(
    run(`let converted=0;
 for(const b of state.businesses){
 b.level=12
 const before=companyAssets(b),account=b.account,items=JSON.stringify(b.items);
 if(upgradeLegacy(b)){
 converted++
 if(b.op.previousLevel!==12||account!==b.account||before!==companyAssets(b)||items!==JSON.stringify(b.items)||upgradeLegacy(b))throw Error(b.type)
 }}
 advance(true);decodeSave(JSON.stringify(state));converted`),
    13,
  );
});
