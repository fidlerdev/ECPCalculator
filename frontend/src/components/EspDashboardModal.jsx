import { useCallback, useEffect, useState } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { fetchEspCurves, fetchEspDetail, optimizeEsp } from '../api.js'

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className="h-[280px] w-full min-w-0">{children}</div>
    </div>
  )
}

export default function EspDashboardModal({ espBrief, onClose }) {
  const [detail, setDetail] = useState(null)
  const [curves, setCurves] = useState(null)
  const [loadErr, setLoadErr] = useState(null)
  const [loading, setLoading] = useState(true)
  const [optResult, setOptResult] = useState(null)
  const [optLoading, setOptLoading] = useState(false)
  const [optErr, setOptErr] = useState(null)

  const load = useCallback(async () => {
    if (!espBrief?.id) return
    setLoading(true)
    setLoadErr(null)
    setOptResult(null)
    setOptErr(null)
    try {
      const [d, c] = await Promise.all([
        fetchEspDetail(espBrief.id),
        fetchEspCurves(espBrief.id, espBrief.current_frequency),
      ])
      setDetail(d)
      setCurves(c)
    } catch (e) {
      const msg =
        e?.response?.data?.detail ?? e?.message ?? 'Ошибка загрузки'
      setLoadErr(typeof msg === 'string' ? msg : JSON.stringify(msg))
    } finally {
      setLoading(false)
    }
  }, [espBrief])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const runOptimize = async () => {
    if (!espBrief?.id) return
    setOptLoading(true)
    setOptErr(null)
    try {
      const data = await optimizeEsp(espBrief.id)
      setOptResult(data)
    } catch (e) {
      const msg =
        e?.response?.data?.detail ?? e?.message ?? 'Ошибка расчёта'
      setOptErr(typeof msg === 'string' ? msg : JSON.stringify(msg))
    } finally {
      setOptLoading(false)
    }
  }

  const passport = curves?.passport ?? []
  const systemCurrent = curves?.system ?? []
  const opCurrent = curves?.operating

  const systemOptimal = optResult?.chart_system_optimal ?? []
  const opOptimal = optResult?.operating_optimal
  const sweep = optResult?.sweep ?? []

  return (
    <div
      className="fixed inset-0 z-[10000] flex flex-col bg-slate-950/55 p-0 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="esp-dashboard-title"
    >
      <div className="flex max-h-full min-h-0 flex-1 flex-col overflow-hidden rounded-none bg-white shadow-2xl md:rounded-2xl">
        <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-4 md:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
              ЭЦН · цифровой двойник
            </p>
            <h2
              id="esp-dashboard-title"
              className="text-xl font-bold text-slate-900 md:text-2xl"
            >
              {espBrief?.name ?? '…'}
            </h2>
            <p className="text-sm text-slate-600">
              {espBrief?.well_name} · {espBrief?.region} ·{' '}
              <span className="font-medium">{espBrief?.status}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-50"
            >
              Обновить
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
            >
              Закрыть
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-6">
          {loading && (
            <p className="text-center text-slate-500">Загрузка данных…</p>
          )}
          {loadErr && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {loadErr}
            </p>
          )}

          {!loading && !loadErr && detail && (
            <>
              <section className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h3 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                    Текущий режим (телеметрия / БД)
                  </h3>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <dt className="text-slate-500">Частота</dt>
                    <dd className="font-medium">{detail.current_frequency} Гц</dd>
                    <dt className="text-slate-500">Дебит</dt>
                    <dd className="font-medium">{detail.current_flow} м³/сут</dd>
                    <dt className="text-slate-500">Напор</dt>
                    <dd className="font-medium">{detail.current_head} м</dd>
                    <dt className="text-slate-500">КПД</dt>
                    <dd className="font-medium">
                      {(detail.current_efficiency * 100).toFixed(2)}%
                    </dd>
                    <dt className="text-slate-500">Мощность</dt>
                    <dd className="font-medium">{detail.current_power} кВт</dd>
                  </dl>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h3 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                    Модель скважины (приток)
                  </h3>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <dt className="text-slate-500">Стат. напор Hст</dt>
                    <dd className="font-medium">{detail.static_head} м</dd>
                    <dt className="text-slate-500">Коэф. k</dt>
                    <dd className="font-medium">{detail.productivity_coefficient}</dd>
                    <dt className="text-slate-500">Тип</dt>
                    <dd className="font-medium">
                      {detail.model_type === 'linear' ? 'линейный' : 'квадратичный'}
                    </dd>
                    <dt className="text-slate-500">Паспорт fном</dt>
                    <dd className="font-medium">{detail.nominal_frequency_hz} Гц</dd>
                  </dl>
                </div>
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/80 p-4 shadow-sm md:col-span-2 lg:col-span-1">
                  <h3 className="mb-2 text-xs font-semibold uppercase text-indigo-800">
                    Оптимизация ПЧ
                  </h3>
                  <p className="mb-3 text-xs text-indigo-900/80">
                    Критерий: <strong>максимум дебита</strong> при ограничениях по КПД и
                    мощности (запас по отказу/перегрузу).
                  </p>
                  <button
                    type="button"
                    onClick={runOptimize}
                    disabled={optLoading}
                    className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {optLoading ? 'Расчёт…' : 'Подобрать оптимальную частоту'}
                  </button>
                  {optErr && (
                    <p className="mt-2 text-xs text-red-700">{optErr}</p>
                  )}
                  {optResult && (
                    <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-indigo-200/60 pt-3 text-sm text-indigo-950">
                      <dt className="text-indigo-800/80">f опт</dt>
                      <dd className="font-semibold">
                        {optResult.optimal_frequency_hz} Гц
                      </dd>
                      <dt className="text-indigo-800/80">Q</dt>
                      <dd className="font-semibold">
                        {optResult.expected_flow} м³/сут
                      </dd>
                      <dt className="text-indigo-800/80">H</dt>
                      <dd>{optResult.expected_head} м</dd>
                      <dt className="text-indigo-800/80">η</dt>
                      <dd>
                        {(optResult.expected_efficiency * 100).toFixed(2)}%
                      </dd>
                      <dt className="text-indigo-800/80">P</dt>
                      <dd>{optResult.expected_power} кВт</dd>
                      <dt className="text-indigo-800/80">Лимит P</dt>
                      <dd>{optResult.power_cap_kw} кВт</dd>
                      <dt className="text-indigo-800/80">η мин</dt>
                      <dd>{(optResult.eta_min * 100).toFixed(0)}%</dd>
                    </dl>
                  )}
                </div>
              </section>

              <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
                Графики
              </h3>
              <div className="grid gap-6 lg:grid-cols-2">
                <ChartCard
                  title="Паспорт насоса (номинальная сетка)"
                  subtitle="Q — дебит, м³/сут; напор и КПД по паспорту"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={passport} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="q" type="number" domain={['dataMin', 'dataMax']} tick={{ fontSize: 11 }} name="Q" />
                      <YAxis yAxisId="h" tick={{ fontSize: 11 }} domain={['auto', 'auto']} />
                      <YAxis yAxisId="e" orientation="right" tick={{ fontSize: 11 }} domain={[0, 'auto']} />
                      <Tooltip formatter={(v, n) => [v, n === 'head' ? 'H, м' : n === 'efficiency' ? 'η' : n]} />
                      <Legend />
                      <Line yAxisId="h" type="monotone" dataKey="head" name="H, м" stroke="#4f46e5" strokeWidth={2} dot={false} />
                      <Line yAxisId="e" type="monotone" dataKey="efficiency" name="η" stroke="#0d9488" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  title="Мощность по паспорту"
                  subtitle="Номинальная частота, кВт"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={passport} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="q" type="number" domain={['dataMin', 'dataMax']} tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="power" name="P, кВт" stroke="#c026d3" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  title="Согласование насос — скважина (текущая частота)"
                  subtitle={`f = ${curves?.frequency_hz ?? '—'} Гц · пересечение Hнас=Hскв`}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={systemCurrent} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="q" type="number" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="h_pump" name="H насос" stroke="#4f46e5" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="h_well" name="H скважина" stroke="#ea580c" strokeWidth={2} dot={false} />
                      {opCurrent?.q != null && (
                        <ReferenceLine
                          x={opCurrent.q}
                          stroke="#6366f1"
                          strokeDasharray="4 4"
                          label={{ value: 'Рабочая Q', fill: '#6366f1', fontSize: 10 }}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>

                {optResult && systemOptimal.length > 0 && (
                  <ChartCard
                    title="Согласование при оптимальной частоте"
                    subtitle={`f = ${opOptimal?.frequency_hz ?? '—'} Гц`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={systemOptimal} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="q" type="number" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="h_pump" name="H насос" stroke="#4f46e5" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="h_well" name="H скважина" stroke="#ea580c" strokeWidth={2} dot={false} />
                        {opOptimal?.q != null && (
                          <ReferenceLine
                            x={opOptimal.q}
                            stroke="#16a34a"
                            strokeDasharray="4 4"
                            label={{ value: 'Опт. Q', fill: '#16a34a', fontSize: 10 }}
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}

                {sweep.length > 0 && (
                  <ChartCard
                    title="Разгон по частоте"
                    subtitle="Точки: зелёный — допустимо (η и P в пределах), серый — отсёк ограничениями"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={sweep} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="frequency_hz" type="number" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip
                          formatter={(v, name, props) => {
                            if (name === 'flow') {
                              const f = props?.payload?.feasible ? 'да' : 'нет'
                              return [`${v} м³/сут (допустимо: ${f})`, 'Дебит']
                            }
                            return [v, name]
                          }}
                        />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="flow"
                          name="Q, м³/сут"
                          stroke="#64748b"
                          strokeWidth={2}
                          dot={(props) => {
                            const { cx, cy, payload } = props
                            if (cx == null || cy == null) return null
                            return (
                              <circle
                                cx={cx}
                                cy={cy}
                                r={5}
                                fill={payload.feasible ? '#22c55e' : '#94a3b8'}
                                stroke="#fff"
                                strokeWidth={1}
                              />
                            )
                          }}
                          activeDot={{ r: 7 }}
                        />
                        {opOptimal?.frequency_hz != null && (
                          <ReferenceLine
                            x={opOptimal.frequency_hz}
                            stroke="#16a34a"
                            strokeDasharray="4 4"
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}

                {sweep.length > 0 && (
                  <ChartCard
                    title="Мощность vs частота"
                    subtitle="Та же разметка допустимости"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={sweep} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="frequency_hz" type="number" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="power"
                          name="P, кВт"
                          stroke="#c026d3"
                          strokeWidth={2}
                          dot={(props) => {
                            const { cx, cy, payload } = props
                            if (cx == null || cy == null) return null
                            return (
                              <circle
                                cx={cx}
                                cy={cy}
                                r={5}
                                fill={payload.feasible ? '#22c55e' : '#94a3b8'}
                                stroke="#fff"
                                strokeWidth={1}
                              />
                            )
                          }}
                        />
                        {optResult?.power_cap_kw != null && (
                          <ReferenceLine
                            y={optResult.power_cap_kw}
                            stroke="#ef4444"
                            strokeDasharray="5 5"
                            label={{ value: 'Лимит P', fill: '#ef4444', fontSize: 10 }}
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
