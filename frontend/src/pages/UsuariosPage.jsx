import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserCog, UserPlus, ShieldCheck, User, Pencil, Trash2, X,
         Mail, RotateCcw, Clock, KeyRound, LockOpen, Lock, Crown, Users, Building2 } from 'lucide-react'
import api from '../lib/api'
import useAuthStore from '../store/auth'

const inp  = { background: 'var(--surface-input)', border: '1px solid var(--border-2)', color: 'var(--text-2)', fontFamily: "'DM Sans', sans-serif" }
const cls  = 'w-full rounded-lg px-3 py-2 text-sm outline-none'
const onF  = e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-dim)' }
const onB  = e => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none' }

function Field({ label, children }) {
  return (
    <div>
      <label className="app-label">{label}</label>
      {children}
    </div>
  )
}

export default function UsuariosPage() {
  const qc           = useQueryClient()
  const myId         = useAuthStore(s => s.user?.id)
  const myEmail      = useAuthStore(s => s.user?.email)
  const myRole       = useAuthStore(s => s.role)
  const isSuperAdmin = myRole === 'super_admin'
  const isAdminPlus  = myRole === 'admin' || myRole === 'super_admin'

  const [clientesModal, setClientesModal] = useState(null)  // usuario obj
  const [empresasModal, setEmpresasModal] = useState(null)  // usuario obj

  // Invite form
  const [showInvite, setShowInvite]   = useState(false)
  const [invNombre, setInvNombre]     = useState('')
  const [invApellido, setInvApellido] = useState('')
  const [invEmail, setInvEmail]       = useState('')
  const [invStatus, setInvStatus]     = useState('')

  // Edit user modal
  const [editModal, setEditModal]   = useState(null) // user object
  const [editForm, setEditForm]     = useState({ nombre: '', apellido: '', email: '' })
  const [editStatus, setEditStatus] = useState('')

  // Change password modal
  const [pwModal, setPwModal]   = useState(null) // user object
  const [newPw, setNewPw]       = useState('')
  const [pwStatus, setPwStatus] = useState('')

  // Delete confirm
  const [confirmDelete, setConfirmDelete] = useState(null)

  const { data: usuarios = [], isLoading } = useQuery({
    queryKey: ['usuarios'],
    queryFn:  () => api.get('/api/usuarios'),
  })
  const { data: invitaciones = [] } = useQuery({
    queryKey: ['invitaciones'],
    queryFn:  () => api.get('/api/usuarios/invitaciones'),
    refetchInterval: 30_000,
  })

  const changeRole = useMutation({
    mutationFn: ({ id, role }) => api.put(`/api/usuarios/${id}/rol`, { role }),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['usuarios'] }),
    onError:    e => alert('Error: ' + e.message),
  })
  const actualizarDatos = useMutation({
    mutationFn: ({ id, ...datos }) => api.put(`/api/usuarios/${id}/datos`, datos),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['usuarios'] }); setEditModal(null) },
    onError:    e => setEditStatus('Error: ' + e.message),
  })
  const deleteUser = useMutation({
    mutationFn: id => api.delete(`/api/usuarios/${id}`),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['usuarios'] }); setConfirmDelete(null) },
    onError:    e => alert('Error: ' + e.message),
  })
  const changePw = useMutation({
    mutationFn: ({ id, password }) => api.put(`/api/usuarios/${id}/password`, { password }),
    onSuccess:  () => { setPwModal(null); setNewPw(''); setPwStatus('') },
    onError:    e => setPwStatus('Error: ' + e.message),
  })
  const unlock = useMutation({
    mutationFn: id => api.put(`/api/usuarios/${id}/desbloquear`, {}),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['usuarios'] }),
    onError:    e => alert('Error: ' + e.message),
  })
  const cancelInv = useMutation({
    mutationFn: id => api.delete(`/api/usuarios/invitaciones/${id}`),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['invitaciones'] }),
  })
  const reenviarInv = useMutation({
    mutationFn: id => api.post(`/api/usuarios/invitaciones/${id}/reenviar`, {}),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['invitaciones'] }); alert('Invitación reenviada') },
    onError:    e => alert('Error: ' + e.message),
  })

  const handleInvite = async () => {
    if (!invNombre || !invApellido || !invEmail) return
    setInvStatus('Enviando invitación...')
    try {
      await api.post('/api/usuarios/invitar', { nombre: invNombre, apellido: invApellido, email: invEmail })
      setInvStatus(`✓ Invitación enviada a ${invEmail}`)
      setInvNombre(''); setInvApellido(''); setInvEmail('')
      setTimeout(() => { setShowInvite(false); setInvStatus('') }, 3000)
    } catch (e) {
      setInvStatus('Error: ' + e.message)
    }
  }

  const openEdit = (u) => {
    setEditForm({ nombre: u.nombre || '', apellido: u.apellido || '', email: u.email })
    setEditStatus('')
    setEditModal(u)
  }

  const handleSaveEdit = () => {
    if (!editForm.nombre.trim() || !editForm.apellido.trim() || !editForm.email) return
    actualizarDatos.mutate({ id: editModal.id, ...editForm })
  }

  if (isLoading) return <div className="p-8" style={{ color: 'var(--text-4)', fontFamily: "'DM Sans', sans-serif" }}>Cargando...</div>

  return (
    <div className="p-8 app-fade-in">
      <div className="app-page-header">
        <h2 className="app-page-title">
          <UserCog size={18} style={{ color: '#2879ff' }} /> Usuarios
        </h2>
        <button onClick={() => setShowInvite(s => !s)} className="app-btn">
          <UserPlus size={14} /> Invitar usuario
        </button>
      </div>

      {/* Formulario de invitación */}
      {showInvite && (
        <div className="rounded-xl p-5 mb-5" style={{ background: 'var(--surface-card)', border: '1px solid var(--border)' }}>
          <h3 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '14px', color: 'var(--text)', marginBottom: '4px' }}>
            Invitar nuevo usuario
          </h3>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-5)', marginBottom: '16px' }}>
            Le llegará un email con un link para activar su cuenta. El rol puede cambiarse después.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nombre *">
              <input type="text" value={invNombre} onChange={e => setInvNombre(e.target.value)}
                placeholder="Juan" className={cls} style={inp} onFocus={onF} onBlur={onB} />
            </Field>
            <Field label="Apellido *">
              <input type="text" value={invApellido} onChange={e => setInvApellido(e.target.value)}
                placeholder="Pérez" className={cls} style={inp} onFocus={onF} onBlur={onB} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Correo electrónico *">
                <input type="email" value={invEmail} onChange={e => setInvEmail(e.target.value)}
                  placeholder="juan@empresa.com" className={cls} style={inp} onFocus={onF} onBlur={onB}
                  onKeyDown={e => e.key === 'Enter' && handleInvite()} />
              </Field>
            </div>
          </div>
          {invStatus && (
            <p className="mt-2 text-sm" style={{ color: invStatus.startsWith('Error') ? '#f87171' : '#34d399', fontFamily: "'DM Sans', sans-serif" }}>
              {invStatus}
            </p>
          )}
          <div className="flex gap-2 mt-4 justify-end">
            <button onClick={() => { setShowInvite(false); setInvStatus('') }} className="app-btn-ghost">Cancelar</button>
            <button onClick={handleInvite} disabled={!invNombre || !invApellido || !invEmail} className="app-btn"
              style={{ opacity: (!invNombre || !invApellido || !invEmail) ? 0.5 : 1 }}>
              <UserPlus size={13} /> Enviar invitación
            </button>
          </div>
        </div>
      )}

      {/* Invitaciones pendientes */}
      {invitaciones.length > 0 && (
        <div className="rounded-xl mb-5 overflow-hidden" style={{ border: '1px solid rgba(212,168,83,0.18)', background: 'rgba(212,168,83,0.03)' }}>
          <div className="flex items-center gap-2 px-5 py-3" style={{ borderBottom: '1px solid rgba(212,168,83,0.12)' }}>
            <Clock size={13} style={{ color: '#d4a853' }} />
            <span style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#d4a853' }}>
              Invitaciones pendientes
            </span>
            <span style={{ marginLeft: '6px', fontSize: '11px', background: 'rgba(212,168,83,0.15)', color: '#d4a853', border: '1px solid rgba(212,168,83,0.25)', borderRadius: '99px', padding: '1px 8px' }}>
              {invitaciones.length}
            </span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Nombre', 'Email', 'Expira', 'Acciones'].map(h => (
                  <th key={h} style={{ padding: '8px 16px', textAlign: 'left', fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '10px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-5)', borderBottom: '1px solid rgba(212,168,83,0.08)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invitaciones.map(inv => {
                const horas = Math.round((new Date(inv.expires_at) - Date.now()) / 3_600_000)
                return (
                  <tr key={inv.id}>
                    <td style={{ padding: '10px 16px', fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: 'var(--text-2)', fontWeight: 600 }}>
                      {inv.nombre} {inv.apellido}
                    </td>
                    <td style={{ padding: '10px 16px' }}>
                      <div className="flex items-center gap-2">
                        <Mail size={12} style={{ color: '#d4a853', opacity: 0.7 }} />
                        <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', color: 'var(--text-3)' }}>{inv.email}</span>
                        <span style={{ fontSize: '10px', background: 'rgba(212,168,83,0.10)', color: '#d4a853', border: '1px solid rgba(212,168,83,0.20)', borderRadius: '6px', padding: '2px 7px', fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600 }}>Pendiente</span>
                      </div>
                    </td>
                    <td style={{ padding: '10px 16px', fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: horas < 6 ? '#f87171' : 'var(--text-4)' }}>
                      {horas > 0 ? `en ${horas}h` : 'Expirada'}
                    </td>
                    <td style={{ padding: '10px 16px' }}>
                      <div className="flex items-center gap-2">
                        <button onClick={() => reenviarInv.mutate(inv.id)} disabled={reenviarInv.isPending}
                          style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--border)', color: 'var(--text-4)', background: 'transparent', cursor: 'pointer', fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600 }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)' }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-4)' }}>
                          <RotateCcw size={11} /> Reenviar
                        </button>
                        <button onClick={() => cancelInv.mutate(inv.id)}
                          style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.20)', color: '#f87171', background: 'transparent', cursor: 'pointer' }}
                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.08)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                          <X size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Tabla de usuarios */}
      <div className="app-table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              {['Usuario', 'Email', 'Rol', 'Último acceso', 'Acciones'].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u, i) => {
              const isMe     = u.id === myId || u.email === myEmail
              const bloqueado = !!u.locked_at
              return (
                <tr key={u.id}
                  style={{ background: i % 2 === 0 ? 'var(--row-odd)' : 'var(--row-even)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(212,168,83,0.03)'}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'var(--row-odd)' : 'var(--row-even)'}
                >
                  {/* Nombre */}
                  <td>
                    <div className="flex items-center gap-2">
                      {bloqueado && <Lock size={12} style={{ color: '#f87171', flexShrink: 0 }} title="Cuenta bloqueada" />}
                      <span style={{ fontFamily: "'DM Sans', sans-serif", color: bloqueado ? '#f87171' : 'var(--text)', fontSize: '13px', fontWeight: 600 }}>
                        {u.nombre || u.apellido ? `${u.nombre || ''} ${u.apellido || ''}`.trim() : '—'}
                      </span>
                      {isMe && <span style={{ fontSize: '11px', color: 'var(--text-5)' }}>(vos)</span>}
                    </div>
                    {bloqueado && (
                      <span style={{ fontSize: '10px', color: '#f87171', fontFamily: "'DM Sans', sans-serif", opacity: 0.8 }}>
                        Bloqueada · {u.failed_attempts} intentos fallidos
                      </span>
                    )}
                  </td>

                  {/* Email */}
                  <td>
                    <span style={{ fontFamily: "'DM Sans', sans-serif", color: 'var(--text-3)', fontSize: '13px' }}>{u.email}</span>
                  </td>

                  <td><RoleBadge role={u.role} /></td>

                  <td style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-4)' }}>
                    {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString('es-AR') : '—'}
                  </td>

                  {/* Acciones */}
                  <td>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Toggle user↔admin — visible para admin y super_admin */}
                      {!isMe && isAdminPlus && u.role !== 'super_admin' && (
                        <button
                          onClick={() => changeRole.mutate({ id: u.id, role: u.role === 'admin' ? 'user' : 'admin' })}
                          disabled={changeRole.isPending}
                          title={u.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}
                          className="app-btn-ghost" style={{ fontSize: '11px', padding: '5px 10px' }}>
                          {u.role === 'admin' ? <User size={11} /> : <ShieldCheck size={11} />}
                          {u.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}
                        </button>
                      )}

                      {/* Promover a Super Admin — solo super_admin */}
                      {!isMe && isSuperAdmin && u.role !== 'super_admin' && (
                        <button
                          onClick={() => { if (confirm(`¿Promover a ${u.nombre || u.email} a Super Admin?`)) changeRole.mutate({ id: u.id, role: 'super_admin' }) }}
                          disabled={changeRole.isPending}
                          title="Promover a Super Admin"
                          className="app-btn-ghost" style={{ fontSize: '11px', padding: '5px 10px', borderColor: 'rgba(168,85,247,0.3)', color: '#a855f7' }}>
                          <Crown size={11} /> Super Admin
                        </button>
                      )}

                      {/* Asignar clientes y empresas — solo super_admin */}
                      {isSuperAdmin && u.role !== 'super_admin' && (
                        <>
                          <button onClick={() => setClientesModal(u)} title="Asignar clientes"
                            className="app-btn-ghost" style={{ fontSize: '11px', padding: '5px 10px' }}>
                            <Users size={11} /> Clientes
                          </button>
                          <button onClick={() => setEmpresasModal(u)} title="Asignar empresas"
                            className="app-btn-ghost" style={{ fontSize: '11px', padding: '5px 10px' }}>
                            <Building2 size={11} /> Empresas
                          </button>
                        </>
                      )}

                      {/* Editar datos */}
                      <button onClick={() => openEdit(u)} title="Editar usuario"
                        style={{ border: '1px solid var(--border)', color: 'var(--text-4)', background: 'transparent', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', transition: 'border-color 0.15s, color 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)' }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-4)' }}>
                        <Pencil size={12} />
                      </button>

                      {/* Cambiar contraseña */}
                      <button onClick={() => { setPwModal(u); setNewPw(''); setPwStatus('') }} title="Cambiar contraseña"
                        style={{ border: '1px solid var(--border)', color: 'var(--text-4)', background: 'transparent', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', transition: 'border-color 0.15s, color 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = '#f59e0b'; e.currentTarget.style.color = '#f59e0b' }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-4)' }}>
                        <KeyRound size={12} />
                      </button>

                      {/* Desbloquear */}
                      {!isMe && bloqueado && (
                        <button onClick={() => unlock.mutate(u.id)} disabled={unlock.isPending} title="Desbloquear cuenta"
                          style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', padding: '5px 10px', borderRadius: '6px', border: '1px solid rgba(52,211,153,0.3)', color: '#34d399', background: 'rgba(52,211,153,0.06)', cursor: 'pointer', fontFamily: "'Instrument Sans', sans-serif", fontWeight: 600 }}
                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(52,211,153,0.12)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'rgba(52,211,153,0.06)'}>
                          <LockOpen size={11} /> Desbloquear
                        </button>
                      )}

                      {/* Eliminar — solo super_admin */}
                      {!isMe && isSuperAdmin && (
                        confirmDelete === u.id ? (
                          <div className="flex items-center gap-1">
                            <span style={{ fontSize: '11px', color: '#f87171', fontFamily: "'DM Sans', sans-serif" }}>¿Confirmar?</span>
                            <button onClick={() => deleteUser.mutate(u.id)} disabled={deleteUser.isPending}
                              style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '5px', background: 'rgba(239,68,68,0.12)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer', fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700 }}>Sí</button>
                            <button onClick={() => setConfirmDelete(null)}
                              style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '5px', color: 'var(--text-4)', border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer' }}>No</button>
                          </div>
                        ) : (
                          <button onClick={() => setConfirmDelete(u.id)} title="Eliminar usuario"
                            style={{ border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', background: 'transparent', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', transition: 'background 0.15s' }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.08)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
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
              <tr><td colSpan={5} style={{ padding: '52px', textAlign: 'center', fontFamily: "'DM Sans', sans-serif", color: 'var(--text-5)', fontSize: '13px' }}>No hay usuarios</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal editar usuario */}
      {editModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '28px', width: '100%', maxWidth: '420px', boxShadow: '0 24px 60px rgba(0,0,0,0.4)' }}>
            <h3 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '15px', color: 'var(--text)', marginBottom: '20px' }}>
              Editar usuario
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Nombre *">
                <input type="text" value={editForm.nombre} onChange={e => setEditForm(f => ({ ...f, nombre: e.target.value }))}
                  placeholder="Juan" className={cls} style={inp} onFocus={onF} onBlur={onB} autoFocus />
              </Field>
              <Field label="Apellido *">
                <input type="text" value={editForm.apellido} onChange={e => setEditForm(f => ({ ...f, apellido: e.target.value }))}
                  placeholder="Pérez" className={cls} style={inp} onFocus={onF} onBlur={onB} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Correo electrónico *">
                  <input type="email" value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="juan@empresa.com" className={cls} style={inp} onFocus={onF} onBlur={onB}
                    onKeyDown={e => e.key === 'Enter' && handleSaveEdit()} />
                </Field>
              </div>
            </div>
            {editStatus && <p style={{ marginTop: '8px', fontSize: '12px', color: '#f87171', fontFamily: "'DM Sans', sans-serif" }}>{editStatus}</p>}
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setEditModal(null)} className="app-btn-ghost">Cancelar</button>
              <button onClick={handleSaveEdit}
                disabled={actualizarDatos.isPending || !editForm.nombre.trim() || !editForm.apellido.trim() || !editForm.email}
                className="app-btn"
                style={{ opacity: (!editForm.nombre.trim() || !editForm.apellido.trim() || !editForm.email) ? 0.5 : 1 }}>
                <Pencil size={13} /> Guardar cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modales de permisos */}
      {clientesModal && (
        <PermisosModal tipo="clientes" usuario={clientesModal} onClose={() => setClientesModal(null)} />
      )}
      {empresasModal && (
        <PermisosModal tipo="empresas" usuario={empresasModal} onClose={() => setEmpresasModal(null)} />
      )}

      {/* Modal cambiar contraseña */}
      {pwModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '28px', width: '100%', maxWidth: '380px', boxShadow: '0 24px 60px rgba(0,0,0,0.4)' }}>
            <h3 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '15px', color: 'var(--text)', marginBottom: '6px' }}>
              Cambiar contraseña
            </h3>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-5)', marginBottom: '20px' }}>
              {pwModal.nombre ? `${pwModal.nombre} ${pwModal.apellido || ''}`.trim() : pwModal.email}
            </p>
            <Field label="Nueva contraseña (mín. 8 caracteres)">
              <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)}
                placeholder="Nueva contraseña" className={cls} style={inp} onFocus={onF} onBlur={onB} autoFocus
                onKeyDown={e => e.key === 'Enter' && newPw.length >= 8 && changePw.mutate({ id: pwModal.id, password: newPw })} />
            </Field>
            {pwStatus && <p style={{ marginTop: '8px', fontSize: '12px', color: '#f87171', fontFamily: "'DM Sans', sans-serif" }}>{pwStatus}</p>}
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => { setPwModal(null); setNewPw(''); setPwStatus('') }} className="app-btn-ghost">Cancelar</button>
              <button onClick={() => changePw.mutate({ id: pwModal.id, password: newPw })}
                disabled={changePw.isPending || newPw.length < 8} className="app-btn"
                style={{ opacity: newPw.length < 8 ? 0.5 : 1 }}>
                <KeyRound size={13} /> Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function RoleBadge({ role }) {
  if (role === 'super_admin') return (
    <span className="app-badge" style={{ background: 'rgba(168,85,247,0.10)', color: '#a855f7', border: '1px solid rgba(168,85,247,0.25)' }}>
      <Crown size={10} /> Super Admin
    </span>
  )
  if (role === 'admin') return (
    <span className="app-badge" style={{ background: 'rgba(212,168,83,0.09)', color: '#d4a853', border: '1px solid rgba(212,168,83,0.22)' }}>
      <ShieldCheck size={10} /> Admin
    </span>
  )
  return (
    <span className="app-badge" style={{ background: 'var(--surface-2)', color: 'var(--text-4)', border: '1px solid var(--border)' }}>
      <User size={10} /> Usuario
    </span>
  )
}

