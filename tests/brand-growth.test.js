const test = require("node:test"), assert = require("node:assert/strict"), game = require("./game");
function setup() {
  const r = game();
  r("const b=makeBusiness('fashion',1,1e8),o=b.op;state.businesses=[b];const cmd=(id,v={})=>reportAction(b,id,v);cmd('create',{brandName:'Тест',position:0,visual:0,specialty:1,target:0,seedMoney:0})");
  return r;
}
test("brand paid campaigns debit only on actual days, grow audience and stop", () => {
  const r=setup();
  assert.ok(r("cmd('campaign',{paidChannel:0,paidBudget:10000,paidDays:2,paidGoal:0})"));
  assert.ok(r("const brandStartingAudience=o.audience;industryDay(b,false);o.audience===brandStartingAudience&&o.house.social[0].campaign.spent===0"));
  assert.ok(r("advance(true);o.audience>brandStartingAudience&&o.house.social[0].campaign.spent===10000&&o.house.social[0].campaign.remaining===1"));
  assert.ok(r("cmd('media-0',{media:0})"));
  assert.ok(r("advance(true);o.house.social[0].campaign.spent===20000&&o.house.social[0].campaign.remaining===0"));
  assert.ok(r("advance(true);o.house.social[0].campaign.spent===20000&&decodeSave(JSON.stringify(state)).businesses.length===1"));
});
test("brand industrial production costs more, supports large runs and automatic launch", () => {
  const r=setup();
  assert.ok(r("cmd('design',{kind:1,pname:'Худи',concept:0,fabric:0})&&cmd('sample-0')&&cmd('check-0')"));
  assert.ok(r("const item=o.house.products[0];brandLead(item,5000,2)<brandLead(item,5000,0)"));
  assert.ok(r("const plan={pick0:true,qty0:10000,price0:6000,mode:2,channelBrand:0,collection:'Большая партия',budget:0,launch:0};!cmd('plan',plan)&&cmd('plan',{...plan,production:2})"));
  assert.ok(r("const drop=o.house.drops[0];drop.lines[0].qty===10000&&drop.launch===state.day+brandLead(item,10000,2)&&drop.lines[0].unit>Math.round(item.unit*0.87)"));
});

test("brand dashboard stores only actual observations and preserves them on reload", () => {
  const r=setup();
  assert.ok(r("!o.house.history;industryDay(b,false);!o.house.history"));
  assert.ok(r("advance(true);advance(true);o.house.history.length===2&&o.house.history[1].followers===o.audience"));
  assert.ok(r("const brandHistoryCopy=decodeSave(JSON.stringify(state)).businesses[0].op.house.history;brandHistoryCopy.length===2&&brandHistoryCopy[1].profit===b.last.profit"));
});
