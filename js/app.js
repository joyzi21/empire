"use strict";
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-action]");
  if (!target || target.disabled) return;
  const [a, arg] = target.dataset.action.split(":");
  if (a === "chance") {
    if (!chanceAction(arg)) return toast("Проверь лимит и остаток очков", true);
    finish("Данные сохранены");
    document.querySelector("#chance details").open = true;
    return;
  }
  if (a === "save-original" && saveOriginal !== null)
    return downloadSave(saveOriginal, "empire-original.json");
  if (a === "save-recover" && recovery)
    return confirmAction(
      "Восстановить резервную копию?",
      "Текущая исходная запись будет сохранена отдельно.",
      () => activateSave(recovery),
    );
  if (a === "import") return $("#importSave")?.click();
  if (a === "market-tab") {
    marketMode = arg === "goods" ? "goods" : "companies";
    return render();
  }
  if (a === "market-filter") {
    companyFilter = arg;
    return render();
  }
  if (a === "market-sort") {
    companySort = companySort === "price" ? "profit" : "price";
    return render();
  }
  if (a === "market-buy") {
    const o = companyOffers().find((x) => x.key === arg);
    if (!o || state.cash < o.price)
      return toast("Предложение недоступно", true);
    return confirmAction(
      "Купить " + o.b.name + "?",
      `С личного счёта будет списано ${money(o.price)}. Компания получит в управление имеющиеся активы и счёт ${money(o.b.account)}. Прибыль не гарантирована.`,
      () => {
        if (!companyBuy(o.key, o.price))
          return toast("Сделка недоступна или цена изменилась", true);
        save();
        openDetail(state.businesses.at(-1).id);
        toast("Компания приобретена");
      },
    );
  }
  if (a === "market-sell") {
    const item = state.businesses.find((x) => x.id === Number(arg));
    if (item) return askCompanySale(item);
    return;
  }

  if (a === "timeskip") {
    if (!DEV)
      return toast("Оплата 149 ₽ пока не подключена. Деньги не списаны.");
    if (saveProblem || !saveOK)
      return toast("Сначала исправь сохранение", true);
    return confirmAction(
      "Пропустить 10 лет?",
      "DEV бесплатно. До 1 000 обычных ходов. При угрозе остановки бизнеса или нехватке личных средств опасный ход отменяется. Время после расчёта на паузе.",
      () => timeSkipReport(runTimeSkip()),
    );
  }
  if (a === "subscription") {
    if (!DEV)
      return toast("EMPIRE PLUS: цена ещё не назначена, оплата недоступна.");
    devSubscription = !devSubscription;
    render();
    return toast(
      devSubscription ? "Тест подписки включён" : "Тест подписки выключен",
    );
  }
  if (a === "dynasty-plan") {
    const cfg = dynastyConfig(arg);
    if (!cfg || dynastyState().plan || founderAge() < 35 || state.cash < cfg[0])
      return toast("План пока недоступен", true);
    return confirmAction(
      "Начать подготовку?",
      "Личный счёт оплатит " +
        money(cfg[0]) +
        ". Подготовка займёт " +
        cfg[1] +
        " игровых дней.",
      () => {
        if (!planSuccessor(arg)) return toast("План пока недоступен", true);
        finish("План преемственности создан");
      },
    );
  }
  if (a === "dynasty-mentor") {
    const plan = dynastyState().plan;
    if (!canMentor(plan)) return;
    plan.mentor = !plan.mentor;
    return finish(
      plan.mentor
        ? "Наставничество начнётся в эти игровые сутки"
        : "Наставничество приостановлено",
    );
  }
  if (a === "dynasty-handover") {
    const d = dynastyState();
    if (!d.plan || state.day < d.plan.readyDay || founderAge() < 50) return;
    return confirmAction(
      "Передать управление?",
      "Начнётся новое поколение. Империя, счета и долги сохранятся.",
      () => {
        state.dynasty = {
          generation: d.generation + 1,
          tookAt: state.day,
          startingAge: d.plan.kind === "family" ? 32 : 45,
          plan: null,
        };
        log("Управление передано новому поколению", 0);
        finish("Смена поколения завершена");
      },
    );
  }
  const b = state.businesses.find((x) => x.id === detailId);
  if (b && supportsGoals(b)) {
    if (a === "reserve-fund") {
      const quote = companyReserve(b);
      if (!quote || state.cash < quote.gap)
        return toast("Проверь остаток и текущие расходы", true);
      return confirmAction(
        "Пополнить счёт компании?",
        "Внести " + money(quote.gap) + " из личных средств в «" + b.name + "»?",
        () => {
          if (companyReserve(b)?.gap !== quote.gap || !ownerMove(b, quote.gap))
            return toast("Сумма изменилась. Проверь счёт.", true);
          finish("Перевод выполнен");
        },
      );
    }
    if (a === "goal-start" && ["0", "1"].includes(arg)) {
      if (!beginGoal(b, Number(arg)))
        return toast("Проверь счёт и текущую цель", true);
      finish("Цель принята");
      document.querySelector(".goal-guide")?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (a === "goal-step") {
      ui(b).tab = goalStep(b)[0];
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (a === "goal-cancel" && b.goal?.status === "active")
      return confirmAction(
        "Отменить цель?",
        "Текущий прогресс будет потерян. Деньги и репутация сохранятся.",
        () => {
          if (cancelGoal(b)) finish("Цель отменена");
        },
      );
  }
  if (a === "convert" && b)
    return confirmAction(
      "Перейти на отраслевые правила?",
      "Счёт, активы и история сохранятся. Сменятся тарифы, должности, расходы и условия работы. Прежние улучшения войдут в балансовую стоимость. Переход необратим в интерфейсе, перед ним сохрани файл игры.",
      () =>
        convertLegacy(b.id)
          ? finish("Правила обновлены")
          : toast("Переход не выполнен. Проверь сохранение.", true),
    );
  if (a === "do" && arg === "plan" && b?.type === "fashion") {
    const v = formValues(),
      price = studioAction(b, "estimate", v);
    if (price === false)
      return toast("Проверь имя, тираж, срок пошива, материал и образцы", true);
    return confirmAction(
      "Запуск · " + v.collection,
      productionSummary(b, v, price),
      () => {
        const msg = reportAction(b, "plan", v);
        if (msg) finish(msg);
        else toast("Недостаточно средств или изменились условия", true);
      },
    );
  }
  if (a === "do" && b?.op) {
    const message = reportAction(b, arg, formValues());
    return message
      ? finish(message)
      : toast("Проверь сумму, остатки и условия операции", true);
  }
  if (
    a === "jump" &&
    b &&
    (industries[b.type]?.desk || ["ads", "resale"].includes(b.type))
  ) {
    ui(b).tab = arg;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (a === "jump" && b?.op)
    return document
      .getElementById(arg + "-section")
      ?.scrollIntoView({ block: "start" });
  if (a === "deal")
    return deal(b, arg)
      ? finish("Расчёт выполнен")
      : toast("Условия изменились", true);
  if (a === "op" && b?.op) {
    const cmd = operationCommands(b).find((c) => c.id === arg);
    return operate(b, arg)
      ? finish(cmd.label + (cmd.price ? " · −" + money(cmd.price) : ""))
      : toast("Проверь условия и баланс", true);
  }
  if (b?.type === "eventrent" && a === "rent-buy") {
    const n = amount("#rentQty"),
      cost = n * RENT.unit,
      r = b.rental;
    if (!n || r.qty + n > RENT.capacity || b.account < cost)
      return toast("Проверь баланс и лимит парка", true);
    r.qty += n;
    b.stockValue = (b.stockValue || 0) + cost;
    businessChange(b, -cost, "Закупка комплектов");
    return finish("Комплекты добавлены");
  }
  if (b?.type === "eventrent" && a === "rent-protect") {
    b.rental.protect = !b.rental.protect;
    return finish("Защита изменена для новых броней");
  }
  if (b?.type === "eventrent" && a === "rent-settings") {
    const n = amount("#rentPrice"),
      days = Number($("#rentDays")?.value);
    if (!n || n > 1000000 || !RENT.durations.includes(days))
      return toast("Проверь тариф и срок", true);
    Object.assign(b.rental, { price: n, days });
    return finish("Тариф сохранён");
  }
  if (a.startsWith("ag") && b?.type === "ads") return agencyAction(b, a, arg);
  if (a.startsWith("shop") && b && special(b)) return shopAction(a, arg, b);
  if (a === "devfund" && DEV) {
    change(1000000000 - state.cash, "DEV: тестовый баланс");
    return finish("Баланс 1 млрд ₽");
  }
  if (b && ["bizfund", "bizwithdraw"].includes(a)) {
    const n = amount("#bizAmount");
    if (!ownerMove(b, a === "bizfund" ? n : -n))
      return toast("Проверь сумму и доступный баланс", true);
    return finish("Перевод выполнен");
  }
  if (a === "allocate" || a === "dividend") {
    const firm = state.businesses.find((x) => x.id === Number(arg)),
      n = amount("#move" + arg);
    if (!ownerMove(firm, a === "allocate" ? n : -n))
      return toast("Проверь сумму и доступные средства", true);
    return finish("Перевод выполнен");
  }
  if (a === "go") return go(arg);
  if (a === "filter") {
    filter = arg;
    return render();
  }
  if (a === "detail") return openDetail(arg);
  if (a === "start") {
    const c = cat(arg);
    return confirmAction("Открыть " + c.name + "?", openingGuide(c), () =>
      startBusiness(arg),
    );
  }
  if (a === "job") {
    if (!takeJob(arg)) return;
    return finish(state.job ? "Ты устроился на работу" : "Ты уволился");
  }
  if (
    a === "foodbuy" &&
    b &&
    foodBusiness(b) &&
    MENUS[b.type].some((x) => arg in x[3])
  ) {
    const n = amount("#food-" + arg),
      [, unit, life] = FOOD[arg];
    if (!n || n > 10000 || b.account < n * unit)
      return toast("Проверь количество и баланс", true);
    b.foodLots ??= [];
    b.foodLots.push({ key: arg, qty: n, unit, expires: state.day + life });
    businessChange(b, -n * unit, "Закупка: " + FOOD[arg][0]);
    return finish("Продукты поступили на склад");
  }
  if (a === "settings" && b) {
    Object.assign(b, draftFromForm(b));
    return finish("Настройки сохранены");
  }
  if (a === "stock" && b && inventory(b)) {
    const n = amount("#stockQty");
    if (!n || n > 10000) return toast("Введи от 1 до 10 000 единиц", true);
    const unit = supplyPrice(prod(b.product), supplier(b.supplier)),
      cost = n * unit;
    if (b.account < cost) return toast("Не хватает денег на закупку", true);
    b.stockValue = (b.stockValue ?? b.stock * b.stockCost) + cost;
    b.stock += n;
    b.stockCost = Math.round(b.stockValue / b.stock);
    businessChange(b, -cost, "Закупка: " + b.name);
    return finish("Товар поступил на склад");
  }
  if (a === "upgrade" && b && !b.op) {
    const cost = upgradeCost(b);
    if (!canUpgrade(b)) return toast("Улучшение недоступно", true);
    businessChange(b, -cost, "Улучшение: " + b.name);
    b.level++;
    return finish("Уровень повышен");
  }
  if (a === "toggle" && b) {
    if (!toggleOperation(b))
      return toast(opLock(b) || "Пополни расчётный счёт", true);
    return finish(b.closed ? "Бизнес на паузе" : "Бизнес возобновлён");
  }
  if (a === "sell" && b) return askCompanySale(b);
  if (["deposit", "withdraw", "borrow", "repay"].includes(a)) {
    const n = amount(
      a === "deposit" || a === "withdraw" ? "#depositAmount" : "#loanAmount",
    );
    if (!n) return toast("Введи корректную сумму", true);
    if (a === "deposit") {
      if (n > state.cash) return toast("Недостаточно денег", true);
      state.deposit += n;
      change(-n, "Пополнение вклада");
    }
    if (a === "withdraw") {
      if (n > state.deposit) return toast("Недостаточно на вкладе", true);
      state.deposit -= n;
      change(n, "Снятие со вклада");
    }
    if (a === "borrow") {
      if (
        n >
        Math.max(10000, Math.floor(Math.max(0, netWorth()) * 0.5)) - state.loan
      )
        return toast("Превышен лимит", true);
      state.loan += n;
      change(n, "Получение кредита");
    }
    if (a === "repay") {
      if (n > state.cash || n > state.loan)
        return toast("Проверь сумму и остаток долга", true);
      state.loan -= n;
      change(-n, "Погашение кредита");
    }
    return finish("Операция выполнена");
  }
  if (a === "asset") {
    const asset = ASSETS.find((x) => x.id === arg);
    if (!asset || owned(arg) || state.cash < asset.price) return;
    return confirmAction(
      "Купить " + asset.name + "?",
      `Стоимость: ${money(asset.price)}.`,
      () => {
        state.assets.push(arg);
        change(-asset.price, "Покупка: " + asset.name);
        finish("Актив приобретён");
      },
    );
  }
  if (a === "reset")
    return confirmAction(
      "Начать новую игру?",
      "Текущее сохранение будет заменено. Предыдущая запись останется в локальной резервной копии.",
      () => activateSave(initial()),
    );
  if (a === "export") {
    downloadSave(
      encodeSave(state),
      DEV ? "empire-dev-save.json" : "empire-save.json",
    );
    return toast("Файл сохранения создан");
  }
});
$("#importSave")?.addEventListener("change", async (e) => {
  const input = e.target,
    file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) return toast("Файл больше 5 МБ", true);
  try {
    const raw = await file.text(),
      next = decodeSave(raw),
      old = !JSON.parse(raw).saveMode;
    confirmAction(
      "Загрузить день " + next.day + "?",
      (old
        ? "Старый файл не отмечает режим игры. Убедись, что он из этой же версии режима (обычная или DEV). "
        : "") +
        "Текущий прогресс будет заменён, а предыдущая запись сохранена локально.",
      () => activateSave(next),
    );
  } catch (e) {
    toast("Файл сохранения не читается или относится к другому режиму", true);
  }
});

