# Satl Academy

Русскоязычная школа DevOps с практическими упражнениями. Первый доступный модуль посвящён анализу HTTP-ошибок в SQL. Он содержит три лекции, три задания, пять подсказок на задание и проверку на трёх наборах данных.

## Начать обучение

[Открыть Satl Academy на GitHub Pages](https://gnutov95.github.io/educate_platform/)

В публичной версии SQLite выполняет запросы в Web Worker, редактор поддерживает подсветку, автодополнение и локальные черновики. Прогресс и история сохраняются в браузере. Доступ к GitHub-аккаунту для обучения не нужен.

## Локальный запуск

```sh
docker compose up -d --build
```

Открой http://127.0.0.1:8787. В разделе «Мой прогресс» можно создать локальный аккаунт. Результаты проверок аккаунта считаются на сервере и хранятся в SQLite. Docker Compose сохраняет базу в томе `academy-data`.

| Параметр сервера | По умолчанию | Назначение |
|---|---|---|
| `PORT` | `8787` | Порт HTTP |
| `DB_PATH` | `data/academy.sqlite` | Путь к базе |
| `SECURE_COOKIES` | `0` | Установи `1` при развёртывании за HTTPS |

`/health/live` проверяет HTTP-процесс, `/health/ready` проверяет наличие подключения к SQLite. У Compose порт привязан к loopback.

## Разработка

Требуется Node.js 24.

```sh
npm ci
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm start
```

На GitHub в Pages должен быть выбран источник **GitHub Actions**. Workflow на `main` прогоняет тесты, проверку зависимостей и запуск Compose, затем публикует папку `dist`. GitHub Pages обслуживает публичную сборку. Аккаунты и серверное хранение доступны в локальном профиле.

- [Архитектурные решения](docs/architecture.md)
- [Учебная программа](docs/curriculum.md)
- [План](ROADMAP.md)
- [Текущие задачи](TODO.md)

- [Контракт REST API (OpenAPI)](docs/openapi.yaml)
