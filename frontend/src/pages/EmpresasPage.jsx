import { useState, useRef, useCallback } from 'react'
import Modal from '../components/Modal'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2, Plus, Upload, Wifi, CheckCircle, XCircle, Edit2, Trash2 } from 'lucide-react'
import api from '../lib/api'
import useAuthStore from '../store/auth'

const EMPTY = { razon_social: '', cuit: '', punto_venta: 1, condicion_iva: 'RI', domicilio: '', email: '', telefono: '', production: false, ingresos_brutos: '', fecha_inicio_actividades: '' }

const inpStyle = { background: 'var(--surface-input)', border: '1px solid var(--border-2)', color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif" }
const inpCls   = 'w-full rounded-lg px-3 py-2 text-sm outline-none'
const focus    = e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-dim)' }
const blur     = e => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none' }

function DarkInput({ value, onChange, onBlur: onBlurProp, type = 'text', placeholder, required }) {
  const handleBlur = (e) => { blur(e); onBlurProp?.() }
  return (
    <input type={type} value={value} onChange={onChange} placeholder={placeholder} required={required}
      className={inpCls} style={inpStyle} onFocus={focus} onBlur={handleBlur} />
  )
}
function DarkSelect({ value, onChange, children }) {
  return (
    <select value={value} onChange={onChange} className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur}>
      {children}
    </select>
  )
}

