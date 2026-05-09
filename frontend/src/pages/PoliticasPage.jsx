import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Settings, Shield, KeyRound, Clock, Lock, AlertTriangle, Check } from 'lucide-react'
import api from '../lib/api'

const inp = {
  background: 'var(--surface-input)', border: '1px solid var(--border-2)',
  color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif",
  borderRadius: '8px', padding: '8px 12px', fontSize: '13px',
  outline: 'none', width: '100%', boxSizing: 'border-box',
}
const onF = e => { e.target.style.borderColor = '#a855f7'; e.target.style.boxShadow = '0 0 0 3px rgba(168,85,247,0.12)' }
const onB = e => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none' }

function Toggle({ checked, onChange, label, description }) {
  return (
    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer', padding: '12px 0' }}>
      <div
        onClick={onChange}
        style={{
          width: '36px', height: '20px', borderRadius: '10px', flexShrink: 0, marginTop: '2px',
          background: checked ? '#a855f7' : 'var(--border-2)',
          border: `2px solid ${checked ? '#a855f7' : 'var(--border-2)'}`,
          position: 'relative', cursor: 'pointer',
          transition: 'background 0.2s, border-color 0.2s',
          boxShadow: checked ? '0 0 8px rgba(168,85,247,0.4)' : 'none',
        }}
      >
        <div style={{
          position: 'absolute', top: '1px',
          left: checked ? '17px' : '1px',
          width: '14px', height: '14px', borderRadius: '50%',
          background: '#fff',
          transition: 'left 0.2s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
        }} />
      </div>
      <div>
        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', fontWeight: 600, color: 'var(--text-2)', margin: 0 }}>{label}</p>
        {description && (
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-5)', margin: '2px 0 0' }}>{description}</p>
        )}
      </div>
    </label>
  )
}

function Section({ icon: Icon, title, children }) {
  return (
    <div style={{
      background: 'var(--surface-card)', border: '1px solid var(--border)',
      borderRadius: '12px', overflow: 'hidden', marginBottom: '16px',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '16px 20px', borderBottom: '1px solid rgba(168,85,247,0.10)',
        background: 'rgba(168,85,247,0.03)',
      }}>
        <Icon size={15} style={{ color: '#a855f7', flexShrink: 0 }} />
        <span style={{
          fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700,
          fontSize: '13px', color: 'var(--text)',
        }}>{title}</span>
      </div>
      <div style={{ padding: '4px 20px 16px' }}>
        {children}
      </div>
    </div>
  )
}

function Field({ label, hint, children }) {
  return (
    <div style={{ padding: '10px 0' }}>
      <label style={{
        display: 'block', fontFamily: "'DM Sans', sans-serif",
        fontSize: '12px', fontWeight: 600, color: 'var(--text-4)',
        marginBottom: '6px', letterSpacing: '0.01em',
      }}>{label}</label>
      {children}
      {hint && (
        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--text-5)', marginTop: '4px' }}>{hint}</p>
      )}
    </div>
  )
}

