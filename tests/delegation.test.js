const test = require("node:test"),
  assert = require("node:assert/strict"),
  game = require("./game");
function managed(type) {
  const r = game();
  r(`const b=makeBusiness("${type}",1,1e8),o=b.op,cmd=(id,v={})=>reportAction(b,id,v),day=()=>advance(true);
 state.businesses=[b];const policy=v=>cmd("policy",Object.fromEntries(Object.entries(v).map(([k,x])=>["policy_"+k,x])));`);
  return r;
}
test("policy has a cash floor, daily cap, journal, stop and no side effects on preview", () => {
  const r = managed("seller");
  assert.ok(
    r(
      "depots(b);b.items=[{id:'case',qty:0,bins:[0],value:0,prices:{},listed:['vendo']}];policy({restock:true,daily:3000,reserve:1e8})",
    ),
  );
  assert.ok(
    r("const prev=JSON.stringify(b);forecast(b);JSON.stringify(b)===prev"),
  );
  assert.ok(
    r(
      "day();!b.last.principal&&o.activity.length&&policy({restock:true,daily:3000,reserve:0})",
    ),
  );
  assert.ok(
    r("day();-b.last.principal<=3000&&b.last.principal<0&&cmd('stopPolicy')"),
  );
  assert.ok(
    r(
      "day();!b.last.principal&&!decodeSave(JSON.stringify(state)).businesses[0].op.mandate.enabled",
    ),
  );
});
test("pickup opening date controls payroll, rent and parcel intake", () => {
  const r = managed("pickup");
  assert.ok(r("cmd('open',{place:1,network:0,opening:4})"));
  assert.ok(
    r("day();!b.last.payroll&&!b.last.volume&&o.locations[0].room===100"),
  );
  assert.ok(r("day();day();day();b.last.payroll&&b.last.volume>0"));
});
test("independent fleet service and vehicle redistribution are limited", () => {
  const r = managed("scooter");
  assert.ok(r("cmd('permit',{city:0})&&cmd('buy-0',{count0:8,model0:0})"));
  r("day()");
  assert.ok(
    r("cmd('permit',{city:2})&&policy({staff:true,service:true,daily:600})"),
  );
  assert.ok(
    r(
      "day();fleetAt(o,2).length===2&&b.last.delegated<=600&&decodeSave(JSON.stringify(state))",
    ),
  );
});
test("bank credit policy survives delegation, settlement and save round trip", () => {
  const r = managed("bank");
  assert.ok(r('operate(b,"set-policy-1")&&policy({service:true})'));
  assert.ok(
    r(
      "day();const loaded=decodeSave(encodeSave(state)).businesses[0].op;loaded.policy===1&&loaded.mandate.service",
    ),
  );
});
