import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { FileText, Users, Package, Building2, LogOut, UserCog, LayoutDashboard } from 'lucide-react'
import useAuthStore from '../../store/auth'

const S = {
  sidebar: {
    width: '228px',
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    background: 'linear-gradient(180deg, #070e20 0%, #060c1c 100%)',
    borderRight: '1px solid rgba(40,121,255,0.12)',
    height: '100vh',
    position: 'relative',
    overflow: 'hidden',
  },
  sidebarGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '160px',
    background: 'radial-gradient(ellipse 100% 100% at 50% 0%, rgba(40,121,255,0.09) 0%, transparent 70%)',
    pointerEvents: 'none',
  },
  brand: {
    padding: '26px 22px 22px',
    borderBottom: '1px solid rgba(40,121,255,0.1)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
    position: 'relative',
    zIndex: 1,
  },
  brandTag: {
    fontFamily: "'Instrument Sans', sans-serif",
    fontSize: '9px',
    fontWeight: 600,
    letterSpacing: '0.22em',
    textTransform: 'uppercase',
    color: '#4a6888',
    textAlign: 'center',
  },
  navSection: {
    fontFamily: "'Instrument Sans', sans-serif",
    fontSize: '9px',
    fontWeight: 600,
    letterSpacing: '0.2em',
    textTransform: 'uppercase',
    color: '#3a5878',
    padding: '0 10px 8px',
  },
  navSep: {
    height: '1px',
    background: 'linear-gradient(90deg, transparent, rgba(40,121,255,0.12), transparent)',
    margin: '10px 10px 14px',
  },
  footer: {
    padding: '12px',
    borderTop: '1px solid rgba(40,121,255,0.1)',
    position: 'relative',
    zIndex: 1,
  },
  userCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 12px',
    borderRadius: '10px',
    background: 'rgba(40,121,255,0.05)',
    border: '1px solid rgba(40,121,255,0.1)',
    marginBottom: '6px',
  },
  avatar: {
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(40,121,255,0.14)',
    border: '1px solid rgba(40,121,255,0.32)',
    color: '#4090ff',
    fontFamily: "'Instrument Sans', sans-serif",
    fontSize: '12px',
    fontWeight: 700,
    flexShrink: 0,
    boxShadow: '0 0 12px rgba(40,121,255,0.15)',
  },
  userEmail: {
    fontFamily: "'DM Sans', sans-serif",
    fontSize: '11px',
    color: '#6a8aaa',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  adminTag: {
    fontFamily: "'Instrument Sans', sans-serif",
    fontSize: '9.5px',
    fontWeight: 700,
    color: '#d4a853',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    marginTop: '2px',
  },
}

function navStyle(isActive) {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '9px 12px',
    borderRadius: '9px',
    fontFamily: "'Instrument Sans', sans-serif",
    fontSize: '13px',
    fontWeight: 600,
    textDecoration: 'none',
    transition: 'background 0.15s, color 0.15s, box-shadow 0.15s',
    borderLeft: isActive ? '2px solid #2879ff' : '2px solid transparent',
    paddingLeft: isActive ? '10px' : '12px',
    background: isActive
      ? 'linear-gradient(90deg, rgba(40,121,255,0.12), rgba(40,121,255,0.04))'
      : 'transparent',
    color: isActive ? '#6aabff' : '#516a85',
    boxShadow: isActive ? 'inset 0 0 20px rgba(40,121,255,0.04)' : 'none',
  }
}

export default function Layout() {
  const { user, role, logout } = useAuthStore()
  const navigate  = useNavigate()
  const isAdmin   = role === 'admin'
  const initial   = user?.email?.[0]?.toUpperCase() || '?'

  const NAV = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard'  },
    { to: '/facturas',  icon: FileText,         label: 'Facturas'   },
    { to: '/clientes',  icon: Users,            label: 'Clientes'   },
    { to: '/productos', icon: Package,          label: 'Productos'  },
    { to: '/empresas',  icon: Building2,        label: 'Empresas'   },
  ]

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const onEnter = (e) => {
    const s = e.currentTarget.style
    if (!s.background.includes('rgba(40,121,255,0.12)')) {
      s.background = 'rgba(255,255,255,0.035)'
      s.color = '#6a8aaa'
    }
  }
  const onLeave = (e, isActive) => {
    const s = e.currentTarget.style
    if (!s.background.includes('rgba(40,121,255,0.12)')) {
      s.background = 'transparent'
      s.color = isActive ? '#6aabff' : '#516a85'
    }
  }

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg)' }}>

      {/* ── Sidebar ── */}
      <aside style={S.sidebar}>
        <div style={S.sidebarGlow} />

        {/* Brand */}
        <div style={S.brand}>
          <img src="/Logo LUVA final sin margenes.png" alt="LUVA" style={{ height: '36px', objectFit: 'contain' }} />
          <p style={S.brandTag}>ARCA · Facturación</p>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '18px 10px', display: 'flex', flexDirection: 'column', gap: '2px', overflowY: 'auto', position: 'relative', zIndex: 1 }}>
          <p style={S.navSection}>Gestión</p>
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => navStyle(isActive)}
              onMouseEnter={onEnter}
              onMouseLeave={(e) => {
                const href = e.currentTarget.getAttribute('href')
                const isActive = window.location.pathname.startsWith(href)
                onLeave(e, isActive)
              }}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={14}
                    style={{
                      color: isActive ? '#4090ff' : '#3d5c7a',
                      flexShrink: 0,
                      filter: isActive ? 'drop-shadow(0 0 4px rgba(40,121,255,0.5))' : 'none',
                    }}
                  />
                  {label}
                </>
              )}
            </NavLink>
          ))}

          {isAdmin && (
            <>
              <div style={S.navSep} />
              <p style={S.navSection}>Admin</p>
              <NavLink
                to="/usuarios"
                style={({ isActive }) => navStyle(isActive)}
                onMouseEnter={onEnter}
                onMouseLeave={(e) => {
                  const isActive = window.location.pathname.startsWith('/usuarios')
                  onLeave(e, isActive)
                }}
              >
                {({ isActive }) => (
                  <>
                    <UserCog
                      size={14}
                      style={{
                        color: isActive ? '#d4a853' : '#3d5c7a',
                        flexShrink: 0,
                        filter: isActive ? 'drop-shadow(0 0 4px rgba(212,168,83,0.5))' : 'none',
                      }}
                    />
                    Usuarios
                  </>
                )}
              </NavLink>
            </>
          )}
        </nav>

        {/* Footer */}
        <div style={S.footer}>
          <div style={S.userCard}>
            <div style={S.avatar}>{initial}</div>
            <div style={{ minWidth: 0 }}>
              <p style={S.userEmail}>{user?.email}</p>
              {isAdmin && <p style={S.adminTag}>Admin</p>}
            </div>
          </div>
          <button
            onClick={handleLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '8px 12px',
              borderRadius: '8px',
              background: 'none',
              border: 'none',
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '12px',
              color: '#3d5c7a',
              cursor: 'pointer',
              transition: 'color 0.15s, background 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(248,113,113,0.06)'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#3d5c7a'; e.currentTarget.style.background = 'none'; }}
          >
            <LogOut size={13} /> Salir
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main style={{
        flex: 1,
        overflow: 'auto',
        position: 'relative',
        background: 'transparent',
      }}>
        {/* Textura de fondo sutil (la misma imagen del login) */}
        <div style={{
          position: 'fixed',
          inset: 0,
          left: '228px',
          backgroundImage: "url('/bg.jpg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.04,
          mixBlendMode: 'luminosity',
          pointerEvents: 'none',
          zIndex: 0,
        }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
