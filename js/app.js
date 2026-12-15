"use strict";
// Public maintenance mode. The game code is retained on dev and in Git history.
document.title = "EMPIRE — Технические работы";
document.body.replaceChildren();
const notice = document.createElement("main");
notice.style.cssText = "position:fixed;inset:0;display:grid;place-content:center;text-align:center;padding:24px;background:#101419;color:#f4f0e8;z-index:2147483647;font:16px/1.6 system-ui,sans-serif";
const title = document.createElement("h1");
title.textContent = "EMPIRE — Технические работы";
const message = document.createElement("p");
message.textContent = "Игра временно недоступна. Сохранения не удалены.";
notice.append(title,message);
document.body.append(notice);
window.Telegram?.WebApp?.ready?.();
