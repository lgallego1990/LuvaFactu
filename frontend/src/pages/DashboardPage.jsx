import { useState, useMemo, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { TrendingUp, FileText, DollarSign, Users, Building2, CheckCircle, XCircle, AlertTriangle } from 'lucide-react'
import api from '../lib/api'
import dayjs from 'dayjs'
import useAuthStore from '../store/auth'
import useThemeStore from '../store/theme'

function fmtMoney(n) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(0)}K`
  return `$${Math.round(n)}`
}
function fmtMoneyFull(n) {
  return `$ ${new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2 }).format(n || 0)}`
}
function fmtNro(ptoVta, nro) {
  return `${String(ptoVta || 0).padStart(4, '0')}-${String(nro || 0).padStart(8, '0')}`
}

const MONTHS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

const TIPO_COLORS = {
  FA: '#2879ff', FB: '#7ab4f5', FC: '#34d399',
  NCA: '#fbbf24', NCB: '#f59e0b', NCC: '#d97706',
}
const TIPO_LABELS = { FA: 'Factura A', FB: 'Factura B', FC: 'Factura C', NCA: 'NC A', NCB: 'NC B', NCC: 'NC C' }
const TIPO_NUM_KEY = { 1: 'FA', 6: 'FB', 11: 'FC', 3: 'NCA', 8: 'NCB', 13: 'NCC' }
const tipoKey = (f) => f.tipo_cbte_key || TIPO_NUM_KEY[f.tipo_cbte] || '?'

function mkTheme(day) {
  return day ? {
    cardBg:           '#ffffff',
    cardBorder:       'rgba(40,121,255,0.15)',
    cardShadow:       '0 2px 16px rgba(40,80,140,0.08)',
    sectionInset:     'inset 0 1px 0 rgba(40,121,255,0.05)',
    textPrimary:      '#0c1a2e',
    textSecondary:    '#2a5080',
    textMuted:        '#5e88b0',
    textDim:          '#90b8d4',
    textVeryDim:      '#b8d4ec',
    rowSep:           'rgba(40,121,255,0.09)',
    barTrack:         '#e0eaf8',
    barTrackBg:       'rgba(40,121,255,0.03)',
    tooltipBg:        '#f0f6ff',
    tooltipBorder:    'rgba(40,121,255,0.22)',
    tooltipVal:       '#0c1a2e',
    tooltipLbl:       '#5e88b0',
    donutTrack:       '#ddeaf8',
    progTrack:        '#ddeaf8',
    selectBg:         '#f4f8ff',
    selectBorder:     'rgba(40,121,255,0.22)',
    selectColor:      '#2a5080',
    companyBg:        '#f4f8ff',
    companyBorder:    'rgba(40,121,255,0.12)',
    companyBorderHov: 'rgba(40,121,255,0.32)',
    divider:          'rgba(40,121,255,0.12)',
    ytickColor:       '#b0ccE0',
    ytickLine:        'rgba(40,121,255,0.10)',
    barLabel:         '#8aacca',
    barLabelHov:      '#2060e8',
    rankNum:          '#a0c0da',
    hoverShadow:      (c) => `0 0 0 1px ${c}22, 0 8px 24px rgba(40,80,140,0.14)`,
    titleGradient:    'linear-gradient(120deg, #0a1830 0%, #1850d4 55%, #3282ff 100%)',
    loadingColor:     '#5e88b0',
  } : {
    cardBg:           '#07101f',
    cardBorder:       '#1c2f44',
    cardShadow:       'none',
    sectionInset:     'inset 0 1px 0 rgba(255,255,255,0.025)',
    textPrimary:      '#e8f2fc',
    textSecondary:    '#9ab2cc',
    textMuted:        '#2e4766',
    textDim:          '#253b54',
    textVeryDim:      '#1e3352',
    rowSep:           '#0b1523',
    barTrack:         '#1a2d42',
    barTrackBg:       'rgba(255,255,255,0.015)',
    tooltipBg:        '#111e32',
    tooltipBorder:    '#253b54',
    tooltipVal:       '#e8f2fc',
    tooltipLbl:       '#607a94',
    donutTrack:       '#131f32',
    progTrack:        '#0d1826',
    selectBg:         '#07101f',
    selectBorder:     '#253b54',
    selectColor:      '#9ab2cc',
    companyBg:        '#060c19',
    companyBorder:    '#111e32',
    companyBorderHov: '#1c2f44',
    divider:          '#1c2f44',
    ytickColor:       '#253b54',
    ytickLine:        '#1a2d42',
    barLabel:         '#334d66',
    barLabelHov:      '#7ab4f5',
    rankNum:          '#1e3352',
    hoverShadow:      (c) => `0 0 0 1px ${c}18, 0 8px 32px rgba(0,0,0,0.35)`,
    titleGradient:    'linear-gradient(120deg, #e8f2fc 0%, #4090ff 60%, #7ab4f5 100%)',
    loadingColor:     '#253b54',
  }
}

function useCounter(target, duration = 1100) {
  const [val, setVal] = useState(0)
  const rafRef = useRef(null)
  const startRef = useRef(null)
  useEffect(() => {
    if (target === 0) { setVal(0); return }
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    startRef.current = null
    const step = (ts) => {
      if (!startRef.current) startRef.current = ts
      const p = Math.min((ts - startRef.current) / duration, 1)
      const e = 1 - Math.pow(1 - p, 3)
      setVal(target * e)
      if (p < 1) rafRef.current = requestAnimationFrame(step)
      else setVal(target)
    }
    rafRef.current = requestAnimationFrame(step)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [target, duration])
  return val
}

function SparkLine({ data, color }) {
  if (!data || data.length < 2) return null
  const W = 200, H = 44
  const max = Math.max(...data, 1)
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * W,
    H - (v / max) * (H - 6) - 3,
  ])
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L${W},${H} L0,${H} Z`
  const id = `sg${color.replace('#', '')}`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"
      style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '55%', opacity: 0.18, pointerEvents: 'none' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.7" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  )
}

