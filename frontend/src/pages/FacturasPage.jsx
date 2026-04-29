import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { FileText, Plus, Download, Eye, Mail, Search, Calendar, Building2, X, Send } from 'lucide-react'
import api from '../lib/api'
import Modal from '../components/Modal'
import dayjs from 'dayjs'

const ESTADO_STYLES = {
  emitida: { color: '#4a9bff', bg: 'rgba(40,121,255,0.10)',  border: 'rgba(40,121,255,0.24)',  label: 'Emitida' },
  pagada:  { color: '#34d399', bg: 'rgba(16,185,129,0.10)',  border: 'rgba(16,185,129,0.24)',  label: 'Pagada'  },
  anulada: { color: '#f87171', bg: 'rgba(239,68,68,0.10)',   border: 'rgba(239,68,68,0.24)',   label: 'Anulada' },
  otro:    { color: 'var(--text-4)', bg: 'var(--surface-2)', border: 'var(--border)',           label: 'Otro'    },
}

const TIPO_COLORS = {
  FA:  { bg: 'rgba(40,121,255,0.10)',  color: '#4a9bff', border: 'rgba(40,121,255,0.24)' },
  FB:  { bg: 'rgba(100,160,240,0.10)', color: '#88bfff', border: 'rgba(100,160,240,0.24)' },
  FC:  { bg: 'rgba(16,185,129,0.10)',  color: '#34d399', border: 'rgba(16,185,129,0.24)' },
  NCA: { bg: 'rgba(245,158,11,0.10)',  color: '#fbbf24', border: 'rgba(245,158,11,0.24)' },
  NCB: { bg: 'rgba(245,158,11,0.10)',  color: '#fbbf24', border: 'rgba(245,158,11,0.24)' },
  NCC: { bg: 'rgba(245,158,11,0.10)',  color: '#fbbf24', border: 'rgba(245,158,11,0.24)' },
}

const TIPO_NOMBRE = {
  FA: 'Factura A', FB: 'Factura B', FC: 'Factura C',
  NCA: 'NC A', NCB: 'NC B', NCC: 'NC C',
}

function fmtNro(ptoVta, nro) {
  return `${String(ptoVta).padStart(4,'0')}-${String(nro).padStart(8,'0')}`
}
function fmtMoney(n) {
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2 }).format(n)
}
function fmtUsuario(email) {
  if (!email) return null
  const u = email.split('@')[0]
  return u.charAt(0).toUpperCase() + u.slice(1)
}

