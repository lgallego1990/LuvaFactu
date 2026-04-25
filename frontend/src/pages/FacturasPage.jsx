import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { FileText, Plus, Download, Search } from 'lucide-react'
import api from '../lib/api'
import dayjs from 'dayjs'

const TIPO_COLORS = {
  FA:  { bg: 'rgba(40,121,255,0.1)',   color: '#2879ff', border: 'rgba(40,121,255,0.22)' },
  FB:  { bg: 'rgba(100,160,240,0.1)',  color: '#7ab4f5', border: 'rgba(100,160,240,0.22)' },
  FC:  { bg: 'rgba(16,185,129,0.1)',   color: '#34d399', border: 'rgba(16,185,129,0.22)' },
  NCA: { bg: 'rgba(245,158,11,0.1)',   color: '#fbbf24', border: 'rgba(245,158,11,0.22)' },
  NCB: { bg: 'rgba(245,158,11,0.1)',   color: '#fbbf24', border: 'rgba(245,158,11,0.22)' },
  NCC: { bg: 'rgba(245,158,11,0.1)',   color: '#fbbf24', border: 'rgba(245,158,11,0.22)' },
}

const TIPO_NOMBRE = {
  FA:  'Factura A',       FB:  'Factura B',       FC:  'Factura C',
  NCA: 'Nota de Crédito', NCB: 'Nota de Crédito', NCC: 'Nota de Crédito',
}

function fmtNro(ptoVta, nro) {
  return `${String(ptoVta).padStart(4,'0')}-${String(nro).padStart(8,'0')}`
}
function fmtMoney(n) {
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2 }).format(n)
}

const focus = e => { e.target.style.borderColor = '#2879ff'; e.target.style.boxShadow = '0 0 0 3px rgba(40,121,255,0.09)' }
const blur  = e => { e.target.style.borderColor = '#253b54'; e.target.style.boxShadow = 'none' }

export default function FacturasPage() {
  const navigate = useNavigate()
  const [search, setSearch]               = useState('')
  const [empresaFiltro, setEmpresaFiltro] = useState('')
  const [desde, setDesde]                 = useState('')
  const [hasta, setHasta]                 = useState('')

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
    return f.clientes?.razon_social?.toLowerCase().includes(q) || String(f.nro_cbte).includes(q) || f.cae?.includes(q)
  })

  if (isLoading) return <div className="p-8" style={{ color: '#2e4259', fontFamily: "'IBM Plex Sans', sans-serif" }}>Cargando...</div>

  return (
    <div className="p-8">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <FileText size={18} style={{ color: '#2879ff' }} /> Facturas
        </h2>
        <button onClick={() => navigate('/facturas/nueva')} className="app-btn">
          <Plus size={14} /> Nueva factura
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#2e4259' }} />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar cliente, número, CAE..."
            className="app-input"
            style={{ paddingLeft: '36px' }}
            onFocus={focus} onBlur={blur}
          />
        </div>
        <select
          value={empresaFiltro} onChange={e => setEmpresaFiltro(e.target.value)}
          className="app-input" style={{ width: 'auto' }}
          onFocus={focus} onBlur={blur}
        >
          <option value="">Todas las empresas</option>
          {empresas.map(e => <option key={e.id} value={e.id}>{e.razon_social}</option>)}
        </select>
        <input type="date" value={desde} onChange={e => setDesde(e.target.value)} className="app-input" style={{ width: 'auto' }} onFocus={focus} onBlur={blur} />
        <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} className="app-input" style={{ width: 'auto' }} onFocus={focus} onBlur={blur} />
      </div>

      {/* Tabla */}
      <div style={{ border: '1px solid #0f1926', borderRadius: '10px', overflow: 'hidden' }}>
        <table className="app-table">
          <thead>
            <tr>
              {['Tipo','Número','Fecha','Empresa','Cliente','Total','CAE',''].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {filtered.map((f, i) => {
              const tc = TIPO_COLORS[f.tipo_cbte_key] || TIPO_COLORS.FB
              return (
                <tr key={f.id}
                  style={{ background: i % 2 === 0 ? '#070a12' : '#05080f' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(40,121,255,0.05)'}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? '#0f1e30' : '#0c1628'}
                >
                  <td>
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: '6px',
                      background: tc.bg, border: `1px solid ${tc.border}`,
                      borderRadius: '6px', padding: '4px 8px',
                    }}>
                      <span style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontWeight: 700, fontSize: '11px', color: tc.color, letterSpacing: '0.02em' }}>
                        {f.tipo_cbte_key}
                      </span>
                      <span style={{ width: '1px', height: '10px', background: tc.border, flexShrink: 0 }} />
                      <span style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontWeight: 700, fontSize: '10px', color: tc.color, opacity: 0.65, whiteSpace: 'nowrap' }}>
                        {TIPO_NOMBRE[f.tipo_cbte_key] || f.tipo_cbte_key}
                      </span>
                    </div>
                  </td>
                  <td style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: '12px', color: '#8a9db8' }}>
                    {fmtNro(f.punto_venta, f.nro_cbte)}
                  </td>
                  <td style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '12px', color: '#4a6080' }}>
                    {dayjs(f.fecha).format('DD/MM/YYYY')}
                  </td>
                  <td style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '12px', color: '#3a5570' }}>
                    {f.empresas?.razon_social || '—'}
                  </td>
                  <td style={{ fontFamily: "'IBM Plex Sans', sans-serif", fontSize: '13px', color: '#c5d5ea' }}>
                    {f.clientes?.razon_social || '—'}
                  </td>
                  <td style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: '12px', fontWeight: 500, color: '#dde8f5' }}>
                    $ {fmtMoney(f.importe_total)}
                  </td>
                  <td style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: '11px', color: '#3a5570' }}>
                    {f.cae || '—'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      onClick={() => api.downloadPDF(f.id, `factura-${fmtNro(f.punto_venta, f.nro_cbte)}.pdf`)}
                      style={{ color: '#2e4259', padding: '4px', borderRadius: '4px', background: 'none', border: 'none', cursor: 'pointer', transition: 'color 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#2879ff'}
                      onMouseLeave={e => e.currentTarget.style.color = '#2e4259'}
                      title="Descargar PDF"
                    >
                      <Download size={13} />
                    </button>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: '52px', textAlign: 'center', fontFamily: "'IBM Plex Sans', sans-serif", color: '#2e4259', fontSize: '13px' }}>
                  No hay facturas
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
