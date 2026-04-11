import { useEffect, useState } from 'react'

import { createEsp } from '../api.js'

const Q_TEMPLATE = [0, 50, 100, 150, 200, 250, 300]

const PASSPORT_TEMPLATE = {
  head: [1180, 1120, 1040, 920, 780, 600, 420],
  efficiency: [0.08, 0.38, 0.48, 0.52, 0.49, 0.4, 0.28],
  power: [2, 55, 125, 185, 230, 245, 238],
}

const STATUS_OPTIONS = ['Работает', 'Плановый ремонт', 'Авария']

function numOr(v, fallback = 0) {
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : fallback
}

export default function AddEspModal({ open, onClose, onSuccess }) {
  const [name, setName] = useState('')
  const [wellName, setWellName] = useState('')
  const [lat, setLat] = useState('60.5')
  const [lon, setLon] = useState('72.0')
  const [region, setRegion] = useState('ХМАО')
  const [status, setStatus] = useState('Работает')
  const [nominalHz, setNominalHz] = useState('50')
  const [headRow, setHeadRow] = useState(() => [...PASSPORT_TEMPLATE.head])
  const [etaRow, setEtaRow] = useState(() => [...PASSPORT_TEMPLATE.efficiency])
  const [powerRow, setPowerRow] = useState(() => [...PASSPORT_TEMPLATE.power])
  const [curFreq, setCurFreq] = useState('50')
  const [curFlow, setCurFlow] = useState('150')
  const [curHead, setCurHead] = useState('850')
  const [curEta, setCurEta] = useState('0.45')
  const [curPower, setCurPower] = useState('180')
  const [staticHead, setStaticHead] = useState('520')
  const [prodK, setProdK] = useState('0.00035')
  const [modelType, setModelType] = useState('quadratic')
  const [submitting, setSubmitting] = useState(false)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (!open) return
    setErr(null)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const applyPassportTemplate = () => {
    setHeadRow([...PASSPORT_TEMPLATE.head])
    setEtaRow([...PASSPORT_TEMPLATE.efficiency])
    setPowerRow([...PASSPORT_TEMPLATE.power])
  }

  const buildPayload = () => {
    const flow_curve = [...Q_TEMPLATE]
    const head_curve = headRow.map((v) => numOr(v))
    const efficiency_curve = etaRow.map((v) => {
      const x = numOr(v)
      return x > 1 ? x / 100 : x
    })
    const power_curve = powerRow.map((v) => numOr(v))
    return {
      name: name.trim() || 'ЭЦН (новый)',
      well_name: wellName.trim() || 'Скв.-1',
      lat: numOr(lat, 0),
      lon: numOr(lon, 0),
      region: region.trim() || '—',
      status,
      nominal_frequency_hz: numOr(nominalHz, 50),
      flow_curve,
      head_curve,
      efficiency_curve,
      power_curve,
      current_frequency: numOr(curFreq, 50),
      current_flow: numOr(curFlow, 0),
      current_head: numOr(curHead, 0),
      current_efficiency: (() => {
        const e = numOr(curEta, 0.4)
        return e > 1 ? e / 100 : e
      })(),
      current_power: numOr(curPower, 0),
      static_head: numOr(staticHead, 0),
      productivity_coefficient: numOr(prodK, 0),
      model_type: modelType,
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setErr(null)
    try {
      const payload = buildPayload()
      await createEsp(payload)
      onSuccess?.()
      onClose()
    } catch (e2) {
      const d = e2?.response?.data?.detail
      if (Array.isArray(d)) {
        setErr(d.map((x) => x.msg || JSON.stringify(x)).join('; '))
      } else if (typeof d === 'string') {
        setErr(d)
      } else {
        setErr(e2?.message ?? 'Ошибка сохранения')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  const updateRow = (setter, idx, val) => {
    setter((prev) => {
      const next = [...prev]
      next[idx] = val
      return next
    })
  }

  return (
    <div
      className="glass-overlay fixed inset-0 z-[9500] flex flex-col justify-end sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-esp-title"
    >
      <div className="glass-panel-strong flex max-h-[92vh] flex-col overflow-hidden rounded-t-3xl shadow-none sm:mx-auto sm:max-w-4xl sm:rounded-3xl">
        <div className="glass-modal-bar flex shrink-0 items-center justify-between px-4 py-3 sm:px-5">
          <div>
            <h2 id="add-esp-title" className="text-base font-bold text-slate-900 sm:text-lg">
              Добавить реальные данные ЭЦН
            </h2>
            <p className="text-xs text-slate-500">
              Паспорт и телеметрия сохраняются в БД и отображаются на карте
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="glass-btn rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-700"
          >
            Закрыть
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5"
        >
          {err && (
            <div className="glass-alert mb-4 rounded-xl px-3 py-2 text-sm font-medium text-red-900">
              {err}
            </div>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Название ЭЦН</span>
              <input
                required
                className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ЭЦН-5-125-1200"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Скважина</span>
              <input
                required
                className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                value={wellName}
                onChange={(e) => setWellName(e.target.value)}
                placeholder="Скв. 101"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Широта</span>
              <input
                required
                className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Долгота</span>
              <input
                required
                className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                value={lon}
                onChange={(e) => setLon(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Регион</span>
              <input
                required
                className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Статус</span>
              <select
                className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600">
              Паспорт (номинальная частота)
            </h3>
            <button
              type="button"
              onClick={applyPassportTemplate}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
            >
              Заполнить шаблоном
            </button>
          </div>
          <div className="mb-2 flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">f ном, Гц</span>
              <input
                className="glass-input w-24 rounded-xl px-2 py-2 text-sm"
                value={nominalHz}
                onChange={(e) => setNominalHz(e.target.value)}
              />
            </label>
          </div>
          <div className="glass-table-wrap mb-6 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs sm:text-sm">
              <thead className="glass-table-head text-slate-700">
                <tr>
                  <th className="px-2 py-2 font-semibold">Q, м³/сут</th>
                  <th className="px-2 py-2 font-semibold">H, м</th>
                  <th className="px-2 py-2 font-semibold">η (0…1)</th>
                  <th className="px-2 py-2 font-semibold">P, кВт</th>
                </tr>
              </thead>
              <tbody>
                {Q_TEMPLATE.map((q, i) => (
                  <tr key={q} className="border-t border-white/40">
                    <td className="px-2 py-1.5 font-mono text-slate-500">{q}</td>
                    <td className="px-2 py-1">
                      <input
                        className="glass-input w-full rounded-lg px-2 py-1 font-mono text-xs"
                        value={headRow[i] ?? ''}
                        onChange={(e) => updateRow(setHeadRow, i, e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        className="glass-input w-full rounded-lg px-2 py-1 font-mono text-xs"
                        value={etaRow[i] ?? ''}
                        onChange={(e) => updateRow(setEtaRow, i, e.target.value)}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        className="glass-input w-full rounded-lg px-2 py-1 font-mono text-xs"
                        value={powerRow[i] ?? ''}
                        onChange={(e) => updateRow(setPowerRow, i, e.target.value)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">
            Текущий режим (телеметрия)
          </h3>
          <div className="mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['Частота, Гц', curFreq, setCurFreq],
              ['Дебит, м³/сут', curFlow, setCurFlow],
              ['Напор, м', curHead, setCurHead],
              ['КПД (0…1)', curEta, setCurEta],
              ['Мощность, кВт', curPower, setCurPower],
            ].map(([label, val, setVal]) => (
              <label key={label} className="block text-sm">
                <span className="mb-1 block font-medium text-slate-700">{label}</span>
                <input
                  required
                  className="glass-input w-full rounded-xl px-2 py-2 text-sm"
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                />
              </label>
            ))}
          </div>

          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">
            Модель скважины
          </h3>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Hст, м</span>
              <input
                required
                className="glass-input w-full rounded-xl px-2 py-2 text-sm"
                value={staticHead}
                onChange={(e) => setStaticHead(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">k (лин/квадр.)</span>
              <input
                required
                className="glass-input w-full rounded-xl px-2 py-2 text-sm"
                value={prodK}
                onChange={(e) => setProdK(e.target.value)}
                title="Линейно: H=Hст+k·Q; квадратично: Hст+k·Q²"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Тип</span>
              <select
                className="glass-input w-full rounded-xl px-2 py-2 text-sm"
                value={modelType}
                onChange={(e) => setModelType(e.target.value)}
              >
                <option value="linear">linear</option>
                <option value="quadratic">quadratic</option>
              </select>
            </label>
          </div>

          <div className="glass-sticky-footer sticky bottom-0 -mx-4 flex flex-wrap gap-2 px-4 pb-4 pt-4 sm:-mx-5 sm:px-5">
            <button
              type="submit"
              disabled={submitting}
              className="glass-btn-emerald rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'Сохранение…' : 'Сохранить в базу'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="glass-btn rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800"
            >
              Отмена
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
