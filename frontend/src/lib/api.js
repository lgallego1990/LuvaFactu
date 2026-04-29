import { supabase } from '../store/auth'

const BASE = import.meta.env.VITE_API_URL || ''

async function getToken() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.access_token || ''
}

async function request(method, path, body = null) {
  const token = await getToken()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30000)

  const opts = {
    method,
    signal: controller.signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  }
  if (body) opts.body = JSON.stringify(body)

  try {
    const res = await fetch(`${BASE}${path}`, opts)
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }))
      throw new Error(err.error || 'Error en la solicitud')
    }
    return res.json()
  } finally {
    clearTimeout(timeout)
  }
}

const api = {
  get:    (path)        => request('GET',    path),
  post:   (path, body)  => request('POST',   path, body),
  put:    (path, body)  => request('PUT',    path, body),
  patch:  (path, body)  => request('PATCH',  path, body),
  delete: (path)        => request('DELETE', path),

  uploadCerts: async (empresaId, certFile, keyFile) => {
    const token = await getToken()
    const form = new FormData()
    form.append('cert', certFile)
    form.append('key',  keyFile)
    const res = await fetch(`${BASE}/api/empresas/${empresaId}/certificados`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }))
      throw new Error(err.error || 'Error subiendo certificados')
    }
    return res.json()
  },

  downloadPDF: async (facturaId, filename) => {
    const token = await getToken()
    const res = await fetch(`${BASE}/api/facturas/${facturaId}/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new Error('Error descargando PDF')
    const blob = await res.blob()
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = filename || `factura-${facturaId}.pdf`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  },

  sendEmail: (facturaId, opts = {}) =>
    request('POST', `/api/facturas/${facturaId}/enviar-email`, opts),

  fetchPDFBlob: async (facturaId) => {
    const token = await getToken()
    const res = await fetch(`${BASE}/api/facturas/${facturaId}/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new Error('Error obteniendo PDF')
    const blob = await res.blob()
    const url  = URL.createObjectURL(blob)
    return { url, revoke: () => URL.revokeObjectURL(url) }
  },

  previewEmail: (body, destinatario) =>
    request('POST', '/api/facturas/preview-email', { ...body, destinatario }),

  previewPDF: async (body) => {
    const token = await getToken()
    const res = await fetch(`${BASE}/api/facturas/preview-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error('Error generando preview')
    const blob = await res.blob()
    const url  = URL.createObjectURL(blob)
    const w = window.open(url, '_blank')
    if (w) w.addEventListener('load', () => URL.revokeObjectURL(url), { once: true })
    else setTimeout(() => URL.revokeObjectURL(url), 30000)
  },
}

export default api
