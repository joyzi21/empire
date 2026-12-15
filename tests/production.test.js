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
