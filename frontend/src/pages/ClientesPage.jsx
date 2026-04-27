import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Users, Plus, Edit2, Search, Trash2 } from 'lucide-react'
import api from '../lib/api'
import useAuthStore from '../store/auth'

const COND  = [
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
const EMPTY = { razon_social: '', cuit: '', dni: '', condicion_iva: 'Consumidor Final', domicilio: '', email: '', telefono: '', notas: '' }

const inpStyle = { background: 'rgba(10,18,32,0.9)', border: '1px solid #253b54', color: '#c5d5ea' }
const focus    = e => { e.target.style.borderColor = '#2879ff'; e.target.style.boxShadow = '0 0 0 3px rgba(40,121,255,0.09)' }
const blur     = e => { e.target.style.borderColor = '#253b54'; e.target.style.boxShadow = 'none' }

function DI({ value, onChange, type = 'text', placeholder, required, rows }) {
  const cls = 'w-full rounded-lg px-3 py-2 text-sm outline-none'
  const props = {
    className: cls,
    style: { ...inpStyle, fontFamily: "'IBM Plex Sans', sans-serif" },
    value, onChange, type, placeholder, required,
    onFocus: focus, onBlur: blur,
  }
  return rows ? <textarea {...props} rows={rows} /> : <input {...props} />
}

export default function ClientesPage() {
  const qc      = useQueryClient()
  const isAdmin = useAuthStore(s => s.role === 'admin')
  const [search, setSearch] = useState('')
  const [modal, setModal]   = useState(null)

  const { data: clientes = [], isLoading } = useQuery({
    queryKey: ['clientes', search],
    queryFn:  () => api.get(`/api/clientes${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  })
  const save = useMutation({
    mutationFn: d => d.id ? api.put(`/api/clientes/${d.id}`, d) : api.post('/api/clientes', d),
    onSuccess:  () => { qc.invalidateQueries(['clientes']); setModal(null) },
  })
  const del = useMutation({
    mutationFn: id => api.delete(`/api/clientes/${id}`),
    onSuccess:  () => qc.invalidateQueries(['clientes']),
  })

  if (isLoading) return <div className="p-8" style={{ color: '#2e4259', fontFamily: "'IBM Plex Sans', sans-serif" }}>Cargando...</div>

  return (
    <div className="p-8">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <Users size={18} style={{ color: '#2879ff' }} /> Clientes
        </h2>
        <button onClick={() => setModal(EMPTY)} className="app-btn">
          <Plus size={14} /> Nuevo cliente
        </button>
      </div>

      <div className="relative mb-5">
        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#2e4259' }} />
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Buscar por nombre, CUIT o DNI..."
          className="app-input" style={{ paddingLeft: '36px' }}
          onFocus={focus} onBlur={blur}
        />
      </div>

      <div style={{ border: '1px solid #0f1926', borderRadius: '10px', overflow: 'hidden' }}>
        <table className="app-table">
          <thead>
            <tr>
              {['Razón Social','CUIT / DNI','Cond. IVA','Email','',''].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {clientes.map((c, i) => (
              <tr key={c.id}
                style={{ background: i % 2 === 0 ? '#070a12' : '#05080f' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(212,168,83,0.04)'}
                onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? '#070a12' : '#05080f'}
              >
                <td style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 600, fontSize: '13px', color: '#dde8f5' }}>{c.razon_social}</td>
                <td style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: '12px', color: '#8a9db8' }}>{c.cuit || c.dni || '—'}</td>
                <td>
                  <span className="app-badge" style={{ background: '#080d18', color: '#4a6080', border: '1px solid #162030' }}>
                    {c.condicion_iva}
                  </span>
                </td>
                <td style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '12px', color: '#3a5570' }}>{c.email || '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <button onClick={() => setModal(c)}
                    style={{ color: '#2e4259', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', transition: 'color 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#2879ff'}
                    onMouseLeave={e => e.currentTarget.style.color = '#2e4259'}
                  >
                    <Edit2 size={13} />
                  </button>
                </td>
                <td style={{ textAlign: 'right' }}>
                  {isAdmin && (
                    <button onClick={() => { if (confirm('¿Eliminar cliente?')) del.mutate(c.id) }}
                      style={{ color: '#2e4259', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', transition: 'color 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#f87171'}
                      onMouseLeave={e => e.currentTarget.style.color = '#2e4259'}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {clientes.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: '52px', textAlign: 'center', fontFamily: "'IBM Plex Sans', sans-serif", color: '#2e4259', fontSize: '13px' }}>
                  No hay clientes
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal.id ? 'Editar cliente' : 'Nuevo cliente'} onClose={() => setModal(null)}>
          <ClienteForm initial={modal} onSave={d => save.mutate(d)} loading={save.isPending} error={save.error?.message} />
        </Modal>
      )}
    </div>
  )
}

function ClienteForm({ initial, onSave, loading, error }) {
  const [d, setD] = useState(initial)
  const set = (k, v) => setD(p => ({ ...p, [k]: v }))

  return (
    <form onSubmit={e => { e.preventDefault(); onSave(d) }} className="space-y-3">
      <Field label="Razón Social"><DI required value={d.razon_social} onChange={e => set('razon_social', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="CUIT"><DI value={d.cuit||''} onChange={e => set('cuit', e.target.value)} placeholder="20-12345678-9" /></Field>
        <Field label="DNI"><DI value={d.dni||''} onChange={e => set('dni', e.target.value)} /></Field>
      </div>
      <Field label="Condición IVA">
        <select value={d.condicion_iva} onChange={e => set('condicion_iva', e.target.value)}
          className="w-full rounded-lg px-3 py-2 text-sm outline-none"
          style={{ ...inpStyle, fontFamily: "'IBM Plex Sans', sans-serif" }}
          onFocus={focus} onBlur={blur}
        >
          {COND.map(v => <option key={v}>{v}</option>)}
        </select>
      </Field>
      <Field label="Domicilio"><DI value={d.domicilio||''} onChange={e => set('domicilio', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Email"><DI type="email" value={d.email||''} onChange={e => set('email', e.target.value)} /></Field>
        <Field label="Teléfono"><DI value={d.telefono||''} onChange={e => set('telefono', e.target.value)} /></Field>
      </div>
      <Field label="Notas"><DI value={d.notas||''} onChange={e => set('notas', e.target.value)} rows={2} /></Field>
      {error && <p className="text-sm rounded-lg px-3 py-2" style={{ color: '#f87171', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.15)', fontFamily: "'IBM Plex Sans', sans-serif" }}>{error}</p>}
      <button type="submit" disabled={loading} className="app-btn w-full justify-center py-2.5" style={{ opacity: loading ? 0.6 : 1 }}>
        {loading ? 'Guardando...' : 'Guardar'}
      </button>
    </form>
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
