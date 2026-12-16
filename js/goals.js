"use strict";
// Only settled shifts count. A company earns each distinction once.
function objective(
  title,
  rule,
  units,
  target,
  days,
  measure = (r) => r.volume,
) {
  return { title, rule, units, target, days, measure };
}
const companyGoals = {
  resale: [
    objective(
      "Оборот площадки",
      "Продай подготовленные автомобили.",
      "авто",
      3,
      10,
      (r) => r.sold,
    ),
    objective(
      "Маржа дилера",
      "Заверши дни с продажами и чистой прибылью от 20 000 ₽ за день.",
      "дня",
      4,
      24,
      (r) => r.sold > 0 && r.profit >= 20000,
    ),
  ],
  ads: [
    objective(
      "Сданный бриф",
      "Сдай клиенту проект. Выигрыш тендера и аванс ещё не считаются.",
      "проект",
      1,
      35,
      (r) => r.delivered,
    ),
    objective(
      "Портфель агентства",
      "Сдай три проекта. Учитываются только сдачи в прибыльные дни.",
      "проекта",
      3,
      55,
      (r) => (r.profit > 0 ? r.delivered : 0),
    ),
  ],
  seller: [
    objective(
      "Первая партия",
      "Продай товары на любой площадке. Возвраты и отмены исключены.",
      "шт.",
      20,
      8,
    ),
    objective(
      "Две витрины",
      "Продавай минимум на двух площадках в один день с прибылью по компании.",
      "дня",
      3,
      12,
      (r) =>
        r.profit > 0 &&
        new Set(r.sales.filter((row) => row[3] > 0).map((row) => row[0]))
          .size >= 2,
    ),
  ],
  pickup: [
    objective(
      "Поток заказов",
      "Выдай посылки в одной или нескольких точках сети.",
      "посылок",
      150,
      10,
    ),
    objective(
      "Без штрафов",
      "Выдавай от 40 посылок за день без штрафов по всей сети.",
      "дней",
      5,
      12,
      (r) => r.volume >= 40 && r.locations.every((row) => !row[5]),
    ),
  ],
  detail: [
    objective("Полная запись", "Выполни работы любого пакета.", "авто", 8, 8),
    objective(
      "Постоянные клиенты",
      "Закрой прибыльные смены с клиентами и рейтингом от 85.",
      "смены",
      4,
      10,
      (r, o) => r.volume > 0 && r.profit > 0 && o.rating >= 85,
    ),
  ],
  fashion: [
    objective(
      "Первый тираж",
      "Продай изделия из любых коллекций. Засчитывается выдача, а не сбор денег.",
      "шт.",
      10,
      16,
    ),
    objective(
      "Устойчивые продажи",
      "Заверши дни с продажами одежды и чистой прибылью по марке.",
      "дня",
      4,
      25,
      (r) => r.volume > 0 && r.profit > 0,
    ),
  ],
  lounge: [
    objective("Гостеприимство", "Обслужи гостей в зале.", "гостей", 60, 10),
    objective(
      "Полный зал",
      "Обслуживай от 15 гостей за прибыльную смену.",
      "смены",
      4,
      12,
      (r) => r.volume >= 15 && r.profit > 0,
    ),
  ],
  it: [
    objective(
      "Заказная разработка",
      "Сдай клиентский проект в срок.",
      "проект",
      1,
      12,
      (r) => r.delivered,
    ),
    objective(
      "Свой продукт",
      "Поддерживай базу от 50 подписчиков при активном релизе.",
      "дней",
      5,
      30,
      (_, o) => o.releaseNo > 0 && o.clients >= 50,
    ),
  ],
  club: [
    objective(
      "Танцпол",
      "Собери аудиторию на состоявшихся вечеринках.",
      "гостей",
      200,
      14,
    ),
    objective(
      "Успешная афиша",
      "Проведи вечера с положительным итогом после расходов на артиста и площадку.",
      "вечера",
      4,
      21,
      (r, o) => o.shows?.[0]?.day === r.day && o.shows[0].net > 0,
    ),
  ],
  label: [
    objective(
      "На повторе",
      "Набери прослушивания по всему каталогу.",
      "прослушиваний",
      100000,
      15,
    ),
    objective(
      "Новая музыка",
      "Выпусти новые записи. Подписание артиста и начало записи не считаются.",
      "релиза",
      3,
      21,
      (r) => r.releases,
    ),
  ],
  factory: [
    objective(
      "Отгрузка",
      "Отгрузи изделия заказчикам. Брак не учитывается.",
      "шт.",
      210,
      12,
    ),
    objective(
      "Контроль качества",
      "Сдай партии в срок с долей брака до 6% включительно.",
      "партии",
      2,
      22,
      (r, o) => {
        const x = o.shipped?.[0];
        return (
          x?.day === r.day && r.day <= x.due && x.rejects * 100 <= 6 * x.amount
        );
      },
    ),
  ],
  logistics: [
    objective(
      "Груз доставлен",
      "Заверши рейсы на любом плече.",
      "рейса",
      3,
      12,
    ),
    objective(
      "Точно по графику",
      "Доставь грузы без задержек. Просроченные рейсы не учитываются.",
      "рейсов",
      7,
      18,
      (r) => r.onTime,
    ),
  ],
  platform: [
    objective(
      "Первые заказы",
      "Проведи заказы через площадку.",
      "заказов",
      3000,
      10,
    ),
    objective(
      "Доход от сервисов",
      "Получай плату за сервисы продавцов в прибыльные дни с заказами.",
      "дней",
      5,
      15,
      (r) => r.volume > 0 && r.serviceFees > 0 && r.profit > 0,
    ),
  ],
  bank: [
    objective(
      "Кредитование",
      "Выдай новые кредиты без нарушений нормативов и кризисов. Вклады не входят в сумму.",
      "₽",
      50000000,
      14,
      (r) => (r.incident ? 0 : r.issued),
    ),
    objective(
      "Устойчивый портфель",
      "Закрой прибыльные дни с погашением кредитов без кризисов и нарушений.",
      "дней",
      5,
      40,
      (r) => r.profit > 0 && r.repaid > 0 && !r.incident,
    ),
  ],
  oil: [
    objective(
      "Первая энергия",
      "Передай в сеть энергию с действующих станций.",
      "МВт·ч",
      2500,
      35,
    ),
    objective(
      "Гарантированные поставки",
      "Поставь энергию по фиксированному договору. Спот не учитывается.",
      "МВт·ч",
      6000,
      45,
      (r) => r.contracted,
    ),
  ],
  orbit: [
    objective(
      "Надёжная работа",
      "Обслуживай от 500 клиентов в день без происшествий.",
      "дня",
      4,
      12,
      (r) => r.volume >= 500 && !r.incident,
    ),
    objective(
      "Защита клиентов",
      "Обслуживай от 1 000 клиентов при усиленных лимитах и расширенном контроле без происшествий.",
      "дней",
      6,
      16,
      (r, o) => r.volume >= 1000 && !!o.limits && !!o.security && !r.incident,
    ),
  ],
  scooter: [
    objective(
      "Первые поездки",
      "Набери поездки в одном или нескольких районах.",
      "поездок",
      100,
      10,
    ),
    objective(
      "Сеть районов",
      "Проведи прибыльные дни с поездками хотя бы в двух районах.",
      "дня",
      4,
      18,
      (r) =>
        r.profit > 0 && r.locations.filter((row) => row[3] > 0).length >= 2,
    ),
  ],
};

