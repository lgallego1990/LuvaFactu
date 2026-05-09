import { useState, useEffect } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { FileText, Users, Package, Building2, LogOut, UserCog, LayoutDashboard, Sun, Moon, ShieldCheck, Crown, Settings, ChevronLeft, ChevronRight } from 'lucide-react'
import useAuthStore from '../../store/auth'
import useThemeStore from '../../store/theme'

const SIDEBAR_FULL    = 224
const SIDEBAR_COMPACT = 56

export default function Layout() {
  const { user, role, logout } = useAuthStore()
  const { dayMode, toggle }    = useThemeStore()
  const navigate = useNavigate()
  const isAdmin      = ['admin', 'super_admin'].includes(role)
  const isSuperAdmin = role === 'super_admin'
  const initial  = user?.email?.[0]?.toUpperCase() || '?'

  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar-collapsed') === 'true' } catch { return false }
  })
  useEffect(() => {
    try { localStorage.setItem('sidebar-collapsed', String(collapsed)) } catch {}
  }, [collapsed])

  const W = collapsed ? SIDEBAR_COMPACT : SIDEBAR_FULL

  const SB = dayMode
    ? { bg: 'linear-gradient(180deg, #ffffff 0%, #f4f8ff 60%, #edf2ff 100%)', border: 'rgba(40,121,255,0.15)', glow: 'rgba(40,121,255,0.05)', text: '#5a80a8', textSub: 'rgba(80,120,180,0.5)' }
    : { bg: 'linear-gradient(180deg, #060d1f 0%, #050b18 60%, #040910 100%)', border: 'rgba(40,121,255,0.11)', glow: 'rgba(40,121,255,0.08)', text: 'rgba(120,165,210,0.7)', textSub: 'rgba(82,111,144,0.55)' }

  const NAV = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/facturas',  icon: FileText,         label: 'Facturas'  },
    { to: '/clientes',  icon: Users,            label: 'Clientes'  },
    { to: '/productos', icon: Package,          label: 'Productos' },
    { to: '/empresas',  icon: Building2,        label: 'Empresas'  },
  ]

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg)' }}>

      {/* ── Sidebar ─────────────────────────────────────────── */}
      <aside style={{
        width: `${W}px`, flexShrink: 0,
        display: 'flex', flexDirection: 'column',
        background: SB.bg,
        borderRight: `1px solid ${SB.border}`,
        height: '100vh', position: 'relative', overflow: 'hidden',
        transition: 'width 0.22s cubic-bezier(0.4,0,0.2,1)',
      }}>

        {/* Glow superior */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: '180px',
          background: `radial-gradient(ellipse 120% 100% at 50% 0%, ${SB.glow} 0%, transparent 75%)`,
          pointerEvents: 'none',
        }} />

        {/* Brand */}
        <div style={{
          padding: collapsed ? '20px 0' : '24px 20px 20px',
          borderBottom: `1px solid ${SB.border}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
          position: 'relative', zIndex: 1,
          transition: 'padding 0.22s',
        }}>
          {!collapsed && <>
            <img src="/Logo LUVA final sin margenes.png" alt="LUVA"
              style={{ height: '34px', objectFit: 'contain' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{
                fontFamily: "'Instrument Sans', sans-serif", fontSize: '8.5px',
                fontWeight: 700, letterSpacing: '0.24em', textTransform: 'uppercase',
                color: 'rgba(40,121,255,0.5)',
              }}>ARCA</span>
              <span style={{ width: '2px', height: '2px', borderRadius: '50%', background: 'rgba(40,121,255,0.3)' }} />
              <span style={{
                fontFamily: "'Instrument Sans', sans-serif", fontSize: '8.5px',
                fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase',
                color: 'rgba(120,160,200,0.4)',
              }}>Facturación</span>
            </div>
          </>}
          {collapsed && (
            <div style={{
              width: '32px', height: '32px', borderRadius: '8px',
              background: 'rgba(40,121,255,0.10)', border: '1px solid rgba(40,121,255,0.20)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <FileText size={15} style={{ color: '#2879ff' }} />
            </div>
          )}
        </div>

        {/* Nav */}
        <nav style={{
          flex: 1, padding: collapsed ? '12px 6px' : '16px 10px',
          display: 'flex', flexDirection: 'column', gap: '1px',
          overflowY: 'auto', overflowX: 'hidden', position: 'relative', zIndex: 1,
          transition: 'padding 0.22s',
        }}>
          {!collapsed && <NavSection label="Gestión" />}
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavItem key={to} to={to} icon={Icon} label={label} collapsed={collapsed} />
          ))}

          {isAdmin && <>
            <div style={{ height: '1px', background: 'rgba(40,121,255,0.08)', margin: collapsed ? '8px 4px 10px' : '10px 8px 12px' }} />
            {!collapsed && <NavSection label="Admin" />}
            <NavItem to="/usuarios" icon={UserCog} label="Usuarios" gold collapsed={collapsed} />
          </>}

          {isSuperAdmin && <>
            <div style={{ height: '1px', background: 'rgba(168,85,247,0.10)', margin: collapsed ? '8px 4px 10px' : '10px 8px 12px' }} />
            {!collapsed && <NavSection label="Super Admin" purple />}
            <NavItem to="/politicas" icon={Settings} label="Políticas" purple collapsed={collapsed} />
          </>}
        </nav>

        {/* Footer */}
        <div style={{
          padding: collapsed ? '8px 6px' : '10px',
          borderTop: `1px solid ${SB.border}`,
          position: 'relative', zIndex: 1,
        }}>
          {/* User card */}
          {!collapsed ? (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '10px 12px', borderRadius: '10px', marginBottom: '4px',
              background: isSuperAdmin ? 'rgba(168,85,247,0.06)' : 'rgba(40,121,255,0.05)',
              border: `1px solid ${isSuperAdmin ? 'rgba(168,85,247,0.18)' : SB.border}`,
            }}>
              <div style={{
                width: '30px', height: '30px', borderRadius: '50%', flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: isSuperAdmin
                  ? 'linear-gradient(135deg, rgba(168,85,247,0.25), rgba(168,85,247,0.10))'
                  : 'linear-gradient(135deg, rgba(40,121,255,0.22), rgba(40,121,255,0.08))',
                border: isSuperAdmin ? '1px solid rgba(168,85,247,0.35)' : '1px solid rgba(40,121,255,0.30)',
                color: isSuperAdmin ? '#c084fc' : '#5a9cff',
                fontFamily: "'Instrument Sans', sans-serif", fontSize: '12px', fontWeight: 700,
                boxShadow: isSuperAdmin ? '0 0 10px rgba(168,85,247,0.15)' : '0 0 10px rgba(40,121,255,0.12)',
              }}>{initial}</div>
              <div style={{ minWidth: 0 }}>
                <p style={{
                  fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: SB.text,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>{user?.email}</p>
                {isSuperAdmin && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}>
                    <Crown size={8} style={{ color: '#a855f7' }} />
                    <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '9px', fontWeight: 700, color: '#a855f7', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Super Admin</p>
                  </div>
                )}
                {!isSuperAdmin && isAdmin && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}>
                    <ShieldCheck size={8} style={{ color: 'var(--gold)' }} />
                    <p style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '9px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Admin</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div style={{
              display: 'flex', justifyContent: 'center', marginBottom: '4px',
            }}>
              <div title={user?.email} style={{
                width: '32px', height: '32px', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: isSuperAdmin
                  ? 'linear-gradient(135deg, rgba(168,85,247,0.25), rgba(168,85,247,0.10))'
                  : 'linear-gradient(135deg, rgba(40,121,255,0.22), rgba(40,121,255,0.08))',
                border: isSuperAdmin ? '1px solid rgba(168,85,247,0.35)' : '1px solid rgba(40,121,255,0.30)',
                color: isSuperAdmin ? '#c084fc' : '#5a9cff',
                fontFamily: "'Instrument Sans', sans-serif", fontSize: '12px', fontWeight: 700,
              }}>{initial}</div>
            </div>
          )}

          {/* Toggle día/noche */}
          <button
            onClick={toggle}
            title={dayMode ? 'Modo oscuro' : 'Modo día'}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: '8px',
              width: '100%', padding: collapsed ? '8px 0' : '8px 12px', borderRadius: '8px',
              background: 'none', border: 'none', cursor: 'pointer',
              fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-5)',
              transition: 'color 0.15s, background 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--accent)'; e.currentTarget.style.background = 'var(--accent-dim)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-5)'; e.currentTarget.style.background = 'none' }}
          >
            {dayMode ? <Moon size={13} /> : <Sun size={13} />}
            {!collapsed && (dayMode ? 'Modo oscuro' : 'Modo día')}
          </button>

          {/* Logout */}
          <button
            onClick={async () => { await logout(); navigate('/login') }}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: '8px',
              width: '100%', padding: collapsed ? '8px 0' : '8px 12px', borderRadius: '8px',
              background: 'none', border: 'none', cursor: 'pointer',
              fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-5)',
              transition: 'color 0.15s, background 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--red)'; e.currentTarget.style.background = 'var(--red-dim)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-5)'; e.currentTarget.style.background = 'none' }}
          >
            <LogOut size={13} /> {!collapsed && 'Salir'}
          </button>

          {/* Toggle colapso + versión */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', marginTop: '6px', padding: '0 2px' }}>
            {!collapsed && (
              <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '9px', color: SB.textSub, letterSpacing: '0.06em' }}>
                v1.0.2
              </p>
            )}
            <button
              onClick={() => setCollapsed(c => !c)}
              title={collapsed ? 'Expandir menú' : 'Colapsar menú'}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: '22px', height: '22px', borderRadius: '6px',
                background: 'none', border: `1px solid ${SB.border}`,
                cursor: 'pointer', color: SB.textSub,
                transition: 'color 0.15s, background 0.15s, border-color 0.15s',
                flexShrink: 0,
              }}
              onMouseEnter={e => { e.currentTarget.style.color = 'var(--accent)'; e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'var(--accent-dim)' }}
              onMouseLeave={e => { e.currentTarget.style.color = SB.textSub; e.currentTarget.style.borderColor = SB.border; e.currentTarget.style.background = 'none' }}
            >
              {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <main style={{ flex: 1, overflow: 'auto', position: 'relative', background: 'transparent' }}>
        <div style={{
          position: 'fixed', inset: 0, left: `${W}px`,
          backgroundImage: "url('/bg.jpg.jpg')",
          backgroundSize: 'cover', backgroundPosition: 'center',
          opacity: 0.035, mixBlendMode: 'luminosity', pointerEvents: 'none', zIndex: 0,
          transition: 'left 0.22s cubic-bezier(0.4,0,0.2,1)',
        }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function NavSection({ label, purple }) {
  const dayMode = useThemeStore(s => s.dayMode)
  return (
    <p style={{
      fontFamily: "'Instrument Sans', sans-serif", fontSize: '8.5px', fontWeight: 700,
      letterSpacing: '0.22em', textTransform: 'uppercase',
      color: purple
        ? 'rgba(168,85,247,0.55)'
        : (dayMode ? 'rgba(90,128,168,0.60)' : 'rgba(82,111,144,0.55)'),
      padding: '0 10px 7px', marginTop: '4px',
    }}>{label}</p>
  )
}

function NavItem({ to, icon: Icon, label, gold, purple, collapsed }) {
  return (
    <NavLink to={to} title={collapsed ? label : undefined} style={({ isActive }) => ({
      display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: '10px',
      padding: collapsed ? '9px 0' : '8px 11px',
      borderRadius: '8px',
      fontFamily: "'Instrument Sans', sans-serif",
      fontSize: '13px', fontWeight: isActive ? 600 : 500,
      textDecoration: 'none',
      transition: 'all 0.15s',
      background: isActive
        ? (purple
            ? 'linear-gradient(90deg, rgba(168,85,247,0.13) 0%, rgba(168,85,247,0.04) 100%)'
            : 'linear-gradient(90deg, rgba(40,121,255,0.13) 0%, rgba(40,121,255,0.04) 100%)')
        : 'transparent',
      color: isActive
        ? (purple ? '#c084fc' : gold ? 'var(--gold-h)' : '#6aabff')
        : 'var(--text-4)',
      borderLeft: collapsed ? 'none' : `2px solid ${isActive ? (purple ? '#a855f7' : gold ? 'var(--gold)' : 'var(--accent)') : 'transparent'}`,
      paddingLeft: (!collapsed && isActive) ? '9px' : (collapsed ? '0' : '11px'),
    })}
      onMouseEnter={e => {
        if (!e.currentTarget.style.background.includes('0.13)')) {
          e.currentTarget.style.background = 'rgba(255,255,255,0.03)'
          e.currentTarget.style.color = 'var(--text-3)'
        }
      }}
      onMouseLeave={e => {
        if (!e.currentTarget.style.background.includes('0.13)')) {
          e.currentTarget.style.background = 'transparent'
          e.currentTarget.style.color = 'var(--text-4)'
        }
      }}
    >
      {({ isActive }) => <>
        <Icon size={14} style={{
          flexShrink: 0,
          color: isActive
            ? (purple ? '#a855f7' : gold ? 'var(--gold)' : 'var(--accent-h)')
            : 'var(--text-5)',
          filter: isActive
            ? `drop-shadow(0 0 5px ${purple ? 'rgba(168,85,247,0.5)' : gold ? 'var(--gold-glow)' : 'var(--accent-glow)'})`
            : 'none',
          transition: 'filter 0.2s',
        }} />
        {!collapsed && label}
      </>}
    </NavLink>
  )
}
