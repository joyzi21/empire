"use strict";
const AGENCY_ROLES = [
  ["sales", "Менеджер по продажам", 90000],
  ["design", "Дизайнер", 110000],
  ["copy", "Копирайтер", 80000],
  ["marketing", "Маркетолог", 130000],
  ["target", "Таргетолог", 120000],
  ["analysis", "Аналитик", 150000],
  ["pm", "Руководитель проектов", 180000],
  ["creative", "Креативный директор", 250000],
  ["tender", "Тендерный менеджер", 180000],
];
const AGENCY_TYPES = [
  [
    "campaign",
    "Рекламная кампания",
    50000,
    500000,
    10,
    { design: 1, marketing: 1 },
  ],
  [
    "retainer",
    "Ежемесячное обслуживание",
    80000,
    800000,
    30,
    { marketing: 1, target: 1 },
  ],
  [
    "brand",
    "Разработка бренда",
    150000,
    3000000,
    25,
    { design: 1, copy: 1, creative: 1 },
  ],
  [
    "media",
    "Управление рекламой",
    100000,
    15000000,
    20,
    { target: 1, analysis: 1 },
  ],
];
function agency(b) {
  const a = (b.agency ??= {
    team: { design: 1, marketing: 1 },
    contracts: [],
    taken: [],
    rate: 100,
    commission: 10,
    completed: 0,
    failed: 0,
    tier: 0,
  });
  a.branches ??= {};
  a.expansionSpent ??= 0;
  a.tenders ??= [];
  a.finished ??= [];
  a.turnover ??= financeHistory(b).reduce((n, r) => n + r.revenue, 0);
  a.wins ??= a.tenders.filter((t) => t.won).length;
  a.losses ??= a.tenders.filter((t) => !t.won).length;
  a.auto ??= {
    enabled: false,
    strategy: "balanced",
    minMargin: 15,
    hire: false,
    lastDay: 0,
    attempts: 0,
    wins: 0,
  };
  return a;
}
function agencyLoad(b) {
  const out = {};
  for (const c of agency(b).contracts)
    for (const [k, n] of Object.entries(c.need)) out[k] = (out[k] || 0) + n;
  return out;
}
const AGENCY_TIERS = [
  ["Начинающее", 0, 0, 0, 0, 500000],
  ["Городское", 45, 5, 1000000, 300000, 5000000],
  ["Региональное", 60, 15, 10000000, 2000000, 30000000],
  ["Федеральное", 75, 35, 80000000, 15000000, 200000000],
  ["Международное", 90, 70, 500000000, 100000000, 1000000000],
];
function agencyEligibleTier(b) {
  const a = agency(b);
  let tier = 0;
  for (let i = 1; i < AGENCY_TIERS.length; i++) {
    const [, rep, done, turnover, reserve] = AGENCY_TIERS[i];
    if (
      b.reputation >= rep &&
      a.completed >= done &&
      a.turnover >= turnover &&
      b.account >= reserve
    )
      tier = i;
    else break;
  }
  return tier;
}
function agencyTier(b) {
  const a = agency(b);
  if (!Number.isInteger(a.tier)) a.tier = agencyEligibleTier(b);
  a.tier = clamp(a.tier, 0, 4);
  return a.tier;
}
function agencyPromote(b) {
  const a = agency(b),
    current = agencyTier(b);
  if (current >= AGENCY_TIERS.length - 1 || agencyEligibleTier(b) <= current)
    return false;
  a.tier = current + 1;
  return true;
}
function agencyGrowth(b) {
  const t = agencyTier(b),
    a = agency(b);
  if (t === 4)
    return '<div class="notice"><strong>Максимальный уровень достигнут</strong><p>Международное агентство · доступ к зарубежным рынкам. Российские контракты до 200 млн ₽.</p></div>';
  const [name, rep, done, turnover, reserve, cap] = AGENCY_TIERS[t + 1];
  return (
    '<div class="notice"><strong>Следующий уровень: ' +
    esc(name) +
    "</strong><p>" +
    (t === 3 ? "Доступ к зарубежным рынкам" : "Контракты до " + money(cap)) +
    "</p>" +
    [
      ["Репутация", b.reputation, rep, false],
      ["Проекты", a.completed, done, false],
      ["Выручка", a.turnover, turnover, true],
      ["Резерв на счёте", b.account, reserve, true],
    ]
      .map(
        ([n, x, y, cash]) =>
          '<div class="ag-chance"><span>' +
          n +
          "</span><strong>" +
          (cash ? money(x) + " / " + money(y) : x + " / " + y) +
          '</strong></div><div class="ag-meter"><i style="width:' +
          clamp((x / y) * 100, 0, 100) +
          '%"></i></div>',
      )
      .join("") +
    btn(
      "Повысить уровень",
      "agpromote",
      "primary",
      agencyEligibleTier(b) <= t,
    ) +
    "</div>"
  );
}
// 0.24: expansion is an investment, not a global fee multiplier. All amounts are fictional game parameters.
const AGENCY_MARKETS = [
  {
    id: "by",
    slot: 3,
    name: "Беларусь",
    currency: "BYN",
    entry: 10000000,
    setup: 25,
    staff: 3,
    daily: 12000,
    manager: 220000,
    tax: 0.09,
    caps: [10000000, 35000000, 200000000],
  },
  {
    id: "ae",
    slot: 1,
    name: "ОАЭ",
    currency: "AED",
    entry: 30000000,
    setup: 45,
    staff: 5,
    daily: 35000,
    manager: 360000,
    tax: 0.1,
    caps: [25000000, 90000000, 500000000],
  },
  {
    id: "cn",
    slot: 4,
    name: "Китай",
    currency: "CNY",
    entry: 50000000,
    setup: 60,
    staff: 7,
    daily: 60000,
    manager: 480000,
    tax: 0.14,
    caps: [35000000, 140000000, 1000000000],
  },
  // Retired markets remain available only to existing branches, without altering saved balances or contracts.
  {
    id: "kz",
    slot: 0,
    retired: true,
    name: "Казахстан",
    currency: "KZT",
    entry: 12000000,
    setup: 30,
    staff: 3,
    daily: 15000,
    manager: 240000,
    tax: 0.09,
    caps: [12000000, 40000000, 250000000],
  },
  {
    id: "de",
    slot: 2,
    retired: true,
    name: "Германия",
    currency: "EUR",
    entry: 50000000,
    setup: 60,
    staff: 7,
    daily: 60000,
    manager: 480000,
    tax: 0.14,
    caps: [35000000, 140000000, 1000000000],
  },
];
function agencyMarket(id) {
  return AGENCY_MARKETS.find((m) => m.id === id);
}
function agencyBranch(b, id) {
  return agency(b).branches[id];
}
function agencyBranchBusy(b, id) {
  return agency(b).contracts.filter((c) => c.market === id).length;
}
function agencyBranchDaily(m, x) {
  return m.daily * x.level + (x.manager ? Math.ceil(m.manager / 30) : 0);
}
function agencyBranchOverhead(b) {
  return AGENCY_MARKETS.reduce((n, m) => {
    const x = agencyBranch(b, m.id);
    return n + (x ? agencyBranchDaily(m, x) : 0);
  }, 0);
}
function agencyBranchStaff(b) {
  return AGENCY_MARKETS.reduce((n, m) => {
    const x = agencyBranch(b, m.id);
    return n + (x ? m.staff * x.level + Number(!!x.manager) : 0);
  }, 0);
}
function agencyBranchUpgradeCost(m, x) {
  return Math.round(m.entry * (x.level === 1 ? 1.5 : 2.5));
}
function agencyBranchCanUpgrade(b, m, x) {
  return (
    x.level < 3 &&
    state.day >= x.ready &&
    x.completed >= (x.level === 1 ? 5 : 12) &&
    x.rep >= (x.level === 1 ? 40 : 75) &&
    b.account >=
      agencyBranchUpgradeCost(m, x) +
        agencyBranchDaily(m, { ...x, level: x.level + 1 }) * 60
  );
}
function agencyBranchOpen(b, id) {
  const a = agency(b),
    m = agencyMarket(id);
  if (
    !m ||
    m.retired ||
    b.closed ||
    agencyTier(b) !== 4 ||
    a.branches[id] ||
    b.account < m.entry + m.daily * 60
  )
    return false;
  a.branches[id] = {
    level: 1,
    ready: state.day + m.setup,
    rep: 15,
    completed: 0,
    failed: 0,
    manager: false,
    revenue: 0,
  };
  businessChange(b, -m.entry, "Открытие филиала: " + m.name);
  a.expansionSpent += m.entry;
  return true;
}
function agencyBranchUpgrade(b, id) {
  const a = agency(b),
    m = agencyMarket(id),
    x = agencyBranch(b, id);
  if (!m || !x || b.closed || !agencyBranchCanUpgrade(b, m, x)) return false;
  const cost = agencyBranchUpgradeCost(m, x);
  businessChange(b, -cost, "Расширение филиала: " + m.name);
  a.expansionSpent += cost;
  x.level++;
  x.ready = state.day + 30;
  return true;
}
function agencyBranchAllowed(b, c, source = "manual") {
  if (!c.market) return true;
  const m = agencyMarket(c.market),
    x = agencyBranch(b, c.market);
  return !!(
    m &&
    x &&
    agencyTier(b) === 4 &&
    state.day >= x.ready &&
    agencyBranchBusy(b, c.market) < x.level &&
    (source !== "auto" || x.manager)
  );
}
function agencyBranchResult(b, c, success) {
  if (!c.market) return;
  const x = agencyBranch(b, c.market);
  if (!x) return;
  if (success) {
    x.completed++;
    x.rep = clamp(x.rep + 6, 0, 100);
    x.revenue += c.fee;
  } else {
    x.failed++;
    x.rep = clamp(x.rep - 8, 0, 100);
  }
}
function agencyForeignOffers(b, week) {
  if (agencyTier(b) !== 4) return [];
  const a = agency(b),
    out = [];
  for (const m of AGENCY_MARKETS) {
    const j = m.slot,
      x = a.branches[m.id];
    if (!x || state.day < x.ready || agencyBranchBusy(b, m.id) >= x.level)
      continue;
    const count = x.level <= 2 ? 1 : week % 2 === 0 ? 2 : 1;
    for (let n = 0; n < count; n++) {
      const i = 100 + j * 10 + n,
        t = AGENCY_TYPES[(week + j + n) % 4],
        level = x.level === 1 ? 2 : x.level === 2 ? 3 : 4,
        cap = m.caps[x.level - 1],
        fx = 0.9 + 0.2 * noise(week, b.id + i + 900),
        base = Math.round(cap * (0.35 + 0.4 * noise(week, b.id + i + 20)) * fx),
        budget = t[0] === "media" ? base * 2 : 0,
        fee = Math.min(
          cap,
          Math.round(
            budget ? (budget * a.commission) / 100 : (base * a.rate) / 100,
          ),
        ),
        scale = Math.max(1, Math.ceil((base / 500000) ** 0.59)),
        need = Object.fromEntries(
          Object.entries(t[5]).map(([k, v]) => [k, Math.ceil(v * scale)]),
        );
      need.pm = Math.ceil(scale / 4);
      const days = t[4] + [0, 0, 25, 48, 85][level],
        chance = clamp(
          0.27 +
            x.rep / 350 +
            (b.reputation - 35) / 500 -
            (budget ? (a.commission - 10) / 55 : (a.rate - 100) / 150) -
            x.level * 0.035,
          0.03,
          0.55,
        ),
        directCost = Math.round(
          (budget ? base * 0.2 : base) *
            ([0, 0, 0.5, 0.62, 0.69][level] +
              (noise(week, b.id + i + 322) - 0.5) * 0.12),
        );
      out.push({
        id: week + "-" + i,
        name: t[1],
        client:
          m.name +
          " · " +
          ["Локальный бренд", "Торговая сеть", "Международная компания"][
            (week + n) % 3
          ],
        kind: t[0],
        fee,
        budget,
        need,
        days,
        rep: 0,
        chance,
        base,
        level,
        directCost,
        market: m.id,
        taxRate: m.tax,
        currency: m.currency,
        fx,
      });
    }
  }
  return out;
}
function agencyBranchPanel(b) {
  const a = agency(b);
  if (agencyTier(b) < 4)
    return '<div class="notice">Зарубежные рынки откроются на международном уровне.</div>';
  return (
    '<div class="notice">Международный статус даёт право на открытие филиалов, а не мгновенный рост выручки. Местная команда входит в расходы офиса; основная команда выполняет проекты. Все расчёты в ₽; курс влияет на размер новых контрактов.</div><div class="grid two">' +
    AGENCY_MARKETS.filter((m) => !m.retired || a.branches[m.id])
      .map((m) => {
        const x = a.branches[m.id];
        if (!x)
          return `<div class="tile"><div class="eyebrow">${m.currency} · новый рынок</div><h3>${m.name}</h3><div class="cost">${money(m.entry)}</div><p>Запуск ${m.setup} дн. · ${m.staff} местных сотрудников · ${money(m.daily)}/день</p><p>Начальные контракты до ${money(m.caps[0])} · игровой налог ${Math.round(m.tax * 100)}%</p><p>Требуемый баланс: ${money(m.entry + m.daily * 60)}</p>${btn("Открыть филиал", "agbranchopen:" + m.id, "primary", b.closed || b.account < m.entry + m.daily * 60)}</div>`;
        return `<div class="tile"><div class="eyebrow">${m.currency} · офис ${x.level}/3${m.retired ? " · архивный рынок" : ""}</div><h3>${m.name}</h3><p>${state.day < x.ready ? "Подготовка: " + (x.ready - state.day) + " дн." : "Офис работает"} · репутация ${x.rep}/100</p><div class="ag-meter"><i style="width:${x.rep}%"></i></div><p>Проекты ${x.completed} · сорвано ${x.failed} · выручка ${money(x.revenue)}</p><p>Местный штат ${m.staff * x.level + Number(!!x.manager)} · расходы ${money(agencyBranchDaily(m, x))}/день</p><p>Локальные проекты ${agencyBranchBusy(b, m.id)}/${x.level} · контракты до ${money(m.caps[x.level - 1])}</p>${btn(x.manager ? "Уволить управляющего" : "Нанять управляющего · " + money(m.manager) + "/мес.", "agbranchmanager:" + m.id, "secondary", !x.manager && b.account < agencyBranchDaily(m, x) * 30 + m.manager)}<p class="muted">${x.manager ? "Управляющий готовит 1 местную заявку в неделю при включённой автоматизации." : "Без управляющего доступны только ручные тендеры."}</p>${x.level < 3 ? `<p>Расширение: ${money(agencyBranchUpgradeCost(m, x))} · репутация ${x.rep}/${x.level === 1 ? 40 : 75} · проекты ${x.completed}/${x.level === 1 ? 5 : 12}</p>${btn("Расширить офис", "agbranchupgrade:" + m.id, "primary", !agencyBranchCanUpgrade(b, m, x) || b.closed)}` : "<p>Максимальный размер офиса.</p>"}${btn("Закрыть филиал", "agbranchclose:" + m.id, "danger", agencyBranchBusy(b, m.id) > 0)}</div>`;
      })
      .join("") +
    "</div>"
  );
}
function agencyProjectCost(c) {
  return c.directCost ?? Math.round(c.fee * 0.08);
}
function agencyRelease(b, c) {
  const a = agency(b);
  for (const [k, n] of Object.entries(c.tempNeed || {}))
    a.team[k] = Math.max(0, (a.team[k] || 0) - n);
}
function agencyActualCost(c) {
  return c.actualCost ?? agencyProjectCost(c);
}
function agencyBidUnits(c) {
  return c.level >= 3 ? 3 : c.level >= 1 ? 2 : 1;
}
function agencyWeeklyLimit(b) {
  return Math.min(20, 5 * (agency(b).team.tender || 0));
}
function agencyWeeklyUsed(b) {
  const a = agency(b);
  return a.auto.week === Math.floor((state.day - 1) / 7)
    ? a.auto.units || 0
    : 0;
}
function agencyHireDelay(missing) {
  const n = Object.values(missing).reduce((s, v) => s + v, 0);
  return n ? Math.min(14, 3 + Math.ceil(Math.log2(n + 1))) : 0;
}
function agencyOfferCount(b, budget = b.ads || 0) {
  return Math.min(
    16,
    5 +
      Math.floor(Math.log1p(agency(b).team.sales || 0) * 3) +
      Math.floor(Math.log1p(Math.max(0, budget) / 1000)),
  );
}
function agencyAdPreview(b, budget = b.ads || 0) {
  budget = Math.round(clamp(Number(budget) || 0, 0, 1000000));
  const base = agencyOfferCount(b, 0),
    withAds = agencyOfferCount(b, budget),
    extra = withAds - base,
    week = budget * 7;
  return `<div class="grid three">${stat("Без рекламы / нед.", base)}${stat("С рекламой / нед.", withAds)}${stat("Доп. предложений", "+" + extra)}</div><p>Бюджет за 7 дней: ${money(week)} · цена дополнительного предложения: ${extra ? money(Math.round(week / extra)) : "—"}</p><small class="muted">Потенциальные российские тендеры до фильтрации по репутации, уже поданным заявкам и ресурсам. Не гарантирует победу или прибыль. Реклама списывается ежедневно при наличии средств; лимит — 16 предложений в неделю.</small>${budget && !extra ? '<p class="muted">При таком бюджете новых предложений нет.</p>' : ""}`;
}
function agencyOffers(b) {
  const a = agency(b),
    week = Math.floor((state.day - 1) / 7),
    rep = b.reputation ?? 35,
    tier = Math.min(3, agencyTier(b)),
    count = agencyOfferCount(b);
  return Array.from({ length: count }, (_, i) => {
    const t = AGENCY_TYPES[i % 4],
      level =
        i < 4
          ? 0
          : Math.max(
              0,
              tier -
                (tier <= 2 || (i === 4 && week % (tier === 4 ? 4 : 2) === 0)
                  ? 0
                  : 1),
            ),
      cap = AGENCY_TIERS[level][5],
      base = Math.round(cap * (0.46 + 0.48 * noise(week, b.id + i + 20) ** 2)),
      budget = t[0] === "media" ? base * 2 : 0,
      fee = Math.min(
        cap,
        Math.round(
          budget ? (budget * a.commission) / 100 : (base * a.rate) / 100,
        ),
      ),
      scale = Math.max(1, Math.ceil((base / 500000) ** 0.59)),
      need = Object.fromEntries(
        Object.entries(t[5]).map(([k, v]) => [k, Math.ceil(v * scale)]),
      );
    if (level > 0) need.pm = Math.ceil(scale / 4);
    const days = t[4] + [0, 7, 18, 35, 65][level],
      chance = clamp(
        0.46 +
          clamp(
            sumBy(a.finished, (x) =>
              x.client ===
              ["VENDO", "VELORA", "NEXMART", "Городской бизнес"][i % 4]
                ? x.earned
                  ? 0.01
                  : -0.02
                : 0,
            ),
            -0.1,
            0.1,
          ) +
          (rep - 35) / 220 -
          (budget ? (a.commission - 10) / 55 : (a.rate - 100) / 150) -
          level * 0.055,
        0.03,
        0.65,
      ),
      directCost = Math.round(
        (budget ? base * 0.2 : base) *
          ([0.24, 0.37, 0.48, 0.6, 0.66][level] +
            (noise(week, b.id + i + 322) - 0.5) * 0.12),
      );
    return {
      id: week + "-" + i,
      name: t[1],
      client: ["VENDO", "VELORA", "NEXMART", "Городской бизнес"][i % 4],
      kind: t[0],
      fee,
      budget,
      need,
      days,
      rep: AGENCY_TIERS[level][1],
      chance,
      base,
      level,
      directCost,
    };
  })
    .concat(agencyForeignOffers(b, week))
    .filter(
      (c) => !a.taken.includes(c.id) && !a.contracts.some((x) => x.id === c.id),
    );
}
function agencyMissing(b, c) {
  const a = agency(b),
    load = agencyLoad(b);
  return Object.fromEntries(
    Object.entries(c.need)
      .map(([k, n]) => [k, Math.max(0, n - (a.team[k] || 0) + (load[k] || 0))])
      .filter(([k, n]) => n > 0),
  );
}
function agencyHireCost(missing) {
  return AGENCY_ROLES.reduce(
    (n, [k, , pay]) => n + (missing[k] || 0) * Math.ceil(pay * 0.1),
    0,
  );
}
function agencyCan(b, c) {
  return (
    agencyBranchAllowed(b, c) &&
    !b.closed &&
    b.reputation >= c.rep &&
    !Object.keys(agencyMissing(b, c)).length &&
    b.account >= agencyProjectCost(c)
  );
}
function agencyResult(b, c, won, source = "manual") {
  const a = agency(b);
  const reason = won
    ? "Заказчик выбрал ваше предложение"
    : c.budget && a.commission > 15
      ? "Высокая комиссия снизила шансы"
      : !c.budget && a.rate > 110
        ? "Цена выше средней снизила шансы"
        : "Конкурент предложил более привлекательные условия";
  a.tenders.unshift({
    id: c.id,
    day: state.day,
    client: c.client,
    name: c.name,
    fee: c.fee,
    advance: won ? Math.round(c.fee * 0.3) : 0,
    days: c.days,
    chance: c.chance,
    won,
    reason,
    source,
  });
  if (won) a.wins++;
  else a.losses++;
  a.tenders = a.tenders.slice(0, 200);
  return reason;
}
function agencyBid(b, c, source = "manual", missing = {}) {
  const a = agency(b);
  if (
    !agencyBranchAllowed(b, c, source) ||
    b.closed ||
    b.reputation < c.rep ||
    a.taken.includes(c.id) ||
    a.contracts.some((x) => x.id === c.id)
  )
    return null;
  const needed = agencyMissing(b, c),
    cost = agencyHireCost(needed);
  if (
    Object.entries(needed).some(
      ([k, n]) => (missing[k] || 0) !== n || (a.team[k] || 0) + n > 1000,
    ) ||
    b.account < cost
  )
    return null;
  a.taken = a.taken.filter((id) =>
    id.startsWith(Math.floor((state.day - 1) / 7) + "-"),
  );
  a.taken.push(c.id);
  const i = Number(c.id.split("-")[1]),
    won = noise(Math.floor((state.day - 1) / 7), b.id + i + 99) < c.chance,
    reason = agencyResult(b, c, won, source);
  if (!won) return { won, reason, hireCost: 0, advance: 0 };
  if (cost) {
    for (const [k, n] of Object.entries(needed))
      a.team[k] = (a.team[k] || 0) + n;
    businessChange(b, -cost, "Автонайм под выигранный тендер");
  }
  const advance = Math.round(c.fee * 0.3),
    hireDays = source === "auto" ? agencyHireDelay(needed) : 0,
    risk = noise(state.day, b.id + i + 741),
    extra =
      c.level >= 2 && risk < 0.15 ? Math.round(agencyProjectCost(c) * 0.25) : 0,
    late = c.level >= 2 && risk > 0.86 ? 7 + c.level * 2 : 0,
    cancelled = c.level >= 3 && risk < 0.035;
  a.contracts.push({
    ...c,
    days: c.days + hireDays + late,
    left: c.days + hireDays + late,
    hireDays,
    late,
    tempNeed: source === "auto" ? { ...needed } : {},
    actualCost: agencyProjectCost(c) + extra,
    cancelled,
    advance,
    renew: false,
    source,
  });
  businessChange(b, advance, "Предоплата клиента");
  return { won, reason, hireCost: cost, advance };
}
function agencyAutoEstimate(b, c) {
  const a = agency(b),
    missing = agencyMissing(b, c),
    hireCost = agencyHireCost(missing),
    salary = AGENCY_ROLES.reduce(
      (n, [k, , pay]) => n + (c.need[k] || 0) * pay,
      0,
    ),
    staff = Object.values(c.need).reduce((n, v) => n + v, 0),
    duration = c.days + agencyHireDelay(missing),
    profit = Math.round(
      c.fee * (1 - (c.taxRate ?? 0.06)) -
        agencyProjectCost(c) * 1.05 -
        (salary * duration) / 30 -
        staff * 500 * duration -
        hireCost -
        (c.market
          ? (agencyBranchDaily(
              agencyMarket(c.market),
              agencyBranch(b, c.market),
            ) *
              duration) /
            agencyBranch(b, c.market).level
          : 0),
    ),
    margin = (profit / Math.max(1, c.fee)) * 100,
    fullDaily =
      Math.ceil(
        AGENCY_ROLES.reduce(
          (n, [k, , pay]) => n + ((a.team[k] || 0) + (missing[k] || 0)) * pay,
          0,
        ) / 30,
      ) +
      500 +
      (Object.values(a.team).reduce((n, v) => n + v, 0) +
        Object.values(missing).reduce((n, v) => n + v, 0)) *
        500 +
      (b.ads || 0) +
      agencyBranchOverhead(b),
    days = Math.max(duration, ...a.contracts.map((x) => x.left), 1),
    reserve =
      fullDaily * days +
      hireCost +
      agencyProjectCost(c) * 1.1 +
      a.contracts.reduce((n, x) => n + agencyActualCost(x), 0);
  return { missing, hireCost, profit, margin, reserve };
}
function agencyAutoTick(b) {
  const a = agency(b),
    cfg = a.auto,
    result = { hireCost: 0, advance: 0 };
  if (!cfg.enabled || b.closed || cfg.lastDay === state.day) return result;
  cfg.lastDay = state.day;
  const week = Math.floor((state.day - 1) / 7);
  if (cfg.week !== week) {
    cfg.week = week;
    cfg.units = 0;
  }
  const candidates = () =>
    agencyOffers(b)
      .map((c) => ({ c, ...agencyAutoEstimate(b, c) }))
      .filter(
        (e) =>
          agencyBranchAllowed(b, e.c, "auto") &&
          b.reputation >= e.c.rep &&
          e.profit > 0 &&
          e.margin >= cfg.minMargin &&
          (cfg.hire || !Object.keys(e.missing).length) &&
          !Object.entries(e.missing).some(
            ([k, n]) => (a.team[k] || 0) + n > 1000,
          ) &&
          (!a.accountLead ||
            (e.hireCost + result.hireCost <= a.accountLead.budget &&
              e.reserve + a.accountLead.reserve <= distributable(b))) &&
          b.account >= e.reserve,
      );
  const score = (e) =>
    cfg.strategy === "turnover"
      ? e.c.fee * e.c.chance
      : cfg.strategy === "profit"
        ? e.profit * e.c.chance
        : (e.profit * e.c.chance) / Math.sqrt(e.c.days);
  const bid = (e) => {
    const r = agencyBid(b, e.c, "auto", e.missing);
    if (!r) return false;
    cfg.attempts++;
    if (r.won) cfg.wins++;
    result.hireCost += r.hireCost;
    result.advance += r.advance;
    return true;
  };
  // Each paid local manager prepares one bid/week independently; shared central team and cash are still checked.
  for (const m of AGENCY_MARKETS) {
    const x = agencyBranch(b, m.id);
    if (!x || !x.manager || x.lastBidWeek === week) continue;
    const e = candidates()
      .filter((e) => e.c.market === m.id)
      .sort((x, y) => score(y) - score(x))[0];
    if (e && bid(e)) x.lastBidWeek = week;
  }
  const limit = Math.min(2, a.team.tender || 0);
  for (let i = 0; i < limit; i++) {
    const e = candidates()
      .filter(
        (e) =>
          !e.c.market &&
          agencyWeeklyUsed(b) + agencyBidUnits(e.c) <= agencyWeeklyLimit(b),
      )
      .sort((x, y) => score(y) - score(x))[0];
    if (!e || !bid(e)) break;
    cfg.units += agencyBidUnits(e.c);
  }
  return result;
}
function agencyWinModal(c) {
  const dialog = $("#modal");
  $("#modalBody").innerHTML =
    `<div class="tender-win"><div class="tender-medal" aria-hidden="true">✓</div><div class="eyebrow">КОНТРАКТ ВЫИГРАН</div><h2 id="modalTitle">${esc(c.client)}</h2><p id="modalDescription">${esc(c.name)} · ${c.days} игровых дней</p><div class="tender-amount">${money(c.fee)}</div><p>Предоплата: ${money(Math.round(c.fee * 0.3))}</p><button class="primary" id="tenderClose" autofocus>Отлично!</button></div>`;
  $("#tenderClose").onclick = () => dialog.close();
  dialog.showModal();
}
function agencyForecast(b) {
  const a = agency(b),
    staff = AGENCY_ROLES.reduce((n, [k]) => n + (a.team[k] || 0), 0),
    wages = Math.ceil(
      AGENCY_ROLES.reduce((n, [k, , pay]) => n + (a.team[k] || 0) * pay, 0) /
        30,
    ),
    branchCosts = agencyBranchOverhead(b),
    rent = 500 + staff * 500,
    fixed = wages + rent + branchCosts + (a.accountLead ? 3500 : 0),
    { ads, adDeferred } = adPlan(b, fixed),
    due = a.contracts.filter((c) => c.left <= 1 && !b.closed),
    revenue = due.reduce((n, c) => n + (c.cancelled ? 0 : c.fee), 0),
    cost = due.reduce(
      (n, c) =>
        n + agencyActualCost(c) + (c.cancelled ? Math.round(c.fee * 0.05) : 0),
      0,
    ),
    tax = Math.round(
      due.reduce(
        (n, c) => n + (c.cancelled ? 0 : c.fee) * (c.taxRate ?? 0.06),
        0,
      ),
    ),
    cashDelta =
      due.reduce((n, c) => n + (c.cancelled ? 0 : c.fee) - c.advance, 0) -
      cost -
      tax -
      fixed -
      ads;
  return {
    revenue,
    cost,
    tax,
    wages: wages + (a.accountLead ? 3500 : 0),
    rent,
    branchCosts,
    fixed,
    ads,
    adDeferred,
    profit: revenue - cost - tax - fixed - ads,
    cashDelta,
  };
}
function agencyTick(b) {
  const a = agency(b),
    f = agencyForecast(b);
  if (b.account + f.cashDelta < 0 || b.closed) {
    for (const c of a.contracts) c.delay = (c.delay || 0) + 1;
    const failed = a.contracts.filter((c) => c.delay > 3);
    const refunds = failed.reduce((n, c) => n + c.advance, 0);
    a.contracts = a.contracts.filter((c) => c.delay <= 3);
    a.failed += failed.length;
    for (const c of failed) {
      agencyRelease(b, c);
      agencyBranchResult(b, c, false);
    }
    for (const c of failed)
      a.finished.unshift({ ...c, day: state.day, status: "Сорван", earned: 0 });
    a.finished = a.finished.slice(0, 200);
    b.reputation = clamp(b.reputation - failed.length * 5, 10, 100);
    return {
      ...f,
      revenue: 0,
      cost: 0,
      tax: 0,
      ads: 0,
      profit: -f.fixed,
      cashDelta: -f.fixed - refunds,
      blocked: true,
    };
  }
  for (const c of a.contracts) {
    c.left--;
    if (c.hireDays > 0) c.hireDays--;
  }
  const done = a.contracts.filter((c) => c.left <= 0);
  a.contracts = a.contracts.filter((c) => c.left > 0);
  const cancelled = done.filter((c) => c.cancelled).length;
  f.delivered = done.length - cancelled;
  a.completed += f.delivered;
  a.failed += cancelled;
  a.turnover += f.revenue;
  for (const c of done)
    a.finished.unshift({
      ...c,
      day: state.day,
      status: c.cancelled ? "Сорван" : "Завершён",
      earned: c.cancelled ? 0 : c.fee,
    });
  a.finished = a.finished.slice(0, 200);
  b.reputation = clamp(
    b.reputation + (done.length - cancelled) * 2 - cancelled * 5,
    10,
    100,
  );
  b.age++;
  for (const c of done) {
    agencyRelease(b, c);
    agencyBranchResult(b, c, !c.cancelled);
    const lead = a.accountLead;
    const renew =
      lead &&
      !c.renew &&
      c.kind === "retainer" &&
      agencyAutoEstimate(b, c).margin >= lead.margin &&
      distributable(b) + Math.min(0, f.cashDelta) >=
        lead.reserve + agencyActualCost(c);
    if (
      !c.cancelled &&
      c.kind === "retainer" &&
      (c.renew || renew) &&
      agencyCan(b, c)
    ) {
      if (renew) lead.renewals++;
      const advance = Math.round(c.fee * 0.3);
      a.contracts.push({ ...c, tempNeed: {}, left: c.days, advance, delay: 0 });
      f.cashDelta += advance;
    }
  }
  return f;
}
function agencyReport(b, f = agencyForecast(b)) {
  return `<div class="forecast">${adNotice(f)}${line("Выручка завершённых проектов", money(f.revenue))}${line("Зарплаты", money(f.wages))}${line("Головной офис и инфраструктура", money(f.rent))}${line("Зарубежные офисы", money(f.branchCosts || 0))}${f.expansionSpent ? line("Развитие филиалов (оплачено ранее)", money(f.expansionSpent)) : ""}${line("Расходы проектов", money(f.cost))}${f.hireCost ? line("Автонайм", money(f.hireCost)) : ""}${line("Реклама", money(f.ads))}${line("Налог", money(f.tax))}${line("Прибыль", signed(f.profit))}${line("Денежный поток", signed(f.cashDelta ?? 0))}</div>`;
}
const agencyTabs = {};
function agencyDetail(b) {
  const a = agency(b),
    load = agencyLoad(b),
    staff =
      Object.values(a.team).reduce((n, v) => n + v, 0) + agencyBranchStaff(b),
    tab = agencyTabs[b.id] || "market",
    roles = (missing) =>
      Object.entries(missing)
        .map(([k, n]) => AGENCY_ROLES.find((r) => r[0] === k)?.[1] + ": " + n)
        .join(", "),
    tabs = [
      ["market", "Рынок контрактов"],
      ["active", "Активные проекты"],
      ["history", "История тендеров"],
      ["done", "Завершённые проекты"],
    ],
    offers = agencyOffers(b),
    market = () =>
      `<div class="grid two">${
        offers
          .map((c) => {
            const missing = agencyMissing(b, c),
              cost = agencyHireCost(missing),
              salary = AGENCY_ROLES.reduce(
                (n, [k, , p]) => n + (c.need[k] || 0) * p,
                0,
              ),
              estimate = Math.round(
                c.fee * (1 - (c.taxRate ?? 0.06)) -
                  agencyProjectCost(c) -
                  (salary * c.days) / 30 -
                  Object.values(c.need).reduce((n, v) => n + v, 0) *
                    500 *
                    c.days -
                  (c.market
                    ? (agencyBranchDaily(
                        agencyMarket(c.market),
                        agencyBranch(b, c.market),
                      ) *
                        c.days) /
                      agencyBranch(b, c.market).level
                    : 0),
              );
            return `<div class="tile"><div class="eyebrow">${esc(c.market ? agencyMarket(c.market).name + " · зарубежный контракт" : AGENCY_TIERS[c.level][0])}</div><h3>${esc(c.client)} · ${esc(c.name)}</h3><div class="cost">${money(c.fee)}</div><p>${c.days} дней · аванс ${money(Math.round(c.fee * 0.3))}${c.budget ? " · бюджет клиента " + money(c.budget) : ""}</p><p>Команда: ${esc(roles(c.need))}</p><p>Оценка вклада в прибыль: <strong class="${estimate >= 0 ? "positive" : "negative"}">${signed(estimate)}</strong> <small>(после налога, прямых затрат и доли зарплат/офиса; без общей рекламы и найма)</small></p><div class="ag-chance"><span>Шанс победы</span><strong>${Math.round(c.chance * 100)}%</strong></div><div class="ag-meter"><i style="width:${c.chance * 100}%"></i></div>${cost ? `<p class="negative">Не хватает: ${esc(roles(missing))}</p><p>Разовый найм: ${money(cost)}</p>${btn("Нанять недостающих", "agfill:" + c.id, "secondary", b.account < cost || Object.entries(missing).some(([k, n]) => (a.team[k] || 0) + n > 1000))}` : ""}${btn("Участвовать в тендере", "agaccept:" + c.id, "primary", !agencyCan(b, c))}</div>`;
          })
          .join("") ||
        '<p class="muted">На эту неделю предложений больше нет.</p>'
      }</div>`,
    active = () =>
      `<div class="panel">${a.contracts.map((c) => `<div class="notice"><strong>${esc(c.client)} · ${esc(c.name)}</strong><p>${c.hireDays > 0 ? "Подготовка команды: " + c.hireDays + " дн. · " : ""}Осталось ${c.left} из ${c.days} дней · ${money(c.fee)} · аванс ${money(c.advance)}</p><div class="ag-meter"><i style="width:${clamp(((c.days - c.left) / c.days) * 100, 0, 100)}%"></i></div>${c.kind === "retainer" ? btn(c.renew ? "Не продлевать" : "Автопродление", "agrenew:" + c.id, "secondary") : ""}</div>`).join("") || "Нет активных проектов"}</div>`,
    history = () =>
      `<div class="panel">${a.tenders.map((c) => `<div class="notice"><strong class="${c.won ? "positive" : "negative"}">${c.won ? "Победа" : "Отказ"} · день ${c.day}</strong><p>${esc(c.client)} · ${esc(c.name)} · ${money(c.fee)} · шанс ${Math.round(c.chance * 100)}%</p><small>${esc(c.reason)} · ${c.source === "auto" ? "Автоматическая заявка" : "Ручная заявка"}</small></div>`).join("") || "История появится после подачи первой заявки."}</div>`,
    done = () =>
      `<div class="panel">${a.finished.map((c) => `<div class="notice"><strong class="${c.earned ? "positive" : "negative"}">${esc(c.status)} · день ${c.day}</strong><p>${esc(c.client)} · ${esc(c.name)} · выручка ${money(c.earned)}</p></div>`).join("") || "Нет новых завершённых проектов. Старые результаты доступны в общих счётчиках."}</div>`;
  const overviewPanel = `${section("Показатели")}<div class="grid three">${stat("Репутация", b.reputation + "/100")}${stat("Уровень агентства", AGENCY_TIERS[agencyTier(b)][0])}${stat("Всего сотрудников", staff)}${stat("Активные контракты", a.contracts.length)}${stat("Завершено / сорвано", a.completed + " / " + a.failed)}${stat("Тендеры: победы / отказы", a.wins + " / " + a.losses + (a.wins + a.losses ? " · " + Math.round((100 * a.wins) / (a.wins + a.losses)) + "%" : ""))}${stat("Выручка для развития", money(a.turnover))}</div>`;
  const growthPanel = `${section("Рост агентства")}<div class="panel">${agencyGrowth(b)}${AGENCY_TIERS.map(([name, rep, completed, turnover, reserve, cap], i) => `<div class="notice"><strong>${esc(name)} · ${i === 4 ? "зарубежные рынки" : "до " + money(cap)}</strong><p>Репутация ${rep} · проектов ${completed} · выручка ${money(turnover)} · резерв ${money(reserve)} ${i === agencyTier(b) ? " · текущий уровень" : ""}</p></div>`).join("")}<small class="muted">Нет требований к общей численности. Команда нужна для выполнения конкретных заказов.</small></div>${section("Международная экспансия")}${agencyBranchPanel(b)}`;
  const teamPanel = `${section("Команда · " + staff + " чел. (включая филиалы)")}<div class="panel ag-team">${AGENCY_ROLES.map(
    ([k, n, p]) => {
      const count = a.team[k] || 0,
        busy = load[k] || 0;
      return `<div class="ag-role"><div class="row ag-role-top"><strong>${n}</strong><span>${busy} / ${count} занято · ${money(p)}/мес.</span></div><div class="ag-meter"><i style="width:${count ? Math.min(100, (busy / count) * 100) : 0}%"></i></div><div class="row" style="flex-wrap:wrap"><small class="muted">Свободно ${Math.max(0, count - busy)} · загрузка ${count ? Math.round((busy / count) * 100) : 0}%</small><input id="ag-${k}" type="number" min="1" max="1000" value="1" style="width:80px">${btn("Нанять", "aghire:" + k, "secondary")}${btn("Уволить", "agfire:" + k, "secondary")}</div></div>`;
    },
  ).join("")}</div>`;
  const termsPanel = `${section("Коммерческие условия")}<div class="panel form"><label>Цена относительно рынка, %<small>100% — рыночная цена; выше цена — ниже шанс победы.</small><input id="agrate" type="number" min="50" max="200" value="${a.rate}"></label><label>Комиссия за управление бюджетом, %<small>Доля бюджета клиента, доход агентства. Сам бюджет не является выручкой.</small><input id="agcommission" type="number" min="1" max="50" value="${a.commission}"></label><label>Продвижение агентства в день, ₽<input id="agads" type="number" min="0" max="1000000" value="${b.ads}"></label><div class="notice" id="agAdPreview" aria-live="polite">${agencyAdPreview(b)}</div>${btn("Сохранить", "agsettings")}</div>${section("Автоматизация тендеров")}<div class="notice">Подготовка заявок на неделе: ${agencyWeeklyUsed(b)} / ${agencyWeeklyLimit(b)}. Малый тендер — 1 единица, региональный — 2, крупный — 3. Автонайм: подготовка 4–14 дней; проектный штат освобождается после сдачи.</div><div class="panel form"><div class="grid three">${stat("Тендерные менеджеры", a.team.tender || 0)}${stat("Лимит подготовки / неделю", agencyWeeklyLimit(b))}${stat("Автопобеды / заявки", a.auto.wins + " / " + a.auto.attempts)}</div><p class="muted">180 000 ₽/мес. за менеджера. Автозаявки в начале игрового дня. Только рентабельные проекты с доступной командой и резервом на весь срок.</p><label>Режим<select id="agautoenabled"><option value="0" ${!a.auto.enabled ? "selected" : ""}>Выключено</option><option value="1" ${a.auto.enabled ? "selected" : ""}>Автоматически</option></select></label><label>Стратегия<select id="agautostrategy">${[
    ["balanced", "Сбалансированная"],
    ["profit", "Максимум прибыли"],
    ["turnover", "Максимум оборота"],
  ]
    .map(
      ([k, n]) =>
        `<option value="${k}" ${a.auto.strategy === k ? "selected" : ""}>${n}</option>`,
    )
    .join(
      "",
    )}</select></label><label>Минимальная рентабельность, %<input id="agautomargin" type="number" min="0" max="100" value="${a.auto.minMargin}"></label><label>Автоматический найм<select id="agautohire"><option value="0" ${!a.auto.hire ? "selected" : ""}>Запрещён</option><option value="1" ${a.auto.hire ? "selected" : ""}>Проектный найм после победы</option></select></label>${btn("Сохранить автоматизацию", "agauto")}</div>`;
  const tendersPanel = `${section("Контракты и проекты")}<div class="row ag-tabs">${tabs.map(([k, n]) => btn(n + (k === "active" ? " · " + a.contracts.length : ""), "agtab:" + k, tab === k ? "primary" : "secondary")).join("")}</div>${({ market, active, history, done }[tab] || market)()}`;
  const financePanel = `${section("Финансы")}${agencyReport(b)}${historyHTML(b)}${btn(b.closed ? "Возобновить" : "Приостановить", "toggle", "secondary")}`;
  return benchmark(b, [
    ["tenders", "Проекты", overviewPanel + tendersPanel],
    ["team", "Команда", teamPanel],
    ["terms", "Условия", termsPanel],
    ["clients", "Клиенты", clientDesk(b)],
    ["growth", "Развитие", growthPanel],
    ["finance", "Смета", financePanel],
  ]);
}
function agencyAction(b, a, arg) {
  const s = agency(b);
  if (a === "aglead") {
    if (arg === "stop") delete s.accountLead;
    else if (!accountLead(b, formValues()))
      return toast("Проверь лимиты", true);
    return finish("Полномочия обновлены");
  }
  if (a === "agbranchopen") {
    const m = agencyMarket(arg);
    if (!m) return;
    return confirmAction(
      "Открыть филиал: " + m.name + "?",
      money(m.entry) + " · запуск " + m.setup + " дней",
      () => {
        if (!agencyBranchOpen(b, arg))
          return toast("Не хватает средств или филиал недоступен", true);
        finish("Филиал открывается");
      },
    );
  }
  if (a === "agbranchupgrade") {
    const m = agencyMarket(arg),
      x = agencyBranch(b, arg);
    if (!m || !x) return;
    return confirmAction(
      "Расширить филиал?",
      money(agencyBranchUpgradeCost(m, x)) + " · подготовка 30 дней",
      () => {
        if (!agencyBranchUpgrade(b, arg))
          return toast("Условия не выполнены", true);
        finish("Офис расширяется");
      },
    );
  }
  if (a === "agbranchmanager") {
    const m = agencyMarket(arg),
      x = agencyBranch(b, arg);
    if (!m || !x || b.closed) return;
    if (!x.manager && b.account < agencyBranchDaily(m, x) * 30 + m.manager)
      return toast("Недостаточно резерва", true);
    x.manager = !x.manager;
    return finish("Управляющий " + (x.manager ? "нанят" : "уволен"));
  }
  if (a === "agbranchclose") {
    const m = agencyMarket(arg),
      x = agencyBranch(b, arg);
    if (!m || !x || agencyBranchBusy(b, arg))
      return toast("Сначала завершите проекты филиала", true);
    return confirmAction(
      "Закрыть филиал?",
      "Вложения и местная репутация не возвращаются.",
      () => {
        if (agencyBranchBusy(b, arg)) return;
        delete s.branches[arg];
        finish("Филиал закрыт");
      },
    );
  }
  if (a === "agpromote") {
    if (!agencyPromote(b)) return toast("Условия ещё не выполнены", true);
    finish();
    const dialog = $("#modal");
    $("#modalBody").innerHTML =
      `<div class="tender-win"><div class="tender-medal">✓</div><div class="eyebrow">НОВЫЙ УРОВЕНЬ</div><h2>${esc(AGENCY_TIERS[s.tier][0])}</h2><p>${s.tier === 4 ? "Открыта международная экспансия. Создавайте зарубежные филиалы." : "Открыты новые контракты до " + money(AGENCY_TIERS[s.tier][5])}</p><button class="primary" id="tenderClose">Отлично!</button></div>`;
    $("#tenderClose").onclick = () => dialog.close();
    return dialog.showModal();
  }
  if (a === "agauto") {
    s.auto.enabled = $("#agautoenabled").value === "1";
    s.auto.strategy = ["balanced", "profit", "turnover"].includes(
      $("#agautostrategy").value,
    )
      ? $("#agautostrategy").value
      : "balanced";
    s.auto.minMargin = Math.round(
      clamp(Number($("#agautomargin").value) || 0, 0, 100),
    );
    s.auto.hire = $("#agautohire").value === "1";
    return finish("Автоматизация сохранена");
  } else if (a === "agsettings") {
    s.rate = Math.round(clamp(Number($("#agrate").value) || 100, 50, 200));
    s.commission = Math.round(
      clamp(Number($("#agcommission").value) || 10, 1, 50),
    );
    b.ads = Math.round(clamp(Number($("#agads").value) || 0, 0, 1000000));
  } else if (a === "aghire" || a === "agfire") {
    const r = AGENCY_ROLES.find((x) => x[0] === arg),
      n = amount("#ag-" + arg);
    if (!r || !n || n > 1000) return;
    const old = s.team[arg] || 0;
    if (a === "aghire") {
      const cost = Math.ceil(r[2] * 0.1) * n;
      if (old + n > 1000 || b.account < cost)
        return toast("Недостаточно средств или лимит отдела", true);
      s.team[arg] = old + n;
      businessChange(b, -cost, "Найм сотрудников");
    } else {
      if (old - n < (agencyLoad(b)[arg] || 0))
        return toast("Сотрудники заняты или их недостаточно", true);
      s.team[arg] = old - n;
    }
  } else if (a === "agtab") {
    if (["market", "active", "history", "done"].includes(arg))
      agencyTabs[b.id] = arg;
    return render();
  } else if (a === "agfill") {
    const c = agencyOffers(b).find((x) => x.id === arg);
    if (!c) return toast("Контракт недоступен", true);
    const missing = agencyMissing(b, c),
      cost = agencyHireCost(missing);
    if (!cost) return toast("Команда уже готова");
    if (
      b.account < cost ||
      Object.entries(missing).some(([k, n]) => (s.team[k] || 0) + n > 1000)
    )
      return toast("Недостаточно средств или лимит отдела", true);
    for (const [k, n] of Object.entries(missing))
      s.team[k] = (s.team[k] || 0) + n;
    businessChange(b, -cost, "Найм под контракт");
    return finish("Недостающие специалисты наняты");
  } else if (a === "agaccept") {
    const c = agencyOffers(b).find((x) => x.id === arg);
    if (!c || !agencyCan(b, c)) return toast("Контракт недоступен", true);
    const r = agencyBid(b, c);
    if (!r) return toast("Контракт недоступен", true);
    finish();
    if (!r.won) return toast("Тендер проигран: " + r.reason, true);
    return agencyWinModal(c);
  } else if (a === "agrenew") {
    const c = s.contracts.find((x) => x.id === arg);
    if (c) c.renew = !c.renew;
  }
  return finish("Сохранено");
}