function supportsGoals(b) {
  return (
    Object.hasOwn(companyGoals, b.type) &&
    !!(b.op || b.type === "ads" || b.type === "resale")
  );
}
function goalDeadline(b) {
  const g = b.goal;
  return g.start + companyGoals[b.type][g.kind].days - 1;
}
function goalBonus(kind) {
  return kind === 0 ? 2 : 5;
}
function beginGoal(b, kind) {
  if (
    !supportsGoals(b) ||
    b.closed ||
    b.account < 0 ||
    ![0, 1].includes(kind) ||
    b.goal?.status === "active" ||
    b.goal?.earned[kind]
  )
    return false;
  b.goal = {
    kind,
    start: state.day,
    through: state.day - 1,
    progress: 0,
    delta: 0,
    bonus: 0,
    status: "active",
    earned: b.goal?.earned || [0, 0],
  };
  return true;
}
function cancelGoal(b) {
  if (b.goal?.status !== "active") return false;
  b.goal.status = "cancelled";
  return true;
}
function settleGoal(b, r) {
  const g = b.goal;
  if (g?.status !== "active" || state.day <= g.through) return;
  const goal = companyGoals[b.type][g.kind];
  const due = goalDeadline(b);
  const worked =
    r?.day === state.day &&
    state.day <= due &&
    !r.blocked &&
    !b.closed &&
    b.account >= 0;
  const value = worked ? Number(goal.measure(r, b.op) ?? 0) : 0;
  g.delta =
    Number.isSafeInteger(value) && value > 0
      ? Math.min(value, goal.target - g.progress)
      : 0;
  g.progress += g.delta;
  g.through = state.day;
  if (g.progress === goal.target) {
    g.status = "won";
    g.earned[g.kind] = state.day;
    g.bonus = Math.max(0, Math.min(goalBonus(g.kind), 100 - b.reputation));
    b.reputation += g.bonus;
    log(
      b.name + " · цель «" + goal.title + "» выполнена · репутация +" + g.bonus,
      0,
    );
  } else if (state.day >= due) {
    g.status = "expired";
    log(b.name + " · истёк срок цели «" + goal.title + "»", 0);
  }
}
function checkGoal(b, day) {
  const g = b.goal;
  if (g === undefined) return;
  const invalid = () => {
    throw Error("invalid goal");
  };
  if (!g || !supportsGoals(b) || ![0, 1].includes(g.kind)) invalid();
  const goal = companyGoals[b.type][g.kind],
    end = goalDeadline(b);
  if (
    !Array.isArray(g.earned) ||
    g.earned.length !== 2 ||
    ![...g.earned, g.start, g.through, g.progress, g.delta, g.bonus].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    !["active", "won", "expired", "cancelled"].includes(g.status) ||
    g.start < 1 ||
    g.start > day ||
    g.through < g.start - 1 ||
    g.through >= day ||
    g.through > end ||
    g.earned[1 - g.kind] >= g.start ||
    g.progress > goal.target ||
    g.delta > g.progress ||
    (g.through < g.start && g.progress > 0) ||
    (g.status === "won") !== (g.progress === goal.target) ||
    (g.status === "won" && (!g.delta || g.through < g.start)) ||
    g.earned[g.kind] !== (g.status === "won" ? g.through : 0) ||
    g.bonus > (g.status === "won" ? goalBonus(g.kind) : 0) ||
    (g.status === "active" && g.through !== day - 1) ||
    (g.status === "expired" && g.through !== end) ||
    (["active", "cancelled"].includes(g.status) && g.through >= end)
  )
    invalid();
}

