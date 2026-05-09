import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useAuthStore from '../store/auth'
import useThemeStore from '../store/theme'

const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Instrument+Sans:ital,wght@0,400;0,500;0,600;0,700&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500&family=JetBrains+Mono:wght@400&family=Cormorant:ital,wght@1,400&display=swap');

  /* ── Variables: modo oscuro (default) ── */
  .lx-root {
    --lx-bg:           #030810;
    --lx-card-bg:      rgba(5, 11, 26, 0.86);
    --lx-card-border:  rgba(255,255,255,0.07);
    --lx-card-shadow:  0 48px 110px rgba(0,0,0,0.75);
    --lx-card-inset:   inset 0 1px 0 rgba(255,255,255,0.06);
    --lx-accent:       rgba(40,121,255,0.10);
    --lx-title:        rgba(255,255,255,0.92);
    --lx-subtitle:     rgba(255,255,255,0.58);
    --lx-label:        rgba(255,255,255,0.62);
    --lx-sep:          rgba(40,121,255,0.20);
    --lx-input-bg:     rgba(255,255,255,0.042);
    --lx-input-border: rgba(255,255,255,0.09);
    --lx-input-text:   #ffffff;
    --lx-input-ph:     rgba(255,255,255,0.18);
    --lx-input-focus-border: rgba(60,130,255,0.65);
    --lx-input-focus-bg:     rgba(255,255,255,0.07);
    --lx-input-focus-ring:   rgba(40,121,255,0.14);
    --lx-eye:          rgba(255,255,255,0.30);
    --lx-eye-hover:    rgba(255,255,255,0.70);
    --lx-security:     rgba(255,255,255,0.46);
    --lx-footer:       rgba(255,255,255,0.38);
    --lx-toggle-bg:    rgba(255,255,255,0.07);
    --lx-toggle-border:rgba(255,255,255,0.11);
    --lx-toggle-icon:  rgba(255,255,255,0.55);

    /* gradientes del fondo */
    --lx-fluid1: rgba(0,55,210,0.92);
    --lx-fluid2: rgba(0,140,200,0.80);
    --lx-fluid3: rgba(0,20,130,0.78);
    --lx-fluid4: rgba(0,190,240,0.65);
    --lx-fluid5: rgba(0,35,175,0.75);
    --lx-fluid6: rgba(0,70,155,0.50);
    --lx-acc1:   rgba(0,210,255,0.50);
    --lx-acc2:   rgba(80,160,255,0.40);
    --lx-acc3:   rgba(0,150,240,0.50);
    --lx-vignette: rgba(2,5,16,0.60);
  }

  /* ── Variables: modo día ── */
  .lx-root.lx-day {
    --lx-bg:           #ddeeff;
    --lx-card-bg:      rgba(255, 255, 255, 0.82);
    --lx-card-border:  rgba(30,80,200,0.12);
    --lx-card-shadow:  0 40px 90px rgba(0,60,180,0.15);
    --lx-card-inset:   inset 0 1px 0 rgba(255,255,255,0.85);
    --lx-accent:       rgba(40,121,255,0.12);
    --lx-title:        rgba(10, 28, 80, 0.92);
    --lx-subtitle:     rgba(20, 50, 130, 0.62);
    --lx-label:        rgba(20, 50, 130, 0.68);
    --lx-sep:          rgba(40,121,255,0.18);
    --lx-input-bg:     rgba(20,60,180,0.04);
    --lx-input-border: rgba(20,60,180,0.14);
    --lx-input-text:   #0c1e60;
    --lx-input-ph:     rgba(20,60,180,0.28);
    --lx-input-focus-border: rgba(30,100,255,0.55);
    --lx-input-focus-bg:     rgba(20,60,180,0.07);
    --lx-input-focus-ring:   rgba(40,121,255,0.12);
    --lx-eye:          rgba(20,60,180,0.35);
    --lx-eye-hover:    rgba(20,60,180,0.75);
    --lx-security:     rgba(20, 50, 130, 0.52);
    --lx-footer:       rgba(20, 50, 130, 0.40);
    --lx-toggle-bg:    rgba(20,60,180,0.07);
    --lx-toggle-border:rgba(20,60,180,0.14);
    --lx-toggle-icon:  rgba(20,60,180,0.60);

    --lx-fluid1: rgba(100,170,255,0.65);
    --lx-fluid2: rgba(60,140,255,0.55);
    --lx-fluid3: rgba(130,190,255,0.60);
    --lx-fluid4: rgba(0,180,255,0.45);
    --lx-fluid5: rgba(80,150,255,0.50);
    --lx-fluid6: rgba(150,210,255,0.40);
    --lx-acc1:   rgba(180,220,255,0.55);
    --lx-acc2:   rgba(100,170,255,0.40);
    --lx-acc3:   rgba(60,160,255,0.45);
    --lx-vignette: rgba(180,210,255,0.30);
  }

  /* ── Root ── */
  .lx-root {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    position: relative;
    overflow: hidden;
    background: var(--lx-bg);
    font-family: 'DM Sans', sans-serif;
    -webkit-font-smoothing: antialiased;
    transition: background 0.5s ease;
  }

  /* ── Fondo fluido ── */
  .lx-bg { position: absolute; inset: 0; overflow: hidden; }

  .lx-fluid-base {
    position: absolute; inset: -30%;
    background:
      radial-gradient(ellipse 70% 60% at 15% 25%, var(--lx-fluid1) 0%, transparent 55%),
      radial-gradient(ellipse 55% 75% at 85% 75%, var(--lx-fluid2) 0%, transparent 50%),
      radial-gradient(ellipse 80% 45% at 50%  5%, var(--lx-fluid3) 0%, transparent 55%),
      radial-gradient(ellipse 45% 65% at 75% 25%, var(--lx-fluid4) 0%, transparent 45%),
      radial-gradient(ellipse 60% 55% at 10% 85%, var(--lx-fluid5) 0%, transparent 50%),
      radial-gradient(ellipse 50% 50% at 50% 55%, var(--lx-fluid6) 0%, transparent 60%);
    filter: blur(38px) saturate(1.9);
    animation: lx-fluid 28s ease-in-out infinite alternate;
    transition: filter 0.5s ease;
  }

  .lx-fluid-accent {
    position: absolute; inset: -20%;
    background:
      radial-gradient(ellipse 30% 30% at 30% 60%, var(--lx-acc1) 0%, transparent 50%),
      radial-gradient(ellipse 25% 35% at 70% 40%, var(--lx-acc2) 0%, transparent 45%),
      radial-gradient(ellipse 20% 25% at 20% 30%, var(--lx-acc3) 0%, transparent 45%);
    filter: blur(22px);
    animation: lx-fluid-2 20s ease-in-out infinite alternate;
  }

  .lx-photo-bg {
    position: absolute; inset: 0;
    background: url('/bg.jpg.jpg') center / cover no-repeat;
    opacity: 0.22;
    mix-blend-mode: overlay;
  }

  .lx-bg::after {
    content: '';
    position: absolute; inset: 0;
    background: radial-gradient(ellipse 80% 80% at 50% 50%, transparent 40%, var(--lx-vignette) 100%);
    pointer-events: none;
    transition: background 0.5s ease;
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
    background: var(--lx-card-bg);
    border: 1px solid var(--lx-card-border);
    border-radius: 22px;
    padding: 34px 38px;
    backdrop-filter: blur(28px);
    -webkit-backdrop-filter: blur(28px);
    box-shadow:
      0 0 0 1px var(--lx-accent),
      var(--lx-card-shadow),
      var(--lx-card-inset);
    animation: lx-card-in 0.75s cubic-bezier(0.22,1,0.36,1) forwards;
    opacity: 0;
    transform: translateY(24px);
    transition:
      background 0.45s ease,
      border-color 0.45s ease,
      box-shadow 0.45s ease;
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

  @keyframes lx-card-in {
    to { opacity: 1; transform: translateY(0); }
  }

  /* ── Toggle de tema ── */
  .lx-theme-toggle {
    position: absolute;
    top: 14px; right: 14px;
    width: 32px; height: 32px;
    background: var(--lx-toggle-bg);
    border: 1px solid var(--lx-toggle-border);
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer;
    color: var(--lx-toggle-icon);
    transition: background 0.25s, border-color 0.25s, color 0.25s, transform 0.2s;
  }
  .lx-theme-toggle:hover {
    transform: scale(1.1) rotate(15deg);
    color: var(--lx-eye-hover);
  }

  /* ── Logo ── */
  .lx-logo {
    display: flex;
    justify-content: center;
    padding: 0 0 18px;
    opacity: 0;
    animation: lx-up 0.6s ease 0.2s forwards;
  }
  .lx-logo img {
    width: 64%;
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
    color: var(--lx-title);
    text-align: center;
    letter-spacing: 0.015em;
    opacity: 0;
    animation: lx-up 0.6s ease 0.35s forwards;
    transition: color 0.45s ease;
  }

  .lx-subtitle {
    font-family: 'Instrument Sans', sans-serif;
    font-size: 9.5px;
    font-weight: 600;
    color: var(--lx-subtitle);
    text-align: center;
    margin-top: 6px;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    opacity: 0;
    animation: lx-up 0.6s ease 0.42s forwards;
    transition: color 0.45s ease;
  }

  /* ── Separador ── */
  .lx-sep {
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--lx-sep) 30%, var(--lx-sep) 70%, transparent);
    margin: 22px 0;
    opacity: 0;
    animation: lx-fade 0.6s ease 0.48s forwards;
    transition: background 0.45s ease;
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
    color: var(--lx-label);
    margin-bottom: 9px;
    transition: color 0.45s ease;
  }

  .lx-input-wrap { position: relative; }

  .lx-input {
    width: 100%;
    background: var(--lx-input-bg);
    border: 1px solid var(--lx-input-border);
    border-radius: 11px;
    padding: 13px 16px;
    font-family: 'DM Sans', sans-serif;
    font-size: 14px;
    color: var(--lx-input-text);
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s, background 0.2s, color 0.45s;
    -webkit-appearance: none;
    box-sizing: border-box;
  }
  .lx-input::placeholder { color: var(--lx-input-ph); }
  .lx-input:focus {
    border-color: var(--lx-input-focus-border);
    background: var(--lx-input-focus-bg);
    box-shadow: 0 0 0 3px var(--lx-input-focus-ring);
  }
  .lx-input-pw { padding-right: 46px; }

  .lx-eye {
    position: absolute; right: 13px; top: 50%; transform: translateY(-50%);
    background: none; border: none; padding: 5px; cursor: pointer;
    color: var(--lx-eye); display: flex; align-items: center;
    transition: color 0.15s;
  }
  .lx-eye:hover { color: var(--lx-eye-hover); }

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
    color: var(--lx-security);
    letter-spacing: 0.04em;
    opacity: 0;
    animation: lx-fade 0.6s ease 0.9s forwards;
    transition: color 0.45s ease;
  }

  /* ── Footer ── */
  .lx-footer {
    margin-top: 8px;
    font-size: 10.5px;
    color: var(--lx-footer);
    text-align: center;
    letter-spacing: 0.06em;
    font-family: 'DM Sans', sans-serif;
    opacity: 0;
    animation: lx-fade 0.6s ease 1.0s forwards;
    transition: color 0.45s ease;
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

/* Ícono Sol */
function IconSun() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5"/>
      <line x1="12" y1="1" x2="12" y2="3"/>
      <line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/>
      <line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>
  )
}

