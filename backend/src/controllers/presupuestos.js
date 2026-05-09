const { v4: uuid } = require('uuid')
const pool     = require('../utils/db')
const emailSvc = require('../services/email')

const isSuperAdmin = req => req.user?.role === 'super_admin'
const isAdmin      = req => ['admin', 'super_admin'].includes(req.user?.role)

function computeTotals(items, descPct) {
  const sub  = items.reduce((s, i) => s + Number(i.cantidad) * Number(i.precio_unitario), 0)
  const desc = sub * (Number(descPct) / 100)
  return { subtotal: sub, descuento_importe: desc, total: sub - desc }
}

async function nextNumero() {
  const { rows } = await pool.query(
    `UPDATE presupuesto_counters SET seq = seq + 1 WHERE key = 'quote_number' RETURNING seq`
  )
  return `PRES-${String(rows[0].seq).padStart(4, '0')}`
}

async function getItems(presupuestoId) {
  const { rows } = await pool.query(
    `SELECT id, descripcion, cantidad, precio_unitario, subtotal
     FROM presupuesto_items WHERE presupuesto_id = $1 ORDER BY id`,
    [presupuestoId]
  )
  return rows
}

async function getCliente(clienteId) {
  if (!clienteId) return null
  const { rows } = await pool.query(
    `SELECT id, razon_social, cuit, email, telefono, domicilio FROM clientes WHERE id = $1`,
    [clienteId]
  )
  return rows[0] || null
}

async function hydrateOne(p) {
  const [items, cliente] = await Promise.all([getItems(p.id), getCliente(p.cliente_id)])
  return { ...p, items, cliente }
}

// GET /api/presupuestos
exports.listar = async (req, res, next) => {
  try {
    const query = (isAdmin(req) || isSuperAdmin(req))
      ? `SELECT p.*, u.email as creador_email, c.razon_social as cliente_nombre
         FROM presupuestos p
         LEFT JOIN users u ON p.creado_por = u.id
         LEFT JOIN clientes c ON p.cliente_id = c.id
         ORDER BY p.created_at DESC`
      : `SELECT p.*, u.email as creador_email, c.razon_social as cliente_nombre
         FROM presupuestos p
         LEFT JOIN users u ON p.creado_por = u.id
         LEFT JOIN clientes c ON p.cliente_id = c.id
         WHERE p.creado_por = $1
         ORDER BY p.created_at DESC`

    const params = (isAdmin(req) || isSuperAdmin(req)) ? [] : [req.user.id]
    const { rows } = await pool.query(query, params)

    const result = await Promise.all(rows.map(async p => {
      const items = await getItems(p.id)
      return {
        ...p,
        items,
        cliente: p.cliente_id ? { razon_social: p.cliente_nombre } : null,
      }
    }))
    res.json(result)
  } catch (e) { next(e) }
}

// GET /api/presupuestos/empresa
exports.empresaInfo = (req, res) => {
  res.json({
    name:    process.env.COMPANY_NAME    || 'LUVA',
    cuit:    process.env.COMPANY_CUIT    || '',
    address: process.env.COMPANY_ADDRESS || '',
    phone:   process.env.COMPANY_PHONE   || '',
    email:   process.env.COMPANY_EMAIL   || '',
  })
}

// GET /api/presupuestos/:id
exports.obtener = async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM presupuestos WHERE id = $1`, [req.params.id]
    )
    if (!rows.length) return res.status(404).json({ error: 'Presupuesto no encontrado' })

    const p = rows[0]
    if (!isSuperAdmin(req) && !isAdmin(req) && p.creado_por !== req.user.id)
      return res.status(403).json({ error: 'Sin permiso para este presupuesto' })

    res.json(await hydrateOne(p))
  } catch (e) { next(e) }
}

// POST /api/presupuestos
exports.crear = async (req, res, next) => {
  try {
    const { cliente_id, items = [], descuento_pct = 0, descuento_motivo = '', notas = '' } = req.body
    if (!items.length) return res.status(400).json({ error: 'El presupuesto debe tener al menos un ítem' })

    const { subtotal, descuento_importe, total } = computeTotals(items, descuento_pct)
    const numero       = await nextNumero()
    const public_token = uuid()

    const { rows } = await pool.query(
      `INSERT INTO presupuestos
       (numero, public_token, cliente_id, descuento_pct, descuento_motivo, notas,
        subtotal, descuento_importe, total, creado_por)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [numero, public_token, cliente_id || null, descuento_pct, descuento_motivo,
       notas, subtotal, descuento_importe, total, req.user.id]
    )
    const p = rows[0]

    for (const item of items) {
      const sub = Number(item.cantidad) * Number(item.precio_unitario)
      await pool.query(
        `INSERT INTO presupuesto_items (presupuesto_id, descripcion, cantidad, precio_unitario, subtotal)
         VALUES ($1,$2,$3,$4,$5)`,
        [p.id, item.descripcion, item.cantidad, item.precio_unitario, sub]
      )
    }

    res.status(201).json(await hydrateOne(p))
  } catch (e) { next(e) }
}

