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

Приложение: `http://localhost:5173` (или URL из вывода Vite). **HMR / Fast Refresh** включён по умолчанию: правки в `.jsx`/`.css` подхватываются без полной перезагрузки.

Если изменения не видны при сохранении (часто Windows или проект в Docker volume), запусти с опросом диска:

```bash
set VITE_USE_POLLING=1&& pnpm dev
```

(PowerShell: `$env:VITE_USE_POLLING=1; pnpm dev`)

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

Из корня репозитория: `docker compose up --build` — фронт **Vite dev** на **http://localhost:35173** с **HMR** (volume `./frontend:/app`, отдельный volume для `node_modules`). Прокси `/api` внутри контейнера идёт на сервис `backend:8000`; переменные `VITE_PROXY_TARGET`, `VITE_HMR_CLIENT_PORT`, `VITE_HMR_HOST` задаёт Compose.

Прод-сборка с nginx: [Dockerfile](Dockerfile) (`pnpm build` + nginx), в Compose по умолчанию не используется.

Локально без Docker: не задавай `VITE_API_URL` (или оставь пустым) — `pnpm dev` проксирует `/api` на `http://127.0.0.1:8000` (или `VITE_PROXY_TARGET`). Явный URL в `.env` нужен только если бэк на другом хосте/порту.
