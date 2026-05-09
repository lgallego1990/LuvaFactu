const pool    = require('../utils/db')
const bcrypt  = require('bcryptjs')
const crypto  = require('crypto')
const { enviarInvitacion } = require('../services/email')

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PERMISOS_VALIDOS = ['read', 'write', 'readwrite']

async function listar(req, res, next) {
  try {
    const { rows } = await pool.query(
      'SELECT id, email, nombre, apellido, role, failed_attempts, locked_at, created_at, last_sign_in_at FROM users ORDER BY created_at'
    )
    res.json(rows)
  } catch (e) { next(e) }
}

async function cambiarRol(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { role } = req.body
    if (!['admin', 'user', 'super_admin'].includes(role)) return res.status(400).json({ error: 'Rol inválido' })
    if (req.params.id === req.user?.id) return res.status(400).json({ error: 'No podés modificar tu propio rol' })

    if (req.user?.role === 'admin') {
      if (role === 'super_admin')
        return res.status(403).json({ error: 'Solo un super admin puede asignar ese rol' })
      const { rows: t } = await pool.query('SELECT role FROM users WHERE id = $1', [req.params.id])
      if (!t[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
      if (t[0].role === 'super_admin')
        return res.status(403).json({ error: 'No podés modificar el rol de un super admin' })
    }

    const { rows } = await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, email, role',
      [role, req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json(rows[0])
  } catch (e) { next(e) }
}

async function cambiarPassword(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { password } = req.body
    if (!password || password.length < 8) return res.status(400).json({ error: 'Contraseña requerida (mín. 8 caracteres)' })
    const hash = await bcrypt.hash(password, 12)
    const { rows } = await pool.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING id, email',
      [hash, req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json({ ok: true })
  } catch (e) { next(e) }
}

async function desbloquear(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { rows } = await pool.query(
      'UPDATE users SET locked_at = NULL, failed_attempts = 0 WHERE id = $1 RETURNING id, email',
      [req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json({ ok: true })
  } catch (e) { next(e) }
}

async function invitar(req, res, next) {
  try {
    const { email, nombre, apellido } = req.body
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Email requerido' })
    if (!nombre?.trim()) return res.status(400).json({ error: 'Nombre requerido' })
    if (!apellido?.trim()) return res.status(400).json({ error: 'Apellido requerido' })

    const normalizedEmail = email.toLowerCase().trim()
    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail])
    if (existing.length) return res.status(409).json({ error: 'Ya existe un usuario con ese email' })

    await pool.query('DELETE FROM invitations WHERE email = $1 AND used_at IS NULL', [normalizedEmail])

    const token = crypto.randomBytes(32).toString('hex')
    await pool.query(
      'INSERT INTO invitations (email, nombre, apellido, token, created_by) VALUES ($1, $2, $3, $4, $5)',
      [normalizedEmail, nombre.trim(), apellido.trim(), token, req.user.id]
    )

    const frontendUrl = (process.env.FRONTEND_URL || 'https://facturacion.luva.ar').replace(/\/$/, '')
    const link = `${frontendUrl}/registro?token=${token}`
    await enviarInvitacion(normalizedEmail, req.user.email, link, nombre.trim())

    res.status(201).json({ ok: true, email: normalizedEmail })
  } catch (e) { next(e) }
}

async function actualizarEmail(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { email } = req.body
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Email inválido' })
    const { rows } = await pool.query(
      'UPDATE users SET email = $1 WHERE id = $2 RETURNING id, email',
      [email.toLowerCase().trim(), req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json({ id: rows[0].id, email: rows[0].email })
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Ese email ya está en uso' })
    next(e)
  }
}

async function actualizarDatos(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { nombre, apellido, email } = req.body
    if (!nombre?.trim()) return res.status(400).json({ error: 'Nombre requerido' })
    if (!apellido?.trim()) return res.status(400).json({ error: 'Apellido requerido' })
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Email inválido' })
    const { rows } = await pool.query(
      'UPDATE users SET nombre = $1, apellido = $2, email = $3 WHERE id = $4 RETURNING id, email, nombre, apellido',
      [nombre.trim(), apellido.trim(), email.toLowerCase().trim(), req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json(rows[0])
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Ese email ya está en uso' })
    next(e)
  }
}

async function eliminar(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    if (req.params.id === req.user?.id) return res.status(400).json({ error: 'No podés eliminarte a vos mismo' })
    const { rowCount } = await pool.query('DELETE FROM users WHERE id = $1', [req.params.id])
    if (!rowCount) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json({ ok: true })
  } catch (e) { next(e) }
}

async function listarInvitaciones(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT id, email, nombre, apellido, expires_at, created_at
       FROM invitations
       WHERE used_at IS NULL AND expires_at > now()
       ORDER BY created_at DESC`
    )
    res.json(rows)
  } catch (e) { next(e) }
}

async function cancelarInvitacion(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID inválido' })
    const { rowCount } = await pool.query('DELETE FROM invitations WHERE id = $1', [req.params.id])
    if (!rowCount) return res.status(404).json({ error: 'Invitación no encontrada' })
    res.json({ ok: true })
  } catch (e) { next(e) }
}

async function reenviarInvitacion(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID inválido' })
    const { rows } = await pool.query('SELECT * FROM invitations WHERE id = $1', [req.params.id])
    const inv = rows[0]
    if (!inv) return res.status(404).json({ error: 'Invitación no encontrada' })

    const newToken = crypto.randomBytes(32).toString('hex')
    await pool.query(
      "UPDATE invitations SET token = $1, expires_at = now() + interval '48 hours' WHERE id = $2",
      [newToken, inv.id]
    )
    const frontendUrl = (process.env.FRONTEND_URL || 'https://facturacion.luva.ar').replace(/\/$/, '')
    const link = `${frontendUrl}/registro?token=${newToken}`
    await enviarInvitacion(inv.email, req.user.email, link, inv.nombre)
    res.json({ ok: true })
  } catch (e) { next(e) }
}

// ── Permisos de clientes ─────────────────────────────────────

async function listarClientesUsuario(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { rows } = await pool.query(
      `SELECT c.id, c.razon_social, c.cuit, c.dni, c.condicion_iva, c.email,
              ucp.permiso
       FROM clientes c
       LEFT JOIN user_cliente_permisos ucp
         ON c.id = ucp.cliente_id AND ucp.user_id = $1
       WHERE c.activo = true
       ORDER BY c.razon_social`,
      [req.params.id]
    )
    res.json(rows)
  } catch (e) { next(e) }
}

async function asignarCliente(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { cliente_id, permiso = 'readwrite' } = req.body
    if (!UUID_RE.test(cliente_id)) return res.status(400).json({ error: 'ID de cliente inválido' })
    if (!PERMISOS_VALIDOS.includes(permiso)) return res.status(400).json({ error: 'Permiso inválido' })
    await pool.query(
      `INSERT INTO user_cliente_permisos (user_id, cliente_id, permiso)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, cliente_id) DO UPDATE SET permiso = EXCLUDED.permiso`,
      [req.params.id, cliente_id, permiso]
    )
    res.json({ ok: true })
  } catch (e) { next(e) }
}

async function quitarCliente(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    if (!UUID_RE.test(req.params.cid)) return res.status(400).json({ error: 'ID de cliente inválido' })
    await pool.query(
      'DELETE FROM user_cliente_permisos WHERE user_id = $1 AND cliente_id = $2',
      [req.params.id, req.params.cid]
    )
    res.json({ ok: true })
  } catch (e) { next(e) }
}

// ── Permisos de empresas ─────────────────────────────────────

async function listarEmpresasUsuario(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { rows } = await pool.query(
      `SELECT e.id, e.razon_social, e.cuit, e.activa,
              uep.permiso
       FROM empresas e
       LEFT JOIN user_empresa_permisos uep
         ON e.id = uep.empresa_id AND uep.user_id = $1
       WHERE e.activa = true
       ORDER BY e.razon_social`,
      [req.params.id]
    )
    res.json(rows)
  } catch (e) { next(e) }
}

async function asignarEmpresa(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { empresa_id, permiso = 'readwrite' } = req.body
    if (!UUID_RE.test(empresa_id)) return res.status(400).json({ error: 'ID de empresa inválido' })
    if (!PERMISOS_VALIDOS.includes(permiso)) return res.status(400).json({ error: 'Permiso inválido' })
    await pool.query(
      `INSERT INTO user_empresa_permisos (user_id, empresa_id, permiso)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, empresa_id) DO UPDATE SET permiso = EXCLUDED.permiso`,
      [req.params.id, empresa_id, permiso]
    )
    res.json({ ok: true })
  } catch (e) { next(e) }
}

async function quitarEmpresa(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    if (!UUID_RE.test(req.params.eid)) return res.status(400).json({ error: 'ID de empresa inválido' })
    await pool.query(
      'DELETE FROM user_empresa_permisos WHERE user_id = $1 AND empresa_id = $2',
      [req.params.id, req.params.eid]
    )
    res.json({ ok: true })
  } catch (e) { next(e) }
}

module.exports = {
  listar, cambiarRol, cambiarPassword, desbloquear,
  invitar, actualizarEmail, actualizarDatos, eliminar,
  listarInvitaciones, cancelarInvitacion, reenviarInvitacion,
  listarClientesUsuario, asignarCliente, quitarCliente,
  listarEmpresasUsuario, asignarEmpresa, quitarEmpresa,
}
