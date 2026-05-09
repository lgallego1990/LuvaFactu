const pool = require('./db')

// requireWrite=true → verifica que el permiso sea 'write' o 'readwrite' (para emitir facturas)
// requireWrite=false → cualquier permiso alcanza (para ver cliente)
async function checkClientePermiso(clienteId, userId, isSuperAdmin, res, requireWrite = false) {
  if (isSuperAdmin) return true
  const { rows } = await pool.query(
    'SELECT permiso FROM user_cliente_permisos WHERE user_id = $1 AND cliente_id = $2',
    [userId, clienteId]
  )
  if (!rows.length) {
    res.status(403).json({ error: 'No tenés permiso para este cliente' })
    return false
  }
  if (requireWrite && rows[0].permiso === 'read') {
    res.status(403).json({ error: 'Solo tenés permiso de lectura para este cliente' })
    return false
  }
  return true
}

// Verifica acceso a empresa; requireWrite=true para editar, false para usar/ver
async function checkEmpresaPermiso(empresaId, userId, isSuperAdmin, res, requireWrite = false) {
  if (isSuperAdmin) return true
  const { rows } = await pool.query(
    'SELECT permiso FROM user_empresa_permisos WHERE user_id = $1 AND empresa_id = $2',
    [userId, empresaId]
  )
  if (!rows.length) {
    res.status(403).json({ error: 'No tenés permiso para esta empresa' })
    return false
  }
  if (requireWrite && rows[0].permiso === 'read') {
    res.status(403).json({ error: 'Solo tenés permiso de lectura para esta empresa' })
    return false
  }
  return true
}

module.exports = { checkClientePermiso, checkEmpresaPermiso }
