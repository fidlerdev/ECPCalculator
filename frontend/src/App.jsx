import { useEffect, useMemo, useState } from 'react'
import { fetchEsps } from './api.js'
import EspDashboardModal from './components/EspDashboardModal.jsx'
import MapView from './components/MapView.jsx'

export default function App() {
  const [esps, setEsps] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [region, setRegion] = useState('')
  const [selectedEsp, setSelectedEsp] = useState(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await fetchEsps()
        if (!cancelled) setEsps(data)
      } catch (e) {
        if (!cancelled) {
          setError(
            e?.response?.data?.detail ??
              e?.message ??
              'Не удалось загрузить ЭЦН',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const regions = useMemo(() => {
    const s = new Set(esps.map((e) => e.region))
    return [...s].sort((a, b) => a.localeCompare(b, 'ru'))
  }, [esps])

  const filtered = useMemo(() => {
    if (!region) return esps
    return esps.filter((e) => e.region === region)
  }, [esps, region])

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-slate-100">
      <header className="z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 shadow-sm backdrop-blur">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">
            ЭЦН — карта и оптимизация
          </h1>
          <p className="text-xs text-slate-500">
            Клик по точке — полноэкранный дашборд с графиками
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span>Регион</span>
            <select
              className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800 shadow-sm"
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
          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
            ЭЦН: {filtered.length}
          </span>
        </div>
      </header>

      {loading && (
        <div className="flex flex-1 items-center justify-center text-slate-500">
          Загрузка…
        </div>
      )}
      {!loading && error && (
        <div className="m-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {String(error)}
        </div>
      )}
      {!loading && !error && filtered.length === 0 && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-slate-600">
          <p>Нет данных ЭЦН.</p>
          <p className="max-w-md text-xs text-slate-500">
            Запусти бэкенд и выполни{' '}
            <code className="rounded bg-slate-200 px-1">POST /api/generate-test-data</code>
          </p>
        </div>
      )}
      {!loading && !error && filtered.length > 0 && (
        <div className="relative min-h-0 flex-1">
          <MapView esps={filtered} onSelectEsp={setSelectedEsp} />
        </div>
      )}

      {selectedEsp && (
        <EspDashboardModal
          espBrief={selectedEsp}
          onClose={() => setSelectedEsp(null)}
        />
      )}
    </div>
  )
}

