import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useAuthStore from '../store/auth'

const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Instrument+Sans:ital,wght@0,400;0,500;0,600;0,700&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500&family=JetBrains+Mono:wght@400&family=Cormorant:ital,wght@1,400&display=swap');

  .lx-root {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    position: relative;
    overflow: hidden;
    background: #030810;
    font-family: 'DM Sans', sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  /* ── Fondo fluido ── */
  .lx-bg { position: absolute; inset: 0; overflow: hidden; }

  .lx-fluid-base {
    position: absolute; inset: -30%;
    background:
      radial-gradient(ellipse 70% 60% at 15% 25%, rgba(0,55,210,0.92)  0%, transparent 55%),
      radial-gradient(ellipse 55% 75% at 85% 75%, rgba(0,140,200,0.80)  0%, transparent 50%),
      radial-gradient(ellipse 80% 45% at 50% 5%,  rgba(0,20,130,0.78)   0%, transparent 55%),
      radial-gradient(ellipse 45% 65% at 75% 25%, rgba(0,190,240,0.65)  0%, transparent 45%),
      radial-gradient(ellipse 60% 55% at 10% 85%, rgba(0,35,175,0.75)   0%, transparent 50%),
      radial-gradient(ellipse 50% 50% at 50% 55%, rgba(0,70,155,0.50)   0%, transparent 60%);
    filter: blur(38px) saturate(1.9);
    animation: lx-fluid 28s ease-in-out infinite alternate;
  }

  .lx-fluid-accent {
    position: absolute; inset: -20%;
    background:
      radial-gradient(ellipse 30% 30% at 30% 60%, rgba(0,210,255,0.50) 0%, transparent 50%),
      radial-gradient(ellipse 25% 35% at 70% 40%, rgba(80,160,255,0.40) 0%, transparent 45%),
      radial-gradient(ellipse 20% 25% at 20% 30%, rgba(0,150,240,0.50) 0%, transparent 45%);
    filter: blur(22px);
    animation: lx-fluid-2 20s ease-in-out infinite alternate;
  }

  .lx-photo-bg {
    position: absolute; inset: 0;
    background: url('/bg.jpg.jpg') center / cover no-repeat;
    opacity: 0.22;
    mix-blend-mode: overlay;
  }

  /* Viñeta oscura en los bordes */
  .lx-bg::after {
    content: '';
    position: absolute; inset: 0;
    background: radial-gradient(ellipse 80% 80% at 50% 50%, transparent 40%, rgba(2,5,16,0.6) 100%);
    pointer-events: none;
  }

  @keyframes lx-fluid {
    0%   { transform: rotate(0deg)   scale(1);    }
    33%  { transform: rotate(5deg)   scale(1.05); }
    66%  { transform: rotate(-3deg)  scale(1.03); }
    100% { transform: rotate(7deg)   scale(1.07); }
  }
  @keyframes lx-fluid-2 {
    0%   { transform: rotate(0deg)   scale(1)    translate(0, 0);       }
    50%  { transform: rotate(-10deg) scale(1.08) translate(25px, 18px); }
    100% { transform: rotate(8deg)   scale(0.96) translate(-18px,-8px); }
  }

  /* ── Card ── */
  .lx-card {
    position: relative;
    width: 100%;
    max-width: 440px;
    background: rgba(5, 11, 26, 0.86);
    border: 1px solid rgba(255,255,255,0.07);
    border-radius: 22px;
    padding: 0 38px 34px;
    backdrop-filter: blur(28px);
    -webkit-backdrop-filter: blur(28px);
    box-shadow:
      0 0 0 1px rgba(40,121,255,0.10),
      0 48px 110px rgba(0,0,0,0.75),
      inset 0 1px 0 rgba(255,255,255,0.06);
    animation: lx-card-in 0.75s cubic-bezier(0.22,1,0.36,1) forwards;
    opacity: 0;
    transform: translateY(24px);
  }

  /* Línea de acento en el top de la card */
  .lx-card::before {
    content: '';
    position: absolute;
    top: -1px; left: 15%; right: 15%;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(40,121,255,0.7) 30%, rgba(100,180,255,0.9) 50%, rgba(40,121,255,0.7) 70%, transparent);
    border-radius: 1px;
  }

  /* Glow suave arriba de la card */
  .lx-card::after {
    content: '';
    position: absolute;
    top: -40px; left: 10%; right: 10%;
    height: 80px;
    background: radial-gradient(ellipse 80% 100% at 50% 100%, rgba(40,121,255,0.18), transparent);
    pointer-events: none;
  }

  @keyframes lx-card-in {
    to { opacity: 1; transform: translateY(0); }
  }

  /* ── Logo ── */
  .lx-logo {
    display: flex;
    justify-content: center;
    margin: 0 -38px 22px;
    padding: 32px 38px 14px;
    border-radius: 22px 22px 0 0;
    opacity: 0;
    animation: lx-up 0.6s ease 0.2s forwards;
  }
  .lx-logo img {
    width: 68%;
    height: auto;
    object-fit: contain;
    display: block;
    filter: drop-shadow(0 0 20px rgba(40,121,255,0.2));
  }

  /* ── Títulos ── */
  .lx-title {
    font-family: 'Cormorant', serif;
    font-style: italic;
    font-size: 24px;
    font-weight: 400;
    color: rgba(255,255,255,0.92);
    text-align: center;
    letter-spacing: 0.015em;
    opacity: 0;
    animation: lx-up 0.6s ease 0.35s forwards;
  }

  .lx-subtitle {
    font-family: 'Instrument Sans', sans-serif;
    font-size: 9.5px;
    font-weight: 600;
    color: rgba(255,255,255,0.22);
    text-align: center;
    margin-top: 6px;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    opacity: 0;
    animation: lx-up 0.6s ease 0.42s forwards;
  }

  /* ── Separador ── */
  .lx-sep {
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(40,121,255,0.2) 30%, rgba(40,121,255,0.2) 70%, transparent);
    margin: 24px 0;
    opacity: 0;
    animation: lx-fade 0.6s ease 0.48s forwards;
  }

  /* ── Campos ── */
  .lx-fields { display: flex; flex-direction: column; gap: 20px; }
  .lx-field { opacity: 0; }
  .lx-field-1 { animation: lx-up 0.6s ease 0.52s forwards; }
  .lx-field-2 { animation: lx-up 0.6s ease 0.60s forwards; }

  .lx-label {
    display: flex; align-items: center; gap: 6px;
    font-family: 'Instrument Sans', sans-serif;
    font-size: 9.5px; font-weight: 700;
    letter-spacing: 0.20em; text-transform: uppercase;
    color: rgba(255,255,255,0.32);
    margin-bottom: 9px;
  }

  .lx-input-wrap { position: relative; }

  .lx-input {
    width: 100%;
    background: rgba(255,255,255,0.042);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 11px;
    padding: 13px 16px;
    font-family: 'DM Sans', sans-serif;
    font-size: 14px;
    color: #ffffff;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
    -webkit-appearance: none;
  }
  .lx-input::placeholder { color: rgba(255,255,255,0.15); }
  .lx-input:focus {
    border-color: rgba(60,130,255,0.65);
    background: rgba(255,255,255,0.07);
    box-shadow: 0 0 0 3px rgba(40,121,255,0.14);
  }
  .lx-input-pw { padding-right: 46px; }

  .lx-eye {
    position: absolute; right: 13px; top: 50%; transform: translateY(-50%);
    background: none; border: none; padding: 5px; cursor: pointer;
    color: rgba(255,255,255,0.25); display: flex; align-items: center;
    transition: color 0.15s;
  }
  .lx-eye:hover { color: rgba(255,255,255,0.65); }

  /* ── Error ── */
  .lx-error {
    display: flex; align-items: center; gap: 8px;
    font-size: 13px; color: #fca5a5;
    background: rgba(239,68,68,0.07);
    border: 1px solid rgba(239,68,68,0.18);
    border-radius: 9px; padding: 10px 13px;
    animation: lx-up 0.3s ease forwards;
    font-family: 'DM Sans', sans-serif;
  }

  /* ── Botón ── */
  .lx-btn-wrap {
    margin-top: 8px; opacity: 0;
    animation: lx-up 0.6s ease 0.7s forwards;
  }

  .lx-btn {
    width: 100%; padding: 14px;
    background: linear-gradient(135deg, #2c7dff 0%, #0a44d0 100%);
    border: 1px solid rgba(80,140,255,0.4);
    border-radius: 11px;
    font-family: 'Instrument Sans', sans-serif;
    font-size: 13.5px; font-weight: 700;
    letter-spacing: 0.06em; color: #ffffff;
    cursor: pointer; position: relative; overflow: hidden;
    transition: box-shadow 0.2s, transform 0.1s;
    box-shadow: 0 4px 28px rgba(40,121,255,0.48), inset 0 1px 0 rgba(255,255,255,0.14);
  }
  .lx-btn::before {
    content: '';
    position: absolute; inset: 0;
    background: linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 55%);
    pointer-events: none;
  }
  /* Shimmer sweep */
  .lx-btn::after {
    content: '';
    position: absolute; top: 0; left: -100%;
    width: 55%; height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.07), transparent);
    transform: skewX(-20deg);
    transition: left 0.55s ease;
  }
  .lx-btn:hover:not(:disabled)::after { left: 160%; }
  .lx-btn:hover:not(:disabled) {
    box-shadow: 0 6px 36px rgba(40,121,255,0.64), inset 0 1px 0 rgba(255,255,255,0.18);
  }
  .lx-btn:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: 0 2px 14px rgba(40,121,255,0.35);
  }
  .lx-btn:disabled { opacity: 0.48; cursor: not-allowed; box-shadow: none; }

  .lx-dots span { animation: lx-blink 1.2s infinite; opacity: 0; }
  .lx-dots span:nth-child(2) { animation-delay: 0.2s; }
  .lx-dots span:nth-child(3) { animation-delay: 0.4s; }
  @keyframes lx-blink {
    0%, 80%, 100% { opacity: 0; }
    40% { opacity: 1; }
  }

  /* ── Seguridad ── */
  .lx-security {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    margin-top: 20px;
    font-family: 'DM Sans', sans-serif;
    font-size: 10.5px;
    color: rgba(255,255,255,0.16);
    letter-spacing: 0.04em;
    opacity: 0;
    animation: lx-fade 0.6s ease 0.9s forwards;
  }

  /* ── Footer ── */
  .lx-footer {
    margin-top: 8px;
    font-size: 10.5px;
    color: rgba(255,255,255,0.14);
    text-align: center;
    letter-spacing: 0.06em;
    font-family: 'DM Sans', sans-serif;
    opacity: 0;
    animation: lx-fade 0.6s ease 1.0s forwards;
  }

  @keyframes lx-up {
    from { opacity: 0; transform: translateY(10px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes lx-fade {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
`

export default function LoginPage() {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw]     = useState(false)
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)
  const login    = useAuthStore(s => s.login)
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err.message || 'Credenciales inválidas')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <style>{STYLES}</style>
      <div className="lx-root">

        <div className="lx-bg">
          <div className="lx-fluid-base" />
          <div className="lx-fluid-accent" />
          <div className="lx-photo-bg" />
        </div>

        <div className="lx-card">

          <div className="lx-logo">
            <img src="/Logo LUVA final sin margenes.png" alt="LUVA" />
          </div>

          <div className="lx-title">Facturador LUVA</div>
          <div className="lx-subtitle">Acceso al sistema · ARCA / AFIP</div>

          <div className="lx-sep" />

          <form onSubmit={handleSubmit}>
            <div className="lx-fields">

              <div className="lx-field lx-field-1">
                <label className="lx-label">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
                  </svg>
                  Email
                </label>
                <div className="lx-input-wrap">
                  <input
                    type="email" required autoFocus
                    value={email} onChange={e => setEmail(e.target.value)}
                    className="lx-input"
                    placeholder="nombre@empresa.com"
                  />
                </div>
              </div>

              <div className="lx-field lx-field-2">
                <label className="lx-label">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  Contraseña
                </label>
                <div className="lx-input-wrap">
                  <input
                    type={showPw ? 'text' : 'password'} required
                    value={password} onChange={e => setPassword(e.target.value)}
                    className="lx-input lx-input-pw"
                    placeholder="••••••••"
                  />
                  <button type="button" className="lx-eye"
                    onClick={() => setShowPw(v => !v)} tabIndex={-1}
                    aria-label={showPw ? 'Ocultar' : 'Mostrar'}>
                    {showPw ? (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
                        <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </svg>
                    ) : (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="lx-error">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  {error}
                </div>
              )}
            </div>

            <div className="lx-btn-wrap">
              <button type="submit" disabled={loading} className="lx-btn">
                {loading
                  ? <span>Iniciando<span className="lx-dots"><span>.</span><span>.</span><span>.</span></span></span>
                  : 'Iniciar sesión'}
              </button>
            </div>
          </form>

          <div className="lx-security">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            Conexión cifrada · Supabase Auth
          </div>

          <div className="lx-footer">© 2026 LUVA · Acceso restringido</div>
        </div>

      </div>
    </>
  )
}
