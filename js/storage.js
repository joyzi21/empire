"use strict";
const DEV = !!window.EMPIRE_DEV;
const KEY = DEV ? "empire_dev_v07" : "empire_save_v1",
  DAY = 600000,
  YEAR_DAYS = 100;
const initial = () => ({
  version: 1,
  day: 1,
  cash: DEV ? 1000000000 : 10000,
  deposit: 0,
  loan: 0,
  job: null,
  experience: 0,
  businesses: [],
  assets: [],
  history: [DEV ? 1000000000 : 10000],
  ledger: [],
  news: EVENTS[0],
  paused: false,
  remaining: DAY,
  last: Date.now(),
  lastProfit: 0,
  nextId: 1,
  workedDay: 0,
  marketPurchases: [],
});
const BACKUP = KEY + "_backup";
let saveOK = true,
  saveProblem = "",
  saveOriginal = null,
  recovery = null,
  lastWritten = null;
function decodeSave(raw) {
  const x = JSON.parse(raw, (key, value) => {
    if (typeof value === "string" && /[<>"]/.test(value))
      throw new Error("unexpected character");
    return value;
  });
  if (
    !x ||
    x.version !== 1 ||
    !Number.isSafeInteger(x.cash) ||
    !Array.isArray(x.businesses) ||
    (x.saveMode && x.saveMode !== (DEV ? "dev" : "play")) ||
    x.businesses.some(
      (b) =>
        !b ||
        !ALL_BUSINESSES.some(
          (c) => c.id === (b.type === "drop" ? "seller" : b.type),
        ) ||
        !Number.isSafeInteger(b.id) ||
        (b.account != null && !Number.isSafeInteger(b.account)) ||
        (b.items != null &&
          (!Array.isArray(b.items) ||
            b.items.some(
              (i) =>
                !i ||
                typeof i.id !== "string" ||
                !Number.isSafeInteger(i.qty) ||
                i.qty < 0 ||
                !Number.isFinite(i.value) ||
                i.value < 0 ||
                !i.prices ||
                !Array.isArray(i.listed),
            ))) ||
        (b.results != null && !Array.isArray(b.results)) ||
        (b.financeHistory != null &&
          (!Array.isArray(b.financeHistory) ||
            b.financeHistory.some(
              (r) =>
                !r ||
                !Number.isSafeInteger(r.day) ||
                !Number.isFinite(r.revenue) ||
                !Number.isFinite(r.profit),
            ))),
    ) ||
    ["assets", "history", "ledger"].some(
      (k) => x[k] != null && !Array.isArray(x[k]),
    ) ||
    (x.day != null && (!Number.isSafeInteger(x.day) || x.day < 1)) ||
    ["loan", "deposit", "experience"].some(
      (k) => x[k] != null && (!Number.isSafeInteger(x[k]) || x[k] < 0),
    ) ||
    (x.remaining != null &&
      (!Number.isFinite(x.remaining) || x.remaining > DAY)) ||
    x.businesses.some((b) =>
      [
        "level",
        "stock",
        "stockValue",
        "staff",
        "price",
        "ads",
        "servicePrice",
        "reputation",
        "age",
        "total",
      ].some((k) => b[k] != null && !Number.isFinite(b[k])),
    )
  )
    throw new Error("invalid save");
  if (
    x.businesses.some((b) => b.op) &&
    new Set(x.businesses.map((b) => b.id)).size !== x.businesses.length
  )
    throw Error("duplicate ids");
  checkChance(x.chance);
  const fresh = { ...initial(), ...x };
  if (
    !Array.isArray(fresh.marketPurchases) ||
    fresh.marketPurchases.some(
      (k) => typeof k !== "string" || !/^\d+-[a-z]+$/.test(k),
    )
  )
    throw new Error("invalid market");
  fresh.remaining = Math.max(0, fresh.remaining);
  if (fresh.dynasty) {
    const d = fresh.dynasty;
    if (
      !Number.isSafeInteger(d.generation) ||
      d.generation < 1 ||
      !Number.isSafeInteger(d.startingAge) ||
      d.startingAge < 18 ||
      !Number.isSafeInteger(d.tookAt) ||
      d.tookAt < 1 ||
      d.tookAt > (fresh.day || 1) ||
      (d.plan &&
        (!["family", "manager"].includes(d.plan.kind) ||
          !Number.isSafeInteger(d.plan.readyDay) ||
          (d.plan.mentor !== undefined && typeof d.plan.mentor !== "boolean") ||
          (d.plan.mentored !== undefined &&
            (!Number.isInteger(d.plan.mentored) ||
              d.plan.mentored < 0 ||
              d.plan.mentored > 90))))
    )
      throw new Error("invalid dynasty");
  }
  fresh.businesses.forEach((b) => {
    checkRegisters(b, fresh.businesses);
    checkOperation(b);
    b.account ??= 0;
    b.age ??= 0;
    b.reputation ??= 35;
    b.results ??= [];
    b.stockValue ??= (b.stock || 0) * (b.stockCost || 0);
    if (b.type === "drop") b.type = "seller";
    if (b.type === "eventrent") {
      b.rental ??= { qty: 0, price: 3800, days: 2, contracts: [] };
      const r = b.rental;
      if (
        !Number.isSafeInteger(r.qty) ||
        r.qty < 0 ||
        r.qty > 40 ||
        !Number.isSafeInteger(r.price) ||
        r.price < 1 ||
        r.price > 1000000 ||
        ![2, 4, 7].includes(r.days) ||
        (r.protect !== undefined && typeof r.protect !== "boolean") ||
        !Array.isArray(r.contracts) ||
        r.contracts.some(
          (x) =>
            !x ||
            !Number.isSafeInteger(x.until) ||
            !Number.isSafeInteger(x.qty) ||
            x.qty < 1 ||
            (x.protected !== undefined && typeof x.protected !== "boolean"),
        ) ||
        r.contracts.reduce((n, x) => n + x.qty, 0) > r.qty
      )
        throw new Error("invalid rental state");
    }
    if (b.type === "pickup") {
      b.pvzNetwork ??= "vendo";
      b.pvzZone ??= "quiet";
      b.pvzLocked ??= b.age > 0;
      b.pvzStaff ??= Math.max(1, Math.min(4, b.staff || 2));
    }
  });
  reconcileLoans(fresh.businesses);
  fresh.nextId = fresh.businesses.reduce(
    (id, b) => Math.max(id, b.id + 1),
    Number.isSafeInteger(fresh.nextId) ? fresh.nextId : 1,
  );
  return fresh;
}
let state = initial();
try {
  const raw = localStorage.getItem(KEY);
  if (raw !== null) {
    saveOriginal = raw;
    try {
      state = decodeSave(raw);
      lastWritten = raw;
    } catch (e) {
      saveProblem = "invalid";
      const old = localStorage.getItem(BACKUP);
      if (old !== null)
        try {
          recovery = decodeSave(old);
        } catch {}
    }
  }
} catch (e) {
  if (!saveProblem) saveProblem = "unavailable";
  saveOK = false;
}
if (saveProblem) saveOK = false;
if (!EVENTS.some((e) => e.title === state.news?.title)) state.news = EVENTS[4];
state.last = Date.now();
let screen = "home",
  filter = "Все",
  detailId = null,
  toastTimer;
const navs = [
  ["home", "Главная", "home"],
  ["business", "Бизнес", "business"],
  ["market", "Рынок", "market"],
  ["bank", "Финансы", "bank"],
  ["profile", "Профиль", "profile"],
];
function save(rotate = false) {
  if (saveProblem) return false;
  try {
    const next = JSON.stringify({
      ...state,
      last: 0,
      saveMode: DEV ? "dev" : "play",
    });
    if (next !== lastWritten) {
      if (localStorage.getItem(KEY) !== lastWritten) {
        saveProblem = "conflict";
        saveOK = false;
        paintSaveNotice();
        return false;
      }
      if (rotate && lastWritten !== null)
        localStorage.setItem(BACKUP, lastWritten);
      localStorage.setItem(KEY, next);
      lastWritten = next;
    }
    const changed = !saveOK;
    saveOK = true;
    if (changed) paintSaveNotice();
    return true;
  } catch (e) {
    saveOK = false;
    paintSaveNotice();
    return false;
  }
}
function paintSaveNotice() {
  const n = $("#saveNotice");
  if (!n) return;
  const text =
    saveProblem === "invalid"
      ? "Сохранение не читается. Исходные данные не перезаписаны."
      : saveProblem === "conflict"
        ? "Сохранение изменилось в другой вкладке. Здесь запись остановлена; обнови страницу, чтобы продолжить."
        : !saveOK
          ? "Не удалось записать игру. Скачай копию прогресса, прежде чем закрывать страницу."
          : "";
  n.hidden = !text;
  n.innerHTML = text
    ? "<p>" +
      text +
      '</p><div class="row">' +
      (saveProblem === "invalid"
        ? btn("Скачать исходное сохранение", "save-original", "secondary") +
          (recovery
            ? btn("Восстановить резервную копию", "save-recover", "primary")
            : "") +
          btn("Загрузить сохранение", "import", "secondary")
        : btn("Скачать текущий прогресс", "export", "secondary")) +
      "</div>"
    : "";
}
function downloadSave(text, filename) {
  const blob = new Blob([text], { type: "application/json" }),
    url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function replaceSave(next) {
  try {
    const previous = localStorage.getItem(KEY);
    if (previous !== null)
      localStorage.setItem(KEY + "_before_replace", previous);
    const payload = JSON.stringify({
      ...next,
      last: 0,
      saveMode: DEV ? "dev" : "play",
    });
    localStorage.setItem(KEY, payload);
    lastWritten = payload;
    return true;
  } catch (e) {
    saveOK = false;
    paintSaveNotice();
    toast("Замена не выполнена: не удалось записать сохранение", true);
    return false;
  }
}
function activateSave(next) {
  next.last = Date.now();
  if (!replaceSave(next)) return;
  state = next;
  devSubscription = false;
  saveProblem = "";
  saveOriginal = null;
  recovery = null;
  saveOK = true;
  state.businesses.forEach((b) => {
    if (special(b)) initShop(b);
  });
  go("home");
  toast("Сохранение загружено");
}
