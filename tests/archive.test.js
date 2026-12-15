const test = require("node:test"),
  assert = require("node:assert/strict"),
  game = require("./game");
test("large archives preserve all fields, Cyrillic, tilde and Unicode across block boundaries", () => {
  const r = game(false);
  assert.ok(
    r(
      'state.extra="~АБ~𝌆🙂".repeat(180000); const original=JSON.stringify({...state,last:0,saveMode:"play"}),raw=encodeSave(state);raw.length<original.length/3 && JSON.stringify(readPayload(raw))===original&&decodeSave(raw).extra===state.extra',
    ),
  );
  assert.throws(() => r("decodeSave(raw.replace('play','dev'))"));
  assert.throws(() => r('unpackBlock("~")'));
  assert.throws(() => r('unpackBlock("~"+String.fromCharCode(200,140))'));
  assert.throws(() =>
    r('decodeSave(encodeSave({...state,extra:state.extra+"<"}))'),
  );
});
test("normal salary progression can start and settle a company with no direct balance mutation", () => {
  const r = game(false);
  assert.ok(
    r(
      'save=()=>true;openDetail=toast=()=>{};while(!eligible(cat("seller"))&&state.day<150){const job=JOBS.filter(x=>x.req<=state.experience).at(-1);if(job.id!==state.job)takeJob(job.id);advance(true)};startBusiness("seller");advance(true);state.businesses.length===1&&decodeSave(encodeSave(state)).businesses[0].age===1',
    ),
  );
});
