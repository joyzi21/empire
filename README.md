# empire
## Локальная разработка 0.28

Node.js 24+. Выполните `npm ci`, затем `npm run dev`. Откройте http://127.0.0.1:4173.

Остановите сервер перед тестами. Выполните `npx playwright install chromium` и `npm test`. С установленным Google Chrome можно выполнить `EMPIRE_CHANNEL=chrome npm test` без загрузки Chromium.

Архитектура, режимы сохранений и правила разработки описаны в [AGENTS.md](AGENTS.md).
