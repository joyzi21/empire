"use strict";
function market() {
  if (marketMode === "goods") return marketTabs() + goodsMarket();
  const offers = companyOffers()
    .filter(
      (o) =>
        companyFilter === "all" ||
        (companyFilter === "affordable" && o.price <= state.cash) ||
        (companyFilter === "profit" && o.earnings.profit > 0),
    )
    .sort((a, b) =>
      companySort === "profit"
        ? b.earnings.profit - a.earnings.profit
        : a.price - b.price,
    );
  return (
    heading(
      "Сделки / M&A",
      "Рынок компаний",
      "Покупай работающие предприятия с готовыми активами и командой. Все сделки виртуальные.",
    ) +
    marketTabs() +
    `<div class="grid three">${stat("Личный капитал", money(state.cash))}${stat("Обновление предложений", COMPANY_REFRESH - ((state.day - 1) % COMPANY_REFRESH) + " дн.")}${stat("Доступно предложений", companyOffers().length)}</div>` +
    section("Готовые предприятия") +
    `<div class="tabs">${[
      ["all", "Все"],
      ["affordable", "По карману"],
      ["profit", "С положительным прогнозом"],
    ]
      .map(([k, t]) =>
        btn(
          t,
          "market-filter:" + k,
          companyFilter === k ? "primary" : "secondary",
        ),
      )
      .join(
        "",
      )}${btn(companySort === "price" ? "Сортировка: цена" : "Сортировка: прибыль", "market-sort", "secondary")}</div><div class="grid three">${offers.map((o) => `<div class="tile"><div class="tile-top">${tileIcon(cat(o.b.type).icon)}<span class="tag ${o.earnings.profit > 0 ? "good" : ""}">${o.earnings.profit > 0 ? "Положительный результат" : "Требует внимания"}</span></div><h3>${esc(o.b.name)}</h3><p>${esc(o.reason)} · уровень ${o.b.level}</p>${line("Репутация", o.b.reputation + "/100")}${line("Возраст бизнеса", o.b.age + " дн.")}${line("На счёте", money(o.b.account))}${line("Активы (оценка)", money(o.assets))}${line(o.earnings.basis, signed(o.earnings.profit), o.earnings.profit >= 0 ? "positive" : "negative")}<div class="cost">${money(o.price)}</div>${diligence(o)}${btn("Купить компанию", "market-buy:" + o.key, "primary", o.price > state.cash)}</div>`).join("") || '<div class="panel">Нет подходящих предложений. Измени фильтр или дождись обновления рынка.</div>'}</div><p class="muted">После первого обновления доступны итоги прошлого периода, рассчитанные в отдельной симуляции до выставления компании. Прибыль не гарантирована. Цена включает средства на счёте и активы. После сделки предприятие управляется обычным способом.</p>` +
    section("Продажа моих предприятий") +
    `<div class="panel">${
      state.businesses
        .map((b) => {
          const restriction = saleRestriction(b),
            earn = companyEarnings(b);
          return `<div class="list-row">${tileIcon(cat(b.type).icon)}<div class="copy"><b>${esc(b.name)}</b><small>${esc(restriction || earn.basis + " " + signed(earn.profit))}</small></div><div class="value">${money(companyBid(b))}</div>${btn("Продать", "market-sell:" + b.id, "secondary", !!restriction)}</div>`;
        })
        .join("") || "<p>Пока нет компаний для продажи.</p>"
    }<p class="tiny muted">Покупатель платит 80% оценочной стоимости активов и прибыльности плюс остаток расчётного счёта. После покупки перепродажа доступна через 10 ходов.</p></div>`
  );
}

