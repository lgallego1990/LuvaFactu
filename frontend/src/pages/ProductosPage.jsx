import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Package, Plus, Edit2, Trash2 } from 'lucide-react'
import api from '../lib/api'
import useAuthStore from '../store/auth'

const IVA_OPTS = [0, 10.5, 21, 27]
const EMPTY    = { empresa_id: '', descripcion: '', precio_unitario: '', alicuota_iva: 21, unidad: 'unid.' }

const inpStyle = { background: 'rgba(10,18,32,0.9)', border: '1px solid #253b54', color: '#c5d5ea', fontFamily: "'IBM Plex Sans', sans-serif" }
const focus    = e => { e.target.style.borderColor = '#2879ff'; e.target.style.boxShadow = '0 0 0 3px rgba(40,121,255,0.09)' }
const blur     = e => { e.target.style.borderColor = '#253b54'; e.target.style.boxShadow = 'none' }
const inpCls   = 'w-full rounded-lg px-3 py-2 text-sm outline-none'

function fmtMoney(n) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(n)
}

export default function ProductosPage() {
  const qc      = useQueryClient()
  const isAdmin = useAuthStore(s => s.role === 'admin')
  const [empresaFiltro, setEmpresaFiltro] = useState('')
  const [modal, setModal] = useState(null)

  const { data: productos = [], isLoading } = useQuery({
    queryKey: ['productos', empresaFiltro],
    queryFn:  () => api.get(`/api/productos${empresaFiltro ? `?empresa_id=${empresaFiltro}` : ''}`),
  })
  const { data: empresas = [] } = useQuery({ queryKey: ['empresas'], queryFn: () => api.get('/api/empresas') })

  const save = useMutation({
    mutationFn: d => d.id ? api.put(`/api/productos/${d.id}`, d) : api.post('/api/productos', d),
    onSuccess:  () => { qc.invalidateQueries(['productos']); setModal(null) },
  })
  const del = useMutation({
    mutationFn: id => api.delete(`/api/productos/${id}`),
    onSuccess:  () => qc.invalidateQueries(['productos']),
  })

  if (isLoading) return <div className="p-8" style={{ color: '#2e4259', fontFamily: "'IBM Plex Sans', sans-serif" }}>Cargando...</div>

  return (
    <div className="p-8">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <Package size={18} style={{ color: '#2879ff' }} /> Productos y Servicios
        </h2>
        <button onClick={() => setModal(EMPTY)} className="app-btn">
          <Plus size={14} /> Nuevo producto
        </button>
      </div>

      <div className="mb-5">
        <select
          value={empresaFiltro} onChange={e => setEmpresaFiltro(e.target.value)}
          className="app-input" style={{ width: 'auto' }}
          onFocus={focus} onBlur={blur}
        >
          <option value="">Todas las empresas</option>
          {empresas.map(e => <option key={e.id} value={e.id}>{e.razon_social}</option>)}
        </select>
      </div>

      <div style={{ border: '1px solid #0f1926', borderRadius: '10px', overflow: 'hidden' }}>
        <table className="app-table">
          <thead>
            <tr>
              {['Descripción','Empresa','Precio c/IVA','IVA %','Unidad','',''].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {productos.map((p, i) => (
              <tr key={p.id}
                style={{ background: i % 2 === 0 ? '#070a12' : '#05080f' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(212,168,83,0.04)'}
                onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? '#070a12' : '#05080f'}
              >
                <td style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 600, fontSize: '13px', color: '#dde8f5' }}>{p.descripcion}</td>
                <td style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '12px', color: '#3a5570' }}>{p.empresas?.razon_social || '—'}</td>
                <td style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: '12px', fontWeight: 500, color: '#dde8f5' }}>{fmtMoney(p.precio_unitario)}</td>
                <td>
                  <span className="app-badge" style={{ background: 'rgba(40,121,255,0.08)', color: '#4090ff', border: '1px solid rgba(40,121,255,0.2)' }}>
                    {p.alicuota_iva}%
                  </span>
                </td>
                <td style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '12px', color: '#8a9db8' }}>{p.unidad}</td>
                <td style={{ textAlign: 'right' }}>
                  <button onClick={() => setModal(p)}
                    style={{ color: '#2e4259', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', transition: 'color 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#2879ff'}
                    onMouseLeave={e => e.currentTarget.style.color = '#2e4259'}
                  >
                    <Edit2 size={13} />
                  </button>
                </td>
                <td style={{ textAlign: 'right' }}>
                  {isAdmin && (
                    <button onClick={() => { if (confirm('¿Eliminar producto/servicio?')) del.mutate(p.id) }}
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
            {productos.length === 0 && (
              <tr>
                <td colSpan={7} style={{ padding: '52px', textAlign: 'center', fontFamily: "'IBM Plex Sans', sans-serif", color: '#2e4259', fontSize: '13px' }}>
                  No hay productos ni servicios
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={modal.id ? 'Editar producto' : 'Nuevo producto'} onClose={() => setModal(null)}>
          <ProductoForm initial={modal} empresas={empresas} onSave={d => save.mutate(d)} loading={save.isPending} error={save.error?.message} />
        </Modal>
      )}
    </div>
  )
}

function ProductoForm({ initial, empresas, onSave, loading, error }) {
  const [d, setD] = useState(initial)
  const set = (k, v) => setD(p => ({ ...p, [k]: v }))

  return (
    <form onSubmit={e => { e.preventDefault(); onSave(d) }} className="space-y-3">
      <Field label="Descripción">
        <input required value={d.descripcion} onChange={e => set('descripcion', e.target.value)} className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur} />
      </Field>
      <Field label="Empresa (opcional)">
        <select value={d.empresa_id||''} onChange={e => set('empresa_id', e.target.value)} className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur}>
          <option value="">Sin empresa específica</option>
          {empresas.map(e => <option key={e.id} value={e.id}>{e.razon_social}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Precio c/IVA">
          <input type="number" step="0.01" min="0" required value={d.precio_unitario} onChange={e => set('precio_unitario', e.target.value)} className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur} />
        </Field>
        <Field label="Alícuota IVA">
          <select value={d.alicuota_iva} onChange={e => set('alicuota_iva', +e.target.value)} className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur}>
            {IVA_OPTS.map(v => <option key={v} value={v}>{v}%</option>)}
          </select>
        </Field>
      </div>
      <Field label="Unidad">
        <input value={d.unidad||'unid.'} onChange={e => set('unidad', e.target.value)} className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur} />
      </Field>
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
