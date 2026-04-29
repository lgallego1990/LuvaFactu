const supabase = require('../utils/supabase');
const arcaSvc  = require('../services/arca');
const pdfSvc   = require('../services/pdf');
const emailSvc = require('../services/email');
const dayjs    = require('dayjs');
const { getEmpresaIds } = require('../utils/tenant');

const TIPO_CBTE = { FA: 1, FB: 6, FC: 11, NCA: 3, NCB: 8, NCC: 13 };

async function listar(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    let q = supabase.from('facturas')
      .select('*, empresas(id,razon_social,cuit,user_id), clientes(id,razon_social,cuit,dni)')
      .order('created_at', { ascending: false });

    if (req.query.empresa_id) {
      q = q.eq('empresa_id', req.query.empresa_id);
    } else if (!isAdmin) {
      // Sin filtro de empresa: limitar a las empresas del usuario
      const ids = await getEmpresaIds(req.user.id, false);
      if (!ids.length) return res.json([]);
      q = q.in('empresa_id', ids);
    }

    if (req.query.estado) q = q.eq('estado', req.query.estado);
    if (req.query.desde)  q = q.gte('fecha', req.query.desde);
    if (req.query.hasta)  q = q.lte('fecha', req.query.hasta);

    const { data, error } = await q;
    if (error) throw error;
    res.json(data);
  } catch (e) { next(e); }
}

async function obtener(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const { data, error } = await supabase.from('facturas')
      .select('*, empresas(id,razon_social,cuit,user_id), clientes(*), factura_items(*)')
      .eq('id', req.params.id).single();
    if (error || !data) return res.status(404).json({ error: 'Factura no encontrada' });
    // Verificar que la empresa de esta factura pertenece al usuario
    if (!isAdmin && data.empresas?.user_id !== req.user.id) {
      return res.status(403).json({ error: 'No tenés acceso a esta factura' });
    }
    res.json(data);
  } catch (e) { next(e); }
}

async function emitir(req, res, next) {
  try {
    const {
      empresa_id, cliente_id, tipo_cbte_key, concepto, fecha, items,
      fch_serv_desde, fch_serv_hasta, fch_vto_pago, observaciones, condicion_venta,
      cbte_asoc,
    } = req.body;

    const esNC = ['NCA', 'NCB', 'NCC'].includes(tipo_cbte_key);
    if (esNC && !cbte_asoc) {
      return res.status(400).json({ error: 'Las Notas de Crédito requieren indicar el comprobante original asociado' });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'La factura debe tener al menos un ítem' });
    }
    if (items.length > 500) {
      return res.status(400).json({ error: 'Máximo 500 ítems por comprobante' });
    }

    // Validar fechas de servicio obligatorias para concepto 2 (Servicios) y 3 (Ambos)
    if ([2, 3].includes(Number(concepto)) && (!fch_serv_desde || !fch_serv_hasta || !fch_vto_pago)) {
      return res.status(400).json({ error: 'Para servicios (concepto 2 o 3) son obligatorios: período desde, período hasta y vencimiento de pago' });
    }

    // Comparar fechas en zona horaria Argentina (UTC-3)
    const hoyAR = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
    const fechaFactura = dayjs(fecha || hoyAR);
    if (fechaFactura.isAfter(dayjs(hoyAR), 'day')) {
      return res.status(400).json({ error: 'La fecha de la factura no puede ser futura' });
    }
    if (dayjs(hoyAR).diff(fechaFactura, 'day') > 5) {
      return res.status(400).json({ error: 'La fecha de la factura no puede tener más de 5 días de antigüedad (límite AFIP)' });
    }

    const isAdmin = req.user?.role === 'admin';
    let qEmp = supabase.from('empresas').select('*').eq('id', empresa_id);
    if (!isAdmin) qEmp = qEmp.eq('user_id', req.user.id);
    const { data: empresa, error: eErr } = await qEmp.single();
    if (eErr || !empresa) return res.status(404).json({ error: 'Empresa no encontrada' });
    if (!empresa.tiene_certificados) return res.status(400).json({ error: 'La empresa no tiene certificados cargados' });

    const { data: cliente, error: cErr } = await supabase.from('clientes').select('*').eq('id', cliente_id).single();
    if (cErr || !cliente) return res.status(404).json({ error: 'Cliente no encontrado' });

    const tipo_cbte = TIPO_CBTE[tipo_cbte_key];
    if (!tipo_cbte) return res.status(400).json({ error: 'Tipo de comprobante inválido' });

    let ultimoResp;
    try {
      ultimoResp = await arcaSvc.ultimoComprobante(empresa, empresa.punto_venta, tipo_cbte_key);
    } catch (e) {
      return res.status(502).json({ error: `Error comunicando con ARCA: ${e.message}` });
    }

    const ultimo = ultimoResp?.FECompUltimoAutorizadoResult?.CbteNro ?? 0;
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
      // No exponer la respuesta ARCA raw al cliente (contiene tokens internos)
      return res.status(422).json({ error: e.message });
    }

    const cae_vto_iso = arcaResult.cae_vto
      ? dayjs(arcaResult.cae_vto, 'YYYYMMDD').format('YYYY-MM-DD')
      : null;

    const { data: factura, error: fErr } = await supabase.from('facturas').insert({
      empresa_id,
      cliente_id,
      tipo_cbte,
      tipo_cbte_key,
      punto_venta:     empresa.punto_venta,
      nro_cbte:        nroCbte,
      concepto,
      fecha:           fecha || dayjs().format('YYYY-MM-DD'),
      fch_serv_desde:  fch_serv_desde || null,
      fch_serv_hasta:  fch_serv_hasta || null,
      fch_vto_pago:    fch_vto_pago   || null,
      importe_neto:    arcaResult.ImpNeto,
      importe_iva:     arcaResult.ImpIVA,
      importe_total:   arcaResult.ImpTotal,
      cae:             arcaResult.cae,
      cae_vto:         cae_vto_iso,
      estado:              'emitida',
      observaciones:       observaciones || null,
      condicion_venta:     condicion_venta || null,
      cbtes_asoc:          cbte_asoc ? [cbte_asoc] : null,
      respuesta_arca:      arcaResult.respuesta_raw,
      facturado_por_email: req.user.email || null,
    }).select('*').single();

    if (fErr) throw fErr;

    const itemsToInsert = items.map(item => ({
      factura_id:      factura.id,
      producto_id:     item.producto_id || null,
      descripcion:     item.descripcion,
      cantidad:        Number(item.cantidad),
      precio_unitario: Number(item.precio_unitario),
      alicuota_iva:    Number(item.alicuota_iva),
      subtotal:        Number(item.cantidad) * Number(item.precio_unitario),
    }));

    const { error: iErr } = await supabase.from('factura_items').insert(itemsToInsert);
    if (iErr) throw iErr;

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
    const { data: factura, error } = await supabase.from('facturas')
      .select('*, empresas(*), clientes(*), factura_items(*)')
      .eq('id', req.params.id).single();
    if (error || !factura) return res.status(404).json({ error: 'Factura no encontrada' });
    if (!isAdmin && factura.empresas?.user_id !== req.user.id)
      return res.status(403).json({ error: 'No tenés acceso a esta factura' });

    factura.empresa = factura.empresas;
    factura.cliente = factura.clientes;
    factura.items   = factura.factura_items;
    await pdfSvc.generarPDF(factura, res);
  } catch (e) { next(e); }
}

