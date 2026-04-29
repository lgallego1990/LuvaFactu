const pool     = require('../utils/db');
const arcaSvc  = require('../services/arca');
const pdfSvc   = require('../services/pdf');
const emailSvc = require('../services/email');
const dayjs    = require('dayjs');
const { getEmpresaIds, checkOwnEmpresa } = require('../utils/tenant');

const TIPO_CBTE = { FA: 1, FB: 6, FC: 11, NCA: 3, NCB: 8, NCC: 13 };

// Helper: construye el SELECT base con JOINs a empresas y clientes
const SEL_BASE = `
  SELECT f.*,
    json_build_object('id',e.id,'razon_social',e.razon_social,'cuit',e.cuit,'user_id',e.user_id) AS empresas,
    json_build_object('id',c.id,'razon_social',c.razon_social,'cuit',c.cuit,'dni',c.dni,'email',c.email) AS clientes
  FROM facturas f
  LEFT JOIN empresas e ON e.id = f.empresa_id
  LEFT JOIN clientes c ON c.id = f.cliente_id
`;

async function listar(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const params  = [];
    const conds   = [];

    if (req.query.empresa_id) {
      params.push(req.query.empresa_id);
      conds.push(`f.empresa_id = $${params.length}`);
    } else if (!isAdmin) {
      const ids = await getEmpresaIds(req.user.id, false);
      if (!ids.length) return res.json([]);
      const ph = ids.map((_, i) => `$${params.length + i + 1}`).join(',');
      ids.forEach(id => params.push(id));
      conds.push(`f.empresa_id IN (${ph})`);
    }

    if (req.query.estado) { params.push(req.query.estado); conds.push(`f.estado = $${params.length}`); }
    if (req.query.desde)  { params.push(req.query.desde);  conds.push(`f.fecha >= $${params.length}`); }
    if (req.query.hasta)  { params.push(req.query.hasta);  conds.push(`f.fecha <= $${params.length}`); }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await pool.query(`${SEL_BASE} ${where} ORDER BY f.created_at DESC`, params);
    res.json(rows);
  } catch (e) { next(e); }
}

