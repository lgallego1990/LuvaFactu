const router  = require('express').Router()
const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const crypto  = require('crypto')
const pool    = require('../utils/db')
const { enviarCodigo2FA } = require('../services/email')

const MAX_ATTEMPTS = 5

function signJwt(payload, expiresIn) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn })
}

// ─── Login ─────────────────────────────────────────────────────────────────────
router.post('/login', async (req, res, next) => {
  try {
    const { email, password, device_token } = req.body
    if (!email || !password) return res.status(400).json({ error: 'Email y contraseña requeridos' })

    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()])
    const user = rows[0]

    // Cuenta bloqueada
    if (user?.locked_at) {
      return res.status(403).json({ error: 'Cuenta bloqueada por demasiados intentos fallidos. Contactá al administrador.' })
    }

    // Credenciales inválidas
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      if (user) {
        const attempts = user.failed_attempts + 1
        if (attempts >= MAX_ATTEMPTS) {
          await pool.query('UPDATE users SET failed_attempts = $1, locked_at = now() WHERE id = $2', [attempts, user.id])
          return res.status(403).json({ error: `Cuenta bloqueada por ${MAX_ATTEMPTS} intentos fallidos. Contactá al administrador.` })
        }
        await pool.query('UPDATE users SET failed_attempts = $1 WHERE id = $2', [attempts, user.id])
        return res.status(401).json({ error: `Credenciales inválidas. Intentos restantes: ${MAX_ATTEMPTS - attempts}` })
      }
      return res.status(401).json({ error: 'Credenciales inválidas' })
    }

    // Resetear intentos fallidos al lograr éxito
    if (user.failed_attempts > 0) {
      await pool.query('UPDATE users SET failed_attempts = 0 WHERE id = $1', [user.id])
    }

    // Verificar dispositivo de confianza
    if (device_token) {
      const { rows: dev } = await pool.query(
        'SELECT id FROM trusted_devices WHERE token = $1 AND user_id = $2 AND expires_at > now()',
        [device_token, user.id]
      )
      if (dev.length) {
        await pool.query('UPDATE users SET last_sign_in_at = now() WHERE id = $1', [user.id])
        return res.json({
          token: signJwt({ id: user.id, email: user.email, role: user.role }, '7d'),
          user:  { id: user.id, email: user.email, role: user.role, nombre: user.nombre, apellido: user.apellido },
        })
      }
    }

    // Enviar código 2FA
    const code = String(Math.floor(100000 + Math.random() * 900000))
    await pool.query('DELETE FROM two_factor_codes WHERE user_id = $1 AND used_at IS NULL', [user.id])
    await pool.query('INSERT INTO two_factor_codes (user_id, code) VALUES ($1, $2)', [user.id, code])
    await enviarCodigo2FA(user.email, code)

    const partial = signJwt({ id: user.id, type: '2fa_pending' }, '15m')
    return res.json({ requires_2fa: true, partial_token: partial })
  } catch (e) { next(e) }
})

// ─── Verificar código 2FA ──────────────────────────────────────────────────────
router.post('/verify-2fa', async (req, res, next) => {
  try {
    const { partial_token, code, trust_device } = req.body
    if (!partial_token || !code) return res.status(400).json({ error: 'Datos incompletos' })

    let payload
    try {
      payload = jwt.verify(partial_token, process.env.JWT_SECRET)
    } catch {
      return res.status(401).json({ error: 'Sesión expirada. Volvé a iniciar sesión.' })
    }
    if (payload.type !== '2fa_pending') return res.status(401).json({ error: 'Token inválido' })

    const { rows } = await pool.query(
      `SELECT * FROM two_factor_codes
       WHERE user_id = $1 AND used_at IS NULL AND expires_at > now()
       ORDER BY created_at DESC LIMIT 1`,
      [payload.id]
    )
    const record = rows[0]
    if (!record || record.code !== String(code).trim())
      return res.status(401).json({ error: 'Código incorrecto o expirado' })

    await pool.query('UPDATE two_factor_codes SET used_at = now() WHERE id = $1', [record.id])

    const { rows: userRows } = await pool.query('SELECT * FROM users WHERE id = $1', [payload.id])
    const user = userRows[0]
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' })

    await pool.query('UPDATE users SET last_sign_in_at = now() WHERE id = $1', [user.id])

    const response = {
      token: signJwt({ id: user.id, email: user.email, role: user.role }, '7d'),
      user:  { id: user.id, email: user.email, role: user.role, nombre: user.nombre, apellido: user.apellido },
    }

    if (trust_device) {
      const deviceToken = crypto.randomBytes(40).toString('hex')
      await pool.query('INSERT INTO trusted_devices (user_id, token) VALUES ($1, $2)', [user.id, deviceToken])
      response.device_token = deviceToken
    }

    res.json(response)
  } catch (e) { next(e) }
})

// ─── Verificar token de invitación ────────────────────────────────────────────
router.get('/invitation/:token', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT email, nombre, apellido, expires_at, used_at FROM invitations WHERE token = $1',
      [req.params.token]
    )
    const inv = rows[0]
    if (!inv)          return res.status(404).json({ error: 'Invitación no encontrada o inválida' })
    if (inv.used_at)   return res.status(410).json({ error: 'Esta invitación ya fue utilizada' })
    if (new Date(inv.expires_at) < new Date()) return res.status(410).json({ error: 'Esta invitación expiró. Pedí una nueva al administrador.' })
    res.json({ email: inv.email, nombre: inv.nombre, apellido: inv.apellido })
  } catch (e) { next(e) }
})

// ─── Completar registro desde invitación ──────────────────────────────────────
router.post('/registro', async (req, res, next) => {
  try {
    const { token, password } = req.body
    if (!token)                           return res.status(400).json({ error: 'Token requerido' })
    if (!password || password.length < 8) return res.status(400).json({ error: 'Contraseña requerida (mín. 8 caracteres)' })

    const { rows } = await pool.query('SELECT * FROM invitations WHERE token = $1', [token])
    const inv = rows[0]
    if (!inv)          return res.status(404).json({ error: 'Invitación no encontrada o inválida' })
    if (inv.used_at)   return res.status(410).json({ error: 'Esta invitación ya fue utilizada' })
    if (new Date(inv.expires_at) < new Date()) return res.status(410).json({ error: 'Esta invitación expiró. Pedí una nueva al administrador.' })

    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [inv.email])
    if (existing.length) return res.status(409).json({ error: 'Ya existe una cuenta con este email' })

    const hash = await bcrypt.hash(password, 12)
    const { rows: newUser } = await pool.query(
      'INSERT INTO users (email, password_hash, role, nombre, apellido) VALUES ($1, $2, $3, $4, $5) RETURNING id, email, role, nombre, apellido',
      [inv.email, hash, 'user', inv.nombre, inv.apellido]
    )
    const user = newUser[0]
    await pool.query('UPDATE invitations SET used_at = now() WHERE token = $1', [token])
    await pool.query('UPDATE users SET last_sign_in_at = now() WHERE id = $1', [user.id])

    res.status(201).json({
      token: signJwt({ id: user.id, email: user.email, role: user.role }, '7d'),
      user:  { id: user.id, email: user.email, role: user.role, nombre: user.nombre, apellido: user.apellido },
    })
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Ya existe una cuenta con este email' })
    next(e)
  }
})

module.exports = router
