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
test("brand deposits, product approval and release commitments", () => {
  const r = setup("fashion");
  assert.ok(
    r(
      'cmd("create",{brandName:"Север",position:0,visual:0,specialty:1,target:0,seedMoney:0})&&cmd("media-0",{media:0})&&!cmd("media-1",{media:0})',
    ),
  );
  assert.ok(
    r(
      'cmd("design",{kind:1,pname:"Тень",concept:0,fabric:0})&&cmd("sample-0")',
    ),
  );
  assert.ok(
    r(
      'const plan={pick0:true,qty0:10,price0:4500,mode:1,channelBrand:0,collection:"I",budget:0,launch:3};!cmd("plan",plan)&&cmd("check-0")&&cmd("plan",plan)',
    ),
  );
  assert.ok(r("day();day();!b.last.revenue&&industryAssets(b)>0"));
  assert.ok(
    r("day();b.last.revenue>0&&o.house.drops[0].revenue===b.last.revenue"),
  );
});
test("fleet borrowing, parking, service and local accounts", () => {
  const r = setup("scooter");
  assert.ok(
    r(
      "cmd('permit',{city:0})&&!cmd('buy-0',{model0:0,count0:13})&&cmd('buy-0',{model0:0,count0:4,credit0:true})&&o.finance===75600",
    ),
  );
  assert.ok(
    r(
      "day();o.finance<75600&&o.locations[0].profit===b.total&&cmd('charge-0')&&!cmd('charge-0')",
    ),
  );
  assert.ok(r("cmd('permit',{city:1})&&cmd('move-0',{target0:1,move0:1})"));
  assert.ok(r("day();o.locations[0].profit+o.locations[1].profit===b.total"));
});
test("site investment, separate staff and parent sale lock", () => {
  const r = setup("lounge");
  assert.ok(r("state.nextId=2;!cmd('outlet',{region:0})"));
  assert.ok(
    r(
      "o.wins++;const start=b.account;cmd('outlet',{region:0})&&start-b.account===2400000&&saleRestriction(b)",
    ),
  );
  assert.ok(
    r(
      "const x=state.businesses[1];operate(x,'hire0')&&o.team[0]===1&&x.op.team[0]===2&&x.account===395400&&x.total===0",
    ),
  );
  assert.ok(
    r("day();decodeSave(JSON.stringify(state)).businesses[1].parentId===1"),
  );
});
test("IT capacity rejects only new users", () => {
  const r = setup("it");
  assert.ok(
    r(
      "o.releaseNo=1;o.fit=90;o.clients=300;o.marketing=1;day();o.clients<=300&&act('cloud')&&act('campaign')",
    ),
  );
  assert.ok(r("day();o.clients>300"));
});
test("club program locked until scheduled show", () => {
  const r = setup("club");
  assert.ok(
    r("act('build')&&act('set-when-1')&&act('book')&&!act('set-admission-2')"),
  );
  assert.ok(r("day();day();o.booked&&!b.last.revenue"));
  assert.ok(r("day();!o.booked&&o.shows[0].n>0"));
});
test("label retains masters after artist departure", () => {
  const r = setup("label");
  assert.ok(
    r(
      "act('scout')&&act('sign')&&act('coach2')&&!act('coach2')&&act('record2')",
    ),
  );
  assert.ok(
    r(
      "for(let i=0;i<41;i++)day();!o.artists.length&&o.departed.length===1&&b.last.revenue>0",
    ),
  );
});
test("two factory orders keep separate fabric cost", () => {
  const r = setup("factory");
  assert.ok(
    r("['pattern','fabric','order250','queue'].every(act)&&o.wip===275000"),
  );
  assert.ok(
    r(
      "for(let i=0;i<8;i++)day();!o.wip&&!o.fabric&&o.shipped.length===2&&b.results.reduce((n,x)=>n+x.inventory,0)===275000",
    ),
  );
});
test("existing aggregate trips get stable truck assignments", () => {
  const r = setup("logistics");
  assert.ok(
    r(
      "o.fleet=2;o.runs=[{end:8,count:1,pay:12000}];day();!act('dispatch1')&&act('dispatch2')&&o.trucks.length===2",
    ),
  );
  assert.ok(
    r("o.order=0;o.trucks[1].mileage=60;!act('dispatch2')&&act('maintain2')"),
  );
});
test("platform warehouse changes capacity and fixed costs", () => {
  const r = setup("platform");
  assert.ok(
    r(
      "['code','center','sellers','buyers'].every(act);day();o.warehouses[0].today<=900&&act('shift0')",
    ),
  );
  assert.ok(
    r(
      "day();o.warehouses[0].expense===71000&&b.last.revenue===b.last.commission+b.last.serviceFees",
    ),
  );
});
test("bank branches apportion customer inflows without new revenue", () => {
  const r = setup("bank", 2e8);
  assert.ok(
    r(
      "['license','branch','branch','office1','set-funding-1'].every(act);day();!b.last.revenue&&o.offices[1].inflow===2*o.offices[0].inflow&&o.deposits===b.last.funding",
    ),
  );
});
test("project loan conserves net assets and principal is not expense", () => {
  const r = setup("oil", 1e9);
  assert.ok(
    r(
      "act('wind');const v=b.account+industryAssets(b);act('project')&&!act('project')&&b.account+industryAssets(b)===v",
    ),
  );
  assert.ok(
    r(
      "for(let i=0;i<16;i++)day();b.last.principal===-700000&&b.last.profit===b.last.cashDelta+700000-b.last.depreciation",
    ),
  );
});
test("manager does not book a detail shift twice", () => {
  const r = setup("detail");
  assert.ok(
    r(
      "act('kits');act('slot');o.manager=true;const x=forecast(b).fixed;o.bookings=0;forecast(b).fixed===x+400",
    ),
  );
});
test("operator cannot conceal payouts or renew active audit", () => {
  const r = setup("orbit");
  assert.ok(
    r("['license','build','audit','clients'].every(act)&&!act('audit')"),
  );
  assert.ok(
    r(
      "day();o.audit===29&&b.last.virtualTurnover-b.last.virtualPayout===b.last.revenue",
    ),
  );
});
test("previous dev saves keep six companies and settle legacy obligations", () => {
  const r = game(),
    s = require("./previous-dev.json");
  r(
    "state=decodeSave(" +
      JSON.stringify(JSON.stringify(s)) +
      ");const [rental,club,pointsBusiness,freight,brand,seller]=state.businesses",
  );
  assert.equal(
    r("JSON.stringify(state.businesses.map(x=>x.account))"),
    JSON.stringify(s.businesses.map((x) => x.account)),
  );
  assert.ok(
    r(
      "!club.op.when&&!club.op.admission&&club.op.booked&&brand.op.batch&&rental.op.dispatch",
    ),
  );
  assert.ok(
    r(
      "advance(true);rental.rental.contracts.length===1&&club.last.volume>0&&pointsBusiness.op.locations.length===1&&freight.op.trucks.length===1&&seller.op.depots.length===1",
    ),
  );
  assert.ok(
    r(
      "advance(true);advance(true);!rental.rental.contracts.length&&brand.op.qty>0&&decodeSave(JSON.stringify(state)).businesses.length===6",
    ),
  );
});
test("register validation rejects orphan locations and missing products", () => {
  const r = setup("scooter");
  r(
    "cmd('permit',{city:0});cmd('buy-0',{model0:0,count0:3});o.fleet[0].zone=90",
  );
  assert.throws(() => r("decodeSave(JSON.stringify(state))"), /register/);
  const s = setup("fashion");
  s(
    "cmd('create',{brandName:'Яр',position:0,specialty:1,visual:0,target:0,seedMoney:0});o.house.drops=[{mode:1,launch:4,profit:0,lines:[{sku:4}]}]",
  );
  assert.throws(() => s("decodeSave(JSON.stringify(state))"), /register/);
});
test("brand release charges only its own direct costs plus assigned overhead", () => {
  const r = setup("fashion");
  assert.ok(
    r(
      "cmd('create',{brandName:'Город',position:0,specialty:1,visual:0,target:0,seedMoney:0})&&cmd('design',{kind:1,pname:'Свет',concept:0,fabric:0})&&cmd('sample-0')&&cmd('check-0')&&cmd('plan',{pick0:true,qty0:10,price0:4500,mode:1,channelBrand:0,collection:'Май',budget:1000,launch:state.day+2})",
    ),
  );
  assert.ok(
    r(
      "day();day();day();const drop=o.house.drops[0];drop.profit-drop.overhead===b.total&&drop.overhead>0",
    ),
  );
});
test("address charges follow hiring and lease termination", () => {
  const r = setup("pickup");
  assert.ok(
    r(
      "cmd('open',{place:0,network:0,pointName:'Юг'})&&!cmd('open',{place:0,network:0,pointName:'Юг'})&&cmd('open',{place:1,network:0})",
    ),
  );
  assert.ok(
    r(
      "day();const prev=o.locations[0].profit;cmd('close-1');day();o.locations[0].profit===prev-2*o.locations[0].rent&&sumBy(o.locations,x=>x.profit)===b.total",
    ),
  );
});
test("manager respects wholesale delivery time without a second charge", () => {
  const r = setup("seller");
  assert.ok(
    r(
      "depots(b);o.manager=true;o.source=1;b.items=[{id:'case',qty:0,value:0,bins:[0],prices:{},listed:['vendo']}];day();o.inbound.length===1&&b.items[0].qty===0&&b.last.principal<0",
    ),
  );
  assert.ok(
    r("day();day();!o.inbound.length&&b.last.principal===0&&b.items[0].qty>0"),
  );
});
