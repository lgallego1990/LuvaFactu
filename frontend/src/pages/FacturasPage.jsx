import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { FileText, Plus, Download, Search, Calendar, Building2 } from 'lucide-react'
import api from '../lib/api'
import dayjs from 'dayjs'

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
              {['Tipo','Número','Fecha','Empresa','Cliente','Total','CAE',''].map(h => (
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
                  <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '13px', fontWeight: 500, color: 'var(--text)', letterSpacing: '-0.01em' }}>
                    $ {fmtMoney(f.importe_total)}
                  </td>
                  <td style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10.5px', color: 'var(--text-5)', letterSpacing: '0.02em' }}>
                    {f.cae || '—'}
                  </td>
                  <td style={{ textAlign: 'right', paddingRight: '18px' }}>
                    <button
                      className="app-icon-btn"
                      onClick={() => api.downloadPDF(f.id, `factura-${fmtNro(f.punto_venta, f.nro_cbte)}.pdf`)}
                      title="Descargar PDF"
                    >
                      <Download size={13} />
                    </button>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="app-table-empty">No hay facturas</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
