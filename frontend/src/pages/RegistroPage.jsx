import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import useAuthStore from '../store/auth'

export default function RegistroPage() {
  const [searchParams]          = useSearchParams()
  const token                   = searchParams.get('token')
  const navigate                = useNavigate()
  const login                   = useAuthStore(s => s.login)

  const [email, setEmail]       = useState('')
  const [nombre, setNombre]     = useState('')
  const [apellido, setApellido] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [showPw, setShowPw]     = useState(false)
  const [status, setStatus]     = useState('loading') // loading | ready | error | success
  const [message, setMessage]   = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!token) { setStatus('error'); setMessage('Link de invitación inválido.'); return }
    fetch(`/api/auth/invitation/${token}`)
      .then(r => r.json())
      .then(data => {
        if (data.email) { setEmail(data.email); setNombre(data.nombre || ''); setApellido(data.apellido || ''); setStatus('ready') }
        else { setStatus('error'); setMessage(data.error || 'Invitación inválida') }
      })
      .catch(() => { setStatus('error'); setMessage('No se pudo verificar la invitación.') })
  }, [token])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== confirm) { setMessage('Las contraseñas no coinciden'); return }
    if (password.length < 8)  { setMessage('La contraseña debe tener al menos 8 caracteres'); return }
    setMessage('')
    setSubmitting(true)
    try {
      const res  = await fetch('/api/auth/registro', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ token, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al registrarse')

      // Guardar el token en el store directamente (mismo formato que login)
      localStorage.setItem('luva_token', data.token)
      useAuthStore.setState({
        token:   data.token,
        user:    data.user,
        role:    data.user.role || 'user',
        loading: false,
      })
      setStatus('success')
      setTimeout(() => navigate('/dashboard', { replace: true }), 1500)
    } catch (err) {
      setMessage(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <style>{STYLES}</style>
      <div className="lx-root">
        <div className="lx-bg">
          <div className="lx-fluid-base" />
          <div className="lx-fluid-accent" />
        </div>

        <div className="lx-card">
          <div className="lx-logo">
            <img src="/Logo LUVA final sin margenes.png" alt="LUVA" />
          </div>
          <div className="lx-title">Activá tu cuenta</div>
          <div className="lx-subtitle">Facturador LUVA · Registro</div>
          <div className="lx-sep" />

          {status === 'loading' && (
            <p className="lx-info">Verificando invitación<span className="lx-dots"><span>.</span><span>.</span><span>.</span></span></p>
          )}

          {status === 'error' && (
            <div>
              <div className="lx-error-box">
                <IconAlert /> {message}
              </div>
              <p className="lx-footer" style={{ marginTop: '20px' }}>
                Pedile al administrador que te reenvíe la invitación.
              </p>
            </div>
          )}

          {status === 'success' && (
            <div className="lx-success-box">
              <IconCheck /> ¡Cuenta creada! Ingresando al sistema...
            </div>
          )}

          {status === 'ready' && (
            <form onSubmit={handleSubmit}>
              <div className="lx-fields">

                {(nombre || apellido) && (
                  <div className="lx-field lx-field-1" style={{ opacity: 1, animation: 'none' }}>
                    <p style={{ margin: 0, fontSize: '15px', color: 'rgba(255,255,255,0.85)', fontFamily: "'DM Sans', sans-serif", textAlign: 'center', paddingBottom: '4px' }}>
                      Hola, <strong>{nombre} {apellido}</strong>
                    </p>
                  </div>
                )}
                <div className="lx-field lx-field-1">
                  <label className="lx-label"><IconMail /> Email</label>
                  <input type="email" value={email} readOnly className="lx-input lx-input-readonly" />
                </div>

                <div className="lx-field lx-field-2">
                  <label className="lx-label"><IconLock /> Contraseña <span className="lx-hint">(mín. 8 caracteres)</span></label>
                  <div className="lx-input-wrap">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password} onChange={e => setPassword(e.target.value)}
                      required autoFocus className="lx-input lx-input-pw"
                      placeholder="Elegí una contraseña segura"
                    />
                    <button type="button" className="lx-eye" onClick={() => setShowPw(v => !v)} tabIndex={-1}>
                      {showPw ? <IconEyeOff /> : <IconEye />}
                    </button>
                  </div>
                </div>

                <div className="lx-field lx-field-3">
                  <label className="lx-label"><IconLock /> Confirmá la contraseña</label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={confirm} onChange={e => setConfirm(e.target.value)}
                    required className="lx-input" placeholder="Repetí la contraseña"
                  />
                </div>

                {message && (
                  <div className="lx-error-box">
                    <IconAlert /> {message}
                  </div>
                )}
              </div>

              <div className="lx-btn-wrap">
                <button type="submit" disabled={submitting || !password || !confirm} className="lx-btn">
                  {submitting
                    ? <span>Creando cuenta<span className="lx-dots"><span>.</span><span>.</span><span>.</span></span></span>
                    : 'Activar mi cuenta'}
                </button>
              </div>
            </form>
          )}

          <div className="lx-footer">© 2026 LUVA · Acceso restringido</div>
        </div>
      </div>
    </>
  )
}

