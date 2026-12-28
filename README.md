# Падающие блоки

Браузерная игра с падающими блоками: паки вопросов, крафт, ритм, битвы с боссами, рогалик и «Подъём». Версия 3.0.

## Запуск

Нужен Node 20.19+ или 22.12+.

```bash
npm install -D vite typescript vitest playwright
npx playwright install chromium
npm run dev
```

| Команда | Что делает |
|---|---|
| `npm run dev` | игра на http://localhost:5173 |
| `npm run typecheck` | проверка типов (сам Vite типы не проверяет) |
| `npm run test` | правила без браузера |
| `npm run smoke` | каждый пак запускается и играется; нужен запущенный `dev` |
| `npm run layers` | импорты вверх по слоям и циклы: числа не должны расти |
| `npm run build` | типы и сборка в `dist` |

- План переноса: [docs/PLAN.md](docs/PLAN.md)
- Как должна вести себя игра: [docs/BEHAVIOR.md](docs/BEHAVIOR.md)
- Контекст для Claude Code: [CLAUDE.md](CLAUDE.md)