export default function FacturasPage() {
  const navigate    = useNavigate()
  const queryClient = useQueryClient()
  const [search, setSearch]               = useState('')
  const [empresaFiltro, setEmpresaFiltro] = useState('')
  const [desde, setDesde]                 = useState('')
  const [hasta, setHasta]                 = useState('')
  const [pdfModal, setPdfModal]           = useState(null) // { url, revoke, nombre }
  const [pdfLoading, setPdfLoading]       = useState(null) // facturaId
  const [emailModal, setEmailModal]       = useState(null) // factura obj

  const estadoMutation = useMutation({
    mutationFn: ({ id, estado, observacion_estado }) => api.patch(`/api/facturas/${id}/estado`, { estado, observacion_estado }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['facturas'] }),
    onError: (e) => alert('Error al guardar el estado: ' + e.message),
  })

  const openPDF = async (f) => {
    setPdfLoading(f.id)
    try {
      const result = await api.fetchPDFBlob(f.id)
      setPdfModal({ ...result, nombre: `factura-${fmtNro(f.punto_venta, f.nro_cbte)}.pdf` })
    } catch { /* silencioso */ }
    finally { setPdfLoading(null) }
  }

  const closePDF = () => {
    pdfModal?.revoke()
    setPdfModal(null)
  }

  const { data: facturas = [], isLoading } = useQuery({
    queryKey: ['facturas', empresaFiltro, desde, hasta],
    queryFn: () => {
      const p = new URLSearchParams()
      if (empresaFiltro) p.set('empresa_id', empresaFiltro)
      if (desde) p.set('desde', desde)
      if (hasta) p.set('hasta', hasta)
      return api.get(`/api/facturas?${p}`)
    },
  })
  const { data: empresas = [] } = useQuery({ queryKey: ['empresas'], queryFn: () => api.get('/api/empresas') })

  const filtered = facturas.filter(f => {
    if (!search) return true
    const q = search.trim().toLowerCase()
    return f.clientes?.razon_social?.toLowerCase().includes(q)
      || String(f.nro_cbte).includes(q)
      || f.cae?.includes(q)
  })

  if (isLoading) return (
    <div className="p-8" style={{ color: 'var(--text-4)', fontFamily: "'DM Sans', sans-serif" }}>
      Cargando...
    </div>
  )

  return (
    <div className="p-8 app-fade-in">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <FileText size={17} style={{ color: 'var(--accent)' }} /> Facturas
          {filtered.length > 0 && (
            <span style={{
              fontFamily: "'JetBrains Mono', monospace", fontSize: '12px',
              fontWeight: 400, color: 'var(--text-4)',
              background: 'rgba(40,121,255,0.07)', border: '1px solid var(--border)',
              borderRadius: '20px', padding: '2px 10px', letterSpacing: '0',
            }}>{filtered.length}</span>
          )}
        </h2>
        <button onClick={() => navigate('/facturas/nueva')} className="app-btn">
          <Plus size={14} /> Nueva factura
        </button>
      </div>

      {/* Filtros */}
      <div className="app-filter-bar">
        <div className="relative flex-1" style={{ minWidth: '200px' }}>
          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-5)' }} />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar cliente, número, CAE..."
            className="app-input"
            style={{ paddingLeft: '34px', height: '36px', fontSize: '13px' }}
          />
        </div>
        <div className="relative" style={{ minWidth: '160px' }}>
          <Building2 size={12} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-5)' }} />
          <select
            value={empresaFiltro} onChange={e => setEmpresaFiltro(e.target.value)}
            className="app-input" style={{ paddingLeft: '30px', height: '36px', fontSize: '13px', width: '100%' }}
          >
            <option value="">Todas las empresas</option>
            {empresas.map(e => <option key={e.id} value={e.id}>{e.razon_social}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Calendar size={12} style={{ color: 'var(--text-5)', flexShrink: 0 }} />
          <input type="date" value={desde} onChange={e => setDesde(e.target.value)}
            className="app-input" style={{ width: '130px', height: '36px', fontSize: '13px' }} />
          <span style={{ color: 'var(--text-5)', fontSize: '11px' }}>—</span>
          <input type="date" value={hasta} onChange={e => setHasta(e.target.value)}
            className="app-input" style={{ width: '130px', height: '36px', fontSize: '13px' }} />
        </div>
      </div>

      {/* Tabla */}
      <div className="app-table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              {['Tipo','Número','Fecha','Empresa','Cliente','Por','Total','CAE','Estado',''].map(h => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(f => {
              const tc = TIPO_COLORS[f.tipo_cbte_key] || TIPO_COLORS.FB
              return (
                <tr key={f.id}>
                  <td>
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: '5px',
                      background: tc.bg, border: `1px solid ${tc.border}`,
                      borderRadius: '6px', padding: '3px 8px',
                    }}>
                      <span style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '11px', color: tc.color, letterSpacing: '0.03em' }}>
                        {f.tipo_cbte_key}
                      </span>
                      <span style={{ width: '1px', height: '9px', background: tc.border, flexShrink: 0 }} />
                      <span style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 500, fontSize: '10px', color: tc.color, opacity: 0.7, whiteSpace: 'nowrap' }}>
                        {TIPO_NOMBRE[f.tipo_cbte_key]}
                      </span>
                    </div>
                  </td>
                  <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '12px', color: 'var(--text-3)', letterSpacing: '0.02em' }}>
                    {fmtNro(f.punto_venta, f.nro_cbte)}
                  </td>
                  <td style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-4)' }}>
                    {dayjs(f.fecha).format('DD/MM/YYYY')}
                  </td>
                  <td style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-4)' }}>
                    {f.empresas?.razon_social || '—'}
                  </td>
                  <td style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: 'var(--text-2)', fontWeight: 500 }}>
                    {f.clientes?.razon_social || '—'}
                  </td>
                  <td>
                    {fmtUsuario(f.facturado_por_email)
                      ? <span style={{
                          display: 'inline-block', fontFamily: "'Instrument Sans', sans-serif",
                          fontWeight: 600, fontSize: '11px', color: '#2879ff',
                          background: 'rgba(40,121,255,0.08)', border: '1px solid rgba(40,121,255,0.2)',
                          borderRadius: '5px', padding: '2px 7px',
                        }} title={f.facturado_por_email}>
                          {fmtUsuario(f.facturado_por_email)}
                        </span>
                      : <span style={{ color: 'var(--text-5)', fontSize: '11px' }}>—</span>
                    }
                  </td>
                  <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '13px', fontWeight: 500, color: 'var(--text)', letterSpacing: '-0.01em' }}>
                    $ {fmtMoney(f.importe_total)}
                  </td>
                  <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10.5px', color: 'var(--text-5)', letterSpacing: '0.02em' }}>
                    {f.cae || '—'}
                  </td>
                  <td>
                    <EstadoBadge
                      estado={f.estado || 'emitida'}
                      observacion={f.observacion_estado}
                      onChange={(estado, observacion_estado) => estadoMutation.mutate({ id: f.id, estado, observacion_estado })}
                    />
                  </td>
                  <td style={{ textAlign: 'right', paddingRight: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                      <button
                        className="app-icon-btn"
                        onClick={() => openPDF(f)}
                        title="Previsualizar PDF"
                        disabled={pdfLoading === f.id}
                        style={{ opacity: pdfLoading === f.id ? 0.5 : 1 }}
                      >
                        <Eye size={13} />
                      </button>
                      <button
                        className="app-icon-btn"
                        onClick={() => api.downloadPDF(f.id, `factura-${fmtNro(f.punto_venta, f.nro_cbte)}.pdf`)}
                        title="Descargar PDF"
                      >
                        <Download size={13} />
                      </button>
                      <button
                        className="app-icon-btn"
                        onClick={() => setEmailModal(f)}
                        title="Enviar por email"
                      >
                        <Mail size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={10} className="app-table-empty">No hay facturas</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pdfModal && (
        <Modal title={pdfModal.nombre} onClose={closePDF} size="lg">
          <iframe
            src={pdfModal.url}
            style={{ width: '100%', height: '100%', border: 'none' }}
            title="Previsualización PDF"
          />
        </Modal>
      )}

      {emailModal && (
        <EmailModal factura={emailModal} onClose={() => setEmailModal(null)} />
      )}
    </div>
  )
}

