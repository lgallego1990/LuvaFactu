import { useState, useCallback, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, ArrowLeft, CheckCircle, Download, Mail, Eye, Send, FileSearch } from 'lucide-react'
import api from '../lib/api'
import dayjs from 'dayjs'

const TIPOS_CBTE    = [
  { v: 'FA',  l: 'FA  —  Factura A' },
  { v: 'FB',  l: 'FB  —  Factura B' },
  { v: 'FC',  l: 'FC  —  Factura C' },
  { v: 'NCA', l: 'NCA  —  Nota de Crédito A' },
  { v: 'NCB', l: 'NCB  —  Nota de Crédito B' },
  { v: 'NCC', l: 'NCC  —  Nota de Crédito C' },
]
const CONCEPTOS     = [{ v: 1, l: 'Productos' }, { v: 2, l: 'Servicios' }, { v: 3, l: 'Ambos' }]
const IVA_OPTS      = [0, 10.5, 21, 27]
const COND_VENTA    = ['Contado', 'Tarjeta de Débito', 'Tarjeta de Crédito', 'Cuenta Corriente', 'Cheque', 'Transferencia Bancaria', 'Otros medios de pago electrónicos', 'Otro']
const COND_IVA_OPTS = [
  'IVA Responsable Inscripto',
  'IVA Sujeto Exento',
  'Consumidor Final',
  'Responsable Monotributo',
  'Sujeto No Categorizado',
  'Proveedor del Exterior',
  'Cliente del Exterior',
  'IVA Liberado - Ley N° 19.640',
  'Monotributista Social',
  'IVA No Alcanzado',
  'Monotributista Trabajador Independiente Promovido',
]
const SIN_IVA_TIPOS  = ['FC', 'NCC']
const NC_TIPOS       = ['NCA', 'NCB', 'NCC']
const COMPAT_TIPO    = { NCA: 'FA', NCB: 'FB', NCC: 'FC' }

const inp    = { background: 'var(--surface-input)', border: '1px solid var(--border-2)', color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif" }
const inpCls = 'w-full rounded-lg px-3 py-2 text-sm outline-none'
const focus  = e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-dim)' }
const blur   = e => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none' }

function fmtMoney(n) { return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2 }).format(n) }
function fmtNro(pv, nr) { return `${String(pv).padStart(4,'0')}-${String(nr).padStart(8,'0')}` }

const ITEM_EMPTY = () => ({ id: Date.now(), producto_id: '', descripcion: '', cantidad: 1, precio_unitario: '', alicuota_iva: 21 })

function calcTotales(items, sinIVA) {
  let neto = 0, iva = 0
  for (const item of items) {
    const cant     = Number(item.cantidad)       || 0
    const precio   = Number(item.precio_unitario) || 0
    const alicuota = Number(item.alicuota_iva)    || 0
    if (sinIVA) {
      neto += precio * cant
    } else {
      const n = precio / (1 + alicuota / 100) * cant
      neto += n
      iva  += precio * cant - n
    }
  }
  return { neto, iva, total: neto + iva }
}

// ── Mini-form de nuevo cliente ───────────────────────────────
function NuevoClienteForm({ onCreado, onCancelar }) {
  const [form, setForm] = useState({ razon_social: '', cuit: '', dni: '', condicion_iva: 'Consumidor Final', domicilio: '', email: '' })
  const [saving, setSaving] = useState(false)
  const [err, setErr]       = useState('')
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSave = async () => {
    if (!form.razon_social) { setErr('Razón social es obligatoria'); return }
    setSaving(true); setErr('')
    try {
      const cliente = await api.post('/api/clientes', form)
      onCreado(cliente)
    } catch (e) { setErr(e.message) }
    finally { setSaving(false) }
  }

  return (
    <div className="mt-3 rounded-xl p-4 space-y-3" style={{ background: 'rgba(40,121,255,0.04)', border: '1px solid rgba(40,121,255,0.15)' }}>
      <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '10px', fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#4090ff' }}>
        Nuevo cliente
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Razón social *">
          <input value={form.razon_social} onChange={e => set('razon_social', e.target.value)} className={`${inpCls} text-xs`} style={inp} placeholder="Nombre o empresa" onFocus={focus} onBlur={blur} />
        </Field>
        <Field label="Condición IVA *">
          <select value={form.condicion_iva} onChange={e => set('condicion_iva', e.target.value)} className={`${inpCls} text-xs`} style={inp} onFocus={focus} onBlur={blur}>
            {COND_IVA_OPTS.map(o => <option key={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="CUIT">
          <input value={form.cuit} onChange={e => set('cuit', e.target.value)} className={`${inpCls} text-xs`} style={inp} placeholder="20-12345678-9" onFocus={focus} onBlur={blur} />
        </Field>
        <Field label="DNI">
          <input value={form.dni} onChange={e => set('dni', e.target.value)} className={`${inpCls} text-xs`} style={inp} placeholder="Solo si no tiene CUIT" onFocus={focus} onBlur={blur} />
        </Field>
        <Field label="Email">
          <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className={`${inpCls} text-xs`} style={inp} placeholder="correo@ejemplo.com" onFocus={focus} onBlur={blur} />
        </Field>
        <Field label="Domicilio">
          <input value={form.domicilio} onChange={e => set('domicilio', e.target.value)} className={`${inpCls} text-xs`} style={inp} placeholder="Dirección" onFocus={focus} onBlur={blur} />
        </Field>
      </div>
      {err && <p className="text-xs" style={{ color: '#f87171', fontFamily: "'DM Sans', sans-serif" }}>{err}</p>}
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancelar} className="app-btn-ghost" style={{ fontSize: '12px', padding: '6px 12px' }}>
          Cancelar
        </button>
        <button type="button" onClick={handleSave} disabled={saving} className="app-btn" style={{ fontSize: '12px', padding: '6px 14px', opacity: saving ? 0.7 : 1 }}>
          {saving ? 'Guardando...' : 'Guardar cliente'}
        </button>
      </div>
    </div>
  )
}

// ── Modal genérico ───────────────────────────────────────────
function Modal({ children, onClose }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}>
      <div className="w-full max-w-md rounded-2xl p-6" style={{ background: 'var(--surface)', border: '1px solid var(--border-2)', boxShadow: '0 32px 72px rgba(0,0,0,0.4)' }}>
        {children}
      </div>
    </div>
  )
}