function goodsMarket() {
  return (
    heading(
      "Торговля",
      "Рынок товаров",
      "Выбирай товары и поставщиков. Цену продажи устанавливаешь самостоятельно. Все товары вымышленные.",
    ) +
    `<div class="panel news"><div class="eyebrow">АКТУАЛЬНО</div><h3>${esc(state.news.title)}</h3><p>${esc(state.news.text)}</p></div>${section("Товары поставщиков")}<div class="grid three">${PRODUCTS.map((p) => `<div class="tile"><div class="tile-top">${tileIcon(p.category === "Одежда" ? "shirt" : "box")}<span class="tag">${p.category}</span></div><h3>${p.name}</h3><p>Закупка SUPLIX · ${money(supplyPrice(p, SUPPLIERS[0]))}</p>${btn("К торговле", "go:business", "secondary")}</div>`).join("")}</div>${section("Торговые площадки")}<div class="grid two">${PLATFORMS.map((v) => `<div class="tile"><div class="tile-top">${tileIcon("market")}<span class="tag">${Math.round(v.fee * 1000) / 10}% комиссия</span></div><h3>${v.name}</h3><p>${v.desc} · доставка ${money(v.ship)}</p></div>`).join("")}</div>${section("Поставщики")}<div class="grid three">${SUPPLIERS.map((s) => `<div class="tile">${tileIcon("truck")}<h3>${s.name}</h3><p>${s.desc}</p></div>`).join("")}</div>`
  );
}
function work() {
  return (
    heading(
      "Карьера",
      "Работа",
      "Опыт открывает новые профессии. Совмещение с бизнесом и личное наставничество уменьшают фактическую зарплату.",
    ) +
    `<div class="grid two">${stat("Опыт работы", state.experience + " дн.")}${stat("Фактическая зарплата / день", money(dailyWage(JOBS.find((j) => j.id === state.job))))}</div>${section("Вакансии")}<div class="grid three">${JOBS.map((j) => `<div class="tile"><div class="tile-top">${tileIcon("work")}<span class="tag ${state.job === j.id ? "good" : ""}">${state.job === j.id ? "Работаешь" : j.req + " дн. опыта"}</span></div><h3>${j.name}</h3><p>${j.desc}</p><div class="cost">${money(j.pay)} / день</div>${btn(state.job === j.id ? "Уволиться" : "Устроиться", "job:" + j.id, state.job === j.id ? "secondary" : "primary", state.experience < j.req)}</div>`).join("")}</div>`
  );
}
function bank() {
  const maxLoan = Math.max(10000, Math.floor(Math.max(0, netWorth()) * 0.5));
  return (
    heading(
      "Капитал",
      "Финансы",
      "Управляй денежными средствами и обязательствами.",
    ) +
    `<div class="grid three">${stat("На руках", money(state.cash))}${stat("Вклад", money(state.deposit))}${stat("Кредит", money(state.loan), "gold")}</div>${section("MONVER · игровой банк")}<div class="grid two"><div class="panel"><h3>Накопительный счёт</h3><p style="margin:7px 0 14px">0,02% за игровой день. Пополнение и снятие в любое время.</p><div class="form"><label>Сумма, ₽<input id="depositAmount" type="number" min="1" value="1000"></label><div class="row">${btn("Пополнить", "deposit")}${btn("Снять", "withdraw", "secondary")}</div></div></div><div class="panel"><h3>Кредитная линия</h3><p style="margin:7px 0 14px">0,1% за игровой день. Доступный лимит: ${money(Math.max(0, maxLoan - state.loan))}. Проценты увеличивают долг.</p><div class="form"><label>Сумма, ₽<input id="loanAmount" type="number" min="1" value="1000"></label><div class="row">${btn("Получить", "borrow")}${btn("Погасить", "repay", "secondary")}</div></div></div></div>${section("История операций")}<div class="panel">${
      state.ledger.length
        ? state.ledger
            .slice(0, 30)
            .map(
              (l) =>
                `<div class="list-row"><div class="copy"><b>${esc(l.text)}</b><small>День ${l.day}</small></div><div class="value ${l.amount >= 0 ? "positive" : "negative"}">${signed(l.amount)}</div></div>`,
            )
            .join("")
        : '<div class="empty">Операций пока нет</div>'
    }</div>`
  );
}
const MENTOR_LIMIT = 90,
  FAMILY_COST = 500_000_000_000,
  SKIP_DAYS = 10 * YEAR_DAYS,
  SKIP_PRICE = 149;