document.addEventListener("input", (e) => {
  if (e.target.id !== "agads") return;
  const b = state.businesses.find((x) => x.id === detailId),
    panel = $("#agAdPreview");
  if (b && panel) panel.innerHTML = agencyAdPreview(b, e.target.value);
});
document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-period]");
  if (!el) return;
  const b = state.businesses.find((x) => x.id === detailId);
  if (!b) return;
  analyticsPeriods[b.id] = Number(el.dataset.period);
  const panel = el.closest(".analytics");
  if (panel) panel.outerHTML = analyticsPanel(b);
});

function clientDesk(b) {
  const a = agency(b),
    p = a.accountLead;
  const clients = new Map();
  for (const x of a.finished) {
    const row = clients.get(x.client) || { won: 0, lost: 0, result: 0 };
    if (x.earned) row.won++;
    else row.lost++;
    row.result +=
      x.earned -
      (x.earned || x.cancelled ? agencyActualCost(x) : 0) -
      Math.round(x.earned * (x.taxRate ?? 0.06)) -
      (x.cancelled ? Math.round(0.05 * x.fee) : 0);
    clients.set(x.client, row);
  }
  return (
    card(
      "Аккаунт-директор",
      note(
        "Продлевает абонентские контракты при наличии свободных специалистов. Фильтрует автонайм в тендерах. Оклад 3 500 ₽/д. Действующие ручные продления сохраняются.",
      ) +
        field(
          "leadMargin",
          "Минимальная маржа продления, %",
          p?.margin ?? 15,
          0,
          100,
        ) +
        field(
          "leadReserve",
          "Резерв после решения",
          p?.reserve ?? 50000,
          0,
          1e10,
        ) +
        field("leadBudget", "Автонайм в день, ₽", p?.budget ?? 15000, 0, 1e10) +
        buttons(
          btn(p ? "Обновить" : "Назначить", "aglead:set") +
            (p ? btn("Снять", "aglead:stop", "secondary") : ""),
        ) +
        (p ? line("Автопродления", p.renewals) : ""),
    ) +
    card(
      "Клиенты · последние 200 проектов",
      note(
        "Завершено / сорвано и вклад после прямых затрат и налога. Повторный опыт влияет на шанс выиграть местный тендер.",
      ) +
        ([...clients]
          .map(([name, x]) =>
            line(name + " · " + x.won + " / " + x.lost, signed(x.result)),
          )
          .join("") || note("Завершённых проектов нет.")),
    )
  );
}
function accountLead(b, v) {
  if (
    b.closed ||
    !validInt(v.leadMargin, 0, 100) ||
    !validInt(v.leadBudget, 0, 1e10) ||
    !validInt(v.leadReserve, 0, 1e10)
  )
    return false;
  const a = agency(b);
  a.accountLead = {
    margin: v.leadMargin,
    budget: v.leadBudget,
    reserve: v.leadReserve,
    renewals: a.accountLead?.renewals || 0,
  };
  return true;
}