// ── Selector de cliente con búsqueda ─────────────────────────
function ClienteCombobox({ clientes, value, onChange }) {
  const [open, setOpen]   = useState(false)
  const [search, setSearch] = useState('')
  const wrapRef           = useRef(null)

  const selected = clientes.find(c => c.id === value)

  const filtered = search.trim()
    ? clientes.filter(c =>
        c.razon_social?.toLowerCase().includes(search.toLowerCase()) ||
        (c.cuit || '').includes(search) ||
        (c.dni  || '').includes(search)
      )
    : clientes

  useEffect(() => {
    const close = e => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const handleSelect = c => { onChange(c); setSearch(''); setOpen(false) }

  return (
    <div ref={wrapRef} style={{ position: 'relative', flex: 1 }}>
      <input
        type="text"
        value={open ? search : (selected ? `${selected.razon_social}${selected.cuit ? ` (${selected.cuit})` : ''}` : '')}
        onChange={e => { setSearch(e.target.value); setOpen(true); if (!e.target.value) onChange(null) }}
        onFocus={() => { setSearch(''); setOpen(true) }}
        placeholder="Buscar por nombre, CUIT o DNI..."
        className={`${inpCls} w-full`}
        style={{ ...inp, paddingRight: '28px' }}
        autoComplete="off"
      />
      <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', color: '#526f90', pointerEvents: 'none', fontSize: '11px' }}>▾</span>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 3px)', left: 0, right: 0,
          zIndex: 50,
          background: 'var(--surface)',
          border: '1px solid var(--border-strong)',
          borderRadius: '8px',
          maxHeight: '220px', overflowY: 'auto',
          boxShadow: '0 16px 40px rgba(0,0,0,0.25)',
        }}>
          {filtered.length === 0
            ? <div style={{ padding: '12px 14px', fontFamily: "'DM Sans',sans-serif", fontSize: '12px', color: 'var(--text-4)' }}>Sin resultados</div>
            : filtered.map(c => (
              <div
                key={c.id}
                onMouseDown={() => handleSelect(c)}
                style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border-subtle)', background: c.id === value ? 'var(--accent-dim)' : 'transparent', transition: 'background 0.1s' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--accent-dim)'}
                onMouseLeave={e => e.currentTarget.style.background = c.id === value ? 'var(--accent-dim)' : 'transparent'}
              >
                <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: '13px', color: 'var(--text-2)' }}>{c.razon_social}</div>
                {(c.cuit || c.dni) && (
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: '11px', color: 'var(--text-4)', marginTop: '2px' }}>
                    {c.cuit || c.dni}{c.condicion_iva ? ` · ${c.condicion_iva}` : ''}
                  </div>
                )}
              </div>
            ))
          }
        </div>
      )}
    </div>
  )
}

const FACTURA_TO_NC = { FA: 'NCA', FB: 'NCB', FC: 'NCC' }

