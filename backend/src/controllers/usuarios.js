const pool    = require('../utils/db')
const bcrypt  = require('bcryptjs')

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function listar(req, res, next) {
  try {
    const { rows } = await pool.query(
      'SELECT id, email, role, created_at, last_sign_in_at FROM users ORDER BY created_at'
    )
    res.json(rows)
  } catch (e) { next(e) }
}

async function cambiarRol(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { role } = req.body
    if (!['admin', 'user'].includes(role)) return res.status(400).json({ error: 'Rol inválido. Usar admin o user.' })
    if (req.params.id === req.user?.id) return res.status(400).json({ error: 'No podés modificar tu propio rol' })
    const { rows } = await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, email, role',
      [role, req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json(rows[0])
  } catch (e) { next(e) }
}

async function invitar(req, res, next) {
  try {
    const { email, role = 'user', password } = req.body
    if (!email) return res.status(400).json({ error: 'Email requerido' })
    if (!password || password.length < 8)
      return res.status(400).json({ error: 'Contraseña requerida (mín. 8 caracteres)' })
    const hash = await bcrypt.hash(password, 12)
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email, role',
      [email.toLowerCase().trim(), hash, role]
    )
    res.status(201).json({ ok: true, email: rows[0].email, role: rows[0].role })
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Ya existe un usuario con ese email' })
    next(e)
  }
}

async function actualizarEmail(req, res, next) {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(400).json({ error: 'ID de usuario inválido' })
    const { email } = req.body
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Email inválido' })
    const { rows } = await pool.query(
      'UPDATE users SET email = $1 WHERE id = $2 RETURNING id, email, role',
      [email.toLowerCase().trim(), req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json({ id: rows[0].id, email: rows[0].email })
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

module.exports = { listar, cambiarRol, invitar, actualizarEmail, eliminar }