// A quote is advisory. Funding goes through the normal owner transfer only.
function companyReserve(b, report) {
  if (!supportsGoals(b)) return null;
  const f = b.closed
    ? forecast({ ...b, closed: false })
    : report || forecast(b);
  let amount = Math.max(1, f.fixed, -(f.cashDelta ?? 0));
  let purpose = "Резерв на одну смену по прогнозу";
  if (b.type === "resale") {
    if (!autoUsed(b)) {
      const id =
        b.goal?.status === "active" && b.goal.kind === 1 ? "sedan" : "city";
      const car = cars.find((x) => x.id === id);
      amount = car.cost + car.repair + (repairDays(car) + 1) * (f.fixed + 100);
      purpose =
        car.name +
        " с ремонтом и содержанием до первого дня продаж без рекламы";
    } else {
      const next = b.items.find((x) => x.qty && !x.repaired && !x.repairUntil);
      if (next) {
        amount +=
          next.estimate ?? cars.find((x) => x.id === next.id)?.repair ?? 0;
        purpose = "Содержание площадки и ремонт одной машины";
      }
    }
  } else if (b.type === "bank" && !b.op.licensed && bankEquity(b) < 115000000) {
    purpose = "Капитал для лицензии банка";
    amount = b.account + 115000000 - bankEquity(b);
  } else if (b.type === "orbit" && amount < 5000000) {
    amount = 5000000;
    purpose = "Минимальный резерв оператора";
  }
  const gap = Math.ceil(amount - b.account);
  return Number.isSafeInteger(gap) && gap > 0 ? { gap, purpose } : null;
}
function reservePanel(b, report) {
  const quote = companyReserve(b, report);
  if (!quote) return "";
  const { gap, purpose } = quote;
  return card(
    "Сколько добавить на счёт",
    note(purpose + ". Сумма может измениться после новых операций.") +
      line("Не хватает", money(gap), "negative") +
      line("Личные средства", money(state.cash)) +
      (state.cash < gap
        ? note("Можно внести часть суммы ниже.")
        : btn("Внести " + money(gap), "reserve-fund", "secondary")),
  );
}