// PUT /api/presupuestos/:id
exports.actualizar = async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM presupuestos WHERE id = $1`, [req.params.id])
    if (!rows.length) return res.status(404).json({ error: 'Presupuesto no encontrado' })

    const p = rows[0]
    if (!isSuperAdmin(req) && !isAdmin(req) && p.creado_por !== req.user.id)
      return res.status(403).json({ error: 'Sin permiso' })
    if (p.respuesta_publica)
      return res.status(409).json({ error: 'No se puede editar un presupuesto ya respondido' })

    const { cliente_id, items = [], descuento_pct = 0, descuento_motivo = '', notas = '' } = req.body
    const { subtotal, descuento_importe, total } = computeTotals(items, descuento_pct)

    const { rows: updated } = await pool.query(
      `UPDATE presupuestos SET
         cliente_id=$1, descuento_pct=$2, descuento_motivo=$3, notas=$4,
         subtotal=$5, descuento_importe=$6, total=$7
       WHERE id=$8 RETURNING *`,
      [cliente_id || null, descuento_pct, descuento_motivo, notas,
       subtotal, descuento_importe, total, req.params.id]
    )

    await pool.query(`DELETE FROM presupuesto_items WHERE presupuesto_id = $1`, [req.params.id])
    for (const item of items) {
      const sub = Number(item.cantidad) * Number(item.precio_unitario)
      await pool.query(
        `INSERT INTO presupuesto_items (presupuesto_id, descripcion, cantidad, precio_unitario, subtotal)
         VALUES ($1,$2,$3,$4,$5)`,
        [req.params.id, item.descripcion, item.cantidad, item.precio_unitario, sub]
      )
    }

    res.json(await hydrateOne(updated[0]))
  } catch (e) { next(e) }
}

// PATCH /api/presupuestos/:id/estado
exports.actualizarEstado = async (req, res, next) => {
  try {
    const { estado } = req.body
    const valid = ['pendiente', 'aceptado', 'rechazado', 'no_realizado']
    if (!valid.includes(estado)) return res.status(400).json({ error: 'Estado inválido' })

    const { rows } = await pool.query(`SELECT * FROM presupuestos WHERE id = $1`, [req.params.id])
    if (!rows.length) return res.status(404).json({ error: 'Presupuesto no encontrado' })

    const p = rows[0]
    if (!isSuperAdmin(req) && !isAdmin(req) && p.creado_por !== req.user.id)
      return res.status(403).json({ error: 'Sin permiso' })
    if (p.respuesta_publica)
      return res.status(409).json({ error: 'El estado fue definido por el cliente' })

    const { rows: updated } = await pool.query(
      `UPDATE presupuestos SET estado=$1 WHERE id=$2 RETURNING *`,
      [estado, req.params.id]
    )
    res.json(await hydrateOne(updated[0]))
  } catch (e) { next(e) }
}

// DELETE /api/presupuestos/:id  (solo super_admin, verificado en la ruta)
exports.eliminar = async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(`DELETE FROM presupuestos WHERE id = $1`, [req.params.id])
    if (!rowCount) return res.status(404).json({ error: 'Presupuesto no encontrado' })
    res.json({ ok: true })
  } catch (e) { next(e) }
}

// POST /api/presupuestos/:id/duplicar
exports.duplicar = async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM presupuestos WHERE id = $1`, [req.params.id])
    if (!rows.length) return res.status(404).json({ error: 'Presupuesto no encontrado' })

    const orig    = rows[0]
    const numero  = await nextNumero()
    const token   = uuid()
    const origItems = await getItems(orig.id)

    const { rows: newP } = await pool.query(
      `INSERT INTO presupuestos
       (numero, public_token, cliente_id, descuento_pct, descuento_motivo, notas,
        subtotal, descuento_importe, total, estado, creado_por)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pendiente',$10) RETURNING *`,
      [numero, token, orig.cliente_id, orig.descuento_pct, orig.descuento_motivo,
       orig.notas, orig.subtotal, orig.descuento_importe, orig.total, req.user.id]
    )

    for (const item of origItems) {
      await pool.query(
        `INSERT INTO presupuesto_items (presupuesto_id, descripcion, cantidad, precio_unitario, subtotal)
         VALUES ($1,$2,$3,$4,$5)`,
        [newP[0].id, item.descripcion, item.cantidad, item.precio_unitario, item.subtotal]
      )
    }

    res.status(201).json(await hydrateOne(newP[0]))
  } catch (e) { next(e) }
}