// Test entitlement lives only in memory. Production payment is not connected.
let devSubscription = false;
function subscriptionActive() {
  return DEV && devSubscription;
}
function successorCost() {
  return subscriptionActive() ? 0 : FAMILY_COST;
}
function dynastyConfig(kind) {
  return kind === "family"
    ? [successorCost(), YEAR_DAYS]
    : kind === "manager"
      ? [220000, 180]
      : null;
}
function planSuccessor(kind) {
  const d = dynastyState(),
    cfg = dynastyConfig(kind);
  if (!cfg || d.plan || founderAge() < 35 || state.cash < cfg[0]) return false;
  if (cfg[0]) change(-cfg[0], "Подготовка преемника");
  else log("Подготовка семейного преемника: тест подписки", 0);
  state.dynasty = { ...d, plan: { kind, readyDay: state.day + cfg[1] } };
  return true;
}
function timeSkipPanel() {
  return (
    section("Перемотка времени") +
    '<section class="panel"><div class="eyebrow">EMPIRE / TIME SKIP</div><h3>Пропустить 10 лет</h3><p>1 000 ходов · все доходы, расходы и автоматизация рассчитываются по обычным правилам. Уровни, покупки и кадровые решения остаются за тобой.</p><div class="notice">' +
    (DEV
      ? "DEV: тест бесплатно. Планируемая цена — 149 ₽."
      : "Цена после подключения оплаты — 149 ₽ за одну перемотку. Оплата пока недоступна.") +
    "</div>" +
    btn(
      DEV ? "Пропустить 10 лет · DEV" : "Пропустить 10 лет · 149 ₽",
      "timeskip",
      "primary",
    ) +
    "</section>"
  );
}
function skipRisk(previous) {
  if (!Number.isSafeInteger(state.cash) || state.cash < 0)
    return "Недостаточно личных средств или превышен лимит суммы";
  if (!Number.isSafeInteger(state.loan) || !Number.isSafeInteger(state.deposit))
    return "Достигнут лимит финансового расчёта";
  for (const b of state.businesses) {
    const old = previous.businesses.find((x) => x.id === b.id);
    if (
      !Number.isSafeInteger(b.account) ||
      b.account < 0 ||
      (!old?.closed && (b.closed || b.last?.blocked))
    )
      return "Риск остановки: " + b.name;
  }
  return "";
}
function runTimeSkip() {
  if (!DEV || saveProblem || !saveOK) return null;
  const start = state.day,
    cash = state.cash,
    capital = netWorth(),
    startAccounts = state.businesses.map((b) => ({
      id: b.id,
      name: b.name,
      account: b.account,
      total: b.total || 0,
    }));
  let days = 0,
    reason = "",
    result = 0;
  for (let i = 0; i < SKIP_DAYS; i++) {
    const snapshot = JSON.stringify(state);
    const previous = JSON.parse(snapshot);
    try {
      const daily = advance(true);
      reason = skipRisk(previous);
      if (!Number.isFinite(daily)) reason = "Ошибка расчёта";
      if (reason) {
        state = previous;
        break;
      }
      result += daily;
      days++;
    } catch (e) {
      state = previous;
      reason = "Ошибка расчёта: ход отменён";
      break;
    }
  }
  state.paused = true;
  state.last = Date.now();
  const report = {
    days,
    start,
    end: state.day,
    reason,
    profit: result,
    cash: state.cash - cash,
    capital: netWorth() - capital,
    businesses: state.businesses.map((b) => {
      const old = startAccounts.find((x) => x.id === b.id);
      return {
        name: b.name,
        profit: (b.total || 0) - (old?.total || 0),
        cash: b.account - (old?.account || 0),
      };
    }),
  };
  report.saved = save(true);
  render();
  return report;
}
function timeSkipReport(r) {
  if (!r) return toast("Перемотка недоступна: проверь сохранение", true);
  const dialog = $("#modal");
  $("#modalBody").innerHTML =
    '<h2 id="modalTitle">Итоги перемотки</h2><p id="modalDescription">' +
    r.days +
    " из " +
    SKIP_DAYS +
    " ходов · " +
    esc(dateLabel(r.start)) +
    " → " +
    esc(dateLabel(r.end)) +
    "</p>" +
    (r.reason
      ? '<div class="notice">Остановлено до опасного хода: ' +
        esc(r.reason) +
        "</div>"
      : '<div class="notice">10 игровых лет просчитаны. Время поставлено на паузу.</div>') +
    line("Общий финансовый результат", signed(r.profit)) +
    line("Изменение личных средств", signed(r.cash)) +
    line("Изменение чистого капитала", signed(r.capital)) +
    r.businesses
      .map(
        (b) =>
          '<div class="notice"><strong>' +
          esc(b.name) +
          "</strong>" +
          line("Чистая прибыль", signed(b.profit)) +
          line("Изменение счёта", signed(b.cash)) +
          "</div>",
      )
      .join("") +
    (!r.saved
      ? '<div class="notice">Не удалось записать прогресс. Экспортируй сохранение.</div>'
      : "") +
    '<button id="skipClose" class="primary">Закрыть отчёт</button>';
  $("#skipClose").onclick = () => dialog.close();
  dialog.showModal();
}

