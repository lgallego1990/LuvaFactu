const pool    = require('../utils/db')
const arcaSvc = require('../services/arca')
const fs      = require('fs')
const path    = require('path')

const CERTS_PATH = process.env.CERTS_PATH || '/app/certs'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function validarUUID(id, res) {
  if (!UUID_RE.test(id)) { res.status(400).json({ error: 'ID de empresa inválido' }); return false }
  return true
}

const SAFE_COLS = `id, razon_social, cuit, punto_venta, condicion_iva, domicilio, email, telefono,
  production, tiene_certificados, activa, ingresos_brutos, fecha_inicio_actividades, created_at, updated_at`

function isSuperAdmin(req) { return req.user?.role === 'super_admin' }

// Verifica que el usuario tenga cualquier permiso sobre la empresa
async function tienePermiso(empresaId, userId) {
  const { rows } = await pool.query(
    'SELECT permiso FROM user_empresa_permisos WHERE user_id = $1 AND empresa_id = $2',
    [userId, empresaId]
  )
  return rows[0] || null // null = sin acceso, o { permiso: 'read'|'write'|'readwrite' }
}

async function listar(req, res, next) {
  try {
    let query, params = []
    if (isSuperAdmin(req)) {
      query = `SELECT ${SAFE_COLS} FROM empresas WHERE activa = true ORDER BY razon_social`
    } else {
      query = `SELECT e.id, e.razon_social, e.cuit, e.punto_venta, e.condicion_iva, e.domicilio,
                      e.email, e.telefono, e.production, e.tiene_certificados, e.activa,
                      e.ingresos_brutos, e.fecha_inicio_actividades, e.created_at, e.updated_at
               FROM empresas e
               INNER JOIN user_empresa_permisos uep ON e.id = uep.empresa_id AND uep.user_id = $1
               WHERE e.activa = true ORDER BY e.razon_social`
      params = [req.user.id]
    }
    const { rows } = await pool.query(query, params)
    res.json(rows)
  } catch (e) { next(e) }
}

async function obtener(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
    if (!isSuperAdmin(req)) {
      const perm = await tienePermiso(req.params.id, req.user.id)
      if (!perm) return res.status(404).json({ error: 'Empresa no encontrada' })
    }
    const { rows } = await pool.query(`SELECT ${SAFE_COLS} FROM empresas WHERE id = $1`, [req.params.id])
    if (!rows[0]) return res.status(404).json({ error: 'Empresa no encontrada' })
    res.json(rows[0])
  } catch (e) { next(e) }
}

async function crear(req, res, next) {
  try {
    const { razon_social, cuit, punto_venta, condicion_iva, domicilio, email, telefono,
            production, ingresos_brutos, fecha_inicio_actividades } = req.body
    const { rows } = await pool.query(
      `INSERT INTO empresas
         (razon_social, cuit, punto_venta, condicion_iva, domicilio, email, telefono,
          production, ingresos_brutos, fecha_inicio_actividades, user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING ${SAFE_COLS}`,
      [razon_social, cuit, punto_venta, condicion_iva||'RI', domicilio||null, email||null,
       telefono||null, !!production, ingresos_brutos||null, fecha_inicio_actividades||null, req.user.id]
    )
    const empresa = rows[0]

    // Auto-asignar la empresa recién creada al usuario con readwrite (excepto super_admin)
    if (!isSuperAdmin(req)) {
      await pool.query(
        `INSERT INTO user_empresa_permisos (user_id, empresa_id, permiso)
         VALUES ($1, $2, 'readwrite') ON CONFLICT (user_id, empresa_id) DO NOTHING`,
        [req.user.id, empresa.id]
      )
    }

    res.status(201).json(empresa)
  } catch (e) { next(e) }
}

