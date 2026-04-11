import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchEsps } from './api.js'
import AddEspModal from './components/AddEspModal.jsx'
import EspDashboardModal from './components/EspDashboardModal.jsx'
import MapView from './components/MapView.jsx'

export default function App() {
  const [esps, setEsps] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [region, setRegion] = useState('')
  const [selectedEsp, setSelectedEsp] = useState(null)
  const [addOpen, setAddOpen] = useState(false)

  const loadEsps = useCallback(async (opts = {}) => {
    const silent = Boolean(opts.silent)
    if (!silent) {
      setLoading(true)
      setError(null)
    }
    try {
      const data = await fetchEsps()
      setEsps(data)
    } catch (e) {
      if (!silent) {
        setError(
          e?.response?.data?.detail ??
            e?.message ??
            'Не удалось загрузить ЭЦН',
        )
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadEsps()
  }, [loadEsps])

  const regions = useMemo(() => {
    const s = new Set(esps.map((e) => e.region))
    return [...s].sort((a, b) => a.localeCompare(b, 'ru'))
  }, [esps])

  const filtered = useMemo(() => {
    if (!region) return esps
    return esps.filter((e) => e.region === region)
  }, [esps, region])

  const showMap = !loading && !error && esps.length > 0

  return (
    <div className="liquid-root flex h-full min-h-0 flex-1 flex-col">
      <header className="glass-header z-10 shrink-0 shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 drop-shadow-sm">
              ЭЦН — карта и оптимизация
            </h1>
            <p className="text-xs text-slate-600/90">
              Клик по точке — дашборд · добавление реальных данных — панель ниже
            </p>
          </div>
        </div>
        <div className="glass-toolbar flex flex-wrap items-center gap-2 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="glass-btn-emerald inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 sm:text-sm"
          >
            <span aria-hidden>＋</span>
            Добавить реальные данные
          </button>
          <span className="hidden h-6 w-px bg-white/45 sm:inline" aria-hidden />
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <span className="whitespace-nowrap">Регион</span>
            <select
              className="glass-select rounded-xl px-2.5 py-1.5 text-sm text-slate-800 outline-none ring-indigo-400/35 focus:ring-2"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            >
              <option value="">Все</option>
              {regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <span className="glass-badge ml-auto rounded-full px-2.5 py-1 text-xs font-semibold text-slate-700">
            В базе: {esps.length}
            {region ? ` · на карте: ${filtered.length}` : ''}
          </span>
        </div>
      </header>

      {loading && (
        <div className="flex flex-1 items-center justify-center text-sm font-medium text-slate-600/90">
          Загрузка…
        </div>
      )}
      {!loading && error && (
        <div className="glass-alert m-4 rounded-2xl p-4 text-sm font-medium text-red-900">
          {String(error)}
        </div>
      )}
      {!loading && !error && esps.length === 0 && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="glass-panel max-w-md rounded-2xl px-6 py-6 text-slate-700">
            <p className="text-base font-semibold text-slate-800">Нет ЭЦН в базе</p>
            <p className="mt-2 text-xs text-slate-600">
              Сгенерируй тестовые{' '}
              <code className="rounded-md bg-white/50 px-1.5 py-0.5 text-slate-800">
                POST /api/generate-test-data
              </code>{' '}
              или добавь реальные данные через кнопку выше.
            </p>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="glass-btn-emerald mt-5 w-full rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            >
              Добавить реальные данные
            </button>
          </div>
        </div>
      )}
      {showMap && (
        <div className="relative min-h-0 flex-1">
          {filtered.length === 0 ? (
            <div className="glass-map-overlay absolute inset-0 z-[400] flex items-center justify-center text-sm font-medium text-slate-700">
              Нет точек по выбранному региону
            </div>
          ) : null}
          <MapView esps={filtered} onSelectEsp={setSelectedEsp} />
        </div>
      )}

      <AddEspModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSuccess={() => loadEsps({ silent: true })}
      />

      {selectedEsp && (
        <EspDashboardModal
          espBrief={selectedEsp}
          onClose={() => setSelectedEsp(null)}
        />
      )}
    </div>
  )
}
