# Падающие блоки

Браузерная игра с падающими блоками: вопросы на разные темы, крафт, ритмика, битвы с боссами, рогалик и «Подъём». Версия 3.0.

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
| `npm run check` | все быстрые проверки разом: формат, линтер, типы, границы, лишний код, правила |
| `npm run format` | отформатировать код (Prettier) |
| `npm run lint` | линтер (oxlint) |
| `npm run typecheck` | проверка типов (сам Vite типы не проверяет) и того, что логика обходится без браузера |
| `npm run test` | правила без браузера |
| `npm run smoke` | каждый режим запускается и играется в браузере; `dev` поднимается сам |
| `npm run replay` | бот играет все режимы и темы с одним зерном, ход партии сверяется со снимками |
| `npm run perf` | замер: сколько занимает кадр в спокойной и тяжёлой сцене |
| `npm run layers` | границы папок и циклы |
| `npm run unused` | неиспользуемые файлы, экспорты и пакеты (knip) |
| `npm run build` | типы и сборка в `dist` |

После каждого push те же проверки идут на GitHub (`.github/workflows/ci.yml`). Опубликовать игру на GitHub Pages:
Actions → «Публикация» → Run workflow. Прогресс хранится в браузере отдельно для каждого адреса.

Шрифты Press Start 2P и Golos Text входят в сборку, лицензия SIL Open Font License 1.1.

- План переноса: [docs/PLAN.md](docs/PLAN.md)
- Как должна вести себя игра: [docs/BEHAVIOR.md](docs/BEHAVIOR.md)
- Контекст для Claude Code: [CLAUDE.md](CLAUDE.md)
