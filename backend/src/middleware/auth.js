const jwt = require('jsonwebtoken')

async function auth(req, res, next) {
  const header = req.headers.authorization || ''
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Token requerido' })
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    req.user = { id: payload.id, email: payload.email, role: payload.role }
    next()
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' })
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role))
      return res.status(403).json({ error: 'Permisos insuficientes' })
    next()
  }
}

const requireAdmin      = requireRole('admin', 'super_admin')
const requireSuperAdmin = requireRole('super_admin')

module.exports = auth
module.exports.requireAdmin      = requireAdmin
module.exports.requireSuperAdmin = requireSuperAdmin
module.exports.requireRole       = requireRole