function canMentor(plan = dynastyState().plan) {
  return (
    plan?.kind === "family" &&
    plan.readyDay > state.day + 1 &&
    (plan.mentored ?? 0) < MENTOR_LIMIT
  );
}
function mentoringToday(plan = dynastyState().plan) {
  return canMentor(plan) && plan.mentor === true;
}
function dailyWage(job) {
  return job
    ? Math.round(
        job.pay *
          (state.businesses.some((b) => !b.closed) ? 0.8 : 1) *
          (mentoringToday() ? 0.8 : 1),
      )
    : 0;
}
function advanceMentorship() {
  const plan = dynastyState().plan;
  if (!mentoringToday(plan)) return;
  plan.readyDay--;
  plan.mentored = (plan.mentored ?? 0) + 1;
  if (!canMentor(plan)) plan.mentor = false;
  if (plan.readyDay === state.day + 1)
    log("Семейный преемник завершил подготовку", 0);
}
function dynastyState() {
  return (
    state.dynasty || { generation: 1, tookAt: 1, startingAge: 18, plan: null }
  );
}
function founderAge() {
  const d = dynastyState();
  return d.startingAge + Math.floor((state.day - d.tookAt) / YEAR_DAYS);
}
function dynastyPanel() {
  const d = dynastyState(),
    age = founderAge(),
    plan = d.plan,
    ready = !!plan && state.day >= plan.readyDay;
  const next =
    plan?.kind === "family" ? "Преемник из семьи" : "Наёмный управляющий";
  return (
    section("Династия") +
    '<section class="panel dynasty"><div class="eyebrow">СЕМЬЯ / ПРЕЕМСТВЕННОСТЬ</div><h3>Поколение ' +
    d.generation +
    " · " +
    age +
    " лет</h3>" +
    "<p>Подготовь того, кто будет руководить империей дальше. Передача не обнуляет долги и не меняет счета компаний.</p>" +
    (plan
      ? "<p><strong>" +
        next +
        "</strong> · " +
        (ready
          ? "готов принять управление"
          : "подготовка: ещё " + (plan.readyDay - state.day) + " дн.") +
        "</p>" +
        (plan.kind === "family"
          ? "<p>Личное наставничество: " +
            (plan.mentored ?? 0) +
            " / " +
            MENTOR_LIMIT +
            " дн. Каждый такой день сокращает подготовку ещё на сутки, а зарплата за день на 20% ниже. Счета компаний не затрагиваются.</p>" +
            (canMentor(plan)
              ? btn(
                  plan.mentor
                    ? "Поставить наставничество на паузу"
                    : "Начать ежедневное наставничество",
                  "dynasty-mentor",
                  "secondary",
                )
              : "")
          : "") +
        btn(
          "Передать управление",
          "dynasty-handover",
          "primary",
          !ready || age < 50,
        ) +
        '<p class="muted">Передача доступна с 50 лет. В этой версии уход добровольный, случайной потери прогресса нет.</p>'
      : '<div class="notice"><strong>Семейный преемник · 500 млрд ₽</strong><p>Подписка EMPIRE PLUS освобождает от игрового взноса за подготовку. ' +
        (subscriptionActive()
          ? "Тестовая подписка активна."
          : "Стоимость подписки ещё не установлена; оплата не подключена.") +
        "</p>" +
        btn(
          DEV
            ? subscriptionActive()
              ? "Выключить тест подписки"
              : "Тест EMPIRE PLUS · DEV"
            : "О подписке",
          "subscription",
          "secondary",
        ) +
        '</div><div class="row">' +
        btn(
          "Готовить преемника · " + money(successorCost()),
          "dynasty-plan:family",
          "secondary",
          age < 35 || state.cash < successorCost(),
        ) +
        btn(
          "Готовить управляющего · 220 000 ₽",
          "dynasty-plan:manager",
          "secondary",
          age < 35 || state.cash < 220000,
        ) +
        '</div><p class="muted">Планирование с 35 лет. Семейный преемник готовится год (100 дней), управляющий — 180 дней. Передача с 50 лет; смена поколения добровольная.</p>') +
    "</section>"
  );
}
function profile() {
  return (
    heading(
      "Предприниматель",
      "Профиль",
      "Расти, приобретай активы и отслеживай карьеру.",
    ) +
    `<div class="hero"><div><div class="eyebrow">ЧИСТЫЙ КАПИТАЛ</div><div class="money">${money(netWorth())}</div><div class="small gold">Уровень ${level()}</div><div class="hero-foot"><div><small>Возраст</small><strong>${founderAge()} лет</strong></div><div><small>Рабочий опыт</small><strong>${state.experience} дн.</strong></div></div></div><div class="hero-chart">${chart()}</div></div>${dynastyPanel()}${section("Личное имущество")}<div class="grid three">${ASSETS.map((a) => `<div class="tile asset"><div class="tile-top">${tileIcon(a.icon)}<span class="tag ${owned(a.id) ? "good" : ""}">${owned(a.id) ? "В собственности" : "Актив"}</span></div><h3>${a.name}</h3><p>Содержание: ${money(a.upkeep)} / день</p><div class="cost">${money(a.price)}</div>${btn(owned(a.id) ? "Куплено" : "Приобрести", "asset:" + a.id, "primary", owned(a.id) || state.cash < a.price)}</div>`).join("")}</div>${DEV ? section("DEV · Тестирование") + `<div class="panel">${btn("Восстановить баланс 1 млрд ₽", "devfund", "primary")}<p>Ограничения по опыту и дням отключены. Отдельное сохранение.</p></div>` : ""}${section("Настройки")}<div class="panel"><div class="row">${btn("Работа", "go:work", "secondary")}${btn("Экспорт сохранения", "export", "secondary") + btn("Загрузить сохранение", "import", "secondary")}${btn("Начать заново", "reset", "danger")}</div><p style="margin-top:12px">Прогресс сохраняется в этом браузере. Время вне игры не начисляется. ${saveOK ? "" : "Автосохранение не работает: используй панель предупреждения."}</p><div class="notice">Многопользовательский рейтинг, платежи и сервер пока не подключены.</div></div>` +
    '<div id="chance">' +
    chancePanel() +
    "</div>"
  );
}
function calendar(day) {
  return {
    year: Math.floor((day - 1) / YEAR_DAYS) + 1,
    dayOfYear: ((day - 1) % YEAR_DAYS) + 1,
  };
}
const GAME_WEEK = [
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
  "Воскресенье",
];
const weekday = (day) => (day - 1) % 7,
  peakRentalDay = (day) => weekday(day) >= 4;