export default function PoliticasPage() {
  const qc = useQueryClient()
  const [saved, setSaved] = useState(false)

  const { data: politicas, isLoading } = useQuery({
    queryKey: ['politicas'],
    queryFn:  () => api.get('/api/politicas'),
  })

  const [form, setForm] = useState(null)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  // Inicializar form cuando llegan los datos
  if (politicas && form === null) {
    setForm({
      password_min_length:      politicas.password_min_length ?? 8,
      password_require_special: politicas.password_require_special ?? false,
      password_require_alphanum: politicas.password_require_alphanum ?? true,
      password_expires_days:    politicas.password_expires_days ?? '',
      max_failed_attempts:      politicas.max_failed_attempts ?? 5,
      lockout_minutes:          politicas.lockout_minutes ?? '',
    })
  }

  const guardar = useMutation({
    mutationFn: () => api.put('/api/politicas', form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['politicas'] })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    },
    onError: (e) => alert('Error: ' + e.message),
  })

  if (isLoading || !form) return (
    <div className="p-8" style={{ color: 'var(--text-4)', fontFamily: "'DM Sans', sans-serif" }}>Cargando...</div>
  )

  return (
    <div className="p-8 app-fade-in" style={{ maxWidth: '680px' }}>
      <div className="app-page-header" style={{ marginBottom: '28px' }}>
        <h2 className="app-page-title">
          <Settings size={18} style={{ color: '#a855f7' }} />
          Políticas de Seguridad
        </h2>
        <button
          onClick={() => guardar.mutate()}
          disabled={guardar.isPending}
          style={{
            display: 'flex', alignItems: 'center', gap: '7px',
            background: saved ? 'rgba(52,211,153,0.15)' : 'rgba(168,85,247,0.15)',
            border: `1px solid ${saved ? 'rgba(52,211,153,0.35)' : 'rgba(168,85,247,0.35)'}`,
            color: saved ? '#34d399' : '#c084fc',
            borderRadius: '8px', padding: '8px 16px',
            fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '13px',
            cursor: guardar.isPending ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s',
            opacity: guardar.isPending ? 0.6 : 1,
          }}
        >
          {saved ? <><Check size={13} /> Guardado</> : <><Shield size={13} /> Guardar cambios</>}
        </button>
      </div>

      <Section icon={KeyRound} title="Contraseñas">
        <Field label="Longitud mínima" hint="Entre 6 y 128 caracteres.">
          <input
            type="number" min={6} max={128}
            value={form.password_min_length}
            onChange={e => set('password_min_length', Number(e.target.value))}
            style={{ ...inp, width: '120px' }} onFocus={onF} onBlur={onB}
          />
        </Field>
        <div style={{ borderTop: '1px solid var(--border)', marginTop: '4px' }}>
          <Toggle
            checked={form.password_require_alphanum}
            onChange={() => set('password_require_alphanum', !form.password_require_alphanum)}
            label="Requerir combinación alfanumérica"
            description="La contraseña debe contener letras y números."
          />
          <div style={{ borderTop: '1px solid var(--border)' }}>
            <Toggle
              checked={form.password_require_special}
              onChange={() => set('password_require_special', !form.password_require_special)}
              label="Requerir caracteres especiales"
              description="La contraseña debe incluir al menos un símbolo (!@#$%...)."
            />
          </div>
        </div>
      </Section>

      <Section icon={Clock} title="Expiración de contraseña">
        <Field
          label="Días hasta expiración"
          hint="Dejá en blanco para que las contraseñas nunca expiren."
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              type="number" min={1}
              value={form.password_expires_days}
              onChange={e => set('password_expires_days', e.target.value)}
              placeholder="Nunca"
              style={{ ...inp, width: '140px' }} onFocus={onF} onBlur={onB}
            />
            {!form.password_expires_days && (
              <span style={{
                fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600,
                fontSize: '11px', color: '#34d399',
                background: 'rgba(52,211,153,0.10)', border: '1px solid rgba(52,211,153,0.25)',
                borderRadius: '6px', padding: '3px 8px',
              }}>Nunca expira</span>
            )}
          </div>
        </Field>
      </Section>

      <Section icon={Lock} title="Bloqueo por intentos fallidos">
        <Field label="Intentos fallidos antes de bloquear" hint="Entre 1 y 20 intentos.">
          <input
            type="number" min={1} max={20}
            value={form.max_failed_attempts}
            onChange={e => set('max_failed_attempts', Number(e.target.value))}
            style={{ ...inp, width: '120px' }} onFocus={onF} onBlur={onB}
          />
        </Field>
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '4px' }}>
          <Field
            label="Minutos de bloqueo"
            hint="Dejá en blanco para bloqueo permanente (requiere desbloqueo manual por un admin)."
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <input
                type="number" min={1}
                value={form.lockout_minutes}
                onChange={e => set('lockout_minutes', e.target.value)}
                placeholder="Permanente"
                style={{ ...inp, width: '140px' }} onFocus={onF} onBlur={onB}
              />
              {!form.lockout_minutes && (
                <span style={{
                  fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600,
                  fontSize: '11px', color: '#f87171',
                  background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.25)',
                  borderRadius: '6px', padding: '3px 8px',
                }}>Bloqueo permanente</span>
              )}
            </div>
          </Field>
        </div>
      </Section>

      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: '10px',
        padding: '14px 16px', borderRadius: '10px',
        background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.18)',
        marginTop: '4px',
      }}>
        <AlertTriangle size={14} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '1px' }} />
        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-4)', margin: 0, lineHeight: '1.5' }}>
          Los cambios de longitud y complejidad se aplican <strong>al crear o modificar contraseñas</strong>, no retroactivamente a las existentes. El bloqueo por intentos entra en vigencia de inmediato.
        </p>
      </div>
    </div>
  )
}
