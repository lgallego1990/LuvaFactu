const pool = require('../utils/db')

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const validarUUID = (id, res) => {
  if (!UUID_RE.test(id)) { res.status(400).json({ error: 'ID inválido' }); return false }
  return true
}

async function listar(req, res, next) {
  try {
    const params = []
    let query = 'SELECT * FROM clientes WHERE activo = true'
    if (req.query.search) {
      const s = `%${String(req.query.search).trim().slice(0, 100)}%`
      params.push(s)
      query += ` AND (razon_social ILIKE $${params.length} OR cuit ILIKE $${params.length} OR dni ILIKE $${params.length})`
    }
    query += ' ORDER BY razon_social LIMIT 2000'
    const { rows } = await pool.query(query, params)
    res.json(rows)
  } catch (e) { next(e) }
}

async function obtener(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
    const { rows } = await pool.query('SELECT * FROM clientes WHERE id = $1', [req.params.id])
    if (!rows[0]) return res.status(404).json({ error: 'Cliente no encontrado' })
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
    res.status(201).json(rows[0])
  } catch (e) { next(e) }
}

async function actualizar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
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
