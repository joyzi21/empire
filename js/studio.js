"use strict";
const positioning = [
  ["Андеграунд", 1.1, 1.02, 0.9, 1.4],
  ["Премиум", 1.6, 1.32, 0.65, 1.2],
  ["Доступная одежда", 0.85, 0.83, 1.35, 0.9],
  ["Эксперимент", 1.42, 1.2, 0.7, 1.6],
  ["Масс-маркет", 0.72, 0.7, 1.6, 0.65],
];
const garments = [
  ["Футболка", 700, 2600],
  ["Худи", 1600, 5600],
  ["Худи на молнии", 1900, 6400],
  ["Куртка", 3400, 11900],
  ["Джинсы", 1800, 6100],
  ["Шорты", 950, 3200],
  ["Аксессуары", 340, 1400],
];
const media = ["Кадр", "Кружок", "Двор"],
  campaigns = [
    ["Пост", 250, 8],
    ["Фотосессия", 2200, 28],
    ["Ролик", 4800, 62],
    ["Блогер", 11000, 120],
    ["Тизер", 600, 14],
    ["Встреча", 3200, 33],
    ["Редакционная съёмка", 7200, 70],
  ];
// Fictional game parameters: faster contracted capacity costs more per unit.
const productionOptions = [
  ["Небольшой цех · 70 шт./день", 70, 2, 5000, 1],
  ["Крупная фабрика · 300 шт./день · +12%", 300, 2, 20000, 1.12],
  ["Сеть фабрик · 1 500 шт./день · +22%", 1500, 3, 50000, 1.22],
];
function brandLead(item, qty, mode) {
  const p = productionOptions[mode];
  return p[2] + item.fabric + (mode === 0 ? Math.floor(qty / p[1]) : Math.ceil(qty / p[1]));
}
function brandPaidGrowth(b, channel, budget, goal) {
  const h = b.op.house, s = h.social[channel];
  // Diminishing returns, audience fit and engagement. Paid reach is not sales.
  return Math.max(1, Math.floor(80 * Math.pow(budget / 1000, 0.72) *
    (0.65 + s.engagement / 100) * (h.target === channel ? 1.25 : 1) *
    (0.8 + h.awareness / 200) * (1 + 0.04 * b.op.skill) *
    (goal === 1 ? 0.65 : 1) / (1 + s.followers / 250000)));
}
function brandCampaignDay(b, f) {
  const o = b.op, h = o.house;
  for (const [i, s] of h.social.entries()) {
    const c = s.campaign;
    if (!c || !c.remaining) continue;
    if (b.account - f.fixed - f.cost < c.budget) {
      c.paused = true;
      continue;
    }
    c.paused = false;
    const growth = brandPaidGrowth(b, i, c.budget, c.goal);
    f.fixed += c.budget;
    s.followers += growth;
    o.audience += growth;
    s.lastGrowth = growth;
    s.lastGrowthDay = state.day;
    c.spent += c.budget;
    c.gained += growth;
    c.remaining--;
    h.awareness = Math.min(100, h.awareness + Math.min(5, Math.ceil(growth / 200)));
    h.heat = Math.min(120, h.heat + (c.goal === 1 ? 12 : 4));
  }
}
const releases = [
  "Открытый",
  "Ранний доступ",
  "Лимитированный",
  "Предзаказ",
  "Повторный тираж",
  "Коллаборация",
  "Постоянная коллекция",
];
const brandSteps = [
  "Независимый основатель",
  "Молодая марка",
  "Устойчивый бренд",
  "Национальная сеть",
  "Международная дистрибуция",
];
const oldFashion = { ...industries.fashion };
function activeFans(h) {
  return sumBy(h.social, (s) => Math.round((s.followers * s.engagement) / 100));
}
function garmentDemand(b, p, price) {
  const o = b.op,
    h = o.house;
  const fit =
    1 +
    0.14 * (p.kind === h.specialty) +
    0.1 * (p.concept === h.visual) +
    0.08 * (h.target === p.concept);
  return (
    (activeFans(h) * 0.13 + o.loyal * 0.035) *
    fit *
    positioning[h.position][3] *
    (p.quality / 75) *
    marketWillingness(price, p.reference) *
    (1 + h.heat / 150)
  );
}
function brandPreorderDebt(h) {
  return h ? sumBy(h.drops,d=>sumBy(d.lines,l=>(l.reserved||0)*l.price)) : 0;
}
function brandReady(drop,line) {
  return Math.min(drop.launch,(drop.day ?? drop.launch)+(line.lead ?? 0));
}
function brandCalendar(b) {
  const h=b.op.house, today=state.day, pending=h.drops.filter(d=>!d.end);
  const events=pending.flatMap(d=>d.lines.map(l=>({d,l,ready:brandReady(d,l)})));
  const upcoming=events.filter(x=>x.ready>today).sort((a,b)=>a.ready-b.ready);
  const horizons=[7,14,30,60,90].map(n=>({n,qty:sumBy(upcoming.filter(x=>x.ready<=today+n),x=>x.l.qty)}));
  return card("Производственный календарь · день "+today,
    note("Показаны оплаченные партии, их плановая готовность и даты выхода. Готовность до релиза не означает, что товар уже продаётся.")+
    '<div class="brand-kpis">'+horizons.map(x=>stat("В течение "+x.n+" дн.",x.qty.toLocaleString("ru-RU")+" шт.")).join("")+
    stat("Всего в пошиве",sumBy(upcoming,x=>x.l.qty).toLocaleString("ru-RU")+" шт.")+'</div>'+
    line("Готово, ждёт релиза",sumBy(events.filter(x=>x.ready<=today&&x.d.launch>today),x=>x.l.qty)+" шт.")+
    line("Оплачено покупателями, не отгружено",money(brandPreorderDebt(h))))+
    (pending.length?pending.slice().sort((a,b)=>a.launch-b.launch).map(d=>{
      const qty=sumBy(d.lines,l=>l.qty),ready=sumBy(d.lines,l=>brandReady(d,l)<=today?l.qty:0);
      const preorder=sumBy(d.lines,l=>l.reserved||0);
      return card(d.name,
        line("Релиз",d.launch<=today?"В продаже":"День "+d.launch+" · через "+(d.launch-today)+" дн.")+
        brandMeter("Готовые изделия",ready,qty||1)+
        d.lines.map(l=>line(h.products[l.sku].name, l.qty+" шт. · "+(brandReady(d,l)<=today?"готово":"день "+brandReady(d,l)+" (через "+(brandReady(d,l)-today)+" дн.)"))).join("")+
        line("Оплаченные предзаказы",preorder+" шт.")+
        line("Получено авансов всего",money(d.preReceived||0))+
        line("Остаток к отгрузке",sumBy(d.lines,l=>l.qty-l.sold)+" шт."));
    }).join(""):card("Нет запланированных партий",btn("Создать дроп","jump:launch","primary")));
}
function studioAction(b, id, v) {
  const o = b.op,
    h = o.house;
  if (!h) {
    if (
      id !== "create" ||
      !v.brandName ||
      !validInt(v.seedMoney, 0, state.cash) ||
      !validInt(v.position, 0, 4) ||
      !validInt(v.specialty, 0, 6) ||
      !validInt(v.visual, 0, 2) ||
      !validInt(v.target, 0, 2) ||
      b.closed
    )
      return false;
    state.cash -= v.seedMoney;
    businessChange(b, v.seedMoney, "Вклад основателя", "equity");
    b.name = v.brandName;
    o.house = {
      position: v.position,
      specialty: v.specialty,
      visual: v.visual,
      target: v.target,
      products: [],
      drops: [],
      heat: o.hype,
      awareness: 5,
      social: media.map((_, i) => ({
        followers: i ? 0 : o.audience,
        engagement: i ? 15 : 26,
        last: -10,
      })),
    };
    ui(b).tab = "overview";
    return "Марка создана. Запусти первую кампанию";
  }
  const [action, index] = id.split("-"),
    p = h.products[+index];
  if (action === "campaign") {
    const s = h.social[v.paidChannel];
    if (!s || b.closed || s.campaign?.remaining ||
        !validInt(v.paidBudget, 1000, 1000000) ||
        !validInt(v.paidDays, 1, 100) ||
        !validInt(v.paidGoal, 0, 1) ||
        b.account < v.paidBudget) return false;
    s.campaign = { budget: v.paidBudget, remaining: v.paidDays, goal: v.paidGoal, spent: 0, gained: 0 };
    return "Кампания запущена · оплата ежедневно при наличии средств";
  }
  if (action === "stopcampaign") {
    const s = h.social[+index];
    if (!s?.campaign?.remaining) return false;
    s.campaign.remaining = 0;
    return "Кампания остановлена";
  }
  if (action === "media") {
    const s = h.social[v.media],
      plan = campaigns[index];
    if (!plan || !s || s.last === state.day || !transact(b, plan[1], plan[0]))
      return false;
    const growth = Math.ceil(
      plan[2] *
        (1 + 0.15 * o.team[0] + o.skill * 0.08) *
        (s.last === state.day - 1 ? 1.25 : 1) *
        (h.target === v.media ? 1.3 : 1) *
        (0.65 + b.reputation / 100) *
        (1 + h.awareness / 150) *
        positioning[h.position][4],
    );
    s.followers += growth;
    s.last = state.day;
    s.lastGrowth = growth;
    s.lastGrowthDay = state.day;
    s.engagement = clamp(s.engagement + 3 + (+index === 5 ? 7 : 0), 5, 75);
    h.heat = Math.min(120, h.heat + (+index === 4 ? 25 : 10));
    h.awareness = Math.min(100, h.awareness + Math.ceil(growth / 30));
    o.audience += growth;
    h.pendingAds = (h.pendingAds || 0) + plan[1];
    return "Новые подписчики · " + growth;
  }
  if (action === "design") {
    const g = garments[v.kind];
    if (
      !v.pname ||
      !g ||
      !validInt(v.fabric, 0, 2) ||
      !validInt(v.concept, 0, 2) ||
      !transact(b, 1800, "Дизайн · " + v.pname)
    )
      return false;
    h.products.push({
      name: v.pname,
      kind: v.kind,
      fabric: v.fabric,
      concept: v.concept,
      development: 1800,
      sample: 0,
      quality: 0,
      reference: Math.round(g[2] * positioning[h.position][1]),
      unit: Math.round(
        g[1] * positioning[h.position][2] * (1 + 0.24 * v.fabric),
      ),
    });
    return "Эскиз добавлен. Закажи образец";
  }
  if (action === "sample" && p && p.quality < 95) {
    const cost = p.sample ? 1100 : 2300;
    if (!transact(b, cost, "Прототип · " + p.name)) return false;
    p.sample += cost;
    p.inspected = false;
    p.quality = clamp(
      p.quality
        ? p.quality + 12
        : 58 +
            11 * p.fabric +
            o.skill * 4 +
            Math.floor(noise(state.day, +index + 1) * 13),
      1,
      98,
    );
    return "Проверь посадку и качество";
  }
  if (action === "check" && p && p.sample && !p.inspected) {
    p.inspected = true;
    return "Качество " + p.quality + "/100. Чем ниже оценка, тем выше возвраты";
  }
  if (action === "plan" || action === "quote") {
    const factory =
      v.internal &&
      state.businesses.find(
        (x) =>
          x.type === "factory" &&
          x.op?.pattern &&
          !x.closed &&
          !x.op.order &&
          x.supplyDay !== state.day &&
          x.op.team.every(Boolean),
      );
    if (v.internal && !factory) return false;
    const mode = v.production ?? 0;
    if (!validInt(mode, 0, productionOptions.length - 1) || (factory && mode !== 0)) return false;
    const production = productionOptions[mode], lines = [];
    for (const [i, item] of h.products.entries())
      if (v["pick" + i]) {
        const qty = v["qty" + i],
          price = v["price" + i];
        if (
          !item.inspected ||
          !validInt(qty, 1, production[3]) ||
          !validInt(price, 1, 1e6)
        )
          return false;
        const unit = factory
          ? 550
          : Math.round(
              item.unit *
                (1 - o.deal * 0.06) *
                (o.studio ? 0.7 : 1) *
                (qty >= 100 ? 0.87 : 1) * production[4],
            );
        lines.push({
          sku: i,
          qty,
          price,
          unit,
          sold: 0,
          quality: item.quality,
          returns: 0,
          lead: brandLead(item, qty, mode),
        });
      }
    const earliest = state.day + Math.max(0, ...lines.map((x) => x.lead));
    const launch = v.launch === 0 ? earliest : v.launch;
    if (
      !lines.length ||
      !v.collection ||
      !validInt(launch, earliest, state.day + 365) ||
      !validInt(v.budget) ||
      !validInt(v.mode, 0, 6) ||
      !validInt(v.channelBrand, 0, Math.min(3, o.store + 1))
    )
      return false;
    const cost = sumBy(lines, (x) => x.qty * x.unit),
      ad = v.budget + (v.mode === 5 ? 8500 : 0);
    const units = sumBy(lines, (x) => x.qty);
    if (factory && factory.op.fabric < units) return false;
    if (action === "quote") return cost + ad;
    if (cost + ad > b.account || b.closed) return false;
    if (factory) {
      factory.op.fabric -= units;
      factory.supplyDay = state.day;
      o.internalDay = state.day;
      moveInternal(b, factory, cost, "Пошив коллекции");
    } else if (!transact(b, cost, "Пошив · " + v.collection, "stock"))
      return false;
    transact(b, ad, "Запуск · " + v.collection);
    const development = sumBy(lines, (x) => {
      const item = h.products[x.sku],
        expense = item.development + item.sample - (item.assigned || 0);
      item.assigned = item.development + item.sample;
      return expense;
    });
    h.drops.push({
      name: v.collection,
      mode: v.mode,
      launch,
      productionMode: mode,
      channel: v.channelBrand,
      marketing: ad + (h.pendingAds || 0),
      development,
      production: cost,
      lines,
      day: state.day,
      revenue: 0,
      profit: -ad - development - (h.pendingAds || 0),
      returns: 0,
      newFans: 0,
      newBuyers: 0,
      rep: 0,
      pre: 0,
      paidPreorders: v.mode===3,
      preReceived: 0,
      preRefunded: 0,
      preFulfilled: 0,
      anticipation: h.heat,
    });
    h.pendingAds = 0;
    ui(b).tab = "calendar";
    return "Пошив оплачен. Релиз в день " + launch;
  }
  const drop = h.drops[+index];
  if (action === "discount" && drop && !drop.end && !drop.discount) {
    drop.discount = true;
    return "Цены снижены на 30%";
  }
  if (action === "archive" && drop && !drop.end && drop.launch <= state.day &&
      !drop.lines.some(l=>l.reserved>0)) {
    const loss = sumBy(drop.lines, (l) => (l.qty - l.sold) * l.unit);
    o.spent += loss;
    drop.profit -= loss;
    drop.end = state.day;
    return "Остатки списаны по себестоимости";
  }
  return false;
}
function brandDay(ctx) {
  const { b, o, f, d, staff, roll, demand } = ctx,
    h = o.house;
  if (!h) return oldFashion.day(ctx);
  for (const s of h.social)
    if (d - s.last > 3) s.engagement = Math.max(6, s.engagement - 1);
  h.heat = Math.max(0, h.heat - 3);
  brandCampaignDay(b, f);
  const live = h.drops.filter((x) => !x.end && d >= x.launch);
  let capacity = Math.floor(staff(1) * 28) * (1 + o.store),
    success = 0;
  for (const drop of h.drops.filter((x) => !x.end).sort((a,b)=>
    Number(b.paidPreorders&&b.pre>0)-Number(a.paidPreorders&&a.pre>0))) {
    if (d < drop.launch) {
      drop.anticipation = clamp(
        drop.anticipation + Math.round(h.heat / 20) - 2,
        0,
        120,
      );
      if (drop.mode === 3 && drop.paidPreorders) {
        // Advance payments are liabilities, not earned revenue. Respect stock and price.
        for (const line of drop.lines) {
          const item=h.products[line.sku];
          const wanted=Math.floor(garmentDemand(b,{...item,quality:line.quality},line.price)*0.12/
            Math.max(1,h.drops.filter(x=>!x.end&&x.mode===3&&d<x.launch).length*drop.lines.length));
          const n=Math.max(0,Math.min(line.qty-line.sold-(line.reserved||0),wanted));
          line.reserved=(line.reserved||0)+n;
          const paid=n*line.price;
          drop.preReceived+=paid;
          f.principal+=paid;
        }
        drop.pre=sumBy(drop.lines,l=>l.reserved||0);
      } else if (drop.mode === 3)
        drop.pre = Math.min(
          sumBy(drop.lines, (x) => x.qty),
          drop.pre + Math.floor(activeFans(h) * 0.025),
        );
      continue;
    }
    const age = d - drop.launch;
    if (age === 0) drop.earlyLeft = activeFans(h);
    if (o.manager && age >= 10 && drop.mode !== 6) drop.discount = true;
    const access = [1, age < 2 ? 0.68 : 1, 1, 1, 0.9, 1.5, 0.8][drop.mode];
    const promo =
      1 + Math.log1p(drop.marketing / 3800) * 0.28 + drop.anticipation / 150;
    const fade = drop.mode === 6 ? 1 : 1 / (1 + 0.24 * age);
    let units = 0,
      returns = 0;
    for (const [i, line] of drop.lines.entries()) {
      const p = h.products[line.sku],
        price = Math.round(line.price * (drop.discount ? 0.7 : 1));
      const base = garmentDemand(b, { ...p, quality: line.quality }, price);
      const target = Math.max(
        0,
        Math.floor(
          (base * demand * promo * fade * access * (1 + 0.24 * drop.channel)) /
            Math.max(1, live.length * drop.lines.length) +
            (drop.mode === 3 && !drop.paidPreorders ? drop.pre : 0) +
            roll(i + 93),
        ),
      );
      const privateSale = drop.mode === 1 && age < 2;
      const paidOrders=drop.paidPreorders?Math.min(capacity,line.reserved||0):0;
      const orders = paidOrders+Math.min(
        capacity-paidOrders,
        line.qty-line.sold-(line.reserved||0),
        target,
        privateSale ? (drop.earlyLeft ?? activeFans(h)) : Infinity,
      );
      if (privateSale)
        drop.earlyLeft = (drop.earlyLeft ?? activeFans(h)) - orders;
      capacity -= orders;
      drop.pre = Math.max(0, drop.pre - (drop.paidPreorders?paidOrders:orders));
      const ret = Math.min(
          orders,
          Math.floor(
            orders * (0.03 + (100 - line.quality) * 0.003) + roll(i + 243),
          ),
        ),
        sold = orders - ret,
        paidReturns=orders?Math.min(paidOrders,Math.round(ret*paidOrders/orders)):0,
        rev = line.price*(paidOrders-paidReturns)+price*(sold-paidOrders+paidReturns),
        cost = orders * (190 + drop.channel * 95) + ret * 120;
      if(paidOrders) {
        line.reserved-=paidOrders;
        f.principal-=paidOrders*line.price;
        drop.preRefunded+=paidReturns*line.price;
        drop.preFulfilled+=paidOrders-paidReturns;
      }
      line.sold += sold;
      line.returns += ret;
      units += sold;
      returns += ret;
      drop.revenue += rev;
      drop.profit += rev - cost - line.unit * sold;
      f.inventory += sold * line.unit;
      f.revenue += rev;
      f.cost += cost;
      f.volume += sold;
    }
    drop.returns += returns;
    const buyers = Math.round(
        units * (1 - Math.min(0.6, o.loyal / Math.max(1, o.audience))),
      ),
      fans = Math.round(units * (0.3 + h.awareness / 100));
    drop.newBuyers += buyers;
    drop.newFans += fans;
    h.social[0].followers += fans;
    o.audience += fans;
    o.loyal = clamp(o.loyal + Math.floor(units * 0.4) - returns, 0, o.audience);
    const change = returns > units * 0.3 ? -2 : units ? 1 : 0;
    drop.rep += change;
    success += change;
    if (drop.lines.every((x) => x.qty === x.sold)) {
      drop.end = d;
      o.drops++;
      h.awareness = Math.min(100, h.awareness + 4);
    }
  }
  f.fixed += o.store * 2500 + o.studio * 7500;
  const sold = sumBy(h.drops, (x) => sumBy(x.lines, (y) => y.sold));
  b.level =
    1 +
    Number(sold >= 15 && o.audience >= 250) +
    Number(sold >= 70 && o.drops >= 2 && o.loyal >= 10) +
    Number(sold >= 300 && o.store >= 1 && o.drops >= 4 && b.reputation >= 55) +
    Number(sold >= 1000 && o.store >= 2 && b.reputation >= 75 && o.drops >= 8);
  f.metrics = {
    Стадия: brandSteps[b.level - 1],
    "Продано за день": f.volume,
    "Постоянные клиенты": o.loyal,
    "В продаже": live.length,
  };
  if (success < 0)
    f.incident = "Возвраты ухудшают репутацию. Доработай образец.";
}
// Brand dashboard uses actual daily observations only. Old saves start recording from today.
function brandSnapshot(b, f) {
  const h = b.op.house;
  return {day:state.day, followers:b.op.audience, fans:activeFans(h),
    awareness:h.awareness, heat:h.heat, revenue:f.revenue, profit:f.profit};
}
function brandTrend(rows, key, label, color) {
  const data = rows.map(r=>r[key]), n = data.length;
  const lo = Math.min(0,...data), hi = Math.max(1,...data);
  const y = value => 90-72*(value-lo)/(hi-lo);
  const x = i => n===1?150:12+276*i/(n-1);
  const coords = data.map((value,i)=>x(i)+","+y(value));
  const monetary = key==="revenue" || key==="profit";
  const format = value=>monetary?money(value):value.toLocaleString("ru-RU");
  return '<figure class="brand-chart" data-brand-chart="'+key+'"><figcaption><span>'+esc(label)+'</span><strong>'+
    (n?esc(format(monetary?sumBy(data,z=>z):data[n-1])):"—")+'</strong></figcaption>'+
    (n?'<svg viewBox="0 0 300 106" role="img" aria-label="'+esc(label)+'">'+
      [18,42,66,90].map(yy=>'<path d="M12 '+yy+'H288" class="brand-gridline"/>').join("")+
      '<path d="M12 '+y(0)+'H288" class="brand-gridline"/>'+
      (n>1?'<polygon points="'+x(0)+','+y(0)+' '+coords.join(" ")+' '+x(n-1)+','+y(0)+'" fill="'+color+'" opacity=".09"/>':'')+
      '<polyline points="'+coords.join(" ")+'" fill="none" stroke="'+color+'" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'+
      data.map((value,i)=>'<circle cx="'+x(i)+'" cy="'+y(value)+'" r="'+(i===n-1?3.5:1.8)+'" fill="'+color+'"><title>День '+rows[i].day+' · '+esc(format(value))+'</title></circle>').join("")+
      '</svg><div class="brand-chart-foot"><span>День '+rows[0].day+'</span><span>День '+rows[n-1].day+'</span></div>':note("История появится после завершения игрового дня."))+'</figure>';
}
function brandMeter(label,value,max=100) {
  const n=Math.max(0,Math.min(100,value/max*100));
  return '<div class="brand-meter"><div><span>'+esc(label)+'</span><strong>'+esc(value+" / "+max)+'</strong></div><div class="brand-track"><i style="width:'+n+'%"></i></div></div>';
}
function brandDashboard(b) {
  const o=b.op,h=o.house, drops=h.drops, last=drops.at(-1);
  const sold=sumBy(drops,d=>sumBy(d.lines,l=>l.sold));
  const total=sumBy(drops,d=>sumBy(d.lines,l=>l.qty));
  const live=drops.filter(d=>!d.end&&d.launch<=state.day);
  const active=h.social.filter(z=>z.campaign?.remaining).length;
  const latestNet=last?last.profit-(last.overhead||0):0;
  const rows=(h.history||[]).slice(-30);
  const best=drops.filter(d=>d.revenue>0).reduce((a,z)=>!a||z.profit-(z.overhead||0)>a.profit-(a.overhead||0)?z:a,null);
  const next=!h.products.length?["Разработай первую модель","design"]:
    !h.products.some(p=>p.inspected)?["Подготовь и проверь образец","design"]:
    !drops.length?["Спланируй первый дроп","launch"]:
    active===0?["Запусти продвижение","social"]:["Проверь текущие коллекции","archive"];
  return '<section class="brand-hero"><span class="brand-eyebrow">EMPIRE / STREETWEAR</span><h2>'+esc(b.name)+'</h2><p>'+esc(brandSteps[b.level-1])+' · '+esc(positioning[h.position][0])+'</p>'+
    '<div class="brand-kpis">'+stat("Подписчики",o.audience.toLocaleString("ru-RU"))+stat("Активная фанбаза",activeFans(h).toLocaleString("ru-RU"))+
    stat("Продано изделий",sold.toLocaleString("ru-RU"))+stat("Доля продаж",total?pct(sold/total):"—")+'</div>'+
    brandMeter("Узнаваемость",h.awareness)+brandMeter("Ажиотаж",h.heat,120)+'</section>'+
    card("Следующий шаг",note(next[0])+btn(next[0],"jump:"+next[1],"primary"))+
    '<div class="brand-chart-grid">'+brandTrend(rows,"followers","Рост подписчиков","#e4bd79")+brandTrend(rows,"fans","Активная фанбаза","#a8a9ed")+
    brandTrend(rows,"revenue","Выручка · до 30 дней","#72d6a5")+brandTrend(rows,"profit","Прибыль · до 30 дней","#e4bd79")+'</div>'+
    card("Коллекции и маркетинг",line("В продаже",live.length)+line("Активных кампаний",active)+
      line("Последний дроп",last?last.name:"—")+line("Прибыль последнего дропа",last?signed(latestNet):"—")+
      line("Лучший дроп по прибыли",best?best.name:"—")+note("Данные дропов отражают фактические продажи, а не прогноз."))+
    note("Графики строятся по закрытым дням. Для старых сохранений история начинается с первого дня после обновления.");
}
function brandDesk(b) {
  const o = b.op,
    h = o.house;
  if (!h && (o.sample || o.batch || o.qty || o.pre)) return classicDetail(b);
  return workbench(
    b,
    h
      ? [
          ["overview", "Обзор"],
          ["social", "Сообщество"],
          ["design", "Дизайн"],
          ["launch", "Релиз"],
          ["calendar", "Календарь"],
          ["archive", "Коллекции"],
          ["staff", "Студия"],
        ]
      : [["create", "Запуск"]],
    (tab) => {
      if (!h)
        return card(
          "Первая коллекция начинается с идеи",
          titleField("brandName", "Название марки") +
            choice(
              "position",
              "Позиционирование",
              positioning.map((x) => x[0] + " · цена ×" + x[1]),
            ) +
            choice("visual", "Визуальный язык", [
              "Графика",
              "Минимализм",
              "Утилитарность",
            ]) +
            choice("target", "Аудитория", [
              "Скейт-сцена",
              "Коллекционеры",
              "Городская молодёжь",
            ]) +
            choice(
              "specialty",
              "Специализация",
              garments.map((x) => x[0]),
              1,
            ) +
            field("seedMoney", "Дополнительно с личного счёта, ₽", 0) +
            doBtn("Создать марку", "create"),
        );
      if (tab === "overview") return brandDashboard(b);
      if (tab === "calendar") return brandCalendar(b);
      if (tab === "staff")
        return (
          card(
            brandSteps[b.level - 1],
            note(
              "Управляющий снижает цену остатков на 30% через 10 дней после релиза, кроме постоянной коллекции. Для роста нужны продажи и сообщество. Первое достижение — 15 продаж и 250 подписчиков. Далее 70 продаж, 2 распроданных тиража и 10 постоянных клиентов. Для национальной сети нужен поп-ап и 300 продаж, для международной — флагман и 1 000 продаж.",
            ),
          ) +
          commandGroup(b, (c) => ["shop", "studio", "terms"].includes(c.id)) +
          teamDesk(b)
        );
      if (tab === "social")
        return (
          card(
            positioning[h.position][0],
            line("Подписчики", o.audience) +
              line("Активные поклонники", activeFans(h)) +
              line("Постоянные покупатели", o.loyal) +
              line("Узнаваемость", h.awareness + " / 100") +
              note(
                "Активные поклонники читают публикации. Покупка зависит от цены, качества и совпадения стиля с аудиторией.",
              ) +
              media
                .map((name, i) =>
                  line(
                    name,
                    h.social[i].followers +
                      " · вовлечённость " +
                      h.social[i].engagement +
                      "%" + (h.social[i].lastGrowthDay != null
                        ? " · +" + h.social[i].lastGrowth + " в день " + h.social[i].lastGrowthDay : ""),
                  ),
                )
                .join(""),
          ) +
          card(
            "Контент · разовые действия",
            choice("media", "Канал", media) +
              note(
                "Регулярность поддерживает охват. Тизер увеличивает ожидание релиза, встреча повышает вовлечённость.",
              ) +
              buttons(
                campaigns
                  .map(([name, cost], i) =>
                    doBtn(name + " · " + money(cost), "media-" + i),
                  )
                  .join(""),
              ),
          ) +
          card("Платное продвижение · каждый игровой день",
            note("Выбери канал, цель, дневной бюджет и срок. Кампания работает при смене дня; если денег нет, приостанавливается. Чем больше бюджет, тем дороже каждый новый подписчик. Продажи не гарантированы.") +
            choice("paidChannel", "Канал", media) +
            choice("paidGoal", "Цель", ["Рост аудитории", "Ажиотаж к дропу"]) +
            field("paidBudget", "Бюджет в день, ₽", 10000, 1000, 1000000) +
            field("paidDays", "Срок, игровых дней", 7, 1, 100) +
            doBtn("Запустить кампанию", "campaign") +
            h.social.map((s, i) => s.campaign ?
              card(media[i] + " · " + (s.campaign.remaining ? (s.campaign.paused ? "Пауза · нет средств" : "Активна") : "Завершена"),
                line("Осталось дней", s.campaign.remaining) +
                line("Бюджет в день", money(s.campaign.budget)) +
                line("Потрачено", money(s.campaign.spent)) +
                line("Новые подписчики", s.campaign.gained) +
                line("Цена подписчика", s.campaign.gained ? money(Math.round(s.campaign.spent / s.campaign.gained)) : "—") +
                (s.campaign.remaining ? doBtn("Остановить", "stopcampaign-" + i, false, "secondary") : "")
              ) : "").join("")
          )
        );
      if (tab === "design")
        return (
          card(
            "Эскиз",
            titleField("pname", "Модель") +
              choice(
                "kind",
                "Изделие",
                garments.map((x) => x[0]),
                h.specialty,
              ) +
              choice(
                "concept",
                "Дизайн",
                ["Графика", "Минимализм", "Утилитарность"],
                h.visual,
              ) +
              choice("fabric", "Материал", [
                "Базовый",
                "Плотный +24%",
                "Премиум +48%",
              ]) +
              doBtn("Разработать · 1 800 ₽", "design"),
          ) +
          h.products
            .map((x, i) =>
              card(
                x.name,
                line(garments[x.kind][0], money(x.unit) + "/шт.") +
                  line("Прототипы", money(x.sample)) +
                  note(
                    x.inspected
                      ? "Качество " +
                          x.quality +
                          "/100 · спрос около " +
                          Math.round(garmentDemand(b, x, x.reference)) +
                          " шт. на старте"
                      : "Проверка образца обязательна.",
                  ) +
                  buttons(
                    doBtn(
                      x.sample ? "Доработать · 1 100 ₽" : "Образец · 2 300 ₽",
                      "sample-" + i,
                      x.quality >= 95,
                    ) +
                      doBtn(
                        "Проверить качество",
                        "check-" + i,
                        !x.sample || x.inspected,
                        "secondary",
                      ),
                  ),
              ),
            )
            .join("")
        );
      if (tab === "launch")
        return card(
          "Собери выпуск",
          titleField("collection", "Коллекция") +
            (state.businesses.some((x) => x.type === "factory" && x.op)
              ? '<label><input type="checkbox" id="internal"> Своя свободная фабрика · 550 ₽ за единицу из её ткани</label>'
              : "") +
            choice("production", "Производственный подрядчик", productionOptions.map(x => x[0] + " · до " + x[3] + " шт./модель")) +
            note("Большой заказ можно разместить на крупной фабрике или сети подрядчиков. Скорость оплачивается повышенной себестоимостью. Для своей фабрики выбери небольшой цех.") +
            choice("mode", "Механика", releases) +
            note(
              "Ранний доступ на два дня только для активных поклонников. Предзаказ принимает 100% оплаты до релиза; при отгрузке выручка признаётся один раз, возвраты оплачиваются автоматически. Коллаборация стоит ещё 8 500 ₽. У постоянной коллекции спрос не затухает.",
            ) +
            choice(
              "channelBrand",
              "Дистрибуция",
              ["Напрямую", "Витрина", "Поп-ап", "Розничные партнёры"].slice(
                0,
                2 + o.store,
              ),
            ) +
            h.products
              .map((x, i) =>
                x.inspected
                  ? '<label><input type="checkbox" id="pick' +
                    i +
                    '"> ' +
                    esc(x.name) +
                    "</label>" +
                    field(
                      "qty" + i,
                      "Тираж, шт.",
                      10,
                      1,
                      50000,
                    ) +
                    field("price" + i, "Цена, ₽", x.reference, 1) +
                    note(
                      "Базовый пошив " +
                        money(x.unit) +
                        " за штуку. От 100 шт. скидка 13%.",
                    )
                  : note(x.name + " · проверь образец"),
              )
              .join("") +
            field(
              "launch",
              "День релиза (0 = сразу после пошива) · сегодня " + state.day,
              0,
              0,
            ) +
            field("budget", "Продвижение, ₽", 1200) +
            doBtn(
              "Проверить смету и дату",
              "plan",
              !h.products.some((x) => x.inspected),
            ),
        );
      return (
        note(
          "Прямой результат учитывает разработку, продвижение, логистику, возвраты и себестоимость. Затраты команды, износ и налог делятся между выпусками в работе. Простой отражается в отчёте фирмы.",
        ) +
        [...h.drops]
          .reverse()
          .map((x, j) => {
            const i = h.drops.length - 1 - j,
              sold = sumBy(x.lines, (y) => y.sold),
              total = sumBy(x.lines, (y) => y.qty);
            return card(
              x.name + " · " + releases[x.mode],
              note(
                "День " +
                  x.launch +
                  (x.end
                    ? sold === total
                      ? " · Распродано"
                      : " · Архив"
                    : x.launch > state.day
                      ? " · Пошив"
                      : " · В продаже"),
              ) +
                x.lines
                  .map((y) =>
                    line(
                      h.products[y.sku].name,
                      y.sold + " / " + y.qty + " · " + money(y.price),
                    ),
                  )
                  .join("") +
                brandMeter("Продано из тиража",sold,total || 1) +
                line("Остаток / доля продаж",total-sold+" / "+pct(sold/total)) +
                line("Возвраты / предзаказы", x.returns + " / " + x.pre) +
                (x.paidPreorders?line("Получено предоплат",money(x.preReceived))+line("Возвращено покупателям",money(x.preRefunded))+line("Отгружено предзаказов",x.preFulfilled):"") +
                line("Производство", productionOptions[x.productionMode ?? 0]?.[0] || productionOptions[0][0]) +
                line("Срок производства", Math.max(...x.lines.map(y => y.lead ?? 0)) + " дн.") +
                line("Пошив", money(x.production)) +
                line("Продвижение", money(x.marketing)) +
                line("Выручка", money(x.revenue)) +
                line("Прямой результат", signed(x.profit)) +
                line("Общие расходы и налог", money(x.overhead || 0)) +
                line(
                  "Чистая прибыль выпуска",
                  signed(x.profit - (x.overhead || 0)),
                ) +
                line(
                  "Новые покупатели / подписчики",
                  x.newBuyers + " / +" + x.newFans,
                ) +
                line("Вклад в репутацию", x.rep) +
                (x.end
                  ? ""
                  : buttons(
                      doBtn("Скидка 30%", "discount-" + i, x.discount) +
                        doBtn(
                          "Списать остатки",
                          "archive-" + i,
                          x.launch > state.day || x.lines.some(l=>l.reserved>0),
                          "danger",
                        ),
                    )),
            );
          })
          .join("")
      );
    },
  );
}
Object.assign(industries.fashion, {
  hint: "Выбери стиль, познакомь аудиторию с маркой и проверь спрос небольшой партией. Подписчики не гарантируют продаж.",
  day: brandDay,
  desk: brandDesk,
  command(b, id, v) {
    const before = b.op.spent;
    const message = studioAction(b, id, v);
    if (message && b.op.house)
      b.op.house.assigned = (b.op.house.assigned || 0) + b.op.spent - before;
    return message;
  },
  finalize(b, f) {
    const h = b.op.house;
    if (!h || b.closed) return;
    const row = brandSnapshot(b,f);
    const history = h.history ??= [];
    if (history.at(-1)?.day === row.day) history[history.length-1] = row;
    else history.push(row);
    if (history.length > 100) history.splice(0,history.length-100);
    const active = h.drops.filter((x) => !x.end || x.end === state.day);
    const shared =
      f.fixed + f.depreciation + f.tax + f.expenses - (h.assigned || 0);
    h.assigned = 0;
    active.forEach((x, i) => {
      x.overhead =
        (x.overhead || 0) +
        Math.round((shared * (i + 1)) / active.length) -
        Math.round((shared * i) / active.length);
    });
  },
  reserve: o=>brandPreorderDebt(o.house),
  lock: o=>brandPreorderDebt(o.house)>0?"Сначала отгрузи оплаченные предзаказы":oldFashion.lock(o),
  assets: (o) =>
    o.house
      ? sumBy(o.house.drops, (x) =>
          x.end ? 0 : sumBy(x.lines, (l) => (l.qty - l.sold) * l.unit),
        )-brandPreorderDebt(o.house)
      : o.value,
});
