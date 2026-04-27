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
    background: #04091a;
    font-family: 'DM Sans', sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  /* ── Fluid art background ── */
  .lx-bg {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }

  .lx-fluid-base {
    position: absolute;
    inset: -30%;
    background:
      radial-gradient(ellipse 70% 60% at 15% 25%, rgba(0,60,220,0.9)  0%, transparent 55%),
      radial-gradient(ellipse 55% 75% at 85% 75%, rgba(0,150,200,0.8)  0%, transparent 50%),
      radial-gradient(ellipse 80% 45% at 50% 5%,  rgba(0,25,140,0.75)  0%, transparent 55%),
      radial-gradient(ellipse 45% 65% at 75% 25%, rgba(0,200,240,0.65) 0%, transparent 45%),
      radial-gradient(ellipse 60% 55% at 10% 85%, rgba(0,40,180,0.75)  0%, transparent 50%),
      radial-gradient(ellipse 50% 50% at 50% 55%, rgba(0,80,160,0.5)   0%, transparent 60%);
    filter: blur(35px) saturate(1.8);
    animation: lx-fluid 25s ease-in-out infinite alternate;
  }

  .lx-fluid-accent {
    position: absolute;
    inset: -20%;
    background:
      radial-gradient(ellipse 30% 30% at 30% 60%, rgba(0,220,255,0.55) 0%, transparent 50%),
      radial-gradient(ellipse 25% 35% at 70% 40%, rgba(100,180,255,0.45) 0%, transparent 45%),
      radial-gradient(ellipse 20% 25% at 20% 30%, rgba(0,160,240,0.55) 0%, transparent 45%);
    filter: blur(20px);
    animation: lx-fluid-2 18s ease-in-out infinite alternate;
  }

  .lx-photo-bg {
    position: absolute;
    inset: 0;
    background: url('/bg.jpg.jpg') center / cover no-repeat;
    opacity: 0.2;
    mix-blend-mode: overlay;
  }

  @keyframes lx-fluid {
    0%   { transform: rotate(0deg)   scale(1);    }
    33%  { transform: rotate(6deg)   scale(1.06); }
    66%  { transform: rotate(-4deg)  scale(1.03); }
    100% { transform: rotate(8deg)   scale(1.08); }
  }
  @keyframes lx-fluid-2 {
    0%   { transform: rotate(0deg)   scale(1)    translate(0px,  0px);   }
    50%  { transform: rotate(-12deg) scale(1.1)  translate(30px, 20px);  }
    100% { transform: rotate(10deg)  scale(0.95) translate(-20px,-10px); }
  }

  /* ── Card ── */
  .lx-card {
    position: relative;
    width: 100%;
    max-width: 460px;
    background: rgba(6, 14, 30, 0.84);
    border: 1px solid rgba(255,255,255,0.09);
    border-radius: 20px;
    padding: 0 40px 36px;
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    box-shadow:
      0 0 0 1px rgba(0,120,255,0.12),
      0 40px 100px rgba(0,0,0,0.7),
      inset 0 1px 0 rgba(255,255,255,0.07);
    animation: lx-card-in 0.7s cubic-bezier(0.22,1,0.36,1) forwards;
    opacity: 0;
    transform: translateY(20px);
  }

  @keyframes lx-card-in {
    to { opacity: 1; transform: translateY(0); }
  }

  /* ── Logo ── */
  .lx-logo {
    display: flex;
    justify-content: center;
    margin: 0 -40px 20px;
    padding: 28px 40px 12px;
    border-radius: 20px 20px 0 0;
    opacity: 0;
    animation: lx-up 0.6s ease 0.2s forwards;
  }

  .lx-logo img {
    width: 72%;
    height: auto;
    object-fit: contain;
    display: block;
  }

  /* ── Títulos ── */
  .lx-title {
    font-family: 'Cormorant', serif;
    font-style: italic;
    font-size: 26px;
    font-weight: 400;
    color: #ffffff;
    text-align: center;
    letter-spacing: 0.01em;
    opacity: 0;
    animation: lx-up 0.6s ease 0.35s forwards;
  }

  .lx-subtitle {
    font-family: 'DM Sans', sans-serif;
    font-size: 10.5px;
    font-weight: 400;
    color: rgba(255,255,255,0.32);
    text-align: center;
    margin-top: 5px;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    opacity: 0;
    animation: lx-up 0.6s ease 0.42s forwards;
  }

  /* ── Separador ── */
  .lx-sep {
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
    margin: 22px 0;
    opacity: 0;
    animation: lx-fade 0.6s ease 0.48s forwards;
  }

  /* ── Campos ── */
  .lx-fields { display: flex; flex-direction: column; gap: 18px; }

  .lx-field { opacity: 0; }
  .lx-field-1 { animation: lx-up 0.6s ease 0.52s forwards; }
  .lx-field-2 { animation: lx-up 0.6s ease 0.60s forwards; }

  .lx-label {
    display: block;
    font-family: 'Instrument Sans', sans-serif;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: rgba(255,255,255,0.4);
    margin-bottom: 8px;
  }

  .lx-input-wrap { position: relative; }

  .lx-input {
    width: 100%;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 10px;
    padding: 13px 16px;
    font-family: 'DM Sans', sans-serif;
    font-size: 14px;
    color: #ffffff;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
    -webkit-appearance: none;
  }

  .lx-input::placeholder { color: rgba(255,255,255,0.18); }

  .lx-input:focus {
    border-color: rgba(50,120,255,0.7);
    background: rgba(255,255,255,0.08);
    box-shadow: 0 0 0 3px rgba(50,120,255,0.15);
  }

  .lx-input-pw { padding-right: 44px; }

  .lx-eye {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    padding: 5px;
    cursor: pointer;
    color: rgba(255,255,255,0.3);
    display: flex;
    align-items: center;
    transition: color 0.15s;
  }
  .lx-eye:hover { color: rgba(255,255,255,0.7); }

  /* ── Error ── */
  .lx-error {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: #fca5a5;
    background: rgba(239,68,68,0.08);
    border: 1px solid rgba(239,68,68,0.2);
    border-radius: 8px;
    padding: 10px 13px;
    animation: lx-up 0.3s ease forwards;
    font-family: 'DM Sans', sans-serif;
  }

  /* ── Botón ── */
  .lx-btn-wrap {
    margin-top: 6px;
    opacity: 0;
    animation: lx-up 0.6s ease 0.7s forwards;
  }

  .lx-btn {
    width: 100%;
    padding: 14px;
    background: linear-gradient(135deg, #2879ff 0%, #0040cc 100%);
    border: none;
    border-radius: 10px;
    font-family: 'Instrument Sans', sans-serif;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: #ffffff;
    cursor: pointer;
    position: relative;
    overflow: hidden;
    transition: opacity 0.2s, transform 0.1s, box-shadow 0.2s;
    box-shadow: 0 4px 24px rgba(40,121,255,0.45);
  }

  .lx-btn::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 60%);
    pointer-events: none;
  }

  .lx-btn:hover:not(:disabled) {
    box-shadow: 0 6px 32px rgba(40,121,255,0.6);
    opacity: 0.92;
  }

  .lx-btn:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: 0 2px 12px rgba(40,121,255,0.3);
  }

  .lx-btn:disabled { opacity: 0.5; cursor: not-allowed; box-shadow: none; }

  .lx-dots span { animation: lx-blink 1.2s infinite; opacity: 0; }
  .lx-dots span:nth-child(2) { animation-delay: 0.2s; }
  .lx-dots span:nth-child(3) { animation-delay: 0.4s; }
  @keyframes lx-blink {
    0%, 80%, 100% { opacity: 0; }
    40% { opacity: 1; }
  }

  /* ── Footer ── */
  .lx-footer {
    margin-top: 24px;
    font-size: 11px;
    color: rgba(255,255,255,0.2);
    text-align: center;
    letter-spacing: 0.05em;
    font-family: 'DM Sans', sans-serif;
    opacity: 0;
    animation: lx-fade 0.6s ease 0.85s forwards;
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

        {/* Fluid art background */}
        <div className="lx-bg">
          <div className="lx-fluid-base" />
          <div className="lx-fluid-accent" />
          <div className="lx-photo-bg" />
        </div>

        {/* Card */}
        <div className="lx-card">

          {/* Logo */}
          <div className="lx-logo">
            <img src="/Logo LUVA final sin margenes.png" alt="LUVA" />
          </div>

          <div className="lx-title">Bienvenido al facturador de Luva</div>
          <div className="lx-subtitle">Acceso al sistema</div>

          <div className="lx-sep" />

          {/* Formulario */}
          <form onSubmit={handleSubmit}>
            <div className="lx-fields">

              <div className="lx-field lx-field-1">
                <label className="lx-label">Email</label>
                <div className="lx-input-wrap">
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="lx-input"
                    placeholder="nombre@empresa.com"
                  />
                </div>
              </div>

              <div className="lx-field lx-field-2">
                <label className="lx-label">Contraseña</label>
                <div className="lx-input-wrap">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="lx-input lx-input-pw"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    className="lx-eye"
                    onClick={() => setShowPw(v => !v)}
                    tabIndex={-1}
                    aria-label={showPw ? 'Ocultar' : 'Mostrar'}
                  >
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
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  {error}
                </div>
              )}
            </div>

            <div className="lx-btn-wrap">
              <button type="submit" disabled={loading} className="lx-btn">
                {loading ? (
                  <span>Iniciando<span className="lx-dots"><span>.</span><span>.</span><span>.</span></span></span>
                ) : 'Iniciar sesión'}
              </button>
            </div>
          </form>

          <div className="lx-footer">© 2026 LUVA · Acceso restringido</div>
        </div>

      </div>
    </>
  )
}
