const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
function game(dev = true) {
  const ctx = vm.createContext({
    window: {},
    document: { addEventListener() {} },
    localStorage: { getItem: () => null },
  });
  const run = (s) => vm.runInContext(s, ctx);
  for (const [, file] of fs
    .readFileSync("index.html", "utf8")
    .matchAll(/src="(js\/[^"]+)"/g)) {
    if (file === "js/app.js") break;
    run(fs.readFileSync(file, "utf8"));
    if (file === "js/catalog.js") ctx.window.EMPIRE_DEV = dev;
  }
  return run;
}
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