export default function EmpresasPage() {
  const qc      = useQueryClient()
  const isAdmin      = useAuthStore(s => ['admin','super_admin'].includes(s.role))
  const isSuperAdmin = useAuthStore(s => s.role === 'super_admin')
  const [form, setForm]       = useState(null)
  const [testRes, setTestRes] = useState({})
  const [certModal, setCertModal] = useState(null)

  const { data: empresas = [], isLoading } = useQuery({ queryKey: ['empresas'], queryFn: () => api.get('/api/empresas') })

  const save = useMutation({
    mutationFn: d => d.id ? api.put(`/api/empresas/${d.id}`, d) : api.post('/api/empresas', d),
    onSuccess: () => { qc.invalidateQueries(['empresas']); setForm(null) },
  })
  const del = useMutation({
    mutationFn: id => api.delete(`/api/empresas/${id}`),
    onSuccess: () => qc.invalidateQueries(['empresas']),
  })

  const handleTest = async (empresa) => {
    setTestRes(p => ({ ...p, [empresa.id]: { loading: true } }))
    try {
      await api.get(`/api/empresas/${empresa.id}/arca/test`)
      setTestRes(p => ({ ...p, [empresa.id]: { ok: true, msg: 'Conectado a ARCA ✓' } }))
    } catch (e) {
      setTestRes(p => ({ ...p, [empresa.id]: { ok: false, msg: e.message } }))
    }
  }

  if (isLoading) return <div className="p-8" style={{ color: 'var(--text-5)', fontFamily: "'DM Sans', sans-serif" }}>Cargando...</div>

  return (
    <div className="p-8 app-fade-in">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <Building2 size={18} style={{ color: '#2879ff' }} /> Empresas
        </h2>
        {isAdmin && (
          <button onClick={() => setForm(EMPTY)} className="app-btn">
            <Plus size={14} /> Nueva empresa
          </button>
        )}
      </div>

      <div className="space-y-3">
        {empresas.map(e => (
          <div key={e.id} className="rounded-xl p-5" style={{ background: 'var(--surface-card)', border: '1px solid var(--border)' }}>
            <div className="flex items-start justify-between">
              <div>
                <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '14px', color: 'var(--text)' }}>{e.razon_social}</p>
                <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', marginTop: '4px', color: 'var(--text-4)' }}>
                  CUIT: <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{e.cuit}</span>
                  {' · '}PV: <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{String(e.punto_venta).padStart(4, '0')}</span>
                  {' · '}{e.condicion_iva}
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <span className={`app-badge ${e.tiene_certificados ? 'app-badge--success' : 'app-badge--danger'}`}>
                    {e.tiene_certificados ? <CheckCircle size={10} /> : <XCircle size={10} />}
                    {e.tiene_certificados ? 'Certs OK' : 'Sin certs'}
                  </span>
                  <span className={`app-badge ${e.production ? 'app-badge--danger' : 'app-badge--warning'}`}>
                    {e.production ? 'Producción' : 'Homologación'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                <button onClick={() => setCertModal(e.id)}
                  className="app-btn-ghost"
                  style={{ fontSize: '12px', padding: '7px 12px' }}
                >
                  <Upload size={11} /> Certs
                </button>
                {e.tiene_certificados && (
                  <button onClick={() => handleTest(e)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: '5px',
                      fontSize: '12px', padding: '7px 12px',
                      border: '1px solid rgba(40,121,255,0.25)',
                      color: '#2879ff',
                      background: 'rgba(40,121,255,0.07)',
                      borderRadius: '7px',
                      cursor: 'pointer',
                      fontFamily: "'DM Sans', sans-serif",
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(40,121,255,0.12)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(40,121,255,0.07)'}
                  >
                    <Wifi size={11} /> Test ARCA
                  </button>
                )}
                <button onClick={() => setForm(e)}
                  style={{ color: 'var(--text-5)', background: 'none', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'color 0.15s' }}
                  // hover handled by CSS
                  // hover handled by CSS
                >
                  <Edit2 size={14} />
                </button>
                {isSuperAdmin && (
                  <button onClick={() => { if (confirm('¿Eliminar empresa?')) del.mutate(e.id) }}
                    style={{ color: 'var(--text-5)', background: 'none', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'color 0.15s' }}
                    onMouseEnter={ev => ev.currentTarget.style.color = '#f87171'}
                    onMouseLeave={ev => ev.currentTarget.style.color = '#2e4259'}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>

            {testRes[e.id] && (
              <p style={{ marginTop: '10px', fontSize: '12px', fontFamily: "'DM Sans', sans-serif", color: testRes[e.id].ok ? '#34d399' : '#f87171' }}>
                {testRes[e.id].loading ? 'Probando conexión...' : testRes[e.id].msg}
              </p>
            )}
          </div>
        ))}
        {empresas.length === 0 && (
          <div className="rounded-xl p-12 text-center" style={{ background: 'var(--surface-card)', border: '1px solid var(--border)', color: 'var(--text-5)', fontFamily: "'DM Sans', sans-serif", fontSize: '13px' }}>
            No hay empresas. Creá la primera.
          </div>
        )}
      </div>

      {form && (
        <Modal title={form.id ? 'Editar empresa' : 'Nueva empresa'} onClose={() => setForm(null)}>
          <EmpresaForm initial={form} onSave={d => save.mutate(d)} loading={save.isPending} error={save.error?.message} />
        </Modal>
      )}
      {certModal && (
        <Modal title="Subir certificados ARCA" onClose={() => setCertModal(null)}>
          <CertUploader empresaId={certModal} onDone={() => { qc.invalidateQueries(['empresas']); setCertModal(null) }} />
        </Modal>
      )}
    </div>
  )
}

function EmpresaForm({ initial, onSave, loading, error }) {
  const [d, setD]      = useState(initial)
  const [padronState, setPadronState] = useState({ loading: false, ok: null })
  const set = (k, v) => setD(p => ({ ...p, [k]: v }))

  const buscarEnPadron = useCallback(async (cuit) => {
    const digits = (cuit || '').replace(/\D/g, '')
    if (digits.length !== 11) return
    setPadronState({ loading: true, ok: null })
    try {
      const data = await api.get(`/api/padron/${digits}`)
      setD(p => ({
        ...p,
        razon_social:  p.razon_social  || data.razon_social,
        domicilio:     p.domicilio     || data.domicilio,
        condicion_iva: data.condicion_iva,
      }))
      setPadronState({ loading: false, ok: true })
    } catch {
      setPadronState({ loading: false, ok: false })
    }
  }, [])

  return (
    <form onSubmit={e => { e.preventDefault(); onSave(d) }} className="space-y-3">
      <Field label="Razón Social">
        <DarkInput required value={d.razon_social} onChange={e => set('razon_social', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            CUIT
            {padronState.loading && <span style={{ fontSize: '10px', color: '#6b8cb8', fontWeight: 400 }}>consultando ARCA...</span>}
            {padronState.ok === true  && <span style={{ fontSize: '10px', color: '#4ade80', fontWeight: 400 }}>✓ autocompletado</span>}
            {padronState.ok === false && <span style={{ fontSize: '10px', color: '#f87171', fontWeight: 400 }}>no encontrado</span>}
          </span>
        }>
          <DarkInput
            value={d.cuit}
            onChange={e => { set('cuit', e.target.value); setPadronState({ loading: false, ok: null }) }}
            onBlur={() => buscarEnPadron(d.cuit)}
            placeholder="20-12345678-9"
          />
        </Field>
        <Field label="Punto de Venta"><DarkInput type="number" value={d.punto_venta} onChange={e => set('punto_venta', +e.target.value)} /></Field>
      </div>
      <Field label="Condición IVA">
        <DarkSelect value={d.condicion_iva} onChange={e => set('condicion_iva', e.target.value)}>
          {[
            'IVA Responsable Inscripto',
            'Responsable Monotributo',
            'IVA Sujeto Exento',
            'IVA No Alcanzado',
            'Monotributista Social',
            'Monotributista Trabajador Independiente Promovido',
          ].map(v => <option key={v}>{v}</option>)}
        </DarkSelect>
      </Field>
      <Field label="Domicilio"><DarkInput value={d.domicilio||''} onChange={e => set('domicilio', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Email"><DarkInput type="email" value={d.email||''} onChange={e => set('email', e.target.value)} /></Field>
        <Field label="Teléfono"><DarkInput value={d.telefono||''} onChange={e => set('telefono', e.target.value)} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ingresos Brutos"><DarkInput value={d.ingresos_brutos||''} onChange={e => set('ingresos_brutos', e.target.value)} placeholder="Nro. IIBB" /></Field>
        <Field label="Inicio Actividades"><DarkInput type="date" value={d.fecha_inicio_actividades||''} onChange={e => set('fecha_inicio_actividades', e.target.value)} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--text-4)', fontFamily: "'DM Sans', sans-serif" }}>
        <input type="checkbox" checked={!!d.production} onChange={e => set('production', e.target.checked)} className="rounded" />
        Modo Producción
      </label>
      {error && <p className="text-sm rounded-lg px-3 py-2" style={{ color: '#f87171', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.15)', fontFamily: "'DM Sans', sans-serif" }}>{error}</p>}
      <button type="submit" disabled={loading} className="app-btn w-full justify-center py-2.5" style={{ opacity: loading ? 0.6 : 1 }}>
        {loading ? 'Guardando...' : 'Guardar'}
      </button>
    </form>
  )
}

function CertUploader({ empresaId, onDone }) {
  const certRef = useRef()
  const keyRef  = useRef()
  const [status, setStatus] = useState('')
  const [error, setError]   = useState('')

  const handleUpload = async () => {
    if (!certRef.current?.files[0] || !keyRef.current?.files[0]) { setError('Seleccioná ambos archivos'); return }
    setError(''); setStatus('Subiendo...')
    try {
      await api.uploadCerts(empresaId, certRef.current.files[0], keyRef.current.files[0])
      setStatus('¡Certificados subidos correctamente!')
      setTimeout(onDone, 1200)
    } catch (e) { setError(e.message); setStatus('') }
  }

  return (
    <div className="space-y-3">
      <Field label="Certificado (.crt)">
        <input type="file" accept=".crt,.pem" ref={certRef} className="text-sm" style={{ color: 'var(--text-3)', fontFamily: "'DM Sans', sans-serif" }} />
      </Field>
      <Field label="Clave privada (.key)">
        <input type="file" accept=".key,.pem" ref={keyRef} className="text-sm" style={{ color: 'var(--text-3)', fontFamily: "'DM Sans', sans-serif" }} />
      </Field>
      {error  && <p className="text-sm" style={{ color: '#f87171', fontFamily: "'DM Sans', sans-serif" }}>{error}</p>}
      {status && <p className="text-sm" style={{ color: '#34d399', fontFamily: "'DM Sans', sans-serif" }}>{status}</p>}
      <button onClick={handleUpload} className="app-btn w-full justify-center py-2.5">
        Subir certificados
      </button>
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

