# Падающие блоки

Браузерная игра с падающими блоками: паки вопросов, крафт, ритм, битвы с боссами, рогалик и «Подъём». Версия 3.0.

## Запуск

Нужен Node 20.19+ или 22.12+.

```bash
npm install
npx playwright install chromium firefox
npm run dev
```

| Команда | Что делает |
|---|---|
| `npm run dev` | игра на http://localhost:5173 |
| `npm run typecheck` | проверка типов (сам Vite типы не проверяет) и того, что логика обходится без браузера |
| `npm run test` | правила без браузера |
| `npm run smoke` | каждый пак запускается и играется в браузере; `dev` поднимается сам |
| `npm run replay` | бот играет все паки с одним зерном, ход партии сверяется со снимками |
| `npm run perf` | замер: сколько занимает кадр в спокойной и тяжёлой сцене |
| `npm run layers` | границы папок и циклы |
| `npm run build` | типы и сборка в `dist` |

- План переноса: [docs/PLAN.md](docs/PLAN.md)
- Как должна вести себя игра: [docs/BEHAVIOR.md](docs/BEHAVIOR.md)
- Контекст для Claude Code: [CLAUDE.md](CLAUDE.md)
