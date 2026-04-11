# Frontend — React + Vite + Leaflet

## Требования

- Node.js 20+
- pnpm

## Установка и запуск

```bash
cd frontend
pnpm install
pnpm dev
```

Приложение: `http://localhost:5173`.

## API

По умолчанию запросы идут на `http://localhost:8000`. Чтобы сменить адрес бэкенда, создай файл `.env` (см. `.env.example`):

```env
VITE_API_URL=http://localhost:8000
```

Перезапусти `pnpm dev` после изменения переменных.

## Сборка

```bash
pnpm build
pnpm preview
```

## Зависимости карты

- `react-leaflet`, `leaflet`
- `react-leaflet-cluster`, `leaflet.markercluster` (кластеры маркеров)

## Docker

Из корня репозитория: `docker compose up --build` — фронт на **35173**, API на **38471** (см. корневой `README.md`). В образе фронта `VITE_API_URL` пустой: запросы идут на тот же хост через nginx (`/api/...`).

Локально без Docker: не задавай `VITE_API_URL` (или оставь пустым) — `pnpm dev` проксирует `/api` на `http://127.0.0.1:8000`. Явный URL в `.env` нужен только если бэк на другом хосте/порту.