/* Ícono Luna */
function IconMoon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  )
}

export default function LoginPage() {
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [showPw, setShowPw]       = useState(false)
  const [error, setError]         = useState('')
  const [loading, setLoading]     = useState(false)
  // 2FA
  const [step, setStep]           = useState('login') // 'login' | '2fa'
  const [partialToken, setPartialToken] = useState('')
  const [code, setCode]           = useState('')
  const [trustDevice, setTrustDevice] = useState(false)

  const { dayMode, toggle }  = useThemeStore()
  const login     = useAuthStore(s => s.login)
  const verify2fa = useAuthStore(s => s.verify2fa)
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = await login(email, password)
      if (result.requires_2fa) {
        setPartialToken(result.partial_token)
        setStep('2fa')
      } else {
        navigate('/')
      }
    } catch (err) {
      setError(err.message || 'Credenciales inválidas')
    } finally {
      setLoading(false)
    }
  }

  const handle2fa = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await verify2fa(partialToken, code, trustDevice)
      navigate('/')
    } catch (err) {
      setError(err.message || 'Código incorrecto')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <style>{STYLES}</style>
      <div className={`lx-root${dayMode ? ' lx-day' : ''}`}>

        <div className="lx-bg">
          <div className="lx-fluid-base" />
          <div className="lx-fluid-accent" />
          <div className="lx-photo-bg" />
        </div>

        <div className="lx-card">

          {/* Toggle modo día/noche */}
          <button
            type="button"
            className="lx-theme-toggle"
            onClick={toggle}
            aria-label={dayMode ? 'Modo noche' : 'Modo día'}
            title={dayMode ? 'Cambiar a modo noche' : 'Cambiar a modo día'}
          >
            {dayMode ? <IconMoon /> : <IconSun />}
          </button>

          <div className="lx-logo">
            <img src="/Logo LUVA final sin margenes.png" alt="LUVA" />
          </div>

          <div className="lx-title">Facturador LUVA</div>
          <div className="lx-subtitle">
            {step === 'login' ? 'Acceso al sistema · ARCA / AFIP' : 'Verificación en dos pasos'}
          </div>

          <div className="lx-sep" />

          {step === 'login' ? (
            <form onSubmit={handleSubmit}>
              <div className="lx-fields">
                <div className="lx-field lx-field-1">
                  <label className="lx-label">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
                    </svg>
                    Email
                  </label>
                  <input type="email" required autoFocus value={email} onChange={e => setEmail(e.target.value)} className="lx-input" placeholder="nombre@empresa.com" />
                </div>

                <div className="lx-field lx-field-2">
                  <label className="lx-label">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    Contraseña
                  </label>
                  <div className="lx-input-wrap">
                    <input type={showPw ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)} className="lx-input lx-input-pw" placeholder="••••••••" />
                    <button type="button" className="lx-eye" onClick={() => setShowPw(v => !v)} tabIndex={-1}>
                      {showPw
                        ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                        : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      }
                    </button>
                  </div>
                </div>

                {error && <div className="lx-error"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{error}</div>}
              </div>

              <div className="lx-btn-wrap">
                <button type="submit" disabled={loading} className="lx-btn">
                  {loading ? <span>Verificando<span className="lx-dots"><span>.</span><span>.</span><span>.</span></span></span> : 'Iniciar sesión'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handle2fa}>
              <div className="lx-fields">
                <div className="lx-field lx-field-1">
                  <p style={{ margin: '0 0 20px', fontSize: '13px', lineHeight: 1.6, color: 'var(--lx-subtitle, rgba(255,255,255,0.58))' }}>
                    Enviamos un código de 6 dígitos a <strong style={{ color: 'var(--lx-title, rgba(255,255,255,0.92))' }}>{email}</strong>. Ingresalo para continuar.
                  </p>
                  <label className="lx-label">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    Código de verificación
                  </label>
                  <input
                    type="text" inputMode="numeric" pattern="\d{6}" maxLength={6}
                    required autoFocus autoComplete="one-time-code"
                    value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                    className="lx-input" placeholder="000000"
                    style={{ fontSize: '24px', letterSpacing: '0.3em', textAlign: 'center', fontFamily: 'monospace' }}
                  />
                </div>

                <div className="lx-field lx-field-2">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none' }}>
                    <div
                      onClick={() => setTrustDevice(v => !v)}
                      style={{
                        width: '18px', height: '18px', borderRadius: '5px', flexShrink: 0,
                        border: `2px solid ${trustDevice ? '#2879ff' : 'rgba(255,255,255,0.20)'}`,
                        background: trustDevice ? '#2879ff' : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.15s', cursor: 'pointer',
                      }}
                    >
                      {trustDevice && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
                    </div>
                    <span style={{ fontSize: '13px', color: 'var(--lx-label, rgba(255,255,255,0.62))' }}>
                      Confiar en este dispositivo por 30 días
                    </span>
                  </label>
                </div>

                {error && <div className="lx-error"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{error}</div>}
              </div>

              <div className="lx-btn-wrap">
                <button type="submit" disabled={loading || code.length !== 6} className="lx-btn">
                  {loading ? <span>Verificando<span className="lx-dots"><span>.</span><span>.</span><span>.</span></span></span> : 'Confirmar acceso'}
                </button>
              </div>
              <p style={{ marginTop: '14px', textAlign: 'center', fontSize: '12px', color: 'var(--lx-subtitle, rgba(255,255,255,0.4))' }}>
                <span style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => { setStep('login'); setCode(''); setError('') }}>
                  ← Volver al login
                </span>
              </p>
            </form>
          )}

          <div className="lx-security">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            Conexión cifrada · 2FA activado
          </div>

          <div className="lx-footer">© 2026 LUVA · Acceso restringido</div>
        </div>

      </div>
    </>
  )
}
