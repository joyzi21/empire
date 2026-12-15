"use strict";
// Models declare choices, commands and a daily settlement. Forecasts always use detached data.
const industries = Object.create(null);
const stages = ["Старт", "Город", "Регионы", "Страна", "Международный рынок"];
const pct = (x) => (x * 100).toFixed(1) + "%";
const sumBy = (rows, f) => rows.reduce((n, x, i) => n + f(x, i), 0);
const monthToDay = (amount) => Math.round((amount * 12) / YEAR_DAYS);
const copyData = (x) => JSON.parse(JSON.stringify(x));
function initOperation(b) {
  const model = industries[b.type];
  if (!model || b.op) return;
  b.op = {
    version: 1,
    team: model.roles.map(() => 1),
    skill: 0,
    wear: 0,
    book: 0,
    spent: 0,
    wins: 0,
    manager: false,
    boost: 0,
    services: {},
    ...copyData(model.initial),
  };
  for (const [id] of model.options || []) b.op[id] ??= 0;
  b.staff = sumBy(b.op.team, (x) => x);
}
function checkOperation(b) {
  if (!b.op) return;
  const o = b.op,
    m = industries[b.type],
    nat = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e14;
  if (
    !m ||
    o.version !== 1 ||
    !Array.isArray(o.team) ||
    o.team.length !== m.roles.length ||
    !o.team.every((n) => nat(n) && n <= 30) ||
    ![o.book, o.spent, o.wins, o.skill, o.wear, o.boost].every(nat) ||
    o.skill > 5 ||
    o.wear > 100 ||
    typeof o.manager !== "boolean" ||
    ![o.debt ?? 0, o.receivable ?? 0, b.stockValue ?? 0].every(nat) ||
    (b.type === "seller" &&
      (!Array.isArray(b.items) ||
        !Array.isArray(b.channels) ||
        b.items.some(
          (x) =>
            x.quality != null &&
            (!Number.isFinite(x.quality) || x.quality < 0 || x.quality > 1.1),
        ))) ||
    (b.type === "eventrent" && (!b.rental || o.leased > b.rental.qty)) ||
    (b.type === "factory" && (o.stage > 3 || o.remaining > o.order)) ||
    (b.type === "oil" && o.building > 2) ||
    !o.services ||
    Array.isArray(o.services) ||
    Object.values(o.services).some((v) => !nat(v) || v > 3) ||
    typeof o.services !== "object" ||
    !Number.isInteger(b.level) ||
    b.level < 1 ||
    b.level > 5 ||
    (m.options || []).some(
      ([id, , opts]) => !nat(o[id]) || o[id] >= opts.length,
    ) ||
    Object.entries(m.initial).some(([k, val]) =>
      Array.isArray(val)
        ? !Array.isArray(o[k])
        : typeof val === "number"
          ? !nat(o[k])
          : typeof o[k] !== typeof val,
    ) ||
    (m.invalid && m.invalid(o, b))
  )
    throw Error("invalid operation");
}
function industryAssets(b) {
  const o = b.op;
  if (!o) return 0;
  return (
    o.book +
    (industries[b.type].assets?.(o, b) || 0) +
    (o.receivable || 0) -
    (o.debt || 0)
  );
}
function opLock(b) {
  const o = b.op;
  if (!o) return "";
  if (o.debt || o.receivable) return "Сначала закрой кредит холдинга";
  if (o.spent || o.internalDay === state.day) return "Дождись расчёта дня";
  return industries[b.type].lock?.(o, b) || "";
}
function distributable(b) {
  const o = b.op;
  if (!o) return Math.max(0,b.account-agencyAdvances(b));
  return Math.max(
    0,
    Math.min(
      b.account - (industries[b.type].reserve?.(o, b) || 0),
      b.account - (o.debt || 0),
    ),
  );
}
function operationCommands(b) {
  const o = b.op,
    m = industries[b.type],
    cmds = [],
    capital = cat(b.type).cost;
  function add(
    id,
    label,
    cost,
    allowed,
    apply,
    kind = "expense",
    group = "Операции",
  ) {
    const price = Math.round(cost);
    cmds.push({
      id,
      label,
      price,
      group,
      disabled:
        !allowed ||
        b.closed ||
        price > (b.type === "bank" || b.op.house ? distributable(b) : b.account) ||
        !Number.isSafeInteger(price) ||
        price < 0,
      run() {
        if (price) businessChange(b, -price, label, kind);
        if (kind === "expense") o.spent += price;
        if (kind === "asset") o.book += price;
        apply();
      },
    });
  }
  for (const [id, title, values, locked] of m.options || []) {
    values.forEach((name, i) =>
      add(
        "set-" + id + "-" + i,
        (i === o[id] ? "✓ " : "") + name,
        0,
        i !== o[id] && !locked?.(o, b),
        () => (o[id] = i),
        "none",
        title,
      ),
    );
  }
  m.actions?.(b, o, add);
  m.roles.forEach(([role, wage], i) => {
    const group = role + " · " + o.team[i] + " × " + money(wage) + "/д.";
    add(
      "hire" + i,
      "Нанять",
      wage * 2,
      o.team[i] < (b.type === "scooter" ? 30 : 6 * b.level),
      () => {
        o.team[i]++;
        b.staff++;
      },
      "expense",
      group,
    );
    add(
      "fire" + i,
      "Сократить",
      wage,
      o.team[i] > 0,
      () => {
        o.team[i]--;
        b.staff--;
      },
      "expense",
      group,
    );
  });
  const growth = "Развитие";
  add(
    "train",
    "Обучение · " + o.skill + "/5",
    capital * 0.006 * (1 + o.skill),
    o.skill < 5 && o.wins >= o.skill * 2,
    () => o.skill++,
    "expense",
    growth,
  );
  add(
    "repair",
    "Обслуживание · износ " + o.wear + "%",
    capital * 0.004,
    o.wear > 0,
    () => (o.wear = 0),
    "expense",
    growth,
  );
  add(
    "manager",
    o.manager
      ? "Отозвать управляющего"
      : "Делегировать · " + money(m.fixed * 0.3) + "/д.",
    0,
    o.manager ||
      (m.expansion || b.type === "seller" ? o.wins >= 5 : b.level >= 2),
    () => (o.manager = !o.manager),
    "none",
    growth,
  );
  const l = b.level;
  add(
    "scale",
    l < 5
      ? (m.expansion || "Выход на рынок") +
          " · " +
          stages[l] +
          " · " +
          l * 5 +
          " успешных дней, репутация " +
          (35 + l * 4) +
          ", навык " +
          l
      : "Все рынки освоены",
    capital * 0.3 * l,
    l < 5 &&
      o.wins >= l * 5 &&
      b.reputation >= 35 + l * 4 &&
      o.skill >= l &&
      o.team.every(Boolean) &&
      b.total > 0,
    () => b.level++,
    "asset",
    growth,
  );
  return cmds;
}
function operate(b, id) {
  if (!b?.op || saveProblem || !saveOK) return false;
  const command = operationCommands(b).find((c) => c.id === id);
  if (!command || command.disabled) return false;
  command.run();
  return true;
}
function industryDay(original, actual = false) {
  const b = actual
    ? original
    : {
        ...original,
        op: copyData(original.op),
        items: original.items && copyData(original.items),
        rental: original.rental && copyData(original.rental),
      };
  const m = industries[b.type],
    o = b.op,
    d = state.day,
    l = b.level;
  const roll = (k) =>
    actual ? noise(d + (state.seed || 0), b.id * 313 + k) : 0.5;
  const season = 1 + 0.18 * Math.sin((2 * Math.PI * (d - 12)) / YEAR_DAYS);
  const competition =
    1 +
    0.12 *
      state.businesses.filter(
        (x) =>
          x.type === b.type &&
          x.id !== b.id &&
          !x.closed &&
          x.region === b.region,
      ).length;
  const demand =
    ((b.parentId ? territories[b.region][1] : 1) *
      season * economy(d).demand *
      (0.65 + b.reputation / 100) *
      (o.boost ? 1.25 : 1) *
      (1 + 0.32 * (l - 1)) *
      (0.72 + 0.56 * roll(1))) /
    competition;
  const efficiency =
    (1 + 0.1 * o.skill) * (1 - o.wear / 200) * (b.supplyDay === d ? 0.75 : 1);
  const staff = (i) => o.team[i] * efficiency;
  const f = {
    revenue: 0,
    cost: 0,
    fixed: 0,
    inventory: 0,
    principal: 0,
    metrics: {},
    incident: "",
    volume: 0,
  };
  const wages = sumBy(m.roles, ([, w], i) => w * o.team[i]);
  if (!b.closed) {
    f.fixed = Math.round(
      m.fixed *
        (1 + (b.parentId ? territories[b.region][2] : 0) + 0.35 * (l - 1)) +
        (o.manager ? m.fixed * 0.3 : 0) +
        wages,
    );
    if (o.manager && o.wear >= 60 && b.account > cat(b.type).cost * 0.004) {
      o.wear = 0;
      f.fixed += Math.round(cat(b.type).cost * 0.004);
    }
    if(b.type==="pickup") f.fixed=120+3000*(o.regional||0);
    if(b.type==="fashion")directorBudget(b,f);
    delegate(b,f,d);
    m.day({ b, o, f, d, l, roll, demand, staff, season, efficiency, actual });
    o.wear = Math.min(100, o.wear + 1);
    o.boost = Math.max(0, o.boost - 1);
    for (const k of Object.keys(o.services))
      if (--o.services[k] <= 0) delete o.services[k];
    b.age++;
  }
  const workInProgress =
    b.type === "oil" ? [0, 350000000, 580000000][o.building] : 0;
  const depreciation = Math.max(
    0,
    Math.ceil((o.book - workInProgress) / (b.type === "oil" ? 1000 : 400)),
  );
  o.book -= depreciation;
  for (const k of ["revenue", "cost", "fixed", "inventory", "principal"])
    f[k] = Math.round(f[k]);
  f.tax = Math.round(
    Math.max(
      0,
      f.revenue - f.cost - f.fixed - f.inventory - o.spent - depreciation,
    ) * 0.12,
  );
  f.payroll = b.closed ? 0 : b.type === "pickup" ? pointPay(o) : wages;
  f.payroll+=(f.executives||0)+(f.storeWages||0);
  f.expenses = o.spent;
  f.depreciation = depreciation;
  f.cashDelta = f.revenue - f.cost - f.fixed - f.tax + f.principal;
  f.profit = f.cashDelta - f.principal - o.spent - f.inventory - depreciation;
  m.finalize?.(b, f, actual);
  o.spent = 0;
  if (!b.closed) {
    if (f.profit > 0 && f.volume > 0) o.wins++;
    b.reputation = clamp(
      b.reputation + (f.incident ? -2 : f.volume > 0 ? 1 : -1),
      10,
      100,
    );
  }
  if (
    !Number.isSafeInteger(f.profit) ||
    !Number.isSafeInteger(b.account + f.cashDelta)
  )
    throw Error("invalid settlement " + b.type);
  return f;
}
function postIndustry(b) {
  const f = industryDay(b, true);
  businessChange(b, f.cashDelta, "Расчёт дня");
  b.last = f;
  b.total += f.profit;
  b.results.unshift({ day: state.day, ...f });
  b.results.length = Math.min(90, b.results.length);
  if (b.account < 0) {
    b.closed = true;
    f.blocked = true;
    f.incident = "Неплатёжеспособность. Пополни счёт и возобнови работу.";
  }
  return f.profit;
}
function industryDetail(b) {
  if (industries[b.type].desk) return industries[b.type].desk(b);
  return classicDetail(b);
}
function classicDetail(b) {
  const m = industries[b.type],
    o = b.op,
    f = industryDay(b),
    last = b.last;
  const panel = (s) => '<section class="panel">' + s + "</section>";
  const metrics = (r) =>
    Object.entries(r.metrics || {})
      .map(([k, v]) => line(k, v))
      .join("");
  const report = (r) =>
    line("Выручка", money(r.revenue)) +
    line(
      "Операционная маржа",
      r.revenue > 0 ? pct((r.profit + r.tax) / r.revenue) : "—",
    ) +
    line("Переменные расходы", money(r.cost)) +
    line(
      b.type === "bank" ? "Дефолты и изменение резервов" : "Списание запасов",
      money(r.inventory),
    ) +
    line("Постоянные расходы", money(r.fixed)) +
    line("В том числе зарплаты", money(r.payroll)) +
    line("Уже оплачено расходов", money(r.expenses)) +
    line("Амортизация", money(r.depreciation)) +
    line("Налог на прибыль", money(r.tax)) +
    line("Прибыль", signed(r.profit), r.profit < 0 ? "negative" : "positive") +
    line(
      b.type === "seller" ? "Автозакупки" : "Движение капитала",
      signed(r.principal),
    ) +
    line("К зачислению за день", signed(r.cashDelta));
  const groups = new Map();
  for (const c of operationCommands(b)) {
    if (!groups.has(c.group)) groups.set(c.group, []);
    groups
      .get(c.group)
      .push(
        btn(
          c.label + (c.price ? " · " + money(c.price) : ""),
          "op:" + c.id,
          c.disabled ? "secondary" : "primary",
          c.disabled,
        ),
      );
  }
  const buildGroups = (kind) =>
    '<div class="grid two">' +
    [...groups]
      .filter(
        ([k]) =>
          kind ===
          (k === "Развитие"
            ? "growth"
            : m.roles.some(([role]) => k.startsWith(role + " · "))
              ? "team"
              : "control"),
      )
      .map(([k, v]) =>
        panel(
          "<h3>" + esc(k) + '</h3><div class="row">' + v.join("") + "</div>",
        ),
      )
      .join("") +
    "</div>";
  return (
    '<div class="industry">' +
    btn("← Все предприятия", "go:business", "secondary") +
    heading(stages[b.level - 1], b.name, m.hint) +
    '<div class="tabs">' +
    [
      ["forecast", "Прогноз"],
      ["control", "Операции"],
      ...(b.type === "seller"
        ? [
            ["products", "Товары"],
            ["stock", "Склад"],
          ]
        : []),
      ["team", "Команда"],
      ["growth", "Развитие"],
      ["result", "Отчёты"],
    ]
      .map(([id, name]) => btn(name, "jump:" + id, "secondary"))
      .join("") +
    "</div>" +
    '<div class="grid three">' +
    stat("Репутация", b.reputation + "/100") +
    stat("Успешные дни", o.wins) +
    stat(
      "Прибыль · прогноз",
      signed(f.profit),
      f.profit < 0 ? "negative" : "positive",
    ) +
    "</div>" +
    (last?.incident
      ? '<div class="notice">' + esc(last.incident) + "</div>"
      : "") +
    accountPanel(b) +
    panel(
      line("Доступно для вывода", money(distributable(b))) +
        line("Улучшения после износа", money(o.book)) +
        line("Текущая оценка продажи", money(companyBid(b))) +
        line("Долг холдингу", money(o.debt || 0)) +
        line("Выдано холдингу", money(o.receivable || 0)) +
        '<div class="row">' +
        btn(b.closed ? "Возобновить" : "Пауза", "toggle", "secondary") +
        btn("Продать компанию", "sell", "danger") +
        "</div><p>" +
        esc(opLock(b)) +
        "</p>",
    ) +
    (o.manager
      ? panel(
          "<b>Управляющий на смене</b><p>Обслуживание при износе 60%. " +
            ({
              seller: "Дозаказ активных карточек по 8 штук.",
              detail: "Открывает запись.",
              eventrent: "Принимает заявки.",
              fashion: "Запускает готовый дроп.",
              factory: "Берёт малые заказы при наличии ткани.",
              lounge: "Бронирует столы.",
              club: "Бронирует вечера с пятницы по воскресенье.",
              it: "Ищет заказы до выхода продукта.",
              logistics: "Назначает свободные машины.",
            }[b.type] || "Стратегические решения остаются за владельцем.") +
            "</p>",
        )
      : "") +
    projectPanel(b) +
    '<div id="forecast-section"></div>' +
    section("Прогноз на сегодня") +
    panel(metrics(f) + (f.incident ? "<p>" + esc(f.incident) + "</p>" : "")) +
    '<div id="control-section"></div>' +
    section("Управление") +
    buildGroups("control") +
    (m.extra?.(b, o) || "") +
    '<div id="team-section"></div>' +
    section("Команда") +
    buildGroups("team") +
    '<div id="growth-section"></div>' +
    section("Развитие") +
    buildGroups("growth") +
    '<p class="muted">Для расширения нужны прибыль за всё время, все должности, обучение, репутация и успешные дни. Управляющий доступен с городского уровня.</p>' +
    '<div id="result-section"></div>' +
    (b.type === "club"
      ? section("Прошедшие события") +
        panel(
          b.results
            .filter(
              (x) =>
                x.metrics?.["Бюджет программы"] &&
                x.metrics["Бюджет программы"] !== money(0),
            )
            .slice(0, 8)
            .map((x) =>
              line(
                "День " +
                  x.day +
                  " · " +
                  x.metrics.Событие +
                  " · бюджет " +
                  x.metrics["Бюджет программы"],
                signed(x.profit),
              ),
            )
            .join("") ||
            "<p>Здесь появятся результаты проведённых вечеров.</p>",
        )
      : "") +
    section("Финансы") +
    '<div class="grid two">' +
    panel("<h3>Прогноз</h3>" + report(f)) +
    (last?.metrics
      ? panel("<h3>Последний расчёт</h3>" + metrics(last) + report(last))
      : "") +
    "</div>" +
    analyticsPanel(b) +
    historyHTML(b) +
    "</div>"
  );
}