async function previewPDF(req, res, next) {
  try {
    const { empresa_id, cliente_id, tipo_cbte_key, concepto, fecha, items,
            fch_serv_desde, fch_serv_hasta, fch_vto_pago,
            condicion_venta, observaciones } = req.body;

    const isAdmin = req.user?.role === 'admin';
    let qEmp = supabase.from('empresas').select('*').eq('id', empresa_id);
    if (!isAdmin) qEmp = qEmp.eq('user_id', req.user.id);
    const { data: empresa } = await qEmp.single();
    const { data: cliente } = await supabase.from('clientes').select('*').eq('id', cliente_id).single();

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

    // Enviar siempre al email del usuario autenticado, no a una dirección arbitraria del body
    const destinatario = req.user?.email;
    if (!destinatario) return res.status(400).json({ error: 'No se pudo determinar el destinatario' });

    const isAdmin2 = req.user?.role === 'admin';
    let qEmp2 = supabase.from('empresas').select('*').eq('id', empresa_id);
    if (!isAdmin2) qEmp2 = qEmp2.eq('user_id', req.user.id);
    const { data: empresa } = await qEmp2.single();
    const { data: cliente } = await supabase.from('clientes').select('*').eq('id', cliente_id).single();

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

    const pdfBuffer = await pdfSvc.generarPDFBuffer(faktura);
    await emailSvc.enviarFactura(destinatario, faktura, pdfBuffer);
    res.json({ ok: true, enviado_a: destinatario });
  } catch (e) { next(e); }
}

async function enviarEmail(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    const { data: factura, error } = await supabase.from('facturas')
      .select('*, empresas(*), clientes(*), factura_items(*)')
      .eq('id', req.params.id).single();
    if (error || !factura) return res.status(404).json({ error: 'Factura no encontrada' });
    if (!isAdmin && factura.empresas?.user_id !== req.user.id)
      return res.status(403).json({ error: 'No tenés acceso a esta factura' });

    factura.empresa = factura.empresas;
    factura.cliente = factura.clientes;
    factura.items   = factura.factura_items;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Permitir destinatario del body (override), pero siempre validado.
    // Fallback al email del cliente en la BD.
    const destBody = req.body?.destinatario?.trim();
    const destinatario = (destBody && emailRegex.test(destBody)) ? destBody : factura.clientes?.email;
    if (!destinatario || !emailRegex.test(destinatario)) {
      return res.status(400).json({ error: 'Email de destinatario inválido o no configurado. Actualizá los datos del cliente primero.' });
    }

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
    if (!ESTADOS.includes(estado)) {
      return res.status(400).json({ error: `Estado inválido. Valores posibles: ${ESTADOS.join(', ')}` });
    }

    const isAdmin = req.user?.role === 'admin';
    const { data: factura, error: fetchErr } = await supabase.from('facturas')
      .select('id, empresa_id, estado')
      .eq('id', req.params.id).single();
    if (fetchErr || !factura) return res.status(404).json({ error: 'Factura no encontrada' });

    // Primero ownership (evita filtrar info de facturas ajenas por estado)
    const ok = await require('../utils/tenant').checkOwnEmpresa(factura.empresa_id, req.user.id, isAdmin, res);
    if (!ok) return;

    if (factura.estado === 'otro' && !isAdmin) {
      return res.status(400).json({ error: 'Esta factura está bloqueada y no puede modificarse.' });
    }

    const updates = { estado };
    if (estado === 'otro') updates.observacion_estado = observacion_estado || null;

    const { error } = await supabase.from('facturas').update(updates).eq('id', req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
}

module.exports = { listar, obtener, emitir, descargarPDF, enviarEmail, previewPDF, previewEmail, actualizarEstado };