// ── Modal genérico de permisos (clientes o empresas) ───────────

const TIPO_CFG = {
  clientes: {
    titulo:    'Permisos de clientes',
    emptyMsg:  'No hay clientes',
    colLeer:   'Ver',
    colEscrib: 'Facturar',
    idField:   'cliente_id',
    deleteSegment: cid => cid,   // segmento de la URL delete: /clientes/:cid
    idKey:     id => `clientes/${id}`,
    getItems:  uid => api.get(`/api/usuarios/${uid}/clientes`),
    setItem:   (uid, id, permiso) => api.post(`/api/usuarios/${uid}/clientes`, { cliente_id: id, permiso }),
    delItem:   (uid, id) => api.delete(`/api/usuarios/${uid}/clientes/${id}`),
  },
  empresas: {
    titulo:    'Permisos de empresas',
    emptyMsg:  'No hay empresas',
    colLeer:   'Ver/Usar',
    colEscrib: 'Editar',
    idField:   'empresa_id',
    deleteSegment: eid => eid,
    idKey:     id => `empresas/${id}`,
    getItems:  uid => api.get(`/api/usuarios/${uid}/empresas`),
    setItem:   (uid, id, permiso) => api.post(`/api/usuarios/${uid}/empresas`, { empresa_id: id, permiso }),
    delItem:   (uid, id) => api.delete(`/api/usuarios/${uid}/empresas/${id}`),
  },
}

