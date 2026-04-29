const pool = require('../utils/db')
const { getEmpresaIds } = require('../utils/tenant')

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const validarUUID = (id, res) => {
  if (!UUID_RE.test(id)) { res.status(400).json({ error: 'ID inválido' }); return false }
  return true
}

const SEL = `
  SELECT p.*, json_build_object('id', e.id, 'razon_social', e.razon_social) AS empresas
  FROM productos p
  LEFT JOIN empresas e ON e.id = p.empresa_id
`

async function listar(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin'
    const params  = []
    let where = 'WHERE p.activo = true'

    if (req.query.empresa_id) {
      params.push(req.query.empresa_id)
      where += ` AND p.empresa_id = $${params.length}`
    } else if (!isAdmin) {
      const ids = await getEmpresaIds(req.user.id, false)
      if (ids.length) {
        const placeholders = ids.map((_, i) => `$${params.length + i + 1}`).join(',')
        ids.forEach(id => params.push(id))
        where += ` AND (p.empresa_id IS NULL OR p.empresa_id IN (${placeholders}))`
      } else {
        where += ' AND p.empresa_id IS NULL'
      }
    }

    if (req.query.search) {
      params.push(`%${req.query.search}%`)
      where += ` AND p.descripcion ILIKE $${params.length}`
    }

    const { rows } = await pool.query(`${SEL} ${where} ORDER BY p.descripcion LIMIT 2000`, params)
    res.json(rows)
  } catch (e) { next(e) }
}

async function obtener(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
    const { rows } = await pool.query(`${SEL} WHERE p.id = $1`, [req.params.id])
    if (!rows[0]) return res.status(404).json({ error: 'Producto no encontrado' })
    res.json(rows[0])
  } catch (e) { next(e) }
}

async function crear(req, res, next) {
  try {
    const { empresa_id, descripcion, precio_unitario, alicuota_iva, unidad } = req.body
    const { rows } = await pool.query(
      `INSERT INTO productos (empresa_id, descripcion, precio_unitario, alicuota_iva, unidad)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [empresa_id||null, descripcion, precio_unitario, alicuota_iva, unidad]
    )
    res.status(201).json(rows[0])
  } catch (e) { next(e) }
}

async function actualizar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
    const { empresa_id, descripcion, precio_unitario, alicuota_iva, unidad, activo } = req.body
    const { rows } = await pool.query(
      `UPDATE productos
       SET empresa_id=$1, descripcion=$2, precio_unitario=$3, alicuota_iva=$4, unidad=$5,
           activo=COALESCE($6, activo)
       WHERE id=$7 RETURNING *`,
      [empresa_id||null, descripcion, precio_unitario, alicuota_iva, unidad, activo ?? null, req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Producto no encontrado' })
    res.json(rows[0])
  } catch (e) { next(e) }
}

async function eliminar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
    await pool.query('UPDATE productos SET activo = false WHERE id = $1', [req.params.id])
    res.json({ ok: true })
  } catch (e) { next(e) }
}

module.exports = { listar, obtener, crear, actualizar, eliminar }