// POST /api/presupuestos/bulk-delete  (solo super_admin)
exports.bulkEliminar = async (req, res, next) => {
  try {
    const { ids } = req.body
    if (!Array.isArray(ids) || ids.length === 0)
      return res.status(400).json({ error: 'Se requiere un array de ids' })
    const { rowCount } = await pool.query(
      `DELETE FROM presupuestos WHERE id = ANY($1::uuid[])`,
      [ids]
    )
    res.json({ deleted: rowCount })
  } catch (e) { next(e) }
}

// POST /api/presupuestos/:id/email
exports.enviarEmail = async (req, res, next) => {
  try {
    const { to, cc } = req.body
    if (!to) return res.status(400).json({ error: 'Falta destinatario (to)' })

    const { rows } = await pool.query(`SELECT * FROM presupuestos WHERE id = $1`, [req.params.id])
    if (!rows.length) return res.status(404).json({ error: 'Presupuesto no encontrado' })

    const p       = await hydrateOne(rows[0])
    const empresa = {
      name:    process.env.COMPANY_NAME    || 'LUVA',
      cuit:    process.env.COMPANY_CUIT    || '',
      address: process.env.COMPANY_ADDRESS || '',
      phone:   process.env.COMPANY_PHONE   || '',
      email:   process.env.COMPANY_EMAIL   || '',
    }
    const publicUrl = `${(process.env.FRONTEND_URL || 'https://facturacion.luva.ar').replace(/\/$/, '')}/p/${p.public_token}`

    await emailSvc.enviarPresupuesto(to, p, empresa, publicUrl, cc || null)
    res.json({ ok: true, sent_to: to })
  } catch (e) { next(e) }
}

// GET /api/presupuestos/publico/:token  (sin auth)
exports.obtenerPublico = async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM presupuestos WHERE public_token = $1`, [req.params.token]
    )
    if (!rows.length) return res.status(404).json({ error: 'Presupuesto no encontrado' })

    const p       = await hydrateOne(rows[0])
    const empresa = {
      name:    process.env.COMPANY_NAME    || 'LUVA',
      cuit:    process.env.COMPANY_CUIT    || '',
      address: process.env.COMPANY_ADDRESS || '',
      phone:   process.env.COMPANY_PHONE   || '',
      email:   process.env.COMPANY_EMAIL   || '',
    }
    res.json({ quote: p, company: empresa })
  } catch (e) { next(e) }
}

// POST /api/presupuestos/publico/:token/responder  (sin auth)
exports.responderPublico = async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM presupuestos WHERE public_token = $1`, [req.params.token]
    )
    if (!rows.length) return res.status(404).json({ error: 'Presupuesto no encontrado' })

    const p = rows[0]
    if (p.respuesta_publica)
      return res.status(409).json({ error: 'Este presupuesto ya fue respondido' })

    const { action, nombre, apellido, dni } = req.body
    if (!['accept', 'reject'].includes(action))
      return res.status(400).json({ error: 'Acción inválida' })
    if (!nombre || !apellido || !dni)
      return res.status(400).json({ error: 'Faltan datos del firmante (nombre, apellido, dni)' })

    const nuevoEstado  = action === 'accept' ? 'aceptado' : 'rechazado'
    const respuesta    = { accion: nuevoEstado, nombre, apellido, dni, fecha: new Date().toISOString() }

    const { rows: updated } = await pool.query(
      `UPDATE presupuestos SET estado=$1, respuesta_publica=$2 WHERE id=$3 RETURNING *`,
      [nuevoEstado, JSON.stringify(respuesta), p.id]
    )

    const hydrated = await hydrateOne(updated[0])
    const empresa  = {
      name:    process.env.COMPANY_NAME    || 'LUVA',
      cuit:    process.env.COMPANY_CUIT    || '',
      address: process.env.COMPANY_ADDRESS || '',
      phone:   process.env.COMPANY_PHONE   || '',
      email:   process.env.COMPANY_EMAIL   || '',
    }

    // Notificar al creador
    try {
      const { rows: creador } = await pool.query(`SELECT email FROM users WHERE id = $1`, [p.creado_por])
      if (creador[0]?.email) {
        await emailSvc.enviarRespuestaPresupuesto(creador[0].email, hydrated, respuesta)
      }
    } catch (emailErr) {
      console.error('[presupuestos] Error enviando notificación de respuesta:', emailErr.message)
    }

    res.json({ quote: hydrated, company: empresa })
  } catch (e) { next(e) }
}