function IconMail() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
}
function IconLock() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
}
function IconAlert() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
}
function IconCheck() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
}
function IconEye() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
}
function IconEyeOff() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
}

const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Instrument+Sans:ital,wght@0,400;0,500;0,600;0,700&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500&family=Cormorant:ital,wght@1,400&display=swap');

  .lx-root {
    min-height: 100vh;
    display: flex; align-items: center; justify-content: center;
    padding: 24px;
    position: relative; overflow: hidden;
    background: #030810;
    font-family: 'DM Sans', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .lx-bg { position: absolute; inset: 0; overflow: hidden; }
  .lx-fluid-base {
    position: absolute; inset: -30%;
    background:
      radial-gradient(ellipse 70% 60% at 15% 25%, rgba(0,55,210,0.92) 0%, transparent 55%),
      radial-gradient(ellipse 55% 75% at 85% 75%, rgba(0,140,200,0.80) 0%, transparent 50%),
      radial-gradient(ellipse 80% 45% at 50%  5%, rgba(0,20,130,0.78) 0%, transparent 55%);
    filter: blur(38px) saturate(1.9);
    animation: lx-fluid 28s ease-in-out infinite alternate;
  }
  .lx-fluid-accent {
    position: absolute; inset: -20%;
    background:
      radial-gradient(ellipse 30% 30% at 30% 60%, rgba(0,210,255,0.50) 0%, transparent 50%),
      radial-gradient(ellipse 25% 35% at 70% 40%, rgba(80,160,255,0.40) 0%, transparent 45%);
    filter: blur(22px);
    animation: lx-fluid-2 20s ease-in-out infinite alternate;
  }
  @keyframes lx-fluid {
    0%   { transform: rotate(0deg) scale(1); }
    100% { transform: rotate(7deg) scale(1.07); }
  }
  @keyframes lx-fluid-2 {
    0%   { transform: rotate(0deg) scale(1) translate(0,0); }
    100% { transform: rotate(8deg) scale(0.96) translate(-18px,-8px); }
  }
  .lx-card {
    position: relative; width: 100%; max-width: 440px;
    background: rgba(5,11,26,0.86);
    border: 1px solid rgba(255,255,255,0.07);
    border-radius: 22px; padding: 34px 38px;
    backdrop-filter: blur(28px); -webkit-backdrop-filter: blur(28px);
    box-shadow: 0 0 0 1px rgba(40,121,255,0.10), 0 48px 110px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.06);
    animation: lx-card-in 0.75s cubic-bezier(0.22,1,0.36,1) forwards;
    opacity: 0; transform: translateY(24px);
  }
  .lx-card::before {
    content: '';
    position: absolute; top: -1px; left: 15%; right: 15%; height: 1px;
    background: linear-gradient(90deg, transparent, rgba(40,121,255,0.7) 30%, rgba(100,180,255,0.9) 50%, rgba(40,121,255,0.7) 70%, transparent);
  }
  @keyframes lx-card-in { to { opacity: 1; transform: translateY(0); } }
  .lx-logo { display: flex; justify-content: center; padding: 0 0 18px; }
  .lx-logo img { width: 64%; height: auto; filter: drop-shadow(0 0 20px rgba(40,121,255,0.2)); }
  .lx-title { font-family: 'Cormorant', serif; font-style: italic; font-size: 24px; font-weight: 400; color: rgba(255,255,255,0.92); text-align: center; letter-spacing: 0.015em; }
  .lx-subtitle { font-family: 'Instrument Sans', sans-serif; font-size: 9.5px; font-weight: 600; color: rgba(255,255,255,0.58); text-align: center; margin-top: 6px; letter-spacing: 0.28em; text-transform: uppercase; }
  .lx-sep { height: 1px; background: linear-gradient(90deg, transparent, rgba(40,121,255,0.20) 30%, rgba(40,121,255,0.20) 70%, transparent); margin: 22px 0; }
  .lx-fields { display: flex; flex-direction: column; gap: 20px; }
  .lx-field { opacity: 0; }
  .lx-field-1 { animation: lx-up 0.6s ease 0.15s forwards; }
  .lx-field-2 { animation: lx-up 0.6s ease 0.25s forwards; }
  .lx-field-3 { animation: lx-up 0.6s ease 0.35s forwards; }
  .lx-label { display: flex; align-items: center; gap: 6px; font-family: 'Instrument Sans', sans-serif; font-size: 9.5px; font-weight: 700; letter-spacing: 0.20em; text-transform: uppercase; color: rgba(255,255,255,0.62); margin-bottom: 9px; }
  .lx-hint { font-weight: 400; color: rgba(255,255,255,0.30); letter-spacing: 0.05em; text-transform: none; font-size: 9px; }
  .lx-input-wrap { position: relative; }
  .lx-input { width: 100%; background: rgba(255,255,255,0.042); border: 1px solid rgba(255,255,255,0.09); border-radius: 11px; padding: 13px 16px; font-family: 'DM Sans', sans-serif; font-size: 14px; color: #ffffff; outline: none; transition: border-color 0.2s, box-shadow 0.2s; box-sizing: border-box; }
  .lx-input::placeholder { color: rgba(255,255,255,0.18); }
  .lx-input:focus { border-color: rgba(60,130,255,0.65); box-shadow: 0 0 0 3px rgba(40,121,255,0.14); }
  .lx-input-readonly { color: rgba(255,255,255,0.45); cursor: default; }
  .lx-input-pw { padding-right: 46px; }
  .lx-eye { position: absolute; right: 13px; top: 50%; transform: translateY(-50%); background: none; border: none; padding: 5px; cursor: pointer; color: rgba(255,255,255,0.30); display: flex; align-items: center; transition: color 0.15s; }
  .lx-eye:hover { color: rgba(255,255,255,0.70); }
  .lx-error-box { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #fca5a5; background: rgba(239,68,68,0.07); border: 1px solid rgba(239,68,68,0.18); border-radius: 9px; padding: 10px 13px; font-family: 'DM Sans', sans-serif; }
  .lx-success-box { display: flex; align-items: center; gap: 10px; font-size: 14px; color: #34d399; background: rgba(52,211,153,0.07); border: 1px solid rgba(52,211,153,0.20); border-radius: 11px; padding: 14px 16px; font-family: 'DM Sans', sans-serif; margin: 8px 0; }
  .lx-info { color: rgba(255,255,255,0.45); font-size: 14px; text-align: center; padding: 20px 0; font-family: 'DM Sans', sans-serif; }
  .lx-btn-wrap { margin-top: 24px; opacity: 0; animation: lx-up 0.6s ease 0.5s forwards; }
  .lx-btn { width: 100%; padding: 14px; background: linear-gradient(135deg,#2c7dff 0%,#0a44d0 100%); border: 1px solid rgba(80,140,255,0.4); border-radius: 11px; font-family: 'Instrument Sans', sans-serif; font-size: 13.5px; font-weight: 700; letter-spacing: 0.06em; color: #ffffff; cursor: pointer; transition: box-shadow 0.2s, transform 0.1s; box-shadow: 0 4px 28px rgba(40,121,255,0.48), inset 0 1px 0 rgba(255,255,255,0.14); }
  .lx-btn:hover:not(:disabled) { box-shadow: 0 6px 36px rgba(40,121,255,0.64); }
  .lx-btn:active:not(:disabled) { transform: translateY(1px); }
  .lx-btn:disabled { opacity: 0.48; cursor: not-allowed; box-shadow: none; }
  .lx-footer { margin-top: 24px; font-size: 10.5px; color: rgba(255,255,255,0.38); text-align: center; letter-spacing: 0.06em; font-family: 'DM Sans', sans-serif; }
  .lx-dots span { animation: lx-blink 1.2s infinite; opacity: 0; }
  .lx-dots span:nth-child(2) { animation-delay: 0.2s; }
  .lx-dots span:nth-child(3) { animation-delay: 0.4s; }
  @keyframes lx-blink { 0%,80%,100%{opacity:0} 40%{opacity:1} }
  @keyframes lx-up { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
`
