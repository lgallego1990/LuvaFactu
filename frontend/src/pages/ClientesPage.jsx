import { useState } from 'react'
import Modal from '../components/Modal'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Users, Plus, Edit2, Search, Trash2, X } from 'lucide-react'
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

const inpStyle = { background: 'var(--surface-input)', border: '1px solid var(--border-2)', color: 'var(--text-2)' }
const focus    = e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-dim)' }
const blur     = e => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none' }

function DI({ value, onChange, onBlur: onBlurProp, type = 'text', placeholder, required, rows }) {
  const cls = 'w-full rounded-lg px-3 py-2 text-sm outline-none'
  const handleBlur = (e) => { blur(e); onBlurProp?.() }
  const props = {
    className: cls,
    style: { ...inpStyle, fontFamily: "'DM Sans', sans-serif" },
    value, onChange, type, placeholder, required,
    onFocus: focus, onBlur: handleBlur,
  }
  return rows ? <textarea {...props} rows={rows} /> : <input {...props} />
}

export default function ClientesPage() {
  const qc      = useQueryClient()
  const isAdmin = useAuthStore(s => ['admin','super_admin'].includes(s.role))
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

  if (isLoading) return <div className="p-8" style={{ color: 'var(--text-4)', fontFamily: "'DM Sans', sans-serif" }}>Cargando...</div>

  return (
    <div className="p-8 app-fade-in">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <Users size={18} style={{ color: '#2879ff' }} /> Clientes
        </h2>
        <button onClick={() => setModal(EMPTY)} className="app-btn">
          <Plus size={14} /> Nuevo cliente
        </button>
      </div>

      <div className="relative mb-5">
        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-5)' }} />
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Buscar por nombre, CUIT o DNI..."
          className="app-input" style={{ paddingLeft: '36px' }}
          onFocus={focus} onBlur={blur}
        />
      </div>

      <div className="app-table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              {['Razón Social','CUIT / DNI','Cond. IVA','Email','',''].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {clientes.map((c, i) => (
              <tr key={c.id}
                style={{ background: i % 2 === 0 ? 'var(--row-odd)' : 'var(--row-even)' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--row-hover)'}
                onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'var(--row-odd)' : 'var(--row-even)'}
              >
                <td style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600, fontSize: '13px', color: 'var(--text)' }}>{c.razon_social}</td>
                <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '12px', color: 'var(--text-3)' }}>{c.cuit || c.dni || '—'}</td>
                <td>
                  <span className="app-badge app-badge--neutral">
                    {c.condicion_iva}
                  </span>
                </td>
                <td style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-4)' }}>{c.email || '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <button onClick={() => setModal(c)}
                    style={{ color: 'var(--text-5)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', transition: 'color 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.color = 'var(--accent)'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-5)'}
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
                <td colSpan={6} style={{ padding: '52px', textAlign: 'center', fontFamily: "'DM Sans', sans-serif", color: 'var(--text-5)', fontSize: '13px' }}>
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
  const [d, setD]           = useState(initial)
  const [padronState, setPadronState] = useState({ loading: false, ok: null })
  const [emails, setEmails] = useState(
    () => initial.email ? initial.email.split(',').map(e => e.trim()).filter(Boolean) : ['']
  )
  const set = (k, v) => setD(p => ({ ...p, [k]: v }))

  const buscarEnPadron = async (cuit) => {
    const digits = cuit.replace(/\D/g, '')
    if (digits.length !== 11) return
    setPadronState({ loading: true, ok: null })
    try {
      const data = await api.get(`/api/padron/${digits}`)
      setD(p => ({
        ...p,
        razon_social:  data.razon_social || p.razon_social,
        condicion_iva: data.condicion_iva,
        domicilio:     data.domicilio    || p.domicilio,
      }))
      setPadronState({ loading: false, ok: true })
    } catch {
      setPadronState({ loading: false, ok: false })
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSave({ ...d, email: emails.filter(Boolean).join(',') })
  }

  const addEmail    = () => setEmails(p => [...p, ''])
  const removeEmail = (i) => setEmails(p => p.filter((_, idx) => idx !== i))
  const updateEmail = (i, val) => setEmails(p => p.map((e, idx) => idx === i ? val : e))

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field label="Razón Social"><DI required value={d.razon_social} onChange={e => set('razon_social', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            CUIT
            {padronState.loading && <span style={{ fontSize: '10px', color: '#6b8cb8', fontWeight: 400 }}>consultando ARCA...</span>}
            {padronState.ok === true  && <span style={{ fontSize: '10px', color: '#4ade80', fontWeight: 400 }}>✓ autocompletado</span>}
            {padronState.ok === false && <span style={{ fontSize: '10px', color: '#f87171', fontWeight: 400 }}>no encontrado</span>}
          </span>
        }>
          <DI
            value={d.cuit||''}
            onChange={e => { set('cuit', e.target.value); setPadronState({ loading: false, ok: null }) }}
            onBlur={() => buscarEnPadron(d.cuit || '')}
            placeholder="20-12345678-9"
          />
        </Field>
        <Field label="DNI"><DI value={d.dni||''} onChange={e => set('dni', e.target.value)} /></Field>
      </div>
      <Field label="Condición IVA">
        <select value={d.condicion_iva} onChange={e => set('condicion_iva', e.target.value)}
          className="w-full rounded-lg px-3 py-2 text-sm outline-none"
          style={{ ...inpStyle, fontFamily: "'DM Sans', sans-serif" }}
          onFocus={focus} onBlur={blur}
        >
          {COND.map(v => <option key={v}>{v}</option>)}
        </select>
      </Field>
      <Field label="Domicilio"><DI value={d.domicilio||''} onChange={e => set('domicilio', e.target.value)} /></Field>

      <Field label={
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>Email</span>
          <button
            type="button"
            onClick={addEmail}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '3px',
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--accent)', fontFamily: "'DM Sans', sans-serif",
              fontSize: '11px', fontWeight: 600, padding: '0',
            }}
          >
            <Plus size={11} /> Agregar
          </button>
        </span>
      }>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {emails.map((email, i) => (
            <div key={i} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <input
                type="email"
                value={email}
                onChange={e => updateEmail(i, e.target.value)}
                placeholder="correo@ejemplo.com"
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ ...inpStyle, fontFamily: "'DM Sans', sans-serif", flex: 1 }}
                onFocus={focus}
                onBlur={blur}
              />
              {emails.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeEmail(i)}
                  style={{
                    flexShrink: 0, background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--text-5)', padding: '4px', borderRadius: '6px',
                    display: 'flex', alignItems: 'center', transition: 'color 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.color = '#f87171'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text-5)'}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      </Field>

      <Field label="Teléfono"><DI value={d.telefono||''} onChange={e => set('telefono', e.target.value)} /></Field>
      <Field label="Notas"><DI value={d.notas||''} onChange={e => set('notas', e.target.value)} rows={2} /></Field>
      {error && <p className="text-sm rounded-lg px-3 py-2" style={{ fontFamily: "'DM Sans', sans-serif" }}>{error}</p>}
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