function permisoToFlags(permiso) {
  return {
    read:  permiso === 'read' || permiso === 'readwrite',
    write: permiso === 'write' || permiso === 'readwrite',
  }
}

function flagsToPermiso(read, write) {
  if (read && write) return 'readwrite'
  if (read)  return 'read'
  if (write) return 'write'
  return null
}

function PermisosModal({ tipo, usuario, onClose }) {
  const cfg  = TIPO_CFG[tipo]
  const nombre = usuario.nombre ? `${usuario.nombre} ${usuario.apellido || ''}`.trim() : usuario.email

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['usuario-permisos', usuario.id, tipo],
    queryFn:  () => cfg.getItems(usuario.id),
  })

  // permisos locales: { [id]: { read, write } }
  const [permisos, setPermisos] = useState({})
  const [pending, setPending]   = useState({}) // ids en proceso de guardado

  // Inicializar desde los datos del server cuando llegan
  useEffect(() => {
    if (!items.length) return
    const init = {}
    for (const item of items) {
      init[item.id] = permisoToFlags(item.permiso)
    }
    setPermisos(init)
  }, [items])

  const conAcceso = Object.values(permisos).filter(p => p.read || p.write).length

  async function toggle(id, campo) {
    if (pending[id]) return
    const cur = permisos[id] || { read: false, write: false }
    const next = { ...cur, [campo]: !cur[campo] }
    const nuevoPerm = flagsToPermiso(next.read, next.write)

    // Optimistic update
    setPermisos(p => ({ ...p, [id]: next }))
    setPending(p => ({ ...p, [id]: true }))

    try {
      if (nuevoPerm) {
        await cfg.setItem(usuario.id, id, nuevoPerm)
      } else {
        await cfg.delItem(usuario.id, id)
      }
    } catch {
      // Revertir en caso de error
      setPermisos(p => ({ ...p, [id]: cur }))
    } finally {
      setPending(p => ({ ...p, [id]: false }))
    }
  }

  const CB_SIZE = 20

  function Checkbox({ checked, disabled }) {
    return (
      <div style={{
        width: CB_SIZE, height: CB_SIZE, borderRadius: '6px', flexShrink: 0,
        border: `2px solid ${checked ? '#2879ff' : 'var(--border-2)'}`,
        background: checked ? '#2879ff' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.12s',
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? 'wait' : 'pointer',
      }}>
        {checked && <span style={{ color: '#fff', fontSize: '12px', fontWeight: 700, lineHeight: 1, userSelect: 'none' }}>✓</span>}
      </div>
    )
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border)', borderRadius: '16px', width: '100%', maxWidth: '600px', maxHeight: '82vh', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 60px rgba(0,0,0,0.4)' }}>

        {/* Header */}
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontFamily: "'Instrument Sans', sans-serif", fontWeight: 700, fontSize: '15px', color: 'var(--text)', marginBottom: '2px' }}>
                {cfg.titulo}
              </h3>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'var(--text-5)' }}>
                {nombre}
                {!isLoading && (
                  <span style={{ marginLeft: '6px', fontWeight: 600, color: conAcceso > 0 ? '#2879ff' : 'var(--text-5)' }}>
                    · {conAcceso} de {items.length} con acceso
                  </span>
                )}
              </p>
            </div>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-5)', padding: '4px' }}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Column headers */}
        {!isLoading && items.length > 0 && (
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 90px 90px',
            padding: '8px 24px', borderBottom: '1px solid var(--border)',
            background: 'var(--surface-2)',
          }}>
            <span style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-5)' }}>
              {tipo === 'clientes' ? 'Cliente' : 'Empresa'}
            </span>
            <span style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-5)', textAlign: 'center' }}>
              {cfg.colLeer}
            </span>
            <span style={{ fontFamily: "'Instrument Sans', sans-serif", fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-5)', textAlign: 'center' }}>
              {cfg.colEscrib}
            </span>
          </div>
        )}

        {/* Lista */}
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {isLoading ? (
            <p style={{ padding: '24px', textAlign: 'center', color: 'var(--text-5)', fontFamily: "'DM Sans', sans-serif", fontSize: '13px' }}>Cargando...</p>
          ) : items.length === 0 ? (
            <p style={{ padding: '24px', textAlign: 'center', color: 'var(--text-5)', fontFamily: "'DM Sans', sans-serif", fontSize: '13px' }}>{cfg.emptyMsg}</p>
          ) : items.map(item => {
            const p = permisos[item.id] || { read: false, write: false }
            const tieneAlgo = p.read || p.write
            const isWaiting = !!pending[item.id]

            return (
              <div
                key={item.id}
                style={{
                  display: 'grid', gridTemplateColumns: '1fr 90px 90px',
                  alignItems: 'center',
                  padding: '10px 24px',
                  borderBottom: '1px solid var(--border)',
                  background: tieneAlgo ? 'rgba(40,121,255,0.04)' : 'transparent',
                  transition: 'background 0.12s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = tieneAlgo ? 'rgba(40,121,255,0.08)' : 'var(--surface-2)'}
                onMouseLeave={e => e.currentTarget.style.background = tieneAlgo ? 'rgba(40,121,255,0.04)' : 'transparent'}
              >
                {/* Nombre / CUIT */}
                <div style={{ minWidth: 0, paddingRight: '12px' }}>
                  <p style={{ margin: 0, fontFamily: "'DM Sans', sans-serif", fontSize: '13px', fontWeight: tieneAlgo ? 600 : 400, color: tieneAlgo ? 'var(--text)' : 'var(--text-4)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.razon_social}
                  </p>
                  {item.cuit && (
                    <p style={{ margin: 0, fontFamily: "'JetBrains Mono', monospace", fontSize: '11px', color: 'var(--text-5)' }}>
                      {item.cuit}
                    </p>
                  )}
                </div>

                {/* Checkbox Leer */}
                <div style={{ display: 'flex', justifyContent: 'center' }} onClick={() => toggle(item.id, 'read')}>
                  <Checkbox checked={p.read} disabled={isWaiting} />
                </div>

                {/* Checkbox Escribir */}
                <div style={{ display: 'flex', justifyContent: 'center' }} onClick={() => toggle(item.id, 'write')}>
                  <Checkbox checked={p.write} disabled={isWaiting} />
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer con leyenda */}
        <div style={{ padding: '14px 24px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '16px' }}>
            {[
              { label: `${cfg.colLeer} = puede ver los datos`, color: '#2879ff' },
              { label: `${cfg.colEscrib} = puede ${tipo === 'clientes' ? 'crear facturas' : 'editar configuración'}`, color: '#2879ff' },
            ].map(({ label, color }) => (
              <span key={label} style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--text-5)' }}>
                <span style={{ color, fontWeight: 600 }}>✓</span> {label}
              </span>
            ))}
          </div>
          <button onClick={onClose} className="app-btn">Listo</button>
        </div>
      </div>
    </div>
  )
}