function EstadoBadge({ estado, observacion, onChange }) {
  const [open, setOpen]       = useState(false)
  const [local, setLocal]     = useState(estado)
  const [pos, setPos]         = useState({ top: 0, left: 0 })
  const [obsModal, setObsModal] = useState(false)  // modal de observación para "otro"
  const [obsText, setObsText]   = useState('')
  const btnRef = useRef(null)
  const bloqueada = local === 'otro'
  const s = ESTADO_STYLES[local] || ESTADO_STYLES.emitida

  const openDropdown = useCallback(() => {
    const rect = btnRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 4, left: rect.left })
    setOpen(true)
  }, [])

  useEffect(() => {
    if (!open) return
    const close = e => { if (!e.target.closest('[data-estado-drop]')) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const handleSelect = (key) => {
    setOpen(false)
    if (key === 'otro') {
      setObsText('')
      setObsModal(true)
    } else {
      setLocal(key)
      onChange(key, undefined)
    }
  }

  const confirmarOtro = () => {
    setLocal('otro')
    onChange('otro', obsText)
    setObsModal(false)
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
        <button
          ref={btnRef}
          onClick={() => !bloqueada && (open ? setOpen(false) : openDropdown())}
          title={bloqueada ? (observacion || 'Bloqueada') : 'Cambiar estado'}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '4px',
            background: s.bg, border: `1px solid ${s.border}`,
            borderRadius: '6px', padding: '3px 8px',
            cursor: bloqueada ? 'default' : 'pointer', color: s.color,
            fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700,
            fontSize: '11px', letterSpacing: '0.03em',
            opacity: bloqueada ? 0.85 : 1,
          }}
        >
          {s.label}
          {bloqueada && <span style={{ fontSize: '9px', opacity: 0.6 }}>🔒</span>}
        </button>
        {bloqueada && observacion && (
          <span title={observacion} style={{
            maxWidth: '90px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            fontSize: '11px', color: '#f87171', fontFamily: "'DM Sans', sans-serif", fontStyle: 'italic',
          }}>
            {observacion}
          </span>
        )}
      </div>

      {open && createPortal(
        <div
          data-estado-drop
          style={{
            position: 'fixed', top: pos.top, left: pos.left, zIndex: 9999,
            background: 'var(--surface-card)', border: '1px solid var(--border)',
            borderRadius: '8px', overflow: 'hidden', minWidth: '120px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
          }}
        >
          {Object.entries(ESTADO_STYLES).map(([key, st]) => (
            <button key={key}
              onClick={() => handleSelect(key)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                width: '100%', padding: '8px 12px',
                background: key === local ? 'var(--surface-2)' : 'none',
                border: 'none', cursor: 'pointer', color: st.color,
                fontFamily: "'DM Sans', sans-serif", fontSize: '12px',
                transition: 'background 0.1s',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-2)'}
              onMouseLeave={e => e.currentTarget.style.background = key === local ? 'var(--surface-2)' : 'none'}
            >
              {st.label}
              {key === local && <span style={{ fontSize: '10px', opacity: 0.6 }}>✓</span>}
            </button>
          ))}
        </div>,
        document.body
      )}

      {obsModal && createPortal(
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10000,
          background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            background: 'var(--surface-card)', border: '1px solid var(--border)',
            borderRadius: '12px', padding: '24px', width: '360px',
            boxShadow: '0 16px 40px rgba(0,0,0,0.3)',
          }}>
            <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '14px', color: 'var(--text)', marginBottom: '6px' }}>
              Marcar como Otro
            </p>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-4)', marginBottom: '14px' }}>
              Esta acción bloqueará la factura. Agregá una observación (opcional).
            </p>
            <textarea
              value={obsText}
              onChange={e => setObsText(e.target.value)}
              placeholder="Ej: Acuerdo de pago, cancelada por X motivo..."
              rows={3}
              autoFocus
              style={{
                width: '100%', borderRadius: '8px', padding: '8px 12px', fontSize: '13px',
                background: 'var(--surface-input)', border: '1px solid var(--border-2)',
                color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif",
                resize: 'vertical', outline: 'none', boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '14px' }}>
              <button onClick={() => setObsModal(false)} style={{
                padding: '7px 14px', borderRadius: '7px', border: '1px solid var(--border)',
                background: 'transparent', color: 'var(--text-4)', cursor: 'pointer',
                fontFamily: "'DM Sans', sans-serif", fontSize: '13px',
              }}>
                Cancelar
              </button>
              <button onClick={confirmarOtro} style={{
                padding: '7px 14px', borderRadius: '7px', border: 'none',
                background: 'var(--accent)', color: '#fff', cursor: 'pointer',
                fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '13px',
              }}>
                Confirmar y bloquear
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

