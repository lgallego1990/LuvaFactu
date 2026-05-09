const pool = require('../utils/db')

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const validarUUID = (id, res) => {
  if (!UUID_RE.test(id)) { res.status(400).json({ error: 'ID inválido' }); return false }
  return true
}

function isSuperAdmin(req) { return req.user?.role === 'super_admin' }

async function listar(req, res, next) {
  try {
    const params = []
    let base, searchAlias

    if (isSuperAdmin(req)) {
      base        = 'SELECT * FROM clientes WHERE activo = true'
      searchAlias = ''
    } else {
      base = `SELECT c.* FROM clientes c
              INNER JOIN user_cliente_permisos ucp
                ON c.id = ucp.cliente_id AND ucp.user_id = $1
              WHERE c.activo = true`
      params.push(req.user.id)
      searchAlias = 'c.'
    }

    if (req.query.search) {
      const s = `%${String(req.query.search).trim().slice(0, 100)}%`
      params.push(s)
      const n = params.length
      base += ` AND (${searchAlias}razon_social ILIKE $${n} OR ${searchAlias}cuit ILIKE $${n} OR ${searchAlias}dni ILIKE $${n})`
    }
    base += ` ORDER BY ${searchAlias}razon_social LIMIT 2000`

    const { rows } = await pool.query(base, params)
    res.json(rows)
  } catch (e) { next(e) }
}

async function obtener(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
    const { rows } = await pool.query('SELECT * FROM clientes WHERE id = $1', [req.params.id])
    if (!rows[0]) return res.status(404).json({ error: 'Cliente no encontrado' })

    if (!isSuperAdmin(req)) {
      const { rows: perm } = await pool.query(
        'SELECT 1 FROM user_cliente_permisos WHERE user_id = $1 AND cliente_id = $2',
        [req.user.id, req.params.id]
      )
      if (!perm.length) return res.status(403).json({ error: 'Sin permiso para este cliente' })
    }

    res.json(rows[0])
  } catch (e) { next(e) }
}

async function crear(req, res, next) {
  try {
    const { razon_social, cuit, dni, condicion_iva, domicilio, email, telefono, notas } = req.body
    const { rows } = await pool.query(
      `INSERT INTO clientes (razon_social, cuit, dni, condicion_iva, domicilio, email, telefono, notas)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [razon_social, cuit||null, dni||null, condicion_iva||'CF', domicilio||null, email||null, telefono||null, notas||null]
    )
    const cliente = rows[0]

    // Auto-asignar con readwrite al usuario que lo creó (excepto super_admin que accede a todo)
    if (!isSuperAdmin(req)) {
      await pool.query(
        `INSERT INTO user_cliente_permisos (user_id, cliente_id, permiso)
         VALUES ($1, $2, 'readwrite') ON CONFLICT (user_id, cliente_id) DO NOTHING`,
        [req.user.id, cliente.id]
      )
    }

    res.status(201).json(cliente)
  } catch (e) { next(e) }
}

async function actualizar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return

    if (!isSuperAdmin(req)) {
      const { rows: perm } = await pool.query(
        `SELECT permiso FROM user_cliente_permisos WHERE user_id = $1 AND cliente_id = $2`,
        [req.user.id, req.params.id]
      )
      if (!perm.length) return res.status(403).json({ error: 'Sin permiso para editar este cliente' })
      if (perm[0].permiso === 'read') return res.status(403).json({ error: 'Solo tenés permiso de lectura para este cliente' })
    }

    const { razon_social, cuit, dni, condicion_iva, domicilio, email, telefono, notas, activo } = req.body
    const { rows } = await pool.query(
      `UPDATE clientes
       SET razon_social=$1, cuit=$2, dni=$3, condicion_iva=$4, domicilio=$5,
           email=$6, telefono=$7, notas=$8, activo=COALESCE($9, activo), updated_at=now()
       WHERE id=$10 RETURNING *`,
      [razon_social, cuit||null, dni||null, condicion_iva, domicilio||null,
       email||null, telefono||null, notas||null, activo ?? null, req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Cliente no encontrado' })
    res.json(rows[0])
  } catch (e) { next(e) }
}

async function eliminar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
    await pool.query('UPDATE clientes SET activo = false WHERE id = $1', [req.params.id])
    res.json({ ok: true })
  } catch (e) { next(e) }
}

module.exports = { listar, obtener, crear, actualizar, eliminar }
