# Backend — FastAPI, SQLite, цифровой двойник ЭЦН

## Требования

- Python 3.13+
- [uv](https://docs.astral.sh/uv/)

## Установка

```bash
cd backend
uv sync
```

## Запуск API

```bash
uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Файл базы: `esp.db` в каталоге `backend/` (создаётся при старте).

## Генерация тестовых данных

После запуска сервера:

```bash
curl -X POST http://localhost:8000/api/generate-test-data
```

Ответ: `{"status":"generated","count":<N>}`.

## Основные эндпоинты

- `GET /api/esps` — список ЭЦН для карты
- `POST /api/esps` — добавить реальную запись (тело JSON: паспортные кривые, координаты, телеметрия, модель скважины)
- `GET /api/esps/{id}` — полная карточка
- `GET /api/esps/{id}/curves?frequency_hz=` — паспорт + кривые Hнас/Hскв для графиков (частота по умолчанию — текущая из БД)
- `POST /api/esps/{id}/optimize` — подбор частоты: **максимум дебита** при `eta_min`, `power_factor` (лимит мощности), плюс данные для графиков (`chart_*`, `sweep` с флагом `feasible`)
- `GET /health` — проверка живости

## Модули

- `models.py` — SQLAlchemy ORM
- `generator.py` — синтетические данные по регионам РФ
- `esp_model.py` — `ESPDigitalTwin`, `WellModel`, `ESPOptimizer`

## Docker

См. корневой `docker-compose.yml`: API наружу на порт **38471**, переменная **`ESP_DB_PATH`** задаёт путь к SQLite (в Compose — `/data/esp.db` в volume). CORS: **`CORS_ORIGINS`** (список через запятую).
