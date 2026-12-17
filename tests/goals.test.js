const test = require("node:test");
const assert = require("node:assert/strict");
const game = require("./game");

// Play both routes from a fresh company. No direct writes to the goal, reports
// or inventory. All actions run through the same handlers as a player.
function playGoal(type, kind, seed) {
  state = initial();
  state.seed = seed;
  const balance =
    openingReserve(cat(type)) +
    ({ ads: 300000, resale: 460000, seller: 30000 }[type] || 0);
  const b = makeBusiness(type, seed, balance),
    o = b.op;
  state.businesses = [b];
  state.nextId = seed + 1;
  b.entryCost = openingCost(cat(type));
  b.invested = b.entryCost;
  let quantity = 1;
  document.querySelector = () => ({ value: quantity });
  toast = finish = () => {};
  const act = (id) => operate(b, id);
  const cmd = (id, v = {}) => reportAction(b, id, v);
  const shop = (action, arg, n = 1) => {
    quantity = n;
    shopAction("shop" + action, arg, b);
  };
  if (!beginGoal(b, kind) || beginGoal(b, 1 - kind)) throw Error("start");
  const deadline = goalDeadline(b);
  for (let i = 0; state.day <= deadline && b.goal.status === "active"; i++) {
    switch (type) {
      case "resale":
        if (!autoUsed(b)) shop("buy", kind ? "sedan" : "city");
        shop("queue");
        break;
      case "ads":
        for (const c of agencyOffers(b))
          if (!Object.keys(agencyMissing(b, c)).length) agencyBid(b, c);
        break;
      case "seller":
        if (!i) {
          act("photo");
          act("photo");
          act("set-delivery-1");
          shop("channel", "velora");
        }
        for (const id of ["case", "light"]) {
          const x = b.items.find((x) => x.id === id);
          if (!x || x.qty <= 4) shop("buy", id, 10);
          if (!x) {
            shop("list", id + "|vendo");
            shop("list", id + "|velora");
          }
        }
        break;
      case "pickup":
        if (!i) cmd("open", { place: 0, network: 0 });
        break;
      case "detail":
        if (o.kits < 10) act("kits");
        act("set-job-1");
        act("slot");
        break;
      case "fashion":
        if (!i) {
          cmd("create", {
            brandName: "Шов",
            specialty: 1,
            target: 0,
            position: 0,
            visual: 0,
            seedMoney: 0,
          });
          cmd("design", { kind: 1, pname: "Клуб", concept: 0, fabric: 0 });
          cmd("sample-0");
          cmd("check-0");
        }
        if (i % 4 === 0) cmd("media-0", { media: i % 3 });
        if (!o.house.drops.length || o.house.drops.at(-1).end)
          cmd("plan", {
            pick0: true,
            qty0: 12,
            price0: 4500,
            mode: i ? 2 : 1,
            channelBrand: 0,
            collection: "Серия " + i,
            budget: 0,
            launch: state.day + 2,
          });
        break;
      case "lounge":
        if (!i)
          ["set-checks-1", "set-interior-1", "venue", "pipes"].forEach(act);
        for (const id of ["bar", "food", "tobacco"]) if (o[id] < 24) act(id);
        break;
      case "it":
        if (i < 6) act("outsource");
        else if (o.progress >= 6 && o.fit < 80) act("release");
        act(o.bugs > 5 ? "set-focus-1" : "set-focus-0");
        if (o.releaseNo && i % 5 === 0) act("campaign");
        break;
      case "club":
        if (!i) {
          act("build");
          act("set-vip-1");
        }
        if (weekday(state.day) >= 4) act("book");
        break;
      case "label":
        if (!o.artists.length) {
          act("scout");
          act("sign");
        }
        for (const a of o.artists) if (!a.release) act("record" + a.id);
        break;
      case "factory":
        if (!i) {
          act("pattern");
          act("set-qc-1");
        }
        if (o.fabric < 250) act("fabric");
        if (!o.order) act("order250");
        break;
      case "logistics":
        if (!i) ["truck", "set-back-1", "set-insurance-1"].forEach(act);
        act("route");
        break;
      case "platform":
        if (!i)
          [
            "code",
            "sellers",
            "buyers",
            "code",
            "set-ads-2",
            "set-fraud-1",
          ].forEach(act);
        if (o.merchants < 50) act("sellers");
        if (o.customers < 5000) act("buyers");
        break;
      case "bank":
        if (!i) ["license", "set-funding-1", "set-policy-1"].forEach(act);
        break;
      case "oil":
        if (!i) {
          act("grid");
          act("wind");
        }
        if (o.wind && !o.ppa) act("contract");
        break;
      case "orbit":
        if (!i)
          ["license", "build", "set-security-1", "set-limits-1"].forEach(act);
        if (o.customers < 1750) act("clients");
        break;
      case "scooter":
        if (!i) {
          cmd("permit", { city: 0 });
          cmd("buy-0", { model0: 0, count0: 10, credit0: true });
        }
        if (kind && i === 1) {
          cmd("permit", { city: 2 });
          cmd("move-0", { target0: 1, move0: 3 });
        }
        for (const a of o.locations) {
          const units = fleetAt(o, a.id);
          if (units.some((x) => x.health < 55)) cmd("repair-" + (a.id - 1));
          if (units.some((x) => x.battery < 35)) cmd("charge-" + (a.id - 1));
        }
        break;
    }
    const before = JSON.stringify(b.goal);
    forecast(b);
    goalStep(b);
    if (before !== JSON.stringify(b.goal)) throw Error("preview changed goal");
    advance(true);
    checkGoal(b, state.day);
    const shift = shiftBreakdown(b, b.results[0]);
    if (!shift?.lines || !shift.transfers)
      throw Error(type + " shift missing " + (state.day - 1));
  }
  const saved = decodeSave(encodeSave(state)).businesses[0];
  if (JSON.stringify(saved.goal) !== JSON.stringify(b.goal))
    throw Error("save");
  if (b.goal.status !== "won")
    throw Error(
      type + " / " + kind + " / " + seed + " " + JSON.stringify(b.goal),
    );
  if (beginGoal(b, kind) || b.goal.earned[kind] !== state.day - 1)
    throw Error("duplicate reward");
  if (!beginGoal(b, 1 - kind)) throw Error("second route");
  checkGoal(b, state.day);
}
const types = Array.from(game()("CATALOG.map(c=>c.id)"));
for (const type of types) {
  test(
    type + " · complete both company goals on three seeds and restore",
    () => {
      const r = game(false);
      r(playGoal.toString());
      for (const kind of [0, 1])
        for (const seed of [17, 29, 43])
          r(`playGoal("${type}",${kind},${seed})`);
    },
  );
}

