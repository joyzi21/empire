const test = require("node:test"),
  assert = require("node:assert/strict"),
  game = require("./game");
test("200 days preserve cash, daily results, network and SKU reports without fake entries", () => {
  const r = game();
  r(`const b=makeBusiness("pickup",1,1e8),s=makeBusiness("seller",2,1e7);state.businesses=[b,s];
 reportAction(b,"open",{place:1,network:1});depots(s);s.items=[{id:"case",qty:0,bins:[0],value:0,prices:{},listed:["vendo"]}];
 reportAction(s,"policy",{policy_restock:true});const expected=[0,0];for(let i=0;i<320;i++){advance(true);expected[0]+=b.last.volume;expected[1]+=s.last.volume;}`);
  assert.ok(
    r(
      "b.financeHistory.length===122&&b.financeHistory[0].from===1&&sumBy(b.financeHistory,x=>x.profit)===b.total",
    ),
  );
  assert.ok(
    r(
      "sumBy(b.financeHistory,x=>x.locations[0][3])===expected[0]&&sumBy(s.financeHistory,x=>sumBy(x.sales,y=>y[3]))===expected[1]",
    ),
  );
  assert.ok(
    r(
      "analyticsPeriods[1]=100;reportRows(b).length===100&&decodeSave(JSON.stringify(state))",
    ),
  );
  assert.throws(() =>
    r("b.financeHistory[0].from=3;decodeSave(JSON.stringify(state))"),
  );
});
test("repair costs survive the pickup settlement, capital allocation is outside the result", () => {
  const r = game();
  r(`const b=makeBusiness("pickup",1,1e6);state.businesses=[b];reportAction(b,"open",{place:1,network:1});b.op.locations[0].gear=10;
 reportAction(b,"policy",{policy_service:true});ownerMove(b,700);advance(true);`);
  assert.ok(r("b.last.delegated===5000&&b.last.fixed===120+2300+1450+5000"));
  assert.ok(
    r(
      "const t=b.financeHistory[0];t.capex===24000&&t.owner===700&&t.flow-t.capex+t.owner===b.account-1e6",
    ),
  );
});
test("a customer advance is not a dividend or an increase of personal wealth", () => {
  const r = game();
  assert.ok(
    r(
      'const b=makeBusiness("ads",1,50000);state.businesses=[b];const total=netWorth();agency(b).contracts.push({advance:15000});b.account+=15000;total===netWorth()&&!ownerMove(b,-50001)&&ownerMove(b,-50000)',
    ),
  );
});
test("the business cycle is reproducible and demand responds to it", () => {
  const r = game();
  assert.ok(
    r(
      "economy(52).demand>economy(150).demand&&economy(52).rate>economy(150).rate&&economy(52).rate===economy(52).rate",
    ),
  );
});
