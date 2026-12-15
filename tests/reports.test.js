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
test("intercompany funding cancels on consolidation and does not create external revenue", () => {
  const r = game();
  r(
    `const b=makeBusiness("pickup",1,1e6),testLender=makeBusiness("bank",2,4e8);state.businesses=[b,testLender];testLender.op.licensed=1;b.age=5;b.reputation=60;const before=groupBalance()`,
  );
  assert.ok(r('deal(b,"loan2")&&b.op.debt===testLender.op.receivable'));
  assert.ok(
    r(
      "const after=groupBalance();after.cash===before.cash&&after.assets===before.assets&&after.liabilities===before.liabilities&&!after.revenue&&deal(b,'repay')",
    ),
  );
});
test("due diligence settles a prior period separately and respects the exit floor", () => {
  const r = game();
  assert.ok(
    r(
      "state.day=83;state.cash=1e12;const before=JSON.stringify(state), offers=companyOffers();offers.every(o=>o.history.length===10&&o.price>companyBid(o.b))&&offers.some(o=>o.distressed)&&JSON.stringify(state)===before",
    ),
  );
  for (const key of r("offers.map(o=>o.key)"))
    assert.ok(
      r(
        `(()=>{const o=offers.find(o=>o.key==="${key}");return companyBuy(o.key,o.price)&&!state.businesses.at(-1).total})()`,
      ),
      key,
    );
  assert.ok(r("advance(true);decodeSave(JSON.stringify(state))"));
});
test("individual car purchase, inspection and a single recognized service bill", () => {
  const r = game();
  r(
    'const b=makeBusiness("resale",1,1e7);state.businesses=[b];const a=usedCarOffer(b);',
  );
  assert.ok(
    r(
      'sourceCar(b,"inspect")&&!sourceCar(b,"inspect")&&sourceCar(b,"offer",{carBid:a.buy,carChannel:0})',
    ),
  );
  assert.ok(
    r(
      "advance(true);b.account===1e7-a.buy-a.repair-2500-b.last.fixed&&b.stockValue===a.buy+a.repair",
    ),
  );
  assert.ok(
    r(
      "while(!b.salesLog.length&&state.day<80)advance(true);b.salesLog.length===1&&b.salesLog[0].margin===Math.round(a.p.price*.92)-a.buy-a.repair&&decodeSave(JSON.stringify(state))",
    ),
  );
});
test("account director respects a reserve and renews a viable client", () => {
  for (const reserve of [0, 1e9]) {
    const r = game();
    r(`const b=makeBusiness("ads",1,1e7),a=agency(b);state.businesses=[b];a.team.target=1;
 accountLead(b,{leadMargin:0,leadBudget:0,leadReserve:${reserve}});
 a.contracts.push({...agencyOffers(b)[1],fee:1e6,days:10,left:1,advance:300000,actualCost:1000,renew:false});advance(true)`);
    assert.equal(r("a.accountLead.renewals"), reserve ? 0 : 1);
    assert.ok(r("b.last.revenue===1e6&&decodeSave(JSON.stringify(state))"));
  }
});
test("investment, loan proceeds and gross fleet capex are outside operating cash", () => {
  const r = game();
  r(
    'const b=makeBusiness("scooter",1,150000),it=makeBusiness("it",2,3e6);state.businesses=[b,it];it.op.releaseNo=1;it.op.clients=15',
  );
  assert.ok(
    r(
      'operate(it,"venture")&&reportAction(b,"permit",{city:0})&&reportAction(b,"buy-0",{model0:0,count0:4,credit0:true})',
    ),
  );
  assert.ok(
    r(
      "advance(true);const x=b.financeHistory[0],y=it.financeHistory[0];x.financing===b.op.finance&&x.capex===108000&&b.account===150000+x.flow-x.capex+x.financing",
    ),
  );
  assert.ok(
    r(
      "y.financing===900000&&it.account===3e6+y.flow+y.financing&&decodeSave(encodeSave(state))",
    ),
  );
});