// Legacy companies stay on their original formula until the owner opts in.
function upgradeLegacy(b) {
  if (!b || b.op || !industries[b.type] || retired.has(b.type)) return false;
  const oldLevel = b.level || 1,
    staff = b.staff || 1,
    assets = companyAssets(b);
  b.level = Math.min(5, oldLevel);
  initOperation(b);
  const o = b.op;
  o.previousLevel = oldLevel;
  o.previousStaff = staff;
  o.skill = Math.min(4, b.level - 1);
  o.wins = (b.results || []).filter((r) => r.profit > 0).length;
  if (b.type === "pickup") {
    o.zone = PICKUP_ZONES.indexOf(pickupZone(b));
    o.network = PICKUP_NETWORKS.indexOf(pickupNetwork(b));
    o.team[0] = b.pvzStaff || 1;
    o.points = 1;
  } else {
    for (let n = o.team.length; n < staff; n++) o.team[n % o.team.length]++;
  }
  b.staff = sumBy(o.team, (x) => x);
  if (b.type === "eventrent") {
    o.insured = Number(!!b.rental.protect);
    o.term = b.rental.days === 2 ? 0 : b.rental.days === 4 ? 1 : 2;
  }
  if (b.type === "seller")
    o.warehouse = Math.max(0, Math.ceil((autoUsed(b) - 50) / 150));
  o.book = Math.max(0, assets - companyAssets(b));
  checkOperation(b);
  return true;
}
function convertLegacy(id) {
  if (saveProblem || !saveOK) return false;
  try {
    const next = copyData(state),
      target = next.businesses.find((b) => b.id === id);
    if (!upgradeLegacy(target)) return false;
    const checked = decodeSave(JSON.stringify(next));
    if (localStorage.getItem(KEY) !== lastWritten || !replaceSave(checked))
      return false;
    state = checked;
    return true;
  } catch {
    return false;
  }
}

// Clock and seed fully determine a save's economic cycle. One game year = 100 days.
function economy(day=state.day) {
 const t=(day-1)/YEAR_DAYS, cycle=Math.sin((t+(state.seed||0)%25/100)*Math.PI*0.52);
 return {phase:cycle>0.42?"Рост":cycle<-.42?"Спад":"Стабильный спрос",
 demand:1+cycle*.095, supply:1+.08*(1-Math.exp(-t/8))+.035*cycle, rate:.18+.025*cycle};
}