async function obtener(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const { rows } = await pool.query(
      `SELECT f.*,
        row_to_json(e) AS empresas,
        row_to_json(c) AS clientes
       FROM facturas f
       LEFT JOIN empresas e ON e.id = f.empresa_id
       LEFT JOIN clientes c ON c.id = f.cliente_id
       WHERE f.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Factura no encontrada' });
    const factura = rows[0];
    if (!isAdmin && factura.empresas?.user_id !== req.user.id)
      return res.status(403).json({ error: 'No tenés acceso a esta factura' });
    const { rows: items } = await pool.query('SELECT * FROM factura_items WHERE factura_id = $1', [req.params.id]);
    factura.factura_items = items;
    res.json(factura);
  } catch (e) { next(e); }
}

async function emitir(req, res, next) {
  try {
    const {
      empresa_id, cliente_id, tipo_cbte_key, concepto, fecha, items,
      fch_serv_desde, fch_serv_hasta, fch_vto_pago, observaciones, condicion_venta, cbte_asoc,
    } = req.body;

    const esNC = ['NCA', 'NCB', 'NCC'].includes(tipo_cbte_key);
    if (esNC && !cbte_asoc)
      return res.status(400).json({ error: 'Las Notas de Crédito requieren indicar el comprobante original asociado' });
    if (!items || items.length === 0)
      return res.status(400).json({ error: 'La factura debe tener al menos un ítem' });
    if (items.length > 500)
      return res.status(400).json({ error: 'Máximo 500 ítems por comprobante' });
    if ([2, 3].includes(Number(concepto)) && (!fch_serv_desde || !fch_serv_hasta || !fch_vto_pago))
      return res.status(400).json({ error: 'Para servicios (concepto 2 o 3) son obligatorios: período desde, período hasta y vencimiento de pago' });

    const hoyAR = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
    const fechaFactura = dayjs(fecha || hoyAR);
    if (fechaFactura.isAfter(dayjs(hoyAR), 'day'))
      return res.status(400).json({ error: 'La fecha de la factura no puede ser futura' });
    if (dayjs(hoyAR).diff(fechaFactura, 'day') > 5)
      return res.status(400).json({ error: 'La fecha de la factura no puede tener más de 5 días de antigüedad (límite AFIP)' });

    const isAdmin = req.user?.role === 'admin';
    const empParams = [empresa_id];
    let empWhere = 'WHERE id = $1';
    if (!isAdmin) { empParams.push(req.user.id); empWhere += ' AND user_id = $2'; }
    const { rows: empRows } = await pool.query(`SELECT * FROM empresas ${empWhere}`, empParams);
    const empresa = empRows[0];
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });
    if (!empresa.tiene_certificados) return res.status(400).json({ error: 'La empresa no tiene certificados cargados' });

    const { rows: cliRows } = await pool.query('SELECT * FROM clientes WHERE id = $1', [cliente_id]);
    const cliente = cliRows[0];
    if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });

    const tipo_cbte = TIPO_CBTE[tipo_cbte_key];
    if (!tipo_cbte) return res.status(400).json({ error: 'Tipo de comprobante inválido' });

    let ultimoResp;
    try {
      ultimoResp = await arcaSvc.ultimoComprobante(empresa, empresa.punto_venta, tipo_cbte_key);
    } catch (e) {
      return res.status(502).json({ error: `Error comunicando con ARCA: ${e.message}` });
    }

    const ultimo  = ultimoResp?.FECompUltimoAutorizadoResult?.CbteNro ?? 0;
    const nroCbte = Number(ultimo) + 1;

    let arcaResult;
    try {
      arcaResult = await arcaSvc.solicitarCAE(empresa, {
        tipo_cbte_key, concepto, cliente, fecha, items,
        fch_serv_desde: fch_serv_desde?.replace(/-/g, ''),
        fch_serv_hasta: fch_serv_hasta?.replace(/-/g, ''),
        fch_vto_pago:   fch_vto_pago?.replace(/-/g, ''),
        cbte_asoc,
      }, nroCbte);
    } catch (e) {
      return res.status(422).json({ error: e.message });
    }

    const cae_vto_iso = arcaResult.cae_vto
      ? dayjs(arcaResult.cae_vto, 'YYYYMMDD').format('YYYY-MM-DD')
      : null;

    const { rows: fRows } = await pool.query(
      `INSERT INTO facturas
         (empresa_id, cliente_id, tipo_cbte, tipo_cbte_key, punto_venta, nro_cbte,
          concepto, fecha, fch_serv_desde, fch_serv_hasta, fch_vto_pago,
          importe_neto, importe_iva, importe_total, cae, cae_vto,
          estado, observaciones, condicion_venta, cbtes_asoc, respuesta_arca, facturado_por_email)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'emitida',$17,$18,$19,$20,$21)
       RETURNING *`,
      [empresa_id, cliente_id, tipo_cbte, tipo_cbte_key, empresa.punto_venta, nroCbte,
       concepto, fecha || dayjs().format('YYYY-MM-DD'),
       fch_serv_desde||null, fch_serv_hasta||null, fch_vto_pago||null,
       arcaResult.ImpNeto, arcaResult.ImpIVA, arcaResult.ImpTotal,
       arcaResult.cae, cae_vto_iso,
       observaciones||null, condicion_venta||null,
       cbte_asoc ? JSON.stringify([cbte_asoc]) : null,
       JSON.stringify(arcaResult.respuesta_raw),
       req.user.email || null]
    );
    const factura = fRows[0];

    const itemsToInsert = items.map(item => ({
      factura_id:      factura.id,
      producto_id:     item.producto_id || null,
      descripcion:     item.descripcion,
      cantidad:        Number(item.cantidad),
      precio_unitario: Number(item.precio_unitario),
      alicuota_iva:    Number(item.alicuota_iva),
      subtotal:        Number(item.cantidad) * Number(item.precio_unitario),
    }));

    for (const it of itemsToInsert) {
      await pool.query(
        `INSERT INTO factura_items (factura_id, producto_id, descripcion, cantidad, precio_unitario, alicuota_iva, subtotal)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [it.factura_id, it.producto_id, it.descripcion, it.cantidad, it.precio_unitario, it.alicuota_iva, it.subtotal]
      );
    }

    const { respuesta_arca: _, ...facturaPublica } = factura;
    res.status(201).json({
      ok: true,
      factura:  { ...facturaPublica, items: itemsToInsert },
      cliente,
      cae:      arcaResult.cae,
      cae_vto:  cae_vto_iso,
    });
  } catch (e) { next(e); }
}

