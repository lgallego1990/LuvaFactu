import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2, Plus, Upload, Wifi, CheckCircle, XCircle, Edit2, Trash2 } from 'lucide-react'
import api from '../lib/api'
import useAuthStore from '../store/auth'

const EMPTY = { razon_social: '', cuit: '', punto_venta: 1, condicion_iva: 'RI', domicilio: '', email: '', telefono: '', production: false, ingresos_brutos: '', fecha_inicio_actividades: '' }

const inpStyle = { background: 'rgba(10,18,32,0.9)', border: '1px solid #253b54', color: '#c5d5ea', fontFamily: "'IBM Plex Sans', sans-serif" }
const inpCls   = 'w-full rounded-lg px-3 py-2 text-sm outline-none text-white'
const focus    = e => { e.target.style.borderColor = '#2879ff'; e.target.style.boxShadow = '0 0 0 3px rgba(40,121,255,0.09)' }
const blur     = e => { e.target.style.borderColor = '#253b54'; e.target.style.boxShadow = 'none' }

function DarkInput({ value, onChange, type = 'text', placeholder, required }) {
  return (
    <input type={type} value={value} onChange={onChange} placeholder={placeholder} required={required}
      className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur} />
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
  const isAdmin = useAuthStore(s => s.role === 'admin')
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

  if (isLoading) return <div className="p-8" style={{ color: '#2e4259', fontFamily: "'IBM Plex Sans', sans-serif" }}>Cargando...</div>

  return (
    <div className="p-8">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <Building2 size={18} style={{ color: '#2879ff' }} /> Empresas
        </h2>
        <button onClick={() => setForm(EMPTY)} className="app-btn">
          <Plus size={14} /> Nueva empresa
        </button>
      </div>

      <div className="space-y-3">
        {empresas.map(e => (
          <div key={e.id} className="rounded-xl p-5" style={{ background: '#080d18', border: '1px solid #162030' }}>
            <div className="flex items-start justify-between">
              <div>
                <p style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '14px', color: '#dde8f5' }}>{e.razon_social}</p>
                <p style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '12px', marginTop: '4px', color: '#3a5570' }}>
                  CUIT: <span style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{e.cuit}</span>
                  {' · '}PV: <span style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{String(e.punto_venta).padStart(4, '0')}</span>
                  {' · '}{e.condicion_iva}
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <span className="app-badge"
                    style={e.tiene_certificados
                      ? { background: 'rgba(52,211,153,0.09)', color: '#34d399', border: '1px solid rgba(52,211,153,0.2)' }
                      : { background: 'rgba(248,113,113,0.09)', color: '#f87171', border: '1px solid rgba(248,113,113,0.2)' }
                    }>
                    {e.tiene_certificados ? <CheckCircle size={10} /> : <XCircle size={10} />}
                    {e.tiene_certificados ? 'Certs OK' : 'Sin certs'}
                  </span>
                  <span className="app-badge"
                    style={e.production
                      ? { background: 'rgba(248,113,113,0.09)', color: '#fca5a5', border: '1px solid rgba(248,113,113,0.2)' }
                      : { background: 'rgba(251,191,36,0.09)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.2)' }
                    }>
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
                      fontFamily: "'IBM Plex Sans', sans-serif",
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(40,121,255,0.12)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(40,121,255,0.07)'}
                  >
                    <Wifi size={11} /> Test ARCA
                  </button>
                )}
                <button onClick={() => setForm(e)}
                  style={{ color: '#2e4259', background: 'none', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'color 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#2879ff'}
                  onMouseLeave={e => e.currentTarget.style.color = '#2e4259'}
                >
                  <Edit2 size={14} />
                </button>
                {isAdmin && (
                  <button onClick={() => { if (confirm('¿Eliminar empresa?')) del.mutate(e.id) }}
                    style={{ color: '#2e4259', background: 'none', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'color 0.15s' }}
                    onMouseEnter={ev => ev.currentTarget.style.color = '#f87171'}
                    onMouseLeave={ev => ev.currentTarget.style.color = '#2e4259'}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>

            {testRes[e.id] && (
              <p style={{ marginTop: '10px', fontSize: '12px', fontFamily: "'IBM Plex Sans', sans-serif", color: testRes[e.id].ok ? '#34d399' : '#f87171' }}>
                {testRes[e.id].loading ? 'Probando conexión...' : testRes[e.id].msg}
              </p>
            )}
          </div>
        ))}
        {empresas.length === 0 && (
          <div className="rounded-xl p-12 text-center" style={{ background: '#080d18', border: '1px solid #162030', color: '#2e4259', fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '13px' }}>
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
  const [d, setD] = useState(initial)
  const set = (k, v) => setD(p => ({ ...p, [k]: v }))
  return (
    <form onSubmit={e => { e.preventDefault(); onSave(d) }} className="space-y-3">
      <Field label="Razón Social">
        <DarkInput required value={d.razon_social} onChange={e => set('razon_social', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="CUIT"><DarkInput value={d.cuit} onChange={e => set('cuit', e.target.value)} placeholder="20-12345678-9" /></Field>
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
      <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: '#4a6080', fontFamily: "'IBM Plex Sans', sans-serif" }}>
        <input type="checkbox" checked={!!d.production} onChange={e => set('production', e.target.checked)} className="rounded" />
        Modo Producción
      </label>
      {error && <p className="text-sm rounded-lg px-3 py-2" style={{ color: '#f87171', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.15)', fontFamily: "'IBM Plex Sans', sans-serif" }}>{error}</p>}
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
        <input type="file" accept=".crt,.pem" ref={certRef} className="text-sm" style={{ color: '#8a9db8', fontFamily: "'IBM Plex Sans', sans-serif" }} />
      </Field>
      <Field label="Clave privada (.key)">
        <input type="file" accept=".key,.pem" ref={keyRef} className="text-sm" style={{ color: '#8a9db8', fontFamily: "'IBM Plex Sans', sans-serif" }} />
      </Field>
      {error  && <p className="text-sm" style={{ color: '#f87171', fontFamily: "'IBM Plex Sans', sans-serif" }}>{error}</p>}
      {status && <p className="text-sm" style={{ color: '#34d399', fontFamily: "'IBM Plex Sans', sans-serif" }}>{status}</p>}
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

function Modal({ title, onClose, children }) {
  return (
    <div className="app-modal-backdrop">
      <div className="app-modal">
        <div className="app-modal-header">
          <h3 className="app-modal-title">{title}</h3>
          <button onClick={onClose} className="app-modal-close">&times;</button>
        </div>
        <div className="app-modal-body">{children}</div>
      </div>
    </div>
  )
}
