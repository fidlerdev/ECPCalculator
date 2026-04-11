set -e
cd /app
if [ ! -f package.json ]; then
  echo "frontend: нет package.json в /app — проверь volume ./frontend:/app"
  exit 1
fi
pnpm install
# Явно vite: pnpm run dev не гарантирует проброс --host/--port в vite
exec pnpm exec vite --host 0.0.0.0 --port 5173