function KpiCard({ icon: Icon, label, value, color = '#2879ff', sparkData, formatFn, T }) {
  const animated = useCounter(value)
  const display = formatFn ? formatFn(animated) : fmtMoney(animated)
  return (
    <div
      style={{
        background: T.cardBg, border: `1px solid ${T.cardBorder}`, borderRadius: '16px',
        padding: '22px 24px', position: 'relative', overflow: 'hidden',
        boxShadow: T.cardShadow,
        transition: 'border-color 0.2s, box-shadow 0.2s', cursor: 'default',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = `${color}55`
        e.currentTarget.style.boxShadow = T.hoverShadow(color)
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = T.cardBorder
        e.currentTarget.style.boxShadow = T.cardShadow
      }}
    >
      <SparkLine data={sparkData} color={color} />
      <div style={{ position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '10px',
            background: `${color}18`, border: `1px solid ${color}28`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon size={16} style={{ color }} />
          </div>
        </div>
        <p style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: '28px', color: T.textPrimary, lineHeight: 1, marginBottom: '6px', letterSpacing: '-0.02em' }}>
          {display}
        </p>
        <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '10px', fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: T.textMuted }}>
          {label}
        </p>
      </div>
    </div>
  )
}

function BarChart({ data, T }) {
  const [hovered, setHovered] = useState(null)
  const [ready, setReady] = useState(false)
  useEffect(() => { const t = setTimeout(() => setReady(true), 80); return () => clearTimeout(t) }, [])
  const max = Math.max(...data.map(d => d.total), 1)
  const W = 520, H = 160, BAR_W = 48
  const GAP = (W - data.length * BAR_W) / (data.length + 1)
  const yTicks = [0.25, 0.5, 0.75, 1].map(f => ({ y: H - f * H, val: max * f }))
  return (
    <div style={{ position: 'relative' }}>
      {hovered !== null && (
        <div style={{
          position: 'absolute',
          left: `${((GAP + hovered * (BAR_W + GAP) + BAR_W / 2) / W * 100).toFixed(1)}%`,
          top: '-48px', transform: 'translateX(-50%)',
          background: T.tooltipBg, border: `1px solid ${T.tooltipBorder}`, borderRadius: '9px',
          padding: '7px 12px', pointerEvents: 'none', zIndex: 10, whiteSpace: 'nowrap',
          boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
        }}>
          <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '10px', color: T.tooltipLbl, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '2px' }}>
            {data[hovered]?.month}
          </p>
          <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '14px', color: T.tooltipVal, fontWeight: 700 }}>
            {fmtMoneyFull(data[hovered]?.total)}
          </p>
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H + 26}`} style={{ width: '100%', height: 'auto' }}>
        <defs>
          <linearGradient id="barFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4090ff" />
            <stop offset="100%" stopColor="#1a5fd4" />
          </linearGradient>
          <linearGradient id="barFillHov" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60a8ff" />
            <stop offset="100%" stopColor="#2879ff" />
          </linearGradient>
        </defs>
        {yTicks.map(({ y, val }) => (
          <g key={y}>
            <line x1={0} y1={y} x2={W - 40} y2={y} stroke={T.ytickLine} strokeWidth="1" strokeDasharray="3,5" />
            <text x={W - 36} y={y + 4} fill={T.ytickColor} fontSize="10" fontFamily="'JetBrains Mono', monospace" textAnchor="start">
              {fmtMoney(val).replace('$', '')}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = GAP + i * (BAR_W + GAP)
          const barH = ready ? Math.max((d.total / max) * H, d.total > 0 ? 4 : 0) : 0
          const y = H - barH
          const isHov = hovered === i
          return (
            <g key={i}>
              <rect x={x} y={0} width={BAR_W} height={H} rx={6} fill={T.barTrackBg} />
              <rect x={x} y={y} width={BAR_W} height={barH} rx={6}
                fill={isHov ? 'url(#barFillHov)' : 'url(#barFill)'}
                style={{ transition: 'y 0.75s cubic-bezier(0.22,1,0.36,1), height 0.75s cubic-bezier(0.22,1,0.36,1)' }}
              />
              {isHov && barH > 0 && (
                <rect x={x} y={y} width={BAR_W} height={Math.min(barH * 0.4, 20)} rx={6} fill="rgba(255,255,255,0.12)" />
              )}
              <text x={x + BAR_W / 2} y={H + 18} textAnchor="middle"
                fill={isHov ? T.barLabelHov : T.barLabel} fontSize="11"
                fontFamily="'Instrument Sans', sans-serif" fontWeight="600" letterSpacing="0.04em"
                style={{ transition: 'fill 0.15s' }}>
                {d.month}
              </text>
              <rect x={x} y={0} width={BAR_W} height={H + 20} fill="transparent"
                onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)}
                style={{ cursor: 'crosshair' }}
              />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function DonutChart({ data, T }) {
  const [ready, setReady] = useState(false)
  const [hovered, setHovered] = useState(null)
  useEffect(() => { const t = setTimeout(() => setReady(true), 200); return () => clearTimeout(t) }, [])
  const total = data.reduce((s, d) => s + d.value, 0)
  const R = 68, SW = 16, CX = 88, CY = 88
  const C = 2 * Math.PI * R
  let cum = 0
  const segs = data.map(d => {
    const frac = total > 0 ? d.value / total : 0
    const dash = ready ? Math.max(frac * C - 3, 0) : 0
    const offset = -(cum * C) - C * 0.25
    cum += frac
    return { ...d, frac, dash, offset }
  })
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
      <svg viewBox="0 0 176 176" style={{ width: '150px', height: '150px', flexShrink: 0 }}>
        <circle cx={CX} cy={CY} r={R} fill="none" stroke={T.donutTrack} strokeWidth={SW} />
        {total > 0 && segs.map(seg => (
          <circle key={seg.key} cx={CX} cy={CY} r={R} fill="none"
            stroke={TIPO_COLORS[seg.key] || '#2879ff'}
            strokeWidth={hovered === seg.key ? SW + 3 : SW}
            strokeDasharray={`${seg.dash} ${C}`}
            strokeDashoffset={seg.offset}
            style={{ transition: 'stroke-dasharray 0.85s cubic-bezier(0.22,1,0.36,1), stroke-width 0.2s', cursor: 'pointer' }}
            onMouseEnter={() => setHovered(seg.key)}
            onMouseLeave={() => setHovered(null)}
          />
        ))}
        <text x={CX} y={CY - 9} textAnchor="middle" fill={T.textDim}
          fontSize="9" fontFamily="'Instrument Sans', sans-serif" fontWeight="700" letterSpacing="0.18em">TOTAL</text>
        <text x={CX} y={CY + 9} textAnchor="middle" fill={T.textPrimary}
          fontSize="14" fontFamily="'JetBrains Mono', monospace" fontWeight="700">
          {fmtMoney(total)}
        </text>
      </svg>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {segs.map(seg => (
          <div key={seg.key}
            style={{ opacity: hovered === null || hovered === seg.key ? 1 : 0.35, transition: 'opacity 0.2s', cursor: 'default' }}
            onMouseEnter={() => setHovered(seg.key)}
            onMouseLeave={() => setHovered(null)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <div style={{ width: '7px', height: '7px', borderRadius: '2px', background: TIPO_COLORS[seg.key] || '#2879ff', flexShrink: 0 }} />
                <span style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: T.textSecondary, letterSpacing: '0.04em' }}>
                  {seg.label}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', color: T.textMuted }}>{seg.count}×</span>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', color: T.textDim }}>{(seg.frac * 100).toFixed(0)}%</span>
              </div>
            </div>
            <div style={{ height: '3px', background: T.progTrack, borderRadius: '2px', overflow: 'hidden' }}>
              <div style={{
                width: `${seg.frac * 100}%`, height: '100%', borderRadius: '2px',
                background: TIPO_COLORS[seg.key] || '#2879ff',
                transition: 'width 0.85s cubic-bezier(0.22,1,0.36,1)',
              }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Section({ title, subtitle, right, children, T }) {
  return (
    <div style={{
      background: T.cardBg, border: `1px solid ${T.cardBorder}`, borderRadius: '16px',
      padding: '24px', boxShadow: T.sectionInset,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '20px' }}>
        <div>
          <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '14px', color: T.textPrimary, letterSpacing: '-0.01em' }}>
            {title}
          </p>
          {subtitle && (
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: T.textMuted, marginTop: '2px' }}>
              {subtitle}
            </p>
          )}
        </div>
        {right}
      </div>
      {children}
    </div>
  )
}

function Empty({ text = 'Sin datos aún', T }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 0', color: T.textDim, fontFamily: "'DM Sans', sans-serif", fontSize: '13px' }}>
      {text}
    </div>
  )
}

function getGreeting(hour) {
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}
function displayName(user) {
  if (user?.user_metadata?.full_name) return user.user_metadata.full_name.split(' ')[0]
  if (user?.email) {
    const local = user.email.split('@')[0]
    const parts = local.split(/[._-]/)
    return parts[0].charAt(0).toUpperCase() + parts[0].slice(1)
  }
  return 'usuario'
}

export default function DashboardPage() {
  const now      = dayjs()
  const user     = useAuthStore(s => s.user)
  const dayMode  = useThemeStore(s => s.dayMode)
  const T        = mkTheme(dayMode)
  const navigate = useNavigate()

  const [empresaFiltro, setEmpresaFiltro] = useState('')

  const { data: facturas = [], isLoading } = useQuery({
    queryKey: ['dashboard-facturas'],
    queryFn: () => api.get(`/api/facturas?desde=${now.subtract(13, 'month').startOf('month').format('YYYY-MM-DD')}`),
  })
  const { data: empresas = [] } = useQuery({ queryKey: ['empresas'], queryFn: () => api.get('/api/empresas') })
  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'],  queryFn: () => api.get('/api/clientes') })

  const facts = useMemo(
    () => empresaFiltro ? facturas.filter(f => f.empresa_id === empresaFiltro) : facturas,
    [facturas, empresaFiltro]
  )

  const factsActivas = useMemo(() => facts.filter(f => f.estado === 'emitida' || f.estado === 'pagada'), [facts])

  const thisMes   = now.format('YYYY-MM')
  const thisFacts = factsActivas.filter(f => f.fecha?.slice(0, 7) === thisMes)

  const impagas     = factsActivas.filter(f => f.estado === 'emitida' && f.fecha?.slice(0, 7) < thisMes)
  const totalImpagas = impagas.reduce((s, f) => s + Number(f.importe_total || 0), 0)

  const totalMes = thisFacts.reduce((s, f) => s + Number(f.importe_total || 0), 0)
  const ivaMes   = thisFacts.reduce((s, f) => s + Number(f.importe_iva   || 0), 0)
  const countMes = thisFacts.length

  const barData = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const m = now.subtract(5 - i, 'month')
    const total = factsActivas.filter(f => f.fecha?.slice(0, 7) === m.format('YYYY-MM'))
      .reduce((s, f) => s + Number(f.importe_total || 0), 0)
    return { month: MONTHS[m.month()], total }
  }), [factsActivas])

  const { sparkMoney, sparkCount } = useMemo(() => {
    const money = [], count = []
    for (let i = 0; i < 30; i++) {
      const day = now.subtract(29 - i, 'day').format('YYYY-MM-DD')
      const dayFacts = factsActivas.filter(f => f.fecha === day)
      money.push(dayFacts.reduce((s, f) => s + Number(f.importe_total || 0), 0))
      count.push(dayFacts.length)
    }
    return { sparkMoney: money, sparkCount: count }
  }, [factsActivas])

  const donutData = useMemo(() => {
    const g = {}
    for (const f of factsActivas) {
      const k = tipoKey(f)
      if (!g[k]) g[k] = { value: 0, count: 0 }
      g[k].value += Number(f.importe_total || 0)
      g[k].count += 1
    }
    return Object.entries(g).sort((a, b) => b[1].value - a[1].value)
      .map(([key, v]) => ({ key, label: TIPO_LABELS[key] || key, ...v }))
  }, [factsActivas])

  const clientesImpagas = useMemo(() => {
    const g = {}
    for (const f of impagas) {
      const id = f.cliente_id
      if (!g[id]) g[id] = { nombre: f.clientes?.razon_social || '—', total: 0, count: 0 }
      g[id].total += Number(f.importe_total || 0)
      g[id].count += 1
    }
    return Object.values(g).sort((a, b) => b.total - a.total).slice(0, 5)
  }, [impagas])

  const topClientes = useMemo(() => {
    const g = {}
    for (const f of factsActivas) {
      const id = f.cliente_id
      if (!g[id]) g[id] = { nombre: f.clientes?.razon_social || '—', total: 0, count: 0 }
      g[id].total += Number(f.importe_total || 0)
      g[id].count += 1
    }
    return Object.values(g).sort((a, b) => b.total - a.total).slice(0, 5)
  }, [factsActivas])

  const maxCliente = topClientes[0]?.total || 1
  const ultimas    = (empresaFiltro ? facturas.filter(f => f.empresa_id === empresaFiltro) : facturas).slice(0, 8)
  const fechaHoy   = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())

  if (isLoading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: T.loadingColor, fontFamily: "'Instrument Sans', sans-serif", fontSize: '13px', letterSpacing: '0.1em' }}>
      CARGANDO...
    </div>
  )

  return (
    <div style={{ padding: '32px 36px', fontFamily: "'DM Sans', sans-serif", minHeight: '100vh', maxWidth: '1400px' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: '32px' }}>
        <div>
          <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '10px', fontWeight: 600, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--text-5)', marginBottom: '8px' }}>
            {fechaHoy}
          </p>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '14px', fontWeight: 400, color: 'var(--text-4)', marginBottom: '4px' }}>
            {getGreeting(now.hour())},{' '}
            <span style={{ color: 'var(--text-3)', fontWeight: 500 }}>{displayName(user)}</span>
          </p>
          <h1 style={{
            fontFamily: "'Instrument Sans', sans-serif", fontWeight: 800, fontSize: '30px',
            background: T.titleGradient,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            backgroundClip: 'text', letterSpacing: '-0.03em', lineHeight: 1,
          }}>
            Dashboard
          </h1>
        </div>
        {empresas.length > 1 && (
          <select value={empresaFiltro} onChange={e => setEmpresaFiltro(e.target.value)}
            style={{
              background: T.selectBg, border: `1px solid ${T.selectBorder}`, color: T.selectColor,
              borderRadius: '10px', padding: '9px 14px', fontSize: '13px',
              fontFamily: "'DM Sans', sans-serif", outline: 'none', cursor: 'pointer',
              transition: 'border-color 0.15s',
            }}
            onFocus={e => e.target.style.borderColor = '#2879ff'}
            onBlur={e  => e.target.style.borderColor = T.selectBorder}
          >
            <option value="">Todas las empresas</option>
            {empresas.map(e => <option key={e.id} value={e.id}>{e.razon_social}</option>)}
          </select>
        )}
      </div>

      {/* ── Alerta facturas impagas ── */}
      {impagas.length > 0 && (
        <div style={{
          background: dayMode ? 'rgba(245,158,11,0.06)' : 'rgba(245,158,11,0.07)',
          border: '1px solid rgba(245,158,11,0.28)',
          borderRadius: '16px',
          padding: '20px 24px',
          marginBottom: '20px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: clientesImpagas.length > 0 ? '16px' : '0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '36px', height: '36px', borderRadius: '10px',
                background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.30)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <AlertTriangle size={16} style={{ color: '#f59e0b' }} />
              </div>
              <div>
                <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '14px', color: '#f59e0b', letterSpacing: '-0.01em' }}>
                  Facturas impagas
                </p>
                <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: T.textMuted, marginTop: '2px' }}>
                  {impagas.length} {impagas.length === 1 ? 'comprobante emitido sin cobrar' : 'comprobantes emitidos sin cobrar'}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, fontSize: '20px', color: '#f59e0b', letterSpacing: '-0.02em' }}>
                  {fmtMoneyFull(totalImpagas)}
                </p>
                <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '10px', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: T.textMuted }}>
                  Total pendiente
                </p>
              </div>
              <button
                onClick={() => navigate('/facturas')}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.35)',
                  borderRadius: '8px', padding: '8px 14px', cursor: 'pointer',
                  color: '#f59e0b', fontFamily: "'Instrument Sans', sans-serif",
                  fontWeight: 700, fontSize: '12px', letterSpacing: '0.04em',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(245,158,11,0.25)'}
                onMouseLeave={e => e.currentTarget.style.background = 'rgba(245,158,11,0.15)'}
              >
                Ver todas
              </button>
            </div>
          </div>

          {clientesImpagas.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {clientesImpagas.map((c, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', color: 'rgba(245,158,11,0.5)', fontWeight: 700, flexShrink: 0 }}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: T.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.nombre}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, marginLeft: '12px' }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '11px', color: T.textMuted }}>{c.count} fact.</span>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '13px', color: '#f59e0b', fontWeight: 700 }}>{fmtMoney(c.total)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── KPI Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <KpiCard T={T} icon={DollarSign} label="Facturado este mes" value={totalMes} color="#2879ff" sparkData={sparkMoney} />
        <KpiCard T={T} icon={FileText}   label="Facturas emitidas"  value={countMes} color="#7ab4f5" sparkData={sparkCount} formatFn={v => Math.round(v).toString()} />
        <KpiCard T={T} icon={TrendingUp} label="IVA del mes"        value={ivaMes}   color="#34d399" sparkData={sparkMoney.map(v => v * 0.175)} />
        <KpiCard T={T} icon={Users}      label="Clientes activos"   value={clientes.length} color="#d4a853" formatFn={v => Math.round(v).toString()} />
      </div>

      {/* ── Charts ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '14px', marginBottom: '20px' }}>
        <Section T={T} title="Ingresos últimos 6 meses" subtitle="Total facturado por mes"
          right={
            <div style={{ background: 'rgba(40,121,255,0.08)', border: '1px solid rgba(40,121,255,0.18)', borderRadius: '8px', padding: '6px 12px' }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '13px', color: '#2879ff', fontWeight: 700 }}>
                {fmtMoneyFull(barData.reduce((s, d) => s + d.total, 0))}
              </span>
            </div>
          }
        >
          {barData.every(d => d.total === 0)
            ? <Empty T={T} text="Sin facturas en los últimos 6 meses" />
            : <BarChart data={barData} T={T} />
          }
        </Section>
        <Section T={T} title="Por tipo de comprobante" subtitle="Distribución del año en curso">
          {donutData.length > 0 ? <DonutChart data={donutData} T={T} /> : <Empty T={T} />}
        </Section>
      </div>

      {/* ── Bottom row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '20px' }}>

        <Section T={T} title="Top clientes" subtitle="Por monto facturado en el año">
          {topClientes.length === 0 ? <Empty T={T} /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {topClientes.map((c, i) => (
                <div key={i}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', color: T.rankNum, fontWeight: 700, flexShrink: 0 }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: T.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.nombre}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, marginLeft: '12px' }}>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '11px', color: T.textMuted }}>{c.count} fact.</span>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '13px', color: T.textPrimary, fontWeight: 700 }}>{fmtMoney(c.total)}</span>
                    </div>
                  </div>
                  <div style={{ height: '4px', background: T.progTrack, borderRadius: '2px', overflow: 'hidden' }}>
                    <div style={{
                      width: `${(c.total / maxCliente) * 100}%`, height: '100%', borderRadius: '2px',
                      background: 'linear-gradient(90deg, #1a5fd4, #4090ff)',
                      boxShadow: '0 0 8px rgba(40,121,255,0.35)',
                      transition: 'width 0.85s cubic-bezier(0.22,1,0.36,1)',
                    }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section T={T} title="Últimas facturas" subtitle="Comprobantes emitidos recientemente">
          {ultimas.length === 0 ? <Empty T={T} /> : (
            <div>
              {ultimas.map((f, i) => (
                <div key={f.id} style={{
                  display: 'flex', alignItems: 'center', gap: '12px',
                  padding: '9px 0',
                  borderBottom: i < ultimas.length - 1 ? `1px solid ${T.rowSep}` : 'none',
                }}>
                  <div style={{
                    width: '32px', height: '22px', borderRadius: '6px', flexShrink: 0,
                    background: `${TIPO_COLORS[tipoKey(f)] || '#2879ff'}14`,
                    border: `1px solid ${TIPO_COLORS[tipoKey(f)] || '#2879ff'}28`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <span style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '9px', fontWeight: 800, color: TIPO_COLORS[tipoKey(f)] || '#2879ff', letterSpacing: '0.02em' }}>
                      {tipoKey(f)}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: T.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {f.clientes?.razon_social || '—'}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '1px' }}>
                      <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', color: T.textDim }}>
                        {fmtNro(f.punto_venta, f.nro_cbte)}
                      </p>
                      {f.facturado_por_email && (
                        <span style={{
                          fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600,
                          fontSize: '9px', color: '#2879ff',
                          background: 'rgba(40,121,255,0.08)', border: '1px solid rgba(40,121,255,0.18)',
                          borderRadius: '4px', padding: '1px 5px',
                        }} title={f.facturado_por_email}>
                          {f.facturado_por_email.split('@')[0]}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '13px', color: T.textPrimary, fontWeight: 700 }}>
                      {fmtMoney(f.importe_total)}
                    </p>
                    <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', color: T.textVeryDim, marginTop: '1px' }}>
                      {(([y,m,d]) => `${d}/${m}/${y.slice(2)}`)((f.fecha||'').slice(0,10).split('-'))}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* ── Estado empresas ── */}
      {empresas.length > 0 && (
        <Section T={T} title="Estado de empresas" subtitle="Certificados ARCA y modo de operación">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '10px' }}>
            {empresas.map(e => (
              <div key={e.id} style={{
                background: T.companyBg, border: `1px solid ${T.companyBorder}`, borderRadius: '12px',
                padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '14px',
                transition: 'border-color 0.2s',
              }}
                onMouseEnter={ev => ev.currentTarget.style.borderColor = T.companyBorderHov}
                onMouseLeave={ev => ev.currentTarget.style.borderColor = T.companyBorder}
              >
                <div style={{
                  width: '36px', height: '36px', borderRadius: '9px', flexShrink: 0,
                  background: 'rgba(40,121,255,0.09)', border: '1px solid rgba(40,121,255,0.18)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Building2 size={15} style={{ color: '#2879ff' }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '12px', color: T.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {e.razon_social}
                  </p>
                  <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '10px', color: T.textDim, marginTop: '2px' }}>
                    {e.cuit}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      {e.tiene_certificados
                        ? <CheckCircle size={10} style={{ color: '#34d399' }} />
                        : <XCircle    size={10} style={{ color: '#f87171' }} />}
                      <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '10px', color: e.tiene_certificados ? '#34d399' : '#f87171' }}>
                        {e.tiene_certificados ? 'Certs OK' : 'Sin certs'}
                      </span>
                    </div>
                    <div style={{ width: '1px', height: '10px', background: T.divider }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <div style={{
                        width: '6px', height: '6px', borderRadius: '50%',
                        background: e.production ? '#f87171' : '#fbbf24',
                        boxShadow: e.production ? '0 0 5px #f87171' : '0 0 5px #fbbf24',
                      }} />
                      <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '10px', color: e.production ? '#f87171' : '#fbbf24' }}>
                        {e.production ? 'Producción' : 'Homologación'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

    </div>
  )
}