// A hint only links to a screen. Purchases, hiring and time remain under player control.
function goalStep(b, report) {
  const o = b.op,
    hard = b.goal?.status === "active" && b.goal.kind === 1;
  const quote = companyReserve(b, report);
  if (quote)
    return ["cash", quote.purpose + ". Не хватает " + money(quote.gap) + "."];
  if (b.closed)
    return [
      b.type === "ads" ? "finance" : b.type === "resale" ? "traffic" : "cash",
      "Возобнови работу. Срок цели продолжает идти.",
    ];
  if (o && !["scooter", "pickup", "fashion"].includes(b.type) && !o.team[0])
    return [
      "staff",
      "Найми сотрудника. Вакантная должность — " +
        industries[b.type].roles[0][0] +
        ".",
    ];
  switch (b.type) {
    case "resale": {
      const stock = b.items.filter((x) => x.qty > 0);
      if (!stock.length)
        return [
          "purchase",
          hard
            ? "Учти налог и ремонт. При базовой цене одного City Compact не хватит для прибыли 20 000 ₽ за день."
            : "Выбери машину с запасом на ремонт и комиссию.",
        ];
      if (!stock.some((x) => x.repaired))
        return [
          "garage",
          stock.some((x) => x.queued || x.repairUntil)
            ? "Проверь очередь ремонта и дату готовности."
            : "Отправь машину в ремонт, чтобы она появилась в продаже.",
        ];
      return [
        "stock",
        autoTraffic(b) > 0
          ? "Проверь цену готовых машин и комиссию площадки."
          : "При текущих ценах покупателей нет. Снизь цену объявления.",
      ];
    }
    case "ads": {
      const active = b.agency?.contracts || [];
      if (!active.length)
        return [
          "tenders",
          "Сравни требования к команде и подай заявку на проект.",
        ];
      const left = Math.min(...active.map((c) => c.left));
      return [
        "finance",
        "До ближайшей сдачи осталось дней — " +
          left +
          ". Проверь, хватит ли денег на зарплаты и исполнение.",
      ];
    }
    case "seller": {
      const stock = b.items.filter((x) => x.qty > 0);
      if (!stock.length)
        return o.inbound?.length
          ? ["stores", "Партия в пути. Проверь срок поставки на склад."]
          : ["products", "Выбери товар и закупи первую партию."];
      if (hard && b.channels.length < 2)
        return ["market", "Подключи вторую площадку для одновременных продаж."];
      const listed = new Set(
        stock.flatMap((x) => x.listed.filter((k) => b.channels.includes(k))),
      );
      return listed.size < (hard ? 2 : 1)
        ? ["stock", "Выставь товары в наличии на подключённых площадках."]
        : ["market", "Сверь цену, комиссию и остатки по площадкам."];
    }
    case "pickup": {
      const live = (o.locations || []).filter((x) => !x.closed);
      if (!live.length)
        return [
          "open",
          "Сравни поток посылок и аренду, затем выбери адрес и сеть.",
        ];
      if (live.every((x) => x.opened > state.day))
        return [
          "network",
          "Первая выдача возможна с дня " +
            Math.min(...live.map((x) => x.opened)) +
            ".",
        ];
      return [
        "network",
        live.some((x) => x.last?.penalty)
          ? "Есть штрафы. Проверь очереди, штат и длительность смен."
          : "Следи за загрузкой и состоянием оборудования в каждой точке.",
      ];
    }
    case "detail": {
      const needed = [1, 3, 6][o.job];
      if (o.kits < needed)
        return [
          "prepare",
          "На одну машину нужно порций химии — " +
            needed +
            ". В наличии — " +
            o.kits +
            ".",
        ];
      return [
        "work",
        o.bookings
          ? "Запись открыта. Проверь загрузку боксов перед закрытием дня."
          : "Открой запись на смену. После рабочего дня её нужно открыть снова.",
      ];
    }
    case "fashion": {
      const h = o.house;
      if (!h) return ["create", "Задай название и направление своей марки."];
      if (!h.products.some((x) => x.inspected))
        return [
          "design",
          "Создай модель и проверь образец перед заказом тиража.",
        ];
      if (!h.drops.some((x) => !x.end))
        return ["launch", "Выбери проверенную модель и запланируй тираж."];
      return h.drops.some((x) => !x.end && (x.funding || x.launch > state.day))
        ? ["calendar", "Сверь сроки сбора, производства и релиза."]
        : ["social", "Поддержи продажи коллекции продвижением."];
    }
    case "lounge":
      if (!o.venues)
        return ["prepare", "Выбери площадку и интерьер до ремонта зала."];
      if (!o.checks)
        return [
          "work",
          "Включи проверку возраста на входе. Без неё зал закрыт.",
        ];
      if (!Math.min(o.food, o.tobacco, o.bar))
        return [
          "prepare",
          "Пополни запасы кухни, бара и смесей. На визит уходит по одной порции.",
        ];
      return [
        "work",
        "Сопоставь бронирования с запасами и длительностью смены.",
      ];
    case "it":
      if (o.work)
        return [
          "work",
          "До сдачи в день " +
            o.due +
            " осталось трудодней — " +
            o.work / 100 +
            ".",
        ];
      if (!hard && !b.goal?.earned[0])
        return [
          "work",
          "Возьми заказ B2B. Оставь разработчикам 5 трудодней на исполнение.",
        ];
      if (!o.releaseNo)
        return [
          "work",
          o.progress < 6
            ? "Подготовь MVP. Прогресс " + o.progress + " из 6."
            : "Опубликуй MVP, чтобы открыть подписки.",
        ];
      return [
        "prepare",
        "Подписчиков — " + o.clients + ". Настрой тариф и привлечение.",
      ];
    case "club":
      if (!o.sites)
        return ["prepare", "Выбери размер площадки и оплати ремонт."];
      return [
        "work",
        o.booked
          ? "Вечеринка назначена на день " +
            (o.showDay || state.day) +
            ". Проверь прогноз посещаемости."
          : "Сравни бюджет и спрос на выходных, затем забронируй артиста.",
      ];
    case "label":
      if (!o.artists.length)
        return [
          "work",
          o.scout
            ? "Подпиши выбранного артиста."
            : "Запусти поиск артиста для первого контракта.",
        ];
      return [
        "work",
        o.artists.every((a) => a.release)
          ? "Записи в работе. Ближайший релиз в день " +
            Math.min(...o.artists.map((a) => a.release)) +
            "."
          : "Закажи запись у свободного артиста.",
      ];
    case "factory":
      if (o.order)
        return [
          "work",
          "Этап " + (o.stage + 1) + " из 4. Срок сдачи — день " + o.due + ".",
        ];
      if (!o.pattern || o.fabric < 250 || (hard && !o.qc))
        return [
          "prepare",
          "Проверь лекала, запас ткани от 250 м и контроль качества.",
        ];
      return [
        "work",
        "Возьми заказ, который цех успеет пройти за четыре этапа.",
      ];
    case "logistics":
      if (!o.fleet && !o.leases)
        return ["prepare", "Купи или возьми в лизинг первый грузовик."];
      if (truckList(o).some((t) => t.mileage >= 55))
        return ["prepare", "Проверь пробег и отправь свободные машины на ТО."];
      return [
        "work",
        o.order
          ? "Заявка подписана. Проверь наличие свободных машин."
          : "Выбери маршрут и подпиши заявку на рейс.",
      ];
    case "platform":
      if (!o.code) return ["prepare", "Запусти разработку платформы."];
      if (!o.merchants || !o.customers)
        return [
          "work",
          "Подключи магазины и привлеки покупателей. Нужны обе стороны.",
        ];
      return [
        "work",
        hard && !o.ads
          ? "Включи платные инструменты для продавцов."
          : "Сверь комиссию, оборот и расходы на инфраструктуру.",
      ];
    case "bank":
      if (!o.licensed) return ["prepare", "Оформи лицензию банка."];
      if (
        bankEquity(b) < Math.max(1e8, 0.14 * bankRisk(o)) ||
        b.account < o.deposits * 0.25
      )
        return [
          "cash",
          "Восстанови капитал и ликвидность. Выдача приостановлена.",
        ];
      return [
        "work",
        !o.policy
          ? "Выбери направление кредитования и условия привлечения вкладов."
          : "Проверяй объём выдач, резервы и погашения.",
      ];
    case "oil":
      if (!o.grid) return ["prepare", "Подключи сеть для продажи энергии."];
      if (!o.wind && !o.thermal)
        return [
          "prepare",
          o.building
            ? "Станция строится до дня " +
              o.until +
              ". Проверь график платежей."
            : "Начни стройку. Для ТЭС потребуется допуск.",
        ];
      if (o.thermal && !o.permit)
        return ["prepare", "Оформи допуск для выработки на ТЭС."];
      return [
        "work",
        o.mode === 1
          ? "Выйди из режима ремонта для возобновления генерации."
          : hard && !o.ppa
            ? "Зафиксируй цену поставки по договору."
            : "Проверь режим генерации и долю поставок по договору.",
      ];
    case "orbit":
      if (!o.license || !o.platform || o.customers < (hard ? 1000 : 500))
        return [
          "prepare",
          "Проверь лицензию, запусти платформу и подключи виртуальных клиентов.",
        ];
      return ["work", "Проверь лимиты и уровень контроля операций."];
    case "scooter":
      if (!o.locations.length)
        return ["map", "Выбери район и получи первое разрешение."];
      if (!o.fleet.length)
        return ["park", "Добавь самокаты на стоянку в открытом районе."];
      if (o.fleet.some((x) => x.health < 55 || x.battery < 35))
        return ["service", "Часть парка требует ремонта или зарядки."];
      if (hard && o.locations.length === 1 && o.lastUse)
        return ["map", "Открой второй район с разрешением на парковку."];
      return ["park", "Проверь распределение самокатов между районами."];
  }
}

