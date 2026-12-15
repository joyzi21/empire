const test = require("node:test"),
  assert = require("node:assert/strict"),
  game = require("./game");
function setup(type, cash = 1e8) {
  const r = game();
  r(
    `const b=makeBusiness("${type}",1,${cash}),o=b.op;state.businesses=[b];const cmd=(id,v={})=>reportAction(b,id,v),act=id=>operate(b,id),day=()=>advance(true)`,
  );
  return r;
}
test("wholesale orders reserve space and reconcile on delivery", () => {
  const r = setup("seller");
  r(
    'document.querySelector=()=>({value:30});finish=toast=()=>{};act("set-source-1");shopAction("shopbuy","case",b)',
  );
  assert.ok(
    r("occupiedAfterOrder(b,21)&&b.items[0].qty===0&&o.inbound.length===1"),
  );
  assert.ok(
    r(
      "day();day();day();!o.inbound.length&&b.items[0].qty===30&&b.stockValue>0",
    ),
  );
});
test("point capacity follows local managers and vacant districts", () => {
  const r = setup("pickup");
  assert.ok(
    r(
      'const open=()=>cmd("open",{place:1,network:0});open()&&open()&&open()&&!open()&&cmd("manage-2")&&open()',
    ),
  );
  assert.ok(
    r(
      'day();cmd("room-1")&&o.locations[0].room===100&&o.locations[1].room===99',
    ),
  );
});
