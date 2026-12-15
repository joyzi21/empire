const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  game = require("./game");
function brand() {
  const r = game();
  r(`const b=makeBusiness("fashion",1,2e7),o=b.op,cmd=(id,v={})=>reportAction(b,id,v),day=()=>advance(true);
 state.businesses=[b];cmd("create",{brandName:"Шов",specialty:1,target:0,position:0,visual:0,seedMoney:0});cmd("design",{kind:1,pname:"Тепло",fabric:0,concept:0});cmd("sample-0");cmd("check-0");
 const h=o.house,plan=(extra={})=>cmd("plan",{collection:"Май",mode:3,pick0:true,qty0:10,price0:4000,budget:0,launch:0,channelBrand:0,...extra})`);
  return r;
}
test("pre-sale finances production, discloses debt and releases partial advances once", () => {
  const r = brand();
  assert.ok(
    r(
      "cmd('media-2',{media:0})&&plan({raise:true,depositRate:1,windowDays:9})&&industryAssets(b)===0",
    ),
  );
  assert.ok(
    r(
      "const x=h.drops[0];day();x.preReceived>0&&!b.last.revenue&&industryAssets(b)===-x.preReceived&&opLock(b)",
    ),
  );
  assert.ok(
    r(
      "while(state.day<10&&x.preReceived<x.production)day();const before=b.account;cmd('confirm-0')&&b.account===before-x.production&&!cmd('confirm-0')",
    ),
  );
  assert.ok(
    r(
      "while(state.day<=x.launch)day();!dueCustomers(x)&&b.last.revenue>0&&x.preReceived===x.applied+x.preRefunded&&x.applied===2000*x.preFulfilled&&decodeSave(JSON.stringify(state))",
    ),
  );
});
test("failed, manual and automated funding are mutually exclusive", () => {
  for (const manual of [true, false]) {
    const r = brand();
    assert.ok(
      r(
        "plan({raise:true,target:1e6,windowDays:1});day();brandPreorderDebt(h)>0",
      ),
    );
    if (manual)
      assert.ok(
        r(
          "const balance=b.account,refund=brandPreorderDebt(h);cmd('refund-0')&&b.account===balance-refund&&!cmd('refund-0')",
        ),
      );
    else r("day()");
    assert.ok(
      r(
        "!brandPreorderDebt(h)&&!industryAssets(b)&&h.drops[0].cancelled&&!b.last.revenue",
      ),
    );
  }
  const r = brand();
  assert.ok(
    r(
      "plan({raise:true,target:1000,autoConfirm:true});day();h.drops[0].confirmed===1&&b.last.principal===h.drops[0].preReceived-h.drops[0].production",
    ),
  );
});
test("shared production cap, independent contractor, partial delivery, rescheduling and forecast purity", () => {
  const r = brand();
  assert.ok(
    r(
      "plan({mode:2,qty0:60})&&plan({mode:2,qty0:60})&&plan({mode:2,production:1,qty0:150})",
    ),
  );
  assert.ok(
    r("const [a,z,y]=h.drops.map(x=>x.lines[0]);z.eta>a.eta&&y.eta===4"),
  );
  assert.ok(
    r("const prev=JSON.stringify(b);forecast(b);JSON.stringify(b)===prev"),
  );
  assert.ok(
    r(
      "day();day();day();a.made+a.rework+z.made+z.rework===70&&z.made===10&&y.made===0",
    ),
  );
  assert.ok(
    r("day();y.made>0&&z.made===60&&decodeSave(JSON.stringify(state))"),
  );
});
test("funding cannot be sold, fabricated or credited twice", () => {
  const r = brand();
  assert.ok(
    r(
      "plan({raise:true});day();!companySell(1,companyBid(b))&&distributable(b)===b.account-brandPreorderDebt(h)",
    ),
  );
  assert.throws(
    () => r("h.drops[0].preReceived++;decodeSave(JSON.stringify(state))"),
    /register/,
  );
});
test("retail moves only ready inventory and reconciles shop, online and export channels", () => {
  const r = brand();
  assert.ok(
    r(
      "b.level=5;cmd('retail',{retailName:'Первый',retailKind:0})&&cmd('market-1')&&cmd('region-1',{local1:5000})&&plan({mode:6,qty0:40,launch:6})",
    ),
  );
  assert.ok(r("const v={goods0:0,units0:10};!cmd('moveStock-0',v)"));
  r("day();day();day()");
  assert.ok(
    r(
      "cmd('moveStock-0',v)&&freeStock(h.drops[0].lines[0])===30&&cmd('moveStock-0',{...v,units0:2,back0:true})",
    ),
  );
  assert.ok(
    r(
      "day();day();day();const x=h.retail[0];x.sold>0&&x.last.profit===x.last.revenue-x.last.cost&&x.revenue+sumBy(Object.values(h.regions),a=>a.revenue)===b.last.revenue",
    ),
  );
  assert.ok(r("decodeSave(JSON.stringify(state))"));
});
test("paid conversions are bounded by purchases, schedule consumes one slot per channel", () => {
  const r = brand();
  assert.ok(
    r(
      "cmd('content',{postDay:2,postChannel:0,format:7})&&!cmd('content',{postDay:2,postChannel:0,format:7})&&cmd('campaign',{paidChannel:0,paidBudget:12000,paidDays:10,paidGoal:4})&&plan({mode:2})",
    ),
  );
  assert.ok(
    r(
      "day();day();day();const c=h.social[0].campaign;!h.content.length&&c.customers<=h.drops[0].newBuyers&&c.revenue<=b.last.revenue&&h.social[0].organic>0&&decodeSave(JSON.stringify(state))",
    ),
  );
});
test("competition, saturation, designer capacity and channel gate", () => {
  const r = brand();
  assert.ok(
    r(
      "const reach=brandMarketCapacity(b);state.businesses.push(makeBusiness('fashion',2,1e6));brandMarketCapacity(b).competition>reach.competition&&reachLimit(b,1e9)===reach.reachable-o.audience",
    ),
  );
  assert.ok(
    r(
      "const model={pname:'Карго',kind:7,concept:1,fabric:0};cmd('design',model)&&!cmd('design',model)&&!plan({channelBrand:5})",
    ),
  );
});
test("brand restocks from shared capacity within an explicit budget, preview does not spend", () => {
  const r = brand();
  assert.ok(
    r(
      "plan({mode:2,qty0:2})&&cmd('policy',{policy_daily:50000,policy_restock:true,policy_marketing:1000,policy_low:3,policy_target:12})",
    ),
  );
  assert.ok(
    r("const before=JSON.stringify(b);forecast(b);before===JSON.stringify(b)"),
  );
  assert.ok(
    r(
      "day();h.drops.length===2&&h.drops[1].lines[0].qty===10&&b.last.delegated===h.drops[1].production+1000&&h.social[1].campaign.spent===1000",
    ),
  );
  assert.ok(r("day();h.drops.length===2&&decodeSave(JSON.stringify(state))"));
});
test("executive payroll, performance, pause, marketing cap and forecast purity", () => {
  const r = brand();
  assert.ok(
    r(
      'b.level=3;directors.every((_,i)=>cmd("director-"+i))&&cmd("policy",{policy_marketing:4500,policy_daily:5000,policy_reserve:2000})',
    ),
  );
  assert.ok(
    r("const old=JSON.stringify(b);forecast(b);JSON.stringify(b)===old"),
  );
  assert.ok(
    r(
      'day();b.last.executives===sumBy(directors,x=>x[2])&&b.last.delegated===4500&&b.last.promotion===4500&&h.leaders[2].score>0&&cmd("authority-2")',
    ),
  );
  assert.ok(
    r(
      "day();h.leaders[2].days===1&&executiveSkill(h,2)===0&&decodeSave(JSON.stringify(state))",
    ),
  );
});
test("competitive launch penalizes an expensive lower-quality substitute", () => {
  const r = brand();
  assert.ok(
    r(
      "rivalFactor({concept:0},{quality:50},9000,1)<rivalFactor({concept:0},{quality:90},2200,1)",
    ),
  );
});
test("calendar projects partial output even when a batch finishes outside the selected period", () => {
  const r = brand();
  assert.ok(r("plan({mode:2,qty0:1400})&&plan({mode:2,qty0:700})"));
  assert.ok(
    r(
      "const p=productionProjection(h,7);sumBy(p,x=>x.planned)>0&&p.every(x=>x.planned<=70)&&h.drops[0].lines[0].eta>7",
    ),
  );
  assert.ok(r("sumBy(productionProjection(h,60),x=>x.planned)===2100"));
});
test("combined owner withdrawal and optional expenses cannot consume advances and internal loan reserves", () => {
  const r = brand();
  assert.ok(r("plan({raise:true,windowDays:9})&&cmd('media-2',{media:0})"));
  assert.ok(
    r(
      "day();const debt=brandPreorderDebt(h);o.debt=10000;debt>0&&ownerMove(b,-distributable(b))&&b.account===debt+10000&&!cmd('media-0',{media:0})",
    ),
  );
});
test("saved advertising plan charges only on publication and cannot override a running campaign", () => {
  const r = brand();
  assert.ok(
    r(
      "const prev=b.account;cmd('savepromo',{paidGoal:4,paidBudget:2400,paidDays:4,paidChannel:1})&&cmd('runpromo-0')&&!cmd('runpromo-0')&&b.account===prev",
    ),
  );
  assert.ok(
    r(
      "day();h.social[1].campaign.spent===2400&&decodeSave(encodeSave(state)).businesses[0].op.house.presets[0].estimate>0",
    ),
  );
});
test("exclusive partner and audience compatibility influence simulated acquisition", () => {
  const r = brand();
  assert.ok(
    r(
      'b.level=4;const offer={ambassadorKind:0,dealType:2,ambassadorChannel:0};cmd("ambassador",offer)&&!cmd("ambassador",{...offer,ambassadorKind:1})',
    ),
  );
  assert.ok(
    r(
      "ambassadorGrowth(b,0,0,2,false)>ambassadorGrowth(b,0,1,2,false)&&ambassadorGrowth(b,0,0,2,true)<ambassadorGrowth(b,0,0,2,false)",
    ),
  );
  assert.ok(
    r("day();h.ambassadors[0].gained>0&&decodeSave(encodeSave(state))"),
  );
});
