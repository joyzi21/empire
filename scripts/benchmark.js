"use strict";
const game = require("../tests/game"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const fixtures = [
  [
    "Компании",
    "200 ПВЗ по одной точке",
    100,
    `
   for(let i=1;i<=200;i++){const b=makeBusiness("pickup",i,1e8);state.businesses.push(b);reportAction(b,"open",{place:i%4,network:1})}
   state.nextId=201;`,
  ],
  [
    "Сеть",
    "200 точек одной компании",
    100,
    `
   const b=makeBusiness("pickup",1,1e9);state.businesses=[b];state.nextId=2;points(b.op);b.op.regional=35;
   for(let i=0;i<200;i++)reportAction(b,"open",{place:i%4,network:1});
   if(b.op.points!==200)throw Error("locations");`,
  ],
  [
    "Парк",
    "2 500 самокатов на старте",
    100,
    `
   const b=makeBusiness("scooter",1,1e9),o=b.op;state.businesses=[b];state.nextId=2;
   reportAction(b,"permit",{city:4});Object.assign(o.locations[0],{depots:250,permits:100,stations:120,workshops:80});
   o.team[0]=30;o.software=15;if(!reportAction(b,"buy-0",{count0:2500,model0:0}))throw Error("fleet");
   reportAction(b,"policy",{policy_service:true,policy_daily:1e6});
   `,
  ],
  [
    "Очередь",
    "300 одновременно заказанных партий",
    100,
    `
   const b=makeBusiness("fashion",1,1e9),cmd=(id,v={})=>reportAction(b,id,v);state.businesses=[b];state.nextId=2;
   cmd("create",{brandName:"Шов",specialty:1,target:0,position:0,visual:0,seedMoney:0});cmd("design",{kind:1,pname:"Тепло",fabric:0,concept:0});cmd("sample-0");cmd("check-0");
   for(let i=0;i<300;i++)if(!cmd("plan",{collection:"Партия "+i,mode:2,pick0:true,qty0:40,price0:4000,budget:0,launch:0,channelBrand:0}))throw Error("pipeline "+i);
   `,
  ],
];
const rows = [];
for (const [key, name, days, code] of fixtures) {
  const r = game(false);
  r(code);
  const begin = performance.now();
  r("for(let i=0;i<" + days + ";i++)advance(true)");
  const ms = performance.now() - begin;
  r("const snap=JSON.stringify(state)");
  const ts = performance.now();
  const data = r(
    'const raw=typeof encodeSave==="function"?encodeSave(state):JSON.stringify(state);[raw.length,decodeSave(raw).businesses.length===state.businesses.length]',
  );
  assert.ok(data[1]);
  const load = performance.now() - ts;
  const start = performance.now();
  r("for(const b of state.businesses)forecast(b)");
  const forecast = performance.now() - start;
  assert.equal(r("JSON.stringify(state)===snap"), true, "forecast purity");
  const result = [
    key,
    name,
    days,
    (ms / days).toFixed(2),
    forecast.toFixed(2),
    data[0],
    load.toFixed(1),
  ];
  rows.push("| " + result.join(" | ") + " |");
  console.log(rows.at(-1));
}
fs.writeFileSync(
  "docs/performance.md",
  [
    "# Нагрузка на движок",
    "",
    "Разовый замер Node.js " +
      process.version +
      " · " +
      process.platform +
      " " +
      process.arch +
      ". Команда npm run benchmark. Отдельные искусственные стенды с запасом денег. У сети и парка заранее задана инфраструктура. Это проверка вычислений, а не прогрессии. На каждом стенде проверяются чтение JSON и отсутствие изменений при прогнозе.",
    "",
    "| Стенд | Нагрузка | Дней | мс/день | Все прогнозы, мс | Символов в записи | Запись и разбор JSON, мс |",
    "|---|---|---:|---:|---:|---:|---:|",
    ...rows,
    "",
    "Время включает вызов движка в Node VM. Запись измеряется без обращения к диску и WebView. Квота localStorage зависит от платформы. Помимо основной записи нужны место под резервную копию и иногда под состояние до импорта.",
    "",
  ].join("\n"),
);
