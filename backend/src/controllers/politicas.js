const pool = require('../utils/db')

async function obtener(req, res, next) {
  try {
    const { rows } = await pool.query('SELECT * FROM security_policies WHERE id = 1')
    res.json(rows[0] || {})
  } catch (e) { next(e) }
}

async function actualizar(req, res, next) {
  try {
    const {
      password_min_length, password_require_special, password_require_alphanum,
      password_expires_days, max_failed_attempts, lockout_minutes,
    } = req.body

    if (password_min_length < 6 || password_min_length > 128)
      return res.status(400).json({ error: 'La longitud mínima debe estar entre 6 y 128' })
    if (max_failed_attempts < 1 || max_failed_attempts > 20)
      return res.status(400).json({ error: 'Los intentos fallidos deben estar entre 1 y 20' })
    if (password_expires_days !== null && password_expires_days !== undefined && password_expires_days < 1)
      return res.status(400).json({ error: 'Los días de expiración deben ser al menos 1 (o vacío para nunca)' })
    if (lockout_minutes !== null && lockout_minutes !== undefined && lockout_minutes < 1)
      return res.status(400).json({ error: 'Los minutos de bloqueo deben ser al menos 1 (o vacío para permanente)' })

    const { rows } = await pool.query(
      `INSERT INTO security_policies
         (id, password_min_length, password_require_special, password_require_alphanum,
          password_expires_days, max_failed_attempts, lockout_minutes, updated_at, updated_by)
       VALUES (1, $1, $2, $3, $4, $5, $6, now(), $7)
       ON CONFLICT (id) DO UPDATE SET
         password_min_length     = EXCLUDED.password_min_length,
         password_require_special = EXCLUDED.password_require_special,
         password_require_alphanum = EXCLUDED.password_require_alphanum,
         password_expires_days   = EXCLUDED.password_expires_days,
         max_failed_attempts     = EXCLUDED.max_failed_attempts,
         lockout_minutes         = EXCLUDED.lockout_minutes,
         updated_at              = now(),
         updated_by              = EXCLUDED.updated_by
       RETURNING *`,
      [
        Number(password_min_length),
        !!password_require_special,
        !!password_require_alphanum,
        password_expires_days != null && password_expires_days !== '' ? Number(password_expires_days) : null,
        Number(max_failed_attempts),
        lockout_minutes != null && lockout_minutes !== '' ? Number(lockout_minutes) : null,
        req.user.id,
      ]
    )
    res.json(rows[0])
  } catch (e) { next(e) }
}

module.exports = { obtener, actualizar }