async function actualizar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return

    if (!isSuperAdmin(req)) {
      const perm = await tienePermiso(req.params.id, req.user.id)
      if (!perm) return res.status(404).json({ error: 'Empresa no encontrada' })
      if (perm.permiso === 'read') return res.status(403).json({ error: 'Solo tenés permiso de lectura para esta empresa' })
    }

    const { razon_social, cuit, punto_venta, condicion_iva, domicilio, email, telefono,
            production, activa, ingresos_brutos, fecha_inicio_actividades } = req.body
    const { rows } = await pool.query(
      `UPDATE empresas
       SET razon_social=$1, cuit=$2, punto_venta=$3, condicion_iva=$4, domicilio=$5, email=$6,
           telefono=$7, production=$8, activa=$9, ingresos_brutos=$10,
           fecha_inicio_actividades=$11, updated_at=now()
       WHERE id=$12 RETURNING ${SAFE_COLS}`,
      [razon_social, cuit, punto_venta, condicion_iva, domicilio||null, email||null,
       telefono||null, !!production, activa, ingresos_brutos||null,
       fecha_inicio_actividades||null, req.params.id]
    )
    if (!rows[0]) return res.status(404).json({ error: 'Empresa no encontrada' })
    res.json(rows[0])
  } catch (e) { next(e) }
}

async function eliminar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return
    for (const ext of ['.crt', '.key']) {
      const fp = path.join(CERTS_PATH, `${req.params.id}${ext}`)
      if (fs.existsSync(fp)) fs.unlinkSync(fp)
    }
    await pool.query('DELETE FROM empresas WHERE id = $1', [req.params.id])
    res.json({ ok: true })
  } catch (e) { next(e) }
}

async function subirCertificados(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return

    if (!isSuperAdmin(req)) {
      const perm = await tienePermiso(req.params.id, req.user.id)
      if (!perm) return res.status(403).json({ error: 'No tenés acceso a esta empresa' })
      if (perm.permiso === 'read') return res.status(403).json({ error: 'Solo tenés permiso de lectura para esta empresa' })
    }

    if (!req.files?.cert || !req.files?.key)
      return res.status(400).json({ error: 'Se requieren los archivos cert (.crt) y key (.key)' })
    const { rows } = await pool.query(`SELECT id FROM empresas WHERE id = $1`, [req.params.id])
    if (!rows[0]) return res.status(403).json({ error: 'Empresa no encontrada' })

    const certContent = req.files.cert[0].buffer.toString('utf8').trim()
    const keyContent  = req.files.key[0].buffer.toString('utf8').trim()
    if (!certContent.startsWith('-----BEGIN CERTIFICATE-----'))
      return res.status(400).json({ error: 'El archivo de certificado no es un PEM válido (.crt)' })
    if (!keyContent.startsWith('-----BEGIN') || !keyContent.includes('PRIVATE KEY'))
      return res.status(400).json({ error: 'El archivo de clave privada no es un PEM válido (.key)' })

    fs.mkdirSync(CERTS_PATH, { recursive: true })
    fs.writeFileSync(path.join(CERTS_PATH, `${req.params.id}.crt`), req.files.cert[0].buffer)
    fs.writeFileSync(path.join(CERTS_PATH, `${req.params.id}.key`), req.files.key[0].buffer)
    await pool.query('UPDATE empresas SET tiene_certificados = true WHERE id = $1', [req.params.id])
    res.json({ ok: true, mensaje: 'Certificados guardados correctamente' })
  } catch (e) { next(e) }
}

async function testArca(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return

    if (!isSuperAdmin(req)) {
      const perm = await tienePermiso(req.params.id, req.user.id)
      if (!perm) return res.status(404).json({ error: 'Empresa no encontrada' })
    }

    const { rows } = await pool.query(`SELECT * FROM empresas WHERE id = $1`, [req.params.id])
    const empresa = rows[0]
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' })
    if (!empresa.tiene_certificados) return res.status(400).json({ error: 'La empresa no tiene certificados cargados' })
    const result = await arcaSvc.dummy(empresa)
    res.json({ ok: true, respuesta: result })
  } catch (e) { next(e) }
}

module.exports = { listar, obtener, crear, actualizar, eliminar, subirCertificados, testArca }