function goalTab(b) {
  const g = b.goal;
  return [
    "goals",
    g?.status === "active"
      ? "Цель · " +
        Math.floor((100 * g.progress) / companyGoals[b.type][g.kind].target) +
        "%"
      : "Цели · " + (g?.earned.filter(Boolean).length || 0) + "/2",
  ];
}
function goalMeter(b) {
  const g = b.goal,
    spec = companyGoals[b.type][g.kind],
    end = goalDeadline(b);
  return (
    '<div class="goal-meter"><strong>' +
    esc(spec.title) +
    "</strong><span>" +
    g.progress.toLocaleString("ru-RU") +
    " / " +
    spec.target.toLocaleString("ru-RU") +
    " " +
    spec.units +
    "</span>" +
    '<progress aria-label="Прогресс цели" max="' +
    spec.target +
    '" value="' +
    g.progress +
    '"></progress>' +
    "<small>" +
    (g.through < g.start
      ? "Старт сегодня"
      : "За день " + g.through + " · +" + g.delta.toLocaleString("ru-RU")) +
    "</small>" +
    '<small class="' +
    (end === state.day ? "negative" : "") +
    '">' +
    (end === state.day
      ? "Последний день"
      : "До конца дня " +
        end +
        " · осталось " +
        (end - state.day + 1) +
        " д.") +
    "</small></div>"
  );
}
function goalGuide(b, tabs, current, report) {
  const [id, hint] = goalStep(b, report);
  const title = tabs.find(([key]) => key === id)?.[1];
  return (
    '<div class="goal-guide"><div><div class="eyebrow">Следующий шаг</div>' +
    esc(hint) +
    "</div>" +
    (title && id !== current
      ? btn(title + " →", "goal-step", "secondary")
      : "") +
    "</div>"
  );
}
function goalSummary(b, tabs, current, report) {
  const g = b.goal;
  if (current === "goals") return "";
  if (g?.status === "active") return goalMeter(b);
  if (g && g.through === state.day - 1 && g.status !== "cancelled")
    return goalOutcome(b);
  if (current !== tabs[0][0] || (b.type === "fashion" && b.op.house)) return "";
  return goalGuide(b, tabs, current, report);
}
function goalOutcome(b) {
  const g = b.goal;
  if (!g || g.status === "active") return "";
  const spec = companyGoals[b.type][g.kind];
  return (
    '<p class="goal-outcome ' +
    (g.status === "won" ? "positive" : "muted") +
    '">«' +
    esc(spec.title) +
    "» · " +
    (g.status === "won"
      ? "Выполнено в день " + g.through + " · репутация +" + g.bonus
      : (g.status === "expired" ? "Срок вышел" : "Отменено") +
        " · " +
        g.progress.toLocaleString("ru-RU") +
        " из " +
        spec.target.toLocaleString("ru-RU") +
        ". Можно начать заново.") +
    "</p>"
  );
}
function goalsPanel(b, tabs, report) {
  const g = b.goal,
    active = g?.status === "active";
  const choices = companyGoals[b.type].map((spec, i) => {
    const done = g?.earned[i],
      selected = active && g.kind === i;
    const label = done
      ? "Выполнено · день " + done
      : selected
        ? "В работе"
        : i
          ? "Сложная цель"
          : "Базовая цель";
    return (
      '<section class="panel goal-choice"><div class="eyebrow">' +
      label +
      "</div>" +
      (selected ? goalMeter(b) : "<h3>" + esc(spec.title) + "</h3>") +
      note(spec.rule) +
      (selected
        ? ""
        : line("Цель", spec.target.toLocaleString("ru-RU") + " " + spec.units) +
          line("Дней на выполнение", spec.days)) +
      (done
        ? ""
        : line("Награда", "+" + goalBonus(i) + " к репутации", "positive") +
          (selected
            ? btn("Отменить цель", "goal-cancel", "secondary")
            : active
              ? ""
              : btn(
                  "Выбрать цель",
                  "goal-start:" + i,
                  i ? "secondary" : "primary",
                  b.closed || b.account < 0,
                ))) +
      "</section>"
    );
  });
  if (active && g.kind === 1) choices.reverse();
  return (
    goalOutcome(b) +
    goalGuide(b, tabs, "goals", report) +
    '<div class="grid two goal-options">' +
    choices.join("") +
    "</div>" +
    line("Репутация компании", b.reputation + " / 100") +
    note(
      "Выбери одну цель. Награда за каждую начисляется один раз до предела в 100. При остановке компании срок идёт, прогресс не растёт. Можно отменить цель без штрафа и начать заново.",
    )
  );
}