function fixture(type = "detail") {
  const r = game();
  r(
    `const b=makeBusiness("${type}",1,1e9);state.businesses=[b];state.nextId=2;const step=()=>advance(true);`,
  );
  return r;
}
test("a goal starts today, never counts previous sales or a top-up, and can be cancelled", () => {
  const r = fixture();
  r('operate(b,"kits");operate(b,"slot");step()');
  assert.ok(r("b.last.volume>0 && beginGoal(b,0)"));
  r('businessChange(b,100000,"Пополнение","equity");step()');
  assert.equal(r("b.goal.progress"), 0);
  assert.ok(
    r("cancelGoal(b)&&!cancelGoal(b)&&beginGoal(b,1)&&b.goal.progress===0"),
  );
  assert.equal(r("b.goal.earned[0]"), 0);
});
test("no double settlement or reward, reputation capped, both awards retained after reload", () => {
  const r = fixture();
  r(
    "beginGoal(b,0);b.reputation=99;const post=n=>settleGoal(b,{day:state.day,volume:n,profit:10});post(4);post(4)",
  );
  assert.equal(r("b.goal.progress"), 4);
  r("state.day++;post(10);post(8)");
  assert.ok(
    r(
      "b.goal.status==='won'&&b.goal.bonus===1&&b.reputation===100&&b.account===1e9",
    ),
  );
  r(
    "state.day++;beginGoal(b,1);b.op.rating=90;for(let i=0;i<4;i++){post(2);state.day++}",
  );
  assert.ok(
    r(
      "const loaded=decodeSave(encodeSave(state)).businesses[0];loaded.goal.earned.join(',')==='2,6'&&!beginGoal(loaded,0)&&!beginGoal(loaded,1)&&loaded.goal.bonus===0",
    ),
  );
});
test("last day is inclusive, idle companies expire, current due dates reach the agenda", () => {
  const r = fixture();
  r(
    'beginGoal(b,0);const other=makeBusiness("detail",2,1e9);state.businesses.push(other);beginGoal(other,0);other.closed=true;for(let i=1;i<7;i++)step();operate(b,"kits");operate(b,"slot");step()',
  );
  assert.ok(
    r(
      'priorityEvents([b]).some(x=>x.text.includes("Полная запись") && x.at===state.day && x.urgency===0)',
    ),
  );
  r('operate(b,"kits");operate(b,"slot");step()');
  assert.equal(r("b.goal.status"), "won");
  assert.ok(
    r(
      'other.goal.status==="expired"&&other.goal.progress===0&&!beginGoal(other,1)',
    ),
  );
  assert.ok(
    r("other.closed=false;beginGoal(other,0)&&other.goal.progress===0"),
  );
});
test("insolvency and rejected orders cannot count as completed business", () => {
  const r = fixture();
  r('beginGoal(b,0);operate(b,"kits");operate(b,"slot");b.account=-1e7;step()');
  assert.ok(
    r(
      "b.results[0].volume>0 && b.results[0].blocked && b.results[0].incident===b.last.incident && !b.goal.progress",
    ),
  );
  assert.equal(
    r(
      "Number(companyGoals.seller[1].measure({profit:1,sales:[[0,1,1,1],[1,1,1,0]]}))",
    ),
    0,
  );
  assert.equal(
    r(
      "Number(companyGoals.factory[1].measure({day:3},{shipped:[{day:3,due:2,amount:250,rejects:0}]}))",
    ),
    0,
  );
  assert.equal(
    r(
      "Number(companyGoals.bank[0].measure({issued:0,funding:1e9,principal:1e9}))",
    ),
    0,
  );
});
test("plain and compressed saves validate active goals, old companies keep their rules", () => {
  const r = fixture("seller");
  r("const old=copyData(b);delete old.op;beginGoal(b,1);step()");
  assert.ok(
    r(
      "!beginGoal(old,0)&&decodeSave(encodeSave(state)).businesses[0].goal.through===1",
    ),
  );
  assert.ok(
    r(
      'state.padding="Z".repeat(780000);const archive=encodeSave(state);!!JSON.parse(archive).packed&&decodeSave(archive).businesses[0].goal.status==="active"',
    ),
  );
  for (const patch of [
    { through: 0 },
    { progress: -1 },
    { progress: 3 },
    { bonus: 1 },
    { earned: [1, 0] },
    { kind: 2 },
    { kind: "1" },
    { delta: 1 },
    { status: "expired" },
    { start: 3 },
  ]) {
    assert.throws(
      () =>
        r(
          `checkGoal({...b,goal:{...b.goal,...${JSON.stringify(patch)}}},state.day)`,
        ),
      /invalid goal/,
    );
  }
  assert.throws(
    () =>
      r("decodeSave(JSON.stringify({...state,businesses:[{...b,goal:null}]}))"),
    /invalid goal/,
  );
});
test("operating reserve is a pure quote, including the first car, payroll and held funds", () => {
  const r = game();
  assert.ok(
    r(`CATALOG.every(c=>{
    const b=makeBusiness(c.id,1,openingReserve(c)),original=JSON.stringify(b);
    companyReserve(b);
    goalStep(b);
    return original===JSON.stringify(b);
  })`),
  );
  assert.equal(
    r('const dealer=makeBusiness("resale",1,3000);companyReserve(dealer).gap'),
    203000,
  );
  assert.equal(r('companyReserve(makeBusiness("ads",2,6000)).gap'), 3500);
  assert.equal(
    r('companyReserve(makeBusiness("orbit",3,4700000)).gap'),
    300000,
  );
  assert.equal(
    r('companyReserve(makeBusiness("bank",4,110000000)).gap'),
    5000000,
  );
  assert.equal(
    r(
      'const site=makeBusiness("detail",5,0); site.closed=true;companyReserve(site).gap',
    ),
    4700,
  );
  assert.equal(r("dealer.account=206000;companyReserve(dealer)"), null);
  assert.equal(r("goalStep(dealer)[0]"), "purchase");
});
test("dealership budgets follow the selected vehicle strategy and release on cancellation", () => {
  const r = fixture("resale");
  assert.ok(r("b.account=206000;!companyReserve(b)&&beginGoal(b,1)"));
  assert.equal(r("companyReserve(b).gap"), 151000);
  assert.ok(r("cancelGoal(b)&&!companyReserve(b)"));
});