$("#nextDay").onclick = () => {
  if (screen === "detail") {
    const b = state.businesses.find((x) => x.id === detailId);
    if (b && JSON.stringify(draftFromForm(b)) !== JSON.stringify(b))
      return confirmAction(
        "Есть несохранённые настройки",
        "Сохранить настройки и перейти к следующему дню?",
        () => {
          Object.assign(b, draftFromForm(b));
          advance();
        },
      );
  }
  advance();
};
$("#pauseBtn").onclick = () => {
  state.paused = !state.paused;
  state.last = Date.now();
  save();
  updateClock();
};
window.addEventListener("hashchange", () => {
  const h = location.hash.slice(1);
  if (h === "business" && screen === "detail") return;
  if (
    [
      "home",
      "business",
      "market",
      "bank",
      "profile",
      "work",
      "calendar",
      "holding",
    ].includes(h) &&
    screen !== h
  ) {
    screen = h;
    detailId = null;
    render();
  }
});
document.addEventListener("visibilitychange", () => {
  state.last = Date.now();
  save();
});
window.addEventListener("beforeunload", save);
setInterval(() => {
  const now = Date.now();
  if (!document.hidden && !state.paused && !$("#modal").open) {
    state.remaining -= Math.min(1500, Math.max(0, now - state.last));
    if (state.remaining <= 0) {
      advance();
    }
  }
  state.last = now;
  updateClock();
}, 1000);
setInterval(save, 15000);
state.businesses.forEach((b) => {
  if (b.type === "drop") b.type = "seller";
  if (special(b)) initShop(b);
});
const h = location.hash.slice(1);
if (
  [
    "home",
    "business",
    "market",
    "bank",
    "profile",
    "work",
    "calendar",
    "holding",
  ].includes(h)
)
  screen = h;
