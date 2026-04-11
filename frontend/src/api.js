import axios from 'axios'

// Пустая строка: тот же origin (Docker nginx → /api) или dev-proxy Vite.
// Явный URL — например http://localhost:8000 при отдельном запуске бэка.
const baseURL =
  import.meta.env.VITE_API_URL !== undefined && import.meta.env.VITE_API_URL !== ''
    ? import.meta.env.VITE_API_URL
    : ''

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
})

export async function fetchEsps() {
  const { data } = await api.get('/api/esps')
  return data
}

export async function createEsp(body) {
  const { data } = await api.post('/api/esps', body)
  return data
}

export async function fetchEspDetail(espId) {
  const { data } = await api.get(`/api/esps/${espId}`)
  return data
}

export async function fetchEspCurves(espId, frequencyHz) {
  const { data } = await api.get(`/api/esps/${espId}/curves`, {
    params: { frequency_hz: frequencyHz },
  })
  return data
}

export async function optimizeEsp(espId, payload = {}) {
  const { data } = await api.post(`/api/esps/${espId}/optimize`, {
    freq_min: 30,
    freq_max: 60,
    eta_min: 0.25,
    power_factor: 1.15,
    sweep_steps: 72,
    ...payload,
  })
  return data
}