async function descargarPDF(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const { rows } = await pool.query(
      `SELECT f.*, row_to_json(e) AS empresas, row_to_json(c) AS clientes
       FROM facturas f
       LEFT JOIN empresas e ON e.id = f.empresa_id
       LEFT JOIN clientes c ON c.id = f.cliente_id
       WHERE f.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Factura no encontrada' });
    const factura = rows[0];
    if (!isAdmin && factura.empresas?.user_id !== req.user.id)
      return res.status(403).json({ error: 'No tenés acceso a esta factura' });
    const { rows: items } = await pool.query('SELECT * FROM factura_items WHERE factura_id = $1', [req.params.id]);
    factura.empresa = factura.empresas;
    factura.cliente = factura.clientes;
    factura.items   = items;
    await pdfSvc.generarPDF(factura, res);
  } catch (e) { next(e); }
}

async function previewPDF(req, res, next) {
  try {
    const { empresa_id, cliente_id, tipo_cbte_key, concepto, fecha, items,
            fch_serv_desde, fch_serv_hasta, fch_vto_pago, condicion_venta, observaciones } = req.body;
    const isAdmin = req.user?.role === 'admin';
    const empParams = [empresa_id];
    let empWhere = 'WHERE id = $1';
    if (!isAdmin) { empParams.push(req.user.id); empWhere += ' AND user_id = $2'; }
    const { rows: empRows } = await pool.query(`SELECT * FROM empresas ${empWhere}`, empParams);
    const empresa = empRows[0];
    const { rows: cliRows } = await pool.query('SELECT * FROM clientes WHERE id = $1', [cliente_id]);
    const cliente = cliRows[0];

    const sinIVA = ['FC', 'NCC'].includes(tipo_cbte_key);
    let neto = 0, ivaTotal = 0;
    for (const item of (items || [])) {
      const cant = Number(item.cantidad) || 0;
      const precio = Number(item.precio_unitario) || 0;
      const alicuota = Number(item.alicuota_iva) || 0;
      if (sinIVA) { neto += precio * cant; }
      else { const n = precio / (1 + alicuota / 100) * cant; neto += n; ivaTotal += precio * cant - n; }
    }

    const faktura = {
      tipo_cbte:     { FA:1, FB:6, FC:11, NCA:3, NCB:8, NCC:13 }[tipo_cbte_key] || 11,
      tipo_cbte_key,
      punto_venta:   empresa?.punto_venta || 1,
      nro_cbte:      9999999,
      concepto:      Number(concepto),
      fecha:         fecha || dayjs().format('YYYY-MM-DD'),
      fch_serv_desde: fch_serv_desde || null,
      fch_serv_hasta: fch_serv_hasta || null,
      fch_vto_pago:   fch_vto_pago   || null,
      importe_neto:  neto,
      importe_iva:   ivaTotal,
      importe_total: neto + ivaTotal,
      cae:           '99999999999999',
      cae_vto:       dayjs().add(10, 'day').format('YYYY-MM-DD'),
      condicion_venta,
      observaciones: observaciones || null,
      empresa:       empresa || {},
      cliente:       cliente || {},
      items:         (items || []).map(it => ({
        descripcion:     it.descripcion,
        cantidad:        Number(it.cantidad),
        precio_unitario: Number(it.precio_unitario),
        alicuota_iva:    Number(it.alicuota_iva),
      })),
    };
    pdfSvc.generarPDF(faktura, res);
  } catch (e) { next(e); }
}

async function previewEmail(req, res, next) {
  try {
    const { empresa_id, cliente_id, tipo_cbte_key, concepto, fecha, items,
            fch_serv_desde, fch_serv_hasta, fch_vto_pago, condicion_venta, observaciones } = req.body;
    const destinatario = req.user?.email;
    if (!destinatario) return res.status(400).json({ error: 'No se pudo determinar el destinatario' });

    const isAdmin = req.user?.role === 'admin';
    const empParams = [empresa_id];
    let empWhere = 'WHERE id = $1';
    if (!isAdmin) { empParams.push(req.user.id); empWhere += ' AND user_id = $2'; }
    const { rows: empRows } = await pool.query(`SELECT * FROM empresas ${empWhere}`, empParams);
    const empresa = empRows[0];
    const { rows: cliRows } = await pool.query('SELECT * FROM clientes WHERE id = $1', [cliente_id]);
    const cliente = cliRows[0];

    const sinIVA = ['FC', 'NCC'].includes(tipo_cbte_key);
    let neto = 0, ivaTotal = 0;
    for (const item of (items || [])) {
      const cant = Number(item.cantidad) || 0;
      const precio = Number(item.precio_unitario) || 0;
      const alicuota = Number(item.alicuota_iva) || 0;
      if (sinIVA) { neto += precio * cant; }
      else { const n = precio / (1 + alicuota / 100) * cant; neto += n; ivaTotal += precio * cant - n; }
    }

    const faktura = {
      tipo_cbte:     { FA:1, FB:6, FC:11, NCA:3, NCB:8, NCC:13 }[tipo_cbte_key] || 11,
      tipo_cbte_key,
      punto_venta:   empresa?.punto_venta || 1,
      nro_cbte:      9999999,
      concepto:      Number(concepto),
      fecha:         fecha || dayjs().format('YYYY-MM-DD'),
      fch_serv_desde: fch_serv_desde || null,
      fch_serv_hasta: fch_serv_hasta || null,
      fch_vto_pago:   fch_vto_pago   || null,
      importe_neto:  neto, importe_iva: ivaTotal, importe_total: neto + ivaTotal,
      cae: '99999999999999', cae_vto: dayjs().add(10, 'day').format('YYYY-MM-DD'),
      condicion_venta, observaciones: observaciones || null,
      empresa: empresa || {}, cliente: cliente || {},
      items: (items || []).map(it => ({
        descripcion: it.descripcion, cantidad: Number(it.cantidad),
        precio_unitario: Number(it.precio_unitario), alicuota_iva: Number(it.alicuota_iva),
      })),
    };
    const pdfBuffer = await pdfSvc.generarPDFBuffer(faktura);
    await emailSvc.enviarFactura(destinatario, faktura, pdfBuffer);
    res.json({ ok: true, enviado_a: destinatario });
  } catch (e) { next(e); }
}

async function enviarEmail(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const { rows } = await pool.query(
      `SELECT f.*, row_to_json(e) AS empresas, row_to_json(c) AS clientes
       FROM facturas f
       LEFT JOIN empresas e ON e.id = f.empresa_id
       LEFT JOIN clientes c ON c.id = f.cliente_id
       WHERE f.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Factura no encontrada' });
    const factura = rows[0];
    if (!isAdmin && factura.empresas?.user_id !== req.user.id)
      return res.status(403).json({ error: 'No tenés acceso a esta factura' });

    const { rows: items } = await pool.query('SELECT * FROM factura_items WHERE factura_id = $1', [req.params.id]);
    factura.empresa = factura.empresas;
    factura.cliente = factura.clientes;
    factura.items   = items;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const destBody = req.body?.destinatario?.trim();
    const destinatario = (destBody && emailRegex.test(destBody)) ? destBody : factura.clientes?.email;
    if (!destinatario || !emailRegex.test(destinatario))
      return res.status(400).json({ error: 'Email de destinatario inválido o no configurado. Actualizá los datos del cliente primero.' });
    const ccBody = req.body?.cc?.trim();
    const cc = (ccBody && emailRegex.test(ccBody)) ? ccBody : null;

    const pdfBuffer = await pdfSvc.generarPDFBuffer(factura);
    await emailSvc.enviarFactura(destinatario, factura, pdfBuffer, cc);
    res.json({ ok: true, enviado_a: destinatario, cc: cc || undefined });
  } catch (e) { next(e); }
}