export default function NuevaFacturaPage() {
  const navigate    = useNavigate()
  const location    = useLocation()
  const queryClient = useQueryClient()

  const [empresaId, setEmpresaId]       = useState('')
  const [clienteId, setClienteId]       = useState('')
  const [tipoCbte, setTipoCbte]         = useState('FC')
  const [concepto, setConcepto]         = useState(2)
  const [fecha, setFecha]               = useState(dayjs().format('YYYY-MM-DD'))
  const [fchServDesde, setFchServDesde] = useState(dayjs().format('YYYY-MM-DD'))
  const [fchServHasta, setFchServHasta] = useState(dayjs().format('YYYY-MM-DD'))
  const [fchVtoPago, setFchVtoPago]     = useState(dayjs().format('YYYY-MM-DD'))
  const [condicionVenta, setCondicionVenta] = useState('Transferencia Bancaria')
  const [items, setItems]               = useState([ITEM_EMPTY()])
  const [observaciones, setObs]         = useState('')

  const [cbteAsocId, setCbteAsocId]     = useState('')
  const [pendingCbteAsocId, setPendingCbteAsocId] = useState(null)
  const [previewEmail, setPreviewEmail] = useState('')
  const [previewEmailOk, setPreviewEmailOk]       = useState(false)
  const [previewEmailSending, setPreviewEmailSending] = useState(false)
  const [step, setStep]                 = useState('form')
  const [catOpen, setCatOpen]           = useState(null)
  const [showNuevoCliente, setShowNuevoCliente] = useState(false)
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [emailDest, setEmailDest]       = useState('')
  const [emailCc, setEmailCc]           = useState('')
  const [emailSending, setEmailSending] = useState(false)
  const [emailOk, setEmailOk]           = useState(false)
  const [emitting, setEmitting]         = useState(false)
  const [resultado, setResultado]       = useState(null)
  const [error, setError]               = useState('')

  const { data: empresas  = [] } = useQuery({ queryKey: ['empresas'],  queryFn: () => api.get('/api/empresas') })
  const { data: clientes  = [], refetch: refetchClientes } = useQuery({ queryKey: ['clientes'],  queryFn: () => api.get('/api/clientes') })
  const { data: productos = [] } = useQuery({ queryKey: ['productos'], queryFn: () => api.get('/api/productos') })

  const esNC = NC_TIPOS.includes(tipoCbte)
  const { data: facturasEmpresa = [] } = useQuery({
    queryKey: ['facturas-empresa', empresaId],
    queryFn:  () => api.get(`/api/facturas?empresa_id=${empresaId}`),
    enabled:  esNC && !!empresaId,
  })
  const facturasCompatibles = facturasEmpresa.filter(f => f.tipo_cbte_key === COMPAT_TIPO[tipoCbte])
  const cbteAsocSeleccionado = facturasCompatibles.find(f => f.id === cbteAsocId)

  const empresasConCerts    = empresas.filter(e => e.tiene_certificados && e.activa)
  const empresaSeleccionada = empresas.find(e => e.id === empresaId)
  const clienteSeleccionado = clientes.find(c => c.id === clienteId)
  const sinIVA              = SIN_IVA_TIPOS.includes(tipoCbte)

  useEffect(() => {
    if (sinIVA) setItems(prev => prev.map(it => ({ ...it, alicuota_iva: 0 })))
  }, [tipoCbte]) // eslint-disable-line

  useEffect(() => {
    const p = location.state?.precargar
    if (!p) return
    const ncTipo = FACTURA_TO_NC[p.tipo_cbte_key]
    if (!ncTipo) return
    setEmpresaId(p.empresa_id || '')
    setClienteId(p.cliente_id || '')
    setTipoCbte(ncTipo)
    setPendingCbteAsocId(p.id)
  }, []) // eslint-disable-line

  useEffect(() => {
    if (!pendingCbteAsocId || !facturasCompatibles.length) return
    const found = facturasCompatibles.find(f => f.id === pendingCbteAsocId)
    if (found) { setCbteAsocId(pendingCbteAsocId); setPendingCbteAsocId(null) }
  }, [facturasCompatibles, pendingCbteAsocId]) // eslint-disable-line

  const totales = calcTotales(items, sinIVA)

  const updateItem = useCallback((id, key, value) => {
    setItems(prev => prev.map(it => it.id === id ? { ...it, [key]: value } : it))
  }, [])

  const selectProducto = useCallback((itemId, productoId) => {
    const prod = productos.find(p => p.id === productoId)
    if (!prod) { updateItem(itemId, 'producto_id', ''); return }
    setItems(prev => prev.map(it => it.id === itemId ? {
      ...it,
      producto_id:     prod.id,
      descripcion:     prod.descripcion,
      precio_unitario: prod.precio_unitario,
      alicuota_iva:    sinIVA ? 0 : prod.alicuota_iva,
    } : it))
  }, [productos, updateItem, sinIVA])

  const handleNuevoClienteCreado = async (cliente) => {
    await refetchClientes()
    queryClient.invalidateQueries({ queryKey: ['clientes'] })
    setClienteId(cliente.id)
    setShowNuevoCliente(false)
    if (cliente.email) setEmailDest(cliente.email)
  }

  const handleVerPreview = (e) => {
    e.preventDefault()
    if (!empresaId || !clienteId) { setError('Seleccioná empresa y cliente'); return }
    if (esNC && !cbteAsocId) { setError('Seleccioná el comprobante original asociado a esta Nota de Crédito'); return }
    if (items.some(it => !it.descripcion || !it.precio_unitario)) { setError('Completá todos los ítems'); return }
    setError('')
    setStep('preview')
  }

  const handleEmitir = async () => {
    setShowConfirmModal(false)
    setEmitting(true)
    setError('')
    try {
      const res = await api.post('/api/facturas', {
        empresa_id:    empresaId,
        cliente_id:    clienteId,
        tipo_cbte_key: tipoCbte,
        concepto,
        fecha,
        condicion_venta: condicionVenta,
        ...(concepto !== 1 && {
          fch_serv_desde: fchServDesde,
          fch_serv_hasta: fchServHasta,
          fch_vto_pago:   fchVtoPago,
        }),
        ...(esNC && cbteAsocSeleccionado && {
          cbte_asoc: {
            tipo_cbte_key: cbteAsocSeleccionado.tipo_cbte_key,
            punto_venta:   cbteAsocSeleccionado.punto_venta,
            nro_cbte:      cbteAsocSeleccionado.nro_cbte,
            fecha:         cbteAsocSeleccionado.fecha,
          },
        }),
        observaciones: observaciones || null,
        items: items.map(it => ({
          producto_id:     it.producto_id || null,
          descripcion:     it.descripcion,
          cantidad:        Number(it.cantidad),
          precio_unitario: Number(it.precio_unitario),
          alicuota_iva:    Number(it.alicuota_iva),
        })),
      })
      setResultado(res)
      if (res.cliente?.email) setEmailDest(res.cliente.email)
      setStep('success')
    } catch (err) {
      setError(err.message || 'Error al emitir la factura')
      setStep('form')
    } finally {
      setEmitting(false)
    }
  }

  const handleEnviarEmail = async () => {
    setEmailSending(true)
    try {
      await api.sendEmail(resultado.factura.id, {
        destinatario: emailDest || undefined,
        cc: emailCc || undefined,
      })
      setEmailOk(true)
    } catch (e) {
      alert('Error enviando email: ' + e.message)
    } finally {
      setEmailSending(false)
    }
  }

  const handleOtraFactura = () => {
    setEmpresaId(''); setClienteId(''); setTipoCbte('FC'); setConcepto(2); setCbteAsocId('')
    setFecha(dayjs().format('YYYY-MM-DD'))
    setFchServDesde(dayjs().format('YYYY-MM-DD'))
    setFchServHasta(dayjs().format('YYYY-MM-DD'))
    setFchVtoPago(dayjs().format('YYYY-MM-DD'))
    setCondicionVenta('Transferencia Bancaria')
    setItems([ITEM_EMPTY()])
    setObs(''); setError(''); setResultado(null)
    setEmailDest(''); setEmailCc(''); setEmailOk(false)
    setPreviewEmail(''); setPreviewEmailOk(false)
    setCatOpen(null)
    setStep('form')
  }

  // ── PANTALLA DE ÉXITO ────────────────────────────────────────
  if (step === 'success' && resultado) {
    const { factura, cae, cae_vto } = resultado
    const pdfFilename = `LUVA${factura.tipo_cbte_key}${String(factura.nro_cbte).padStart(8,'0')}-${(factura.fecha||'').replace(/-/g,'')}.pdf`
    return (
      <div className="p-8 max-w-lg mx-auto">
        <div className="rounded-2xl p-8 text-center" style={{ background: 'var(--surface-card)', border: '1px solid var(--border)' }}>
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
            style={{ background: 'rgba(52,211,153,0.09)', border: '1px solid rgba(52,211,153,0.2)' }}>
            <CheckCircle size={30} style={{ color: '#34d399' }} />
          </div>
          <h2 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '20px', color: 'var(--text)', marginBottom: '6px' }}>
            ¡Factura emitida!
          </h2>
          <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '13px', marginBottom: '24px', color: 'var(--text-4)' }}>
            {factura.tipo_cbte_key} {fmtNro(factura.punto_venta, factura.nro_cbte)}
          </p>

          <div className="rounded-xl p-4 text-left space-y-2.5 mb-6" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <Row label="CAE"      value={<span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '12px', color: 'var(--text)' }}>{cae}</span>} />
            <Row label="Vto. CAE" value={dayjs(cae_vto).format('DD/MM/YYYY')} />
            <Row label="Total"    value={<span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 600, color: 'var(--text)' }}>$ {fmtMoney(factura.importe_total)}</span>} />
          </div>

          {emailOk ? (
            <div className="rounded-xl p-3 mb-5 text-center" style={{ background: 'rgba(52,211,153,0.07)', border: '1px solid rgba(52,211,153,0.2)' }}>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: '#34d399' }}>✓ Email enviado a {emailDest}</p>
            </div>
          ) : (
            <div className="rounded-xl p-4 mb-5 text-left space-y-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600, fontSize: '13px', color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={14} /> Enviar al cliente
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="app-label">Para</label>
                  <input
                    type="text" value={emailDest} onChange={e => setEmailDest(e.target.value)}
                    placeholder="email@cliente.com, otro@ejemplo.com"
                    className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ background: 'var(--surface-input)', border: '1px solid var(--border-2)', color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif" }}
                  />
                </div>
                <div>
                  <label className="app-label">CC <span style={{ color: 'var(--text-5)', fontWeight: 400 }}>(opcional)</span></label>
                  <input
                    type="text" value={emailCc} onChange={e => setEmailCc(e.target.value)}
                    placeholder="copia@ejemplo.com, otro@ejemplo.com"
                    className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ background: 'var(--surface-input)', border: '1px solid var(--border-2)', color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif" }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  onClick={handleEnviarEmail}
                  disabled={!emailDest || emailSending}
                  className="app-btn"
                  style={{ fontSize: '12px', padding: '8px 14px', opacity: (!emailDest || emailSending) ? 0.5 : 1 }}
                >
                  <Send size={12} /> {emailSending ? 'Enviando...' : 'Enviar'}
                </button>
              </div>
            </div>
          )}

          <div className="flex gap-2 flex-wrap justify-center">
            <button
              onClick={() => api.downloadPDF(factura.id, pdfFilename)}
              className="app-btn-ghost"
              style={{ fontSize: '13px' }}
            >
              <Download size={14} /> Descargar PDF
            </button>
            <button
              onClick={handleOtraFactura}
              className="app-btn-ghost"
              style={{ fontSize: '13px' }}
            >
              <Plus size={14} /> Otra factura
            </button>
            <button
              onClick={() => navigate('/facturas')}
              className="app-btn"
              style={{ fontSize: '13px' }}
            >
              Ver facturas
            </button>
          </div>
        </div>
      </div>
    )
  }

  const buildPreviewBody = () => ({
    empresa_id:      empresaId,
    cliente_id:      clienteId,
    tipo_cbte_key:   tipoCbte,
    concepto,
    fecha,
    condicion_venta: condicionVenta,
    observaciones:   observaciones || null,
    ...(concepto !== 1 && { fch_serv_desde: fchServDesde, fch_serv_hasta: fchServHasta, fch_vto_pago: fchVtoPago }),
    ...(esNC && cbteAsocSeleccionado && {
      cbte_asoc: {
        tipo_cbte_key: cbteAsocSeleccionado.tipo_cbte_key,
        punto_venta:   cbteAsocSeleccionado.punto_venta,
        nro_cbte:      cbteAsocSeleccionado.nro_cbte,
        fecha:         cbteAsocSeleccionado.fecha,
      },
    }),
    items: items.map(it => ({
      descripcion:     it.descripcion,
      cantidad:        Number(it.cantidad),
      precio_unitario: Number(it.precio_unitario),
      alicuota_iva:    Number(it.alicuota_iva),
    })),
  })

  // ── PANTALLA DE PREVIEW ──────────────────────────────────────
  if (step === 'preview') {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        {showConfirmModal && (
          <Modal>
            <h3 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '17px', color: 'var(--text)', marginBottom: '8px' }}>
              Confirmar emisión
            </h3>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', marginBottom: '20px', color: 'var(--text-3)' }}>
              ¿Confirmás el envío a ARCA? Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowConfirmModal(false)} className="app-btn-ghost">
                Cancelar
              </button>
              <button
                onClick={handleEmitir}
                disabled={emitting}
                className="app-btn"
                style={{ opacity: emitting ? 0.7 : 1 }}
              >
                {emitting ? 'Emitiendo...' : 'Sí, emitir'}
              </button>
            </div>
          </Modal>
        )}

        <button onClick={() => setStep('form')}
          className="flex items-center gap-1.5 text-sm mb-5"
          style={{ color: 'var(--text-4)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif" }}
        >
          <ArrowLeft size={14} /> Volver a editar
        </button>
        <h2 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '19px', color: 'var(--text)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Eye size={18} style={{ color: '#2879ff' }} /> Vista previa
        </h2>

        <div className="space-y-4">
          <Section title="Datos del comprobante">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <PreviewRow label="Empresa"    value={empresaSeleccionada?.razon_social} />
              <PreviewRow label="Tipo"       value={tipoCbte} />
              <PreviewRow label="Concepto"   value={CONCEPTOS.find(c=>c.v===concepto)?.l} />
              <PreviewRow label="Fecha"      value={dayjs(fecha).format('DD/MM/YYYY')} />
              <PreviewRow label="Cond. venta" value={condicionVenta} />
              {concepto !== 1 && <>
                <PreviewRow label="Período desde" value={dayjs(fchServDesde).format('DD/MM/YYYY')} />
                <PreviewRow label="Período hasta" value={dayjs(fchServHasta).format('DD/MM/YYYY')} />
                <PreviewRow label="Vto. pago"     value={dayjs(fchVtoPago).format('DD/MM/YYYY')} />
              </>}
              {esNC && cbteAsocSeleccionado && (
                <PreviewRow
                  label="Cbte. asociado"
                  value={`${cbteAsocSeleccionado.tipo_cbte_key} ${fmtNro(cbteAsocSeleccionado.punto_venta, cbteAsocSeleccionado.nro_cbte)}`}
                />
              )}
            </div>
          </Section>

          <Section title="Receptor">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <PreviewRow label="Razón social" value={clienteSeleccionado?.razon_social} />
              <PreviewRow label="CUIT/DNI"     value={clienteSeleccionado?.cuit || clienteSeleccionado?.dni || 'CF'} />
              <PreviewRow label="Cond. IVA"    value={clienteSeleccionado?.condicion_iva} />
              {clienteSeleccionado?.domicilio && <PreviewRow label="Domicilio" value={clienteSeleccionado.domicilio} />}
            </div>
          </Section>

          <Section title="Ítems">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left" style={{ color: 'var(--text-5)', fontSize: '10px', fontFamily: "'Instrument Sans', sans-serif", letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                  <th className="pb-2">Descripción</th>
                  <th className="pb-2 text-right w-16">Cant.</th>
                  <th className="pb-2 text-right w-24">Precio</th>
                  {!sinIVA && <th className="pb-2 text-right w-16">IVA%</th>}
                  <th className="pb-2 text-right w-24">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id} style={{ color: 'var(--text-3)', borderTop: '1px solid var(--border)' }}>
                    <td className="py-2" style={{ fontFamily: "'DM Sans', sans-serif" }}>{item.descripcion}</td>
                    <td className="py-2 text-right" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{item.cantidad}</td>
                    <td className="py-2 text-right" style={{ fontFamily: "'JetBrains Mono', monospace" }}>$ {fmtMoney(item.precio_unitario)}</td>
                    {!sinIVA && <td className="py-2 text-right" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{item.alicuota_iva}%</td>}
                    <td className="py-2 text-right" style={{ fontFamily: "'JetBrains Mono', monospace" }}>$ {fmtMoney(Number(item.cantidad)*Number(item.precio_unitario))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 pt-3 space-y-1.5 max-w-xs ml-auto" style={{ borderTop: '1px solid var(--border)' }}>
              {!sinIVA && <Row label="Subtotal neto" value={`$ ${fmtMoney(totales.neto)}`} />}
              {!sinIVA && <Row label="IVA"           value={`$ ${fmtMoney(totales.iva)}`} />}
              <Row
                label={<span style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, color: 'var(--text)' }}>TOTAL</span>}
                value={<span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 600, fontSize: '17px', color: 'var(--text)' }}>$ {fmtMoney(totales.total)}</span>}
              />
            </div>
          </Section>

          {observaciones && (
            <Section title="Observaciones">
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: 'var(--text-3)' }}>{observaciones}</p>
            </Section>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-xl px-4 py-3" style={{ color: '#f87171', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.15)', fontFamily: "'DM Sans', sans-serif", fontSize: '13px' }}>
            {error}
          </div>
        )}

        <button
          onClick={() => setShowConfirmModal(true)}
          className="app-btn w-full justify-center mt-6 py-3"
          style={{ fontSize: '14px' }}
        >
          Confirmar y emitir
        </button>
        <button
          type="button"
          onClick={() => api.previewPDF(buildPreviewBody())}
          className="app-btn-ghost w-full justify-center mt-3 py-2.5"
          style={{ fontSize: '13px' }}
        >
          <FileSearch size={15} /> Ver PDF de prueba (sin emitir)
        </button>

        {/* Envío de correo de prueba */}
        <div className="mt-3 rounded-xl p-4" style={{ background: 'rgba(40,121,255,0.04)', border: '1px solid rgba(40,121,255,0.12)' }}>
          <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600, fontSize: '12px', color: '#7a9abc', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Mail size={13} /> Enviar PDF de prueba por correo
          </p>
          {previewEmailOk ? (
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: '#34d399' }}>
              ✓ Correo de prueba enviado a {previewEmail}
            </p>
          ) : (
            <div className="flex gap-2">
              <input
                type="email"
                value={previewEmail}
                onChange={e => setPreviewEmail(e.target.value)}
                placeholder={clienteSeleccionado?.email || 'correo@destinatario.com'}
                className={`${inpCls} text-xs flex-1`}
                style={inp}
                onFocus={focus} onBlur={blur}
              />
              <button
                type="button"
                disabled={previewEmailSending || !previewEmail}
                onClick={async () => {
                  setPreviewEmailSending(true)
                  try {
                    await api.previewEmail(buildPreviewBody(), previewEmail)
                    setPreviewEmailOk(true)
                  } catch (e) {
                    setError('Error enviando correo de prueba: ' + e.message)
                  } finally {
                    setPreviewEmailSending(false)
                  }
                }}
                className="app-btn"
                style={{ fontSize: '12px', padding: '8px 14px', opacity: (previewEmailSending || !previewEmail) ? 0.5 : 1 }}
              >
                <Send size={12} /> {previewEmailSending ? 'Enviando...' : 'Enviar'}
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ── FORMULARIO ───────────────────────────────────────────────
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <button onClick={() => navigate('/facturas')}
        className="flex items-center gap-1.5 text-sm mb-5"
        style={{ color: 'var(--text-4)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif" }}
      >
        <ArrowLeft size={14} /> Volver a facturas
      </button>
      <h2 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '19px', color: 'var(--text)', marginBottom: '20px' }}>
        Nueva Operación
      </h2>

      <form onSubmit={handleVerPreview} className="space-y-4">

        {/* Emisor y tipo */}
        <Section title="Emisor y tipo de comprobante">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Empresa emisora *">
              <select required value={empresaId} onChange={e => setEmpresaId(e.target.value)} className={inpCls} style={inp} onFocus={focus} onBlur={blur}>
                <option value="">Seleccionar empresa...</option>
                {empresasConCerts.map(e => <option key={e.id} value={e.id}>{e.razon_social}</option>)}
              </select>
              {empresaSeleccionada && (
                <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', marginTop: '5px', color: 'var(--text-4)' }}>
                  PV: <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{String(empresaSeleccionada.punto_venta).padStart(4,'0')}</span>
                  {' · '}
                  <span style={{ color: empresaSeleccionada.production ? '#fca5a5' : '#fbbf24' }}>
                    {empresaSeleccionada.production ? 'Producción' : 'Homologación'}
                  </span>
                </p>
              )}
            </Field>
            <Field label="Tipo de comprobante *">
              <select required value={tipoCbte} onChange={e => { setTipoCbte(e.target.value); setCbteAsocId('') }} className={inpCls} style={inp} onFocus={focus} onBlur={blur}>
                {TIPOS_CBTE.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select>
              {sinIVA && (
                <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', marginTop: '5px', color: '#fbbf24' }}>
                  Sin IVA — Monotributo / Exento
                </p>
              )}
            </Field>
            {esNC && (
              <Field label={`Comprobante original asociado * (${COMPAT_TIPO[tipoCbte]})`}>
                <select
                  required
                  value={cbteAsocId}
                  onChange={e => setCbteAsocId(e.target.value)}
                  className={inpCls}
                  style={inp}
                  onFocus={focus} onBlur={blur}
                >
                  <option value="">
                    {!empresaId
                      ? 'Primero seleccioná una empresa'
                      : facturasCompatibles.length === 0
                        ? `Sin facturas ${COMPAT_TIPO[tipoCbte]} disponibles`
                        : 'Seleccioná la factura original...'}
                  </option>
                  {facturasCompatibles.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.tipo_cbte_key} {fmtNro(f.punto_venta, f.nro_cbte)} — {f.clientes?.razon_social || '—'} — {dayjs(f.fecha).format('DD/MM/YYYY')} — $ {new Intl.NumberFormat('es-AR',{minimumFractionDigits:2}).format(f.importe_total)}
                    </option>
                  ))}
                </select>
                {cbteAsocSeleccionado && (
                  <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', marginTop: '5px', color: '#34d399' }}>
                    ✓ Asociada a {cbteAsocSeleccionado.tipo_cbte_key} {fmtNro(cbteAsocSeleccionado.punto_venta, cbteAsocSeleccionado.nro_cbte)}
                  </p>
                )}
              </Field>
            )}
            <Field label="Concepto *">
              <select required value={concepto} onChange={e => setConcepto(+e.target.value)} className={inpCls} style={inp} onFocus={focus} onBlur={blur}>
                {CONCEPTOS.map(c => <option key={c.v} value={c.v}>{c.l}</option>)}
              </select>
            </Field>
            <Field label="Fecha *">
              <input type="date" required value={fecha} onChange={e => setFecha(e.target.value)} className={inpCls} style={inp} onFocus={focus} onBlur={blur} />
            </Field>
            <Field label="Condición de venta">
              <select value={condicionVenta} onChange={e => setCondicionVenta(e.target.value)} className={inpCls} style={inp} onFocus={focus} onBlur={blur}>
                {COND_VENTA.map(c => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>

          {concepto !== 1 && (
            <div className="mt-4 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4" style={{ borderTop: '1px solid var(--border)' }}>
              <Field label="Período desde *">
                <input type="date" required value={fchServDesde} onChange={e => setFchServDesde(e.target.value)} className={inpCls} style={inp} onFocus={focus} onBlur={blur} />
              </Field>
              <Field label="Período hasta *">
                <input type="date" required value={fchServHasta} onChange={e => setFchServHasta(e.target.value)} className={inpCls} style={inp} onFocus={focus} onBlur={blur} />
              </Field>
              <Field label="Vto. de pago *">
                <input type="date" required value={fchVtoPago} onChange={e => setFchVtoPago(e.target.value)} className={inpCls} style={inp} onFocus={focus} onBlur={blur} />
              </Field>
            </div>
          )}
        </Section>

        {/* Receptor — z-index elevado para que el dropdown quede sobre la sección Ítems */}
        <div style={{ position: 'relative', zIndex: 3 }}>
        <Section title="Receptor">
          <Field label="Cliente *">
            <div className="flex gap-2">
              <ClienteCombobox
                clientes={clientes}
                value={clienteId}
                onChange={cli => {
                  setShowNuevoCliente(false)
                  setClienteId(cli?.id || '')
                  if (cli?.email) setEmailDest(cli.email)
                }}
              />
              <button
                type="button"
                onClick={() => { setShowNuevoCliente(s => !s); setClienteId('') }}
                className="app-btn-ghost"
                style={{ fontSize: '12px', padding: '8px 12px', whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                <Plus size={12} /> Nuevo cliente
              </button>
            </div>
            {clienteSeleccionado && !showNuevoCliente && (
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', marginTop: '5px', color: '#3a5570' }}>
                {clienteSeleccionado.condicion_iva}{clienteSeleccionado.cuit ? ` · CUIT ${clienteSeleccionado.cuit}` : ''}
              </p>
            )}
          </Field>
          {showNuevoCliente && (
            <NuevoClienteForm onCreado={handleNuevoClienteCreado} onCancelar={() => setShowNuevoCliente(false)} />
          )}
        </Section>
        </div>

        {/* Ítems */}
        <Section title="Ítems" action={
          <button type="button" onClick={() => setItems(p => [...p, ITEM_EMPTY()])}
            style={{ display: 'flex', alignItems: 'center', gap: '4px', fontFamily: "'Instrument Sans', sans-serif", fontSize: '12px', fontWeight: 600, color: '#2879ff', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <Plus size={13} /> Agregar ítem
          </button>
        }>
          <div className={`grid gap-2 text-xs font-semibold uppercase px-1 mb-1`}
            style={{ color: 'var(--text-5)', gridTemplateColumns: sinIVA ? '4fr 1fr 2fr 1fr 0.5fr' : '4fr 1fr 2fr 1fr 1fr 0.5fr', fontFamily: "'Instrument Sans', sans-serif", letterSpacing: '0.12em', fontSize: '9.5px' }}>
            <div>Descripción *</div>
            <div>Cant.</div>
            <div className="text-right">{sinIVA ? 'Precio unitario' : 'Precio c/IVA'}</div>
            {!sinIVA && <div className="text-right">IVA%</div>}
            <div className="text-right">Subtotal</div>
            <div />
          </div>
          {items.map(item => {
            const subtotal = (Number(item.cantidad)||0) * (Number(item.precio_unitario)||0)
            return (
              <div key={item.id} className="grid gap-2 items-start"
                style={{ gridTemplateColumns: sinIVA ? '4fr 1fr 2fr 1fr 0.5fr' : '4fr 1fr 2fr 1fr 1fr 0.5fr' }}>
                <div>
                  <div className="flex gap-1.5">
                    <input
                      required
                      value={item.descripcion}
                      onChange={e => updateItem(item.id,'descripcion',e.target.value)}
                      className={`${inpCls} text-xs flex-1`}
                      style={inp}
                      placeholder="Descripción del ítem"
                      onFocus={focus} onBlur={blur}
                    />
                    {productos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCatOpen(catOpen === item.id ? null : item.id)}
                        className="px-2 py-1 rounded-lg text-xs flex-shrink-0"
                        style={{
                          border: '1px solid rgba(40,121,255,0.25)',
                          color: catOpen === item.id ? '#4090ff' : '#2879ff',
                          background: catOpen === item.id ? 'rgba(40,121,255,0.12)' : 'rgba(40,121,255,0.06)',
                          whiteSpace: 'nowrap',
                          fontFamily: "'DM Sans', sans-serif",
                          cursor: 'pointer',
                          transition: 'background 0.15s',
                        }}
                      >
                        ↗ Catálogo
                      </button>
                    )}
                  </div>
                  {catOpen === item.id && (
                    <select
                      value=""
                      onChange={e => { if (e.target.value) { selectProducto(item.id, e.target.value); setCatOpen(null) } }}
                      className={`${inpCls} text-xs mt-1`}
                      style={inp}
                      autoFocus
                      onBlur={() => setCatOpen(null)}
                    >
                      <option value="">— Elegir del catálogo —</option>
                      {productos.map(p => <option key={p.id} value={p.id}>{p.descripcion}</option>)}
                    </select>
                  )}
                </div>
                <input type="number" min="0.0001" step="any" required value={item.cantidad} onChange={e => updateItem(item.id,'cantidad',e.target.value)} className={`${inpCls} text-xs`} style={inp} onFocus={focus} onBlur={blur} />
                <input type="number" min="0" step="0.01" required value={item.precio_unitario} onChange={e => updateItem(item.id,'precio_unitario',e.target.value)} className={`${inpCls} text-xs`} style={inp} placeholder="0.00" onFocus={focus} onBlur={blur} />
                {!sinIVA && (
                  <select value={item.alicuota_iva} onChange={e => updateItem(item.id,'alicuota_iva',+e.target.value)} className={`${inpCls} text-xs`} style={inp} onFocus={focus} onBlur={blur}>
                    {IVA_OPTS.map(v => <option key={v} value={v}>{v}%</option>)}
                  </select>
                )}
                <div className="text-right text-xs font-semibold pt-2"
                  style={{ fontFamily: "'JetBrains Mono', monospace", color: 'var(--text)' }}>
                  $ {fmtMoney(subtotal)}
                </div>
                <div className="text-center pt-1.5">
                  <button type="button" onClick={() => setItems(p => p.length > 1 ? p.filter(it => it.id !== item.id) : p)}
                    style={{ color: 'var(--text-5)', background: 'none', border: 'none', cursor: 'pointer', transition: 'color 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.color = 'var(--red)'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-5)'}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          })}
          <div className="mt-4 pt-3 max-w-xs ml-auto space-y-1.5" style={{ borderTop: '1px solid var(--border)' }}>
            {!sinIVA && <Row label="Subtotal neto" value={`$ ${fmtMoney(totales.neto)}`} />}
            {!sinIVA && <Row label="IVA"           value={`$ ${fmtMoney(totales.iva)}`} />}
            <Row
              label={<span style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, color: 'var(--text)' }}>TOTAL</span>}
              value={<span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 600, fontSize: '17px', color: 'var(--text)' }}>$ {fmtMoney(totales.total)}</span>}
            />
          </div>
        </Section>

        {/* Observaciones */}
        <Section title="Observaciones / Detalle del trabajo">
          <textarea
            value={observaciones}
            onChange={e => setObs(e.target.value)}
            rows={3}
            placeholder="Describí el trabajo realizado, detalles adicionales, condiciones, etc. (opcional)"
            className={`${inpCls} resize-none`}
            style={inp}
            onFocus={focus} onBlur={blur}
          />
        </Section>

        {error && (
          <div className="rounded-xl px-4 py-3" style={{ color: '#f87171', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.15)', fontFamily: "'DM Sans', sans-serif", fontSize: '13px' }}>
            {error}
          </div>
        )}

        <button type="submit" className="app-btn w-full justify-center py-3" style={{ fontSize: '14px' }}>
          <Eye size={15} /> Vista previa y confirmar
        </button>
      </form>
    </div>
  )
}

function Section({ title, action, children }) {
  return (
    <div className="app-section">
      {(title || action) && (
        <div className="flex items-center justify-between mb-4">
          {title && <h3 className="app-section-title" style={{ margin: 0 }}>{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div>
      <label className="app-label">{label}</label>
      {children}
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between text-sm">
      <span style={{ fontFamily: "'DM Sans', sans-serif", color: 'var(--text-4)' }}>{label}</span>
      <span style={{ fontFamily: "'JetBrains Mono', monospace", color: 'var(--text-3)' }}>{value}</span>
    </div>
  )
}

function PreviewRow({ label, value }) {
  return (
    <div>
      <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '9.5px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--text-5)', marginBottom: '3px' }}>{label}</p>
      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: 'var(--text-2)' }}>{value || '—'}</p>
    </div>
  )
}