function EmailModal({ factura, onClose }) {
  const [para, setPara]     = useState(factura.clientes?.email || '')
  const [cc, setCc]         = useState('')
  const [status, setStatus] = useState(null) // null | 'sending' | { ok } | { err }

  const inpStyle = {
    background: 'var(--surface-input)', border: '1px solid var(--border-2)',
    color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif",
    borderRadius: '8px', padding: '8px 12px', fontSize: '13px',
    width: '100%', outline: 'none',
  }
  const focus = e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-dim)' }
  const blur  = e => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none' }

  const send = async () => {
    setStatus('sending')
    try {
      const res = await api.sendEmail(factura.id, { destinatario: para, cc: cc || undefined })
      setStatus({ ok: res.enviado_a })
    } catch (e) {
      setStatus({ err: e.message })
    }
  }

  const nro = `${String(factura.punto_venta).padStart(4,'0')}-${String(factura.nro_cbte).padStart(8,'0')}`

  return (
    <Modal title={`Enviar ${factura.tipo_cbte_key} ${nro}`} onClose={onClose}>
      <div className="space-y-3">
        <div>
          <label className="app-label">Para</label>
          <input value={para} onChange={e => setPara(e.target.value)} type="email"
            style={inpStyle} onFocus={focus} onBlur={blur} placeholder="email@cliente.com" />
        </div>
        <div>
          <label className="app-label">CC <span style={{ color: 'var(--text-5)', fontWeight: 400 }}>(opcional)</span></label>
          <input value={cc} onChange={e => setCc(e.target.value)} type="email"
            style={inpStyle} onFocus={focus} onBlur={blur} placeholder="copia@ejemplo.com" />
        </div>

        {status === 'sending' && (
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: 'var(--text-4)' }}>Enviando...</p>
        )}
        {status?.ok && (
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: '#34d399' }}>
            ✓ Enviado a {status.ok}
          </p>
        )}
        {status?.err && (
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: '#f87171' }}>
            {status.err}
          </p>
        )}

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', paddingTop: '4px' }}>
          <button onClick={onClose} className="app-btn-ghost">Cancelar</button>
          <button
            onClick={send}
            disabled={!para || status === 'sending' || !!status?.ok}
            className="app-btn"
            style={{ opacity: (!para || status === 'sending' || !!status?.ok) ? 0.5 : 1 }}
          >
            <Send size={13} /> Enviar
          </button>
        </div>
      </div>
    </Modal>
  )
}