async function actualizarEstado(req, res, next) {
  try {
    const ESTADOS = ['emitida', 'pagada', 'anulada', 'otro'];
    const { estado, observacion_estado } = req.body;
    if (!ESTADOS.includes(estado))
      return res.status(400).json({ error: `Estado inválido. Valores posibles: ${ESTADOS.join(', ')}` });

    const isAdmin = req.user?.role === 'admin';
    const { rows } = await pool.query('SELECT id, empresa_id, estado FROM facturas WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Factura no encontrada' });

    const ok = await checkOwnEmpresa(rows[0].empresa_id, req.user.id, isAdmin, res);
    if (!ok) return;

    if (rows[0].estado === 'otro' && !isAdmin)
      return res.status(400).json({ error: 'Esta factura está bloqueada y no puede modificarse.' });

    const updates = estado === 'otro'
      ? 'estado = $1, observacion_estado = $2'
      : 'estado = $1';
    const params = estado === 'otro'
      ? [estado, observacion_estado || null, req.params.id]
      : [estado, req.params.id];

    await pool.query(
      `UPDATE facturas SET ${updates} WHERE id = $${params.length}`,
      params
    );
    res.json({ ok: true });
  } catch (e) { next(e); }
}

module.exports = { listar, obtener, emitir, descargarPDF, enviarEmail, previewPDF, previewEmail, actualizarEstado };
