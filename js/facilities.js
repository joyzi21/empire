"use strict";
// An outlet is a fully settled company in the same ledger. Capital is charged once.
const territories = [
  ["Областной центр", 1.22, 0.45],
  ["Малый город", 0.83, 0.08],
  ["Транспортный узел", 1.06, 0.22],
];
function relatedSites(b) {
  const root = b.parentId || b.id;
  return state.businesses.filter((x) => x.id === root || x.parentId === root);
}
function openSite(b, v) {
  const c = cat(b.type),
    fee = openingCost(c),
    float = openingReserve(c);
  if (
    !industries[b.type].outlet ||
    b.parentId ||
    !b.op.wins ||
    !validInt(v.region, 0, territories.length - 1) ||
    !transact(b, fee + float, "Открытие филиала", "equity")
  )
    return false;
  const x = makeBusiness(b.type, state.nextId++, float);
  Object.assign(x, {
    parentId: b.id,
    region: v.region,
    opened: state.day,
    name: v.siteName || territories[v.region][0] + " №" + x.id,
    invested: fee,
  });
  state.businesses.push(x);
  recordCash(x, float, "Старт филиала", "equity");
  return "Филиал открыт · настрой смену и оборудование";
}
function sitePanel(b) {
  const c = cat(b.type),
    sites = relatedSites(b),
    rows = new Map();
  const body = sites
    .map((x) => {
      const data = financeHistory(x).filter(
        (r) => r.day < state.day && r.day >= state.day - 30,
      );
      for (const r of data) {
        const row = rows.get(r.day) || { day: r.day, revenue: 0, profit: 0 };
        row.revenue += r.revenue;
        row.profit += r.profit;
        rows.set(r.day, row);
      }
      return card(
        x.name,
        line(
          x.parentId ? territories[x.region][0] : "Головная площадка",
          x.closed ? "Пауза" : "Открыта",
        ) +
          line("Сотрудники", x.staff) +
          line("Прибыль за 30 дн.", signed(sumBy(data, (r) => r.profit))) +
          line("На счёте", money(x.account)) +
          (x !== b ? btn("Управлять", "detail:" + x.id, "secondary") : ""),
      );
    })
    .join("");
  const data = [...rows.values()].sort((a, z) => a.day - z.day);
  return (
    card(
      "Действующая сеть · 30 дней",
      reportChart(data, "revenue", "Выручка", "#76a9fa") +
        reportChart(data, "profit", "Чистая прибыль", "#72d6a5") +
        line("Деньги на счетах", money(sumBy(sites, (x) => x.account))) +
        note(
          "Сумма результатов текущих площадок. Переводы между компаниями исключены. У каждой площадки свой штат, счёт и управление.",
        ),
    ) +
    body +
    (b.parentId
      ? ""
      : card(
          "Новый филиал",
          note(
            "После первой прибыльной смены можно открыть филиал. Из средств фирмы на запуск уйдёт " +
              money(openingCost(c)) +
              ", ещё " +
              money(openingReserve(c)) +
              " поступит на счёт филиала. Спрос и прибавка к базовой аренде зависят от места.",
          ) +
            titleField("siteName", "Название филиала") +
            choice(
              "region",
              "Территория",
              territories.map(
                ([s, q, r]) =>
                  s +
                  " · спрос ×" +
                  q +
                  " · +" +
                  money(r * industries[b.type].fixed) +
                  "/д.",
              ),
            ) +
            doBtn(
              "Открыть за " + money(openingCost(c) + openingReserve(c)),
              "outlet",
              !b.op.wins || b.account < openingCost(c) + openingReserve(c),
            ),
        ))
  );
}
function registerDesk(
  type,
  first,
  second,
  group,
  help,
  expansion,
  outlet = false,
  extra = () => "",
  manage = "",
) {
  const m = industries[type];
  m.outlet = outlet;
  m.expansion = expansion;
  m.desk = (b) => {
    const tabs = [
      ["work", first],
      ["prepare", second],
      ["staff", "Команда"],
    ];
    if (outlet) tabs.push(["network", "Филиалы"]);
    return workbench(b, tabs, (tab) => {
      if (tab === "network") return sitePanel(b);
      if (tab === "staff")
        return (
          teamDesk(b) +
          card(
            "Расширение",
            note(manage) +
              note(
                "Открыто рынков · " +
                  b.level +
                  ". Каждый следующий даёт +32% базового спроса и +35% базовых постоянных расходов. Выход требует накопленной прибыли, обученной полной команды и успешных смен. Дни с прибылью и продажами · " +
                  b.op.wins +
                  ". Репутация · " +
                  b.reputation,
              ),
          ) +
          commandGroup(b, (c) => c.id === "scale" && b.level < 5)
        );
      const preparing = tab === "prepare";
      return (
        card(
          preparing ? second : first,
          note(help[+preparing]) + extra(b, preparing),
        ) +
        commandGroup(
          b,
          (c) =>
            !/^(hire|fire|train$|repair$|manager$|scale$)/.test(c.id) &&
            group.test(c.id) === preparing,
        ) +
        (b.last
          ? card(
              "Последняя смена",
              Object.entries(b.last.metrics || {})
                .map(([k, v]) => line(k, v))
                .join("") +
                line("Постоянные расходы", money(b.last.fixed)) +
                line("В том числе зарплата", money(b.last.payroll)) +
                line("Налог", money(b.last.tax)),
            )
          : "") +
        metricCard(forecast(b))
      );
    });
  };
}
registerDesk(
  "lounge",
  "Бронирования",
  "Зал и запасы",
  /^(venue|pipes|food|bar|tobacco|set-(zone|interior|supplier))/,
  [
    "До открытия отремонтируй зал и купи все три вида запасов. Бронь даёт четыре заявки. Выходные повышают спрос. Длинная смена стоит 3 500 ₽ в день. Управляющий бронирует столы за 600 ₽.",
    "Площадка и интерьер фиксируются при ремонте. На визит нужна порция каждого вида. Кухня списывает 8% остатков в сутки. Премиальные закупки дороже на 30% и помогают вернуть гостей.",
  ],
  "Продвижение сети",
  true,
  (b, p) =>
    p
      ? line(
          "Смеси / еда / напитки",
          [b.op.tobacco, b.op.food, b.op.bar].join(" / "),
        )
      : line("Бронь на сегодня", b.op.booked) +
        line("Пиковая смена", weekday(state.day) >= 5 ? "Да" : "Нет"),
);
registerDesk(
  "it",
  "Разработка",
  "Подписки",
  /^(set-plan|campaign|cloud|global|venture|acquire)/,
  [
    "За шесть дней заказчик ждёт пять трудодней работы. Задержка стоит 55 000 ₽. Для выпуска нужен продакт и шесть единиц разработки. Поддержка уменьшает ошибки и долг.",
    "Тариф за месяц. В день начисляется 12/100 тарифа. Дорогая подписка повышает отток. После запуска следи за числом отказов. Инвестор входит от 15 подписчиков.",
  ],
  "Отдел продаж",
  false,
  (b, p) =>
    p
      ? line("Подписки сейчас", b.op.clients)
      : (b.op.versions || [])
          .slice(-4)
          .map((r) =>
            line(
              "Выпуск в день " + r.day,
              r.bugs + " ошибок · " + r.clients + " клиентов",
            ),
          )
          .join(""),
);
registerDesk(
  "club",
  "Афиша",
  "Площадка",
  /^(build|sound|produce|set-venue)/,
  [
    "Выбери тип билета, дату и бюджет. Бронирование сразу оплачивает гонорар и рекламу. Вход ограничен охраной. Стол на каждые 22 гостя даёт 6 500 ₽. Результат вечера учитывает бюджет, расходы дня и бар до налога.",
    "Сначала оплати ремонт. Звук даёт +10% к спросу и стоит 1 200 ₽ в смену. Бюро после пяти вечеров снижает затраты на программу на 20%. Управляющий бронирует свободные вечера с четверга.",
  ],
  "Региональная афиша",
  true,
  (b, p) =>
    p
      ? ""
      : (b.op.shows || [])
          .slice(0, 5)
          .map((x) =>
            line("День " + x.day + " · " + x.n + " гостей", signed(x.net)),
          )
          .join(""),
);
registerDesk(
  "label",
  "Артисты",
  "Релизы и права",
  /^(rights|license|set-)/,
  [
    "После поиска подпиши кандидата. Популярность растёт от репетиций и удачных выпусков. Для тура нужно 25 звёзд. Договор можно продлить в последнюю неделю.",
    "Формат, промо и дату выбери до записи. Проценты — доля посредника. Прямой договор стоит 5 500 ₽ в день. Лицензия на 20 дней уменьшает доступность трека, но даёт фиксированный доход.",
  ],
  "Представительство лейбла",
  false,
  (b, p) =>
    p
      ? line("Каталог сегодня", money(industries.label.assets(b.op))) +
        (b.op.departed || [])
          .slice(0, 5)
          .map((x) =>
            line(talents[x.id] + " · уход в день " + x.day, signed(x.net)),
          )
          .join("")
      : b.op.artists
          .map((a) =>
            line(
              talents[a.id] + " · до дня " + a.until,
              "★ " + a.pop + " / " + a.potential,
            ),
          )
          .join(""),
);
registerDesk(
  "factory",
  "Портфель заказов",
  "Цех",
  /^(set-|fabric|pattern|line)/,
  [
    "Для запуска утверди лекала и купи метр ткани на изделие. На каждой стадии партия обрабатывается целиком. Очередь резервирует 250 м с фиксированной датой. Просрочка уменьшает оплату вдвое.",
    "Порядок мощностей — раскрой, пошив, отделка, упаковка. Линия ограничивает каждый этап 330 изделиями. Сверхурочные дают +55% за 12 500 ₽/д. и больше брака. Сплошная проверка стоит 20 ₽ за изделие на каждом этапе. Управляющий берёт малые заказы.",
  ],
  "Отдел контрактов",
  true,
  (b, p) =>
    p
      ? line("Ткань", b.op.fabric + " м")
      : (b.op.shipped || [])
          .slice(0, 4)
          .map((x) =>
            line(
              "День " + x.day + " · брак " + x.rejects + " из " + x.amount,
              money(x.revenue),
            ),
          )
          .join(""),
);
registerDesk(
  "logistics",
  "Диспетчерская",
  "Автобаза",
  /^(truck|lease|return|hub|maintain)/,
  [
    "Выбери плечо и назначь машину либо подай общую заявку. Рейсы длятся 1, 3 или 6 дней. Международный маршрут требует хаба. На выезде оплачивается топливо и полис (15 500 ₽). Оплата при доставке. За опоздание удерживается четверть.",
    "Парк стоит 6 500 ₽ за машину в сутки сверх лизинга. После 60 дней на линии нужен сервис. Управляющий планирует рейсы и обслуживает машины с 55 дней пробега. Хаб увеличивает поток заявок на четверть за 15 000 ₽ в день.",
  ],
  "Региональная диспетчерская",
  true,
  (b, p) =>
    p
      ? ""
      : (b.op.routeStats?card("Завершённые рейсы",(b.op.routeStats).map((x,i)=>line(["Город","Регион","Международные"][i]+" · "+x.count+" машин, опоздало "+x.late,signed(x.received-x.cost))).join("")+note("Выручка за вычетом топлива, страхования, обратной загрузки и ущерба. Общие расходы и налоги учитываются отдельно.")):"")+b.op.runs
          .map((r) =>
            line(
              "Машины " + (r.ids || []).join(", ") + " · до дня " + r.end,
              money(r.pay),
            ),
          )
          .join(""),
);
registerDesk(
  "platform",
  "Витрина",
  "Склады и ИТ",
  /^(center|code|delivery|shift|set-fraud)/,
  [
    "Сначала запусти код и привлеки обе стороны рынка. Комиссия взимается с выкупленных товаров, реклама зависит от заказов. GMV показывает весь оборот заказов до возвратов. Продавцов и покупателей можно потерять после сбоя.",
    "Код увеличивает надёжность. Проверки стоят 14 000 ₽/д. и уменьшают потери. Одна складская смена обрабатывает 900 заказов. Склад стоит 28 000 ₽/д. и экономит до 40 ₽ на заказ. Отдел партнёров ведёт до трёх складов на сотрудника.",
  ],
  "Подключение новых рынков",
  false,
  (b, p) =>
    p
      ? fulfillmentSites(b.op)
          .map(
            (x, i) =>
              line(
                "Склад №" + (i + 1) + " · смен " + x.shifts,
                (x.today || 0) + " из " + 900 * x.shifts,
              ) +
              line(
                "Всего обработано / затраты",
                x.orders + " / " + money(x.expense),
              ),
          )
          .join("")
      : "",
);
registerDesk(
  "bank",
  "Казначейство",
  "Лицензия и офисы",
  /^(license|branch|digital|office)/,
  [
    "Для выдачи нужны капитал от 100 млн ₽, 14% от риска и деньги на покрытие 25% вкладов. Год равен 100 дням. Ускоренный скоринг удваивает поток и повышает дефолты. Погашение останавливает выдачу.",
    "Для лицензии нужно 115 млн ₽ собственного капитала. Отделение стоит 35 000 ₽ за день. Два сотрудника вместо одного удваивают вклад офиса в поток. Отдел клиентов ведёт четыре отделения на специалиста. Онлайн-банк стоит 45 000 ₽/д.",
  ],
  "Расширение покрытия",
  false,
  (b, p) =>
    p
      ? branches(b.op)
          .map(
            (x, i) =>
              line(
                "Офис №" + (i + 1) + " · смена " + x.staff,
                money(x.today || 0) + " привлечено",
              ) +
              line(
                "Вклады за всё время / расходы",
                money(x.inflow) + " / " + money(x.expense),
              ),
          )
          .join("")
      : line("Капитал сейчас", money(bankEquity(b))) +
        line("Можно вывести", money(distributable(b))),
);
registerDesk(
  "oil",
  "Диспетчерская",
  "Стройка",
  /^(wind|thermal|grid|permit|project|modern)/,
  [
    "Без сети продажи невозможны. ТЭС требует допуска. Контракт фиксирует 3 800 ₽ за МВт·ч для объёма до 60% мощности. Ремонт останавливает генерацию и стоит 550 000 ₽/д.",
    "Ветер зависит от погоды. ТЭС расходует топливо. Модернизация уменьшает переменные расходы на 8% за шаг. Банк возмещает 40% стройки под 11% годовых. Проценты идут сразу, основной долг гасится равными долями за 200 дней с запуска. Сумма долга блокируется для вывода.",
  ],
  "Присоединение нового узла",
  false,
  (b, p) =>
    p
      ? line("Проектный долг", money(b.op.finance || 0))
      : line("Поставки по договору", b.op.ppa + " дн."),
);
registerDesk(
  "detail",
  "Запись",
  "Мастерская",
  /^(kits|bay)/,
  [
    "Восьмичасовая смена. Уход занимает час и одну порцию, полировка 160 минут и три, керамика четыре часа и шесть. Приёмщик ведёт двух мастеров. Очереди и износ снижают удовлетворённость и долю постоянных клиентов. Приглашение от пяти клиентов включает запись.",
    "Без химии работы стоят. Каждому мастеру нужен свободный бокс. Управляющий сам открывает запись за 400 ₽ в день.",
  ],
  "Партнёрские автопарки",
  true,
  (b, p) =>
    p
      ? line("Химия на складе", b.op.kits)
      : line("Смена", b.op.bookings ? "Запись открыта" : "Нет записи") +
        line(
          "Стоимость услуги",
          money([1900, 5200, 12500][b.op.job] * [1, 0.8, 1.35][b.op.rate]),
        ),
);
registerDesk(
  "orbit",
  "Контроль",
  "Платформа",
  /^(license|build|clients)/,
  [
    "Модель вымышленная. Личные очки не участвуют в обороте. Лимиты снижают нагрузку и отток. Контроль стоит 6 500 ₽/д. и уменьшает потери. Каждые десять дней возможна проверка. Аудит снижает вероятность штрафа на 14 процентных пунктов.",
    "Сначала открой лицензию и запусти программное обеспечение. Модуль обслуживает 2 200 виртуальных клиентов за 6 500 ₽/д. Для работы на счёте должно оставаться 5 млн ₽. Выплаты могут превысить виртуальный оборот.",
  ],
  "Центр поддержки",
  false,
  (b, p) =>
    p
      ? line("База", b.op.customers)
      : line("Сверх резерва", signed(b.account - 5000000)),
);
function benchmark(b, tabs) {
  const key = ui(b).tab || tabs[0][0],
    all = [...tabs, goalTab(b), ["result", "Аналитика"], ["cash", "Счёт"]];
  return (
    '<div class="desk">' +
    btn("← Компании", "go:business", "secondary") +
    heading("Компания №" + b.id, b.name) +
    line("Счёт", money(b.account)) +
    line("Прибыль вчера", signed(b.last?.profit || 0)) +
    '<nav class="desk-nav">' +
    all
      .map(([id, title]) =>
        btn(title, "jump:" + id, key === id ? "primary" : "secondary"),
      )
      .join("") +
    "</nav>" +
    goalSummary(b, all, key) +
    shiftReview(b, all, key) +
    (key === "goals"
      ? goalsPanel(b, all)
      : key === "cash"
        ? accountPanel(b)
        : key === "result"
          ? analyticsPanel(b)
          : tabs.find((t) => t[0] === key)[2]) +
    "</div>"
  );
}
