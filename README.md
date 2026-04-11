# ECPCalculator — карта ЭЦН и расчёт режима

Веб-приложение: **React + Leaflet** (карта, кластеры, попапы) и **FastAPI** (SQLite, генератор синтетических ЭЦН, цифровой двойник и подбор частоты).

## Быстрый старт

1. **Бэкенд** (терминал 1):

   ```bash
   cd backend
   uv sync
   uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

2. Сгенерировать данные:

   ```bash
   curl -X POST http://localhost:8000/api/generate-test-data
   ```

3. **Фронтенд** (терминал 2):

   ```bash
   cd frontend
   pnpm install
   pnpm dev
   ```

4. Открыть в браузере `http://localhost:5173`, кликнуть по маркеру → «Рассчитать оптимальный режим».

Подробности: [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md).

## Docker Compose

Нестандартные порты, чтобы не пересекаться с другими контейнерами:

| Сервис  | Хост-порт | Внутри контейнера |
|---------|-----------|-------------------|
| Фронт (**Vite dev**, HMR, прокси `/api` → бэк) | **35173** | 5173 |
| Бэкенд (прямой доступ к API, Swagger)      | **38471** | 8000 |

```bash
docker compose up --build --force-recreate -d
```

Открыть UI: **http://localhost:35173** (горячая перезагрузка: `./frontend` смонтирован в контейнер). Первый старт фронта может занять время из‑за `pnpm install`. Первый раз наполни БД:

```bash
curl -X POST http://localhost:38471/api/generate-test-data
```

SQLite в именованном volume `ecp_sqlite` (`ESP_DB_PATH=/data/esp.db`). Зависимости фронта в volume `ecp_frontend_node_modules`. Остановка: `docker compose down` (данные в volume сохраняются; `docker compose down -v` — удалит volume).

Статическая сборка (nginx) по-прежнему собирается из [frontend/Dockerfile](frontend/Dockerfile) без Compose — для прод отдельно.

**Порт 35173 не открывается:** посмотри логи фронта — `docker compose logs -f frontend`. Частые причины: старый образ nginx вместо Vite (`docker compose build --no-cache frontend`), контейнер `ecp-frontend` в статусе `Exited`, бэкенд ещё не поднялся (страница всё равно может открыться, API заработает позже).