function dateLabel(day) {
  const d = calendar(day);
  return "Год " + d.year + " · день " + d.dayOfYear;
}
function calendarReturns(businesses = state.businesses, start = state.day) {
  const dates = new Map();
  for (const b of businesses) {
    if (b.type !== "eventrent") continue;
    for (const c of b.rental?.contracts || []) {
      const day = Math.max(start, c.until);
      if (day >= start + 7) continue;
      if (!dates.has(day)) dates.set(day, new Map());
      const companies = dates.get(day),
        r = companies.get(b.id) || {
          id: b.id,
          name: b.name,
          qty: 0,
          protectedQty: 0,
        };
      r.qty += c.qty;
      if (c.protected) r.protectedQty += c.qty;
      companies.set(b.id, r);
    }
  }
  return dates;
}
function agenda() {
  const dates = calendarReturns(),
    d = dynastyState(),
    plan = d.plan,
    ageGate = d.tookAt + Math.max(0, 50 - d.startingAge) * YEAR_DAYS;
  const family = plan
    ? line(
        "Готовность преемника",
        plan.readyDay <= state.day
          ? "Готов"
          : dateLabel(plan.readyDay) +
              (plan.kind === "family" ? " без дальнейшего наставничества" : ""),
      ) +
      line(
        "Передача управления не раньше",
        dateLabel(Math.max(state.day, ageGate, plan.readyDay)),
      )
    : line(
        "Семья / управляющий",
        founderAge() < 35
          ? "Планирование с 35 лет"
          : "Выбери преемника в профиле",
      );
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = state.day + i,
      rows = [...(dates.get(day)?.values() || [])];
    return (
      '<li class="panel agenda-day"' +
      (i === 0 ? ' aria-current="date"' : "") +
      "><h3>" +
      GAME_WEEK[weekday(day)] +
      " · " +
      dateLabel(day) +
      '</h3><p class="muted">' +
      (i === 0 ? "Сегодня · " : "") +
      (peakRentalDay(day)
        ? "Повышенный спрос на прокат"
        : "Обычный спрос на прокат") +
      "</p>" +
      (rows.length
        ? rows
            .map(
              (r) =>
                '<div class="agenda-card"><p>' +
                esc(r.name) +
                " · возврат: " +
                r.qty +
                " шт." +
                (r.protectedQty ? " · с защитой: " + r.protectedQty : "") +
                "</p>" +
                btn("Открыть прокат", "detail:" + r.id, "secondary") +
                "</div>",
            )
            .join("")
        : "<p>Возвратов нет.</p>") +
      "</li>"
    );
  });
  return (
    heading(
      "Ближайшие 7 дней",
      "Календарь",
      "Игровой год — 100 дней. Спрос повышается с пятницы по воскресенье.",
    ) +
    alertPanel()+
    '<ol class="agenda-days">' +
    days.join("") +
    "</ol>" +
    section("Династия") +
    '<section class="panel">' +
    family +
    btn("Открыть профиль", "go:profile", "secondary") +
    "</section>"
  );
}
function updateClock() {
  const date = calendar(state.day);
  const seconds = Math.ceil(state.remaining / 1000);
  $("#dayLabel").textContent =
    "Год " + date.year + " · день " + date.dayOfYear + "/" + YEAR_DAYS;
  $("#dayLabel").setAttribute(
    "title",
    "Открыть календарь · всего игровых дней: " + state.day,
  );
  $("#clock").setAttribute("title", "До следующего игрового дня");
  $("#clock").textContent = state.paused
    ? "Пауза"
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  $("#pauseBtn").innerHTML = icon(state.paused ? "play" : "pause");
  $("#pauseBtn").setAttribute(
    "aria-label",
    state.paused ? "Возобновить время" : "Приостановить время",
  );
}
function render() {
  syncBack();
  paintSaveNotice();
  const nav = navs
    .map(
      ([s, t, i]) =>
        `<button class="nav-button ${screen === s || (s === "business" && ["holding","detail"].includes(screen)) || (s === "home" && screen === "work") ? "active" : ""}" ${screen === s ? ' aria-current="page"' : ""} data-action="go:${s}">${icon(i)}<span>${t}</span></button>`,
    )
    .join("");
  $("#desktopNav").innerHTML = nav;
  $("#mobileNav").innerHTML = nav;
  $("#view").innerHTML = (
    {
      home,
      business: businesses,
      holding: portfolio,
      detail,
      market,
      work,
      bank,
      profile,
      calendar: agenda,
    }[screen] || home
  )();
  updateClock();
  if (screen === "detail") {
    const b = state.businesses.find((x) => x.id === detailId),
      f = $("#settings");
    f?.addEventListener("submit", (e) => e.preventDefault());
    f?.addEventListener("input", (e) => {
      $("#forecast").innerHTML = forecastHTML(draftFromForm(b));
    });
    f?.addEventListener(
      "change",
      () => ($("#forecast").innerHTML = forecastHTML(draftFromForm(b))),
    );
  }
}
function confirmAction(title, text, callback) {
  const dialog = $("#modal");
  $("#modalBody").innerHTML =
    `<h2 id="modalTitle">${esc(title)}</h2><p id="modalDescription">${esc(text)}</p><div class="row"><button id="cancelModal" class="secondary" autofocus>Отмена</button><button id="confirmModal" class="primary">Подтвердить</button></div>`;
  $("#cancelModal").onclick = () => dialog.close();
  $("#confirmModal").onclick = () => {
    dialog.close();
    callback();
  };
  dialog.showModal();
}
function amount(id) {
  const n = Math.floor(Number($(id)?.value));
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}
function finish(message) {
  save();
  render();
  if (message) toast(message);
}
