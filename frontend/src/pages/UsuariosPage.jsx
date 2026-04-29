import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserCog, UserPlus, ShieldCheck, User, Pencil, Trash2, X, Check } from 'lucide-react'
import api from '../lib/api'
import useAuthStore from '../store/auth'

const inpStyle = { background: 'var(--surface-input)', border: '1px solid var(--border-2)', color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif" }
const inpCls   = 'w-full rounded-lg px-3 py-2 text-sm outline-none'
const focus    = e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-dim)' }
const blur     = e => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none' }

export default function UsuariosPage() {
  const qc      = useQueryClient()
  const myEmail = useAuthStore(s => s.user?.email)
  const myId    = useAuthStore(s => s.user?.id)

  const [showInvite, setShowInvite]     = useState(false)
  const [inviteEmail, setInviteEmail]   = useState('')
  const [inviteRole, setInviteRole]     = useState('user')
  const [invitePass, setInvitePass]     = useState('')
  const [inviteStatus, setInviteStatus] = useState('')
  const [editing, setEditing]           = useState(null)
  const [editEmail, setEditEmail]       = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)

  const { data: usuarios = [], isLoading } = useQuery({
    queryKey: ['usuarios'],
    queryFn:  () => api.get('/api/usuarios'),
  })

  const changeRole = useMutation({
    mutationFn: ({ id, role }) => api.put(`/api/usuarios/${id}/rol`, { role }),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['usuarios'] }),
  })
  const saveEmail = useMutation({
    mutationFn: ({ id, email }) => api.put(`/api/usuarios/${id}/email`, { email }),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['usuarios'] }); setEditing(null) },
    onError:    (e) => alert('Error: ' + e.message),
  })
  const deleteUser = useMutation({
    mutationFn: (id) => api.delete(`/api/usuarios/${id}`),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['usuarios'] }); setConfirmDelete(null) },
    onError:    (e) => alert('Error: ' + e.message),
  })

  const handleInvite = async () => {
    if (!inviteEmail || !invitePass) return
    setInviteStatus('Creando usuario...')
    try {
      await api.post('/api/usuarios/invitar', { email: inviteEmail, role: inviteRole, password: invitePass })
      setInviteStatus(`✓ Usuario creado: ${inviteEmail}`)
      setInviteEmail(''); setInvitePass('')
      qc.invalidateQueries({ queryKey: ['usuarios'] })
      setTimeout(() => { setShowInvite(false); setInviteStatus('') }, 2000)
    } catch (e) {
      setInviteStatus(`Error: ${e.message}`)
    }
  }

  const startEdit = (u) => { setEditing(u.id); setEditEmail(u.email) }

  if (isLoading) return <div className="p-8" style={{ color: 'var(--text-4)', fontFamily: "'DM Sans', sans-serif" }}>Cargando...</div>

  return (
    <div className="p-8 app-fade-in">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <UserCog size={18} style={{ color: '#2879ff' }} /> Usuarios
        </h2>
        <button onClick={() => setShowInvite(s => !s)} className="app-btn">
          <UserPlus size={14} /> Crear usuario
        </button>
      </div>

      {showInvite && (
        <div className="rounded-xl p-5 mb-5" style={{ background: 'var(--surface-card)', border: '1px solid var(--border)' }}>
          <h3 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '14px', color: 'var(--text)', marginBottom: '16px' }}>
            Crear nuevo usuario
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="app-label">Email</label>
              <input
                type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
                placeholder="nuevo@ejemplo.com" className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur}
              />
            </div>
            <div>
              <label className="app-label">Rol</label>
              <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur}>
                <option value="user">Usuario</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="app-label">Contraseña inicial <span style={{ color: 'var(--text-5)', fontWeight: 400 }}>(mín. 8 caracteres)</span></label>
              <input
                type="password" value={invitePass} onChange={e => setInvitePass(e.target.value)}
                placeholder="Contraseña para el nuevo usuario" className={inpCls} style={inpStyle} onFocus={focus} onBlur={blur}
              />
            </div>
          </div>
          {inviteStatus && (
            <p className="mt-2 text-sm" style={{ color: inviteStatus.startsWith('Error') ? '#f87171' : '#34d399', fontFamily: "'DM Sans', sans-serif" }}>
              {inviteStatus}
            </p>
          )}
          <div className="flex gap-2 mt-4 justify-end">
            <button onClick={() => { setShowInvite(false); setInviteStatus('') }} className="app-btn-ghost">
              Cancelar
            </button>
            <button onClick={handleInvite} disabled={!inviteEmail || !invitePass} className="app-btn" style={{ opacity: (!inviteEmail || !invitePass) ? 0.5 : 1 }}>
              Crear usuario
            </button>
          </div>
        </div>
      )}

      <div className="app-table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              {['Email','Rol','Último acceso','Acciones'].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u, i) => {
              const isMe = u.id === myId || u.email === myEmail
              return (
                <tr key={u.id}
                  style={{ background: i % 2 === 0 ? 'var(--row-odd)' : 'var(--row-even)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(212,168,83,0.03)'}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'var(--row-odd)' : 'var(--row-even)'}
                >
                  {/* Email — inline edit */}
                  <td>
                    {editing === u.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="email"
                          value={editEmail}
                          onChange={e => setEditEmail(e.target.value)}
                          className="rounded-lg px-2 py-1 text-sm outline-none flex-1"
                          style={{ ...inpStyle, fontSize: '13px' }}
                          onFocus={focus} onBlur={blur}
                          autoFocus
                          onKeyDown={e => {
                            if (e.key === 'Enter') saveEmail.mutate({ id: u.id, email: editEmail })
                            if (e.key === 'Escape') setEditing(null)
                          }}
                        />
                        <button
                          onClick={() => saveEmail.mutate({ id: u.id, email: editEmail })}
                          disabled={saveEmail.isPending || !editEmail}
                          style={{ color: 'var(--green)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
                        >
                          <Check size={14} />
                        </button>
                        <button onClick={() => setEditing(null)} style={{ color: 'var(--text-4)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}>
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontFamily: "'DM Sans', sans-serif", color: 'var(--text-2)', fontSize: '13px' }}>
                        {u.email}
                        {isMe && <span style={{ marginLeft: '8px', fontSize: '11px', color: 'var(--text-5)' }}>(vos)</span>}
                      </span>
                    )}
                  </td>

                  <td><RoleBadge role={u.role} /></td>

                  <td style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-4)' }}>
                    {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString('es-AR') : '—'}
                  </td>

                  <td>
                    <div className="flex items-center gap-2">
                      {!isMe && (
                        <button
                          onClick={() => changeRole.mutate({ id: u.id, role: u.role === 'admin' ? 'user' : 'admin' })}
                          disabled={changeRole.isPending}
                          title={u.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}
                          className="app-btn-ghost"
                          style={{ fontSize: '11px', padding: '5px 10px' }}
                        >
                          {u.role === 'admin' ? <User size={11} /> : <ShieldCheck size={11} />}
                          {u.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}
                        </button>
                      )}
                      {editing !== u.id && (
                        <button
                          onClick={() => startEdit(u)}
                          title="Editar email"
                          style={{
                            border: '1px solid var(--border)', color: 'var(--text-4)',
                            background: 'transparent', padding: '5px 8px',
                            borderRadius: '6px', cursor: 'pointer',
                            transition: 'border-color 0.15s, color 0.15s',
                          }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)' }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-4)' }}
                        >
                          <Pencil size={12} />
                        </button>
                      )}
                      {!isMe && (
                        confirmDelete === u.id ? (
                          <div className="flex items-center gap-1">
                            <span style={{ fontSize: '11px', color: '#f87171', fontFamily: "'DM Sans', sans-serif" }}>¿Confirmar?</span>
                            <button
                              onClick={() => deleteUser.mutate(u.id)}
                              disabled={deleteUser.isPending}
                              style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '5px', background: 'rgba(239,68,68,0.12)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer', fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700 }}
                            >Sí</button>
                            <button
                              onClick={() => setConfirmDelete(null)}
                              style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '5px', color: 'var(--text-4)', border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif" }}
                            >No</button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDelete(u.id)}
                            title="Eliminar usuario"
                            style={{
                              border: '1px solid rgba(239,68,68,0.2)', color: '#f87171',
                              background: 'transparent', padding: '5px 8px',
                              borderRadius: '6px', cursor: 'pointer',
                              transition: 'background 0.15s',
                            }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.08)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <Trash2 size={12} />
                          </button>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
            {usuarios.length === 0 && (
              <tr>
                <td colSpan={4} style={{ padding: '52px', textAlign: 'center', fontFamily: "'DM Sans', sans-serif", color: 'var(--text-5)', fontSize: '13px' }}>
                  No hay usuarios
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function RoleBadge({ role }) {
  const isAdmin = role === 'admin'
  return (
    <span className="app-badge"
      style={isAdmin
        ? { background: 'rgba(212,168,83,0.09)', color: '#d4a853', border: '1px solid rgba(212,168,83,0.22)' }
        : { background: 'var(--surface-2)', color: 'var(--text-4)', border: '1px solid var(--border)' }
      }
    >
      {isAdmin ? <ShieldCheck size={10} /> : <User size={10} />}
      {isAdmin ? 'Admin' : 'Usuario'}
    </span>
  )
}
