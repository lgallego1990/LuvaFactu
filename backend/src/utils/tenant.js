const pool = require('./db')

async function checkOwnEmpresa(empresaId, userId, isAdmin, res) {
  if (isAdmin) return true
  const { rows } = await pool.query(
    'SELECT id FROM empresas WHERE id = $1 AND user_id = $2',
    [empresaId, userId]
  )
  if (!rows[0]) { res.status(403).json({ error: 'No tenés acceso a esta empresa' }); return false }
  return true
}

async function getEmpresaIds(userId, isAdmin) {
  if (isAdmin) return null
  const { rows } = await pool.query('SELECT id FROM empresas WHERE user_id = $1', [userId])
  return rows.map(r => r.id)
}

module.exports = { checkOwnEmpresa, getEmpresaIds }