render();
save();
if (window.Telegram?.WebApp) {
  window.Telegram.WebApp.ready();
  window.Telegram.WebApp.expand();
  const tg = window.Telegram.WebApp;
  if (!tg.isVersionAtLeast || tg.isVersionAtLeast("6.1"))
    tg.BackButton?.onClick?.(goBack);
  new MutationObserver(syncBack).observe($("#modal"), {
    attributes: true,
    attributeFilter: ["open"],
  });
  syncBack();
}

function inspectPlot(plot, index) {
  const points = plot.querySelectorAll("circle"),
    point = points[index];
  if (!point) return;
  for (const circle of points)
    circle.setAttribute("r", circle === point ? "5" : "2.6");
  plot.querySelector("output").textContent = point.textContent;
  plot.querySelector("input").value = index;
}
document.addEventListener("input", (e) => {
  if (e.target.matches(".plot-cursor input"))
    inspectPlot(e.target.closest("figure"), e.target.valueAsNumber);
});
document.addEventListener("click", (e) => {
  const svg = e.target.closest(".book-plot svg");
  if (!svg) return;
  const rect = svg.getBoundingClientRect(),
    fraction = (e.clientX - rect.left) / rect.width;
  inspectPlot(
    svg.closest("figure"),
    Math.round(
      clamp((fraction * 300 - 6) / 288, 0, 1) *
        (svg.querySelectorAll("circle").length - 1),
    ),
  );
});
document.addEventListener("input", (e) => {
  if (
    !["paidBudget", "paidDays", "paidChannel", "paidGoal"].includes(e.target.id)
  )
    return;
  const b = state.businesses.find((x) => x.id === detailId);
  if (b?.op?.house && $("#adEstimate"))
    $("#adEstimate").textContent = planPreview(b, formValues());
});
