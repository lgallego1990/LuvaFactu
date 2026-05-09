const PDFDocument = require('pdfkit');
const QRCode      = require('qrcode');
const dayjs       = require('dayjs');
const path        = require('path');
const fs          = require('fs');

// Genera el QR oficial de AFIP según RG 4291 Anexo II
async function generarQRAfip(factura) {
  const cli = factura.cliente || {};
  const emp = factura.empresa || {};

  const cuitNum = cli.cuit ? Number(String(cli.cuit).replace(/\D/g, '')) : 0;
  const dniNum  = cli.dni  ? Number(String(cli.dni ).replace(/\D/g, '')) : 0;
  let tipoDocRec, nroDocRec;
  if (cuitNum > 0)     { tipoDocRec = 80; nroDocRec = cuitNum; }
  else if (dniNum > 0) { tipoDocRec = 96; nroDocRec = dniNum; }
  else                 { tipoDocRec = 99; nroDocRec = 0; }

  const data = {
    ver:        1,
    fecha:      factura.fecha || '',
    cuit:       Number(String(emp.cuit || '').replace(/\D/g, '')),
    ptoVta:     Number(factura.punto_venta),
    tipoCmp:    Number(factura.tipo_cbte),
    nroCmp:     Number(factura.nro_cbte),
    importe:    Number(Number(factura.importe_total).toFixed(2)),
    moneda:     'PES',
    ctz:        1,
    tipoDocRec,
    nroDocRec,
    tipoCodAut: 'E',
    codAut:     parseInt(factura.cae, 10),
  };

  const b64 = Buffer.from(JSON.stringify(data)).toString('base64');
  const url  = `https://serviciosweb.afip.gob.ar/genericos/comprobantes/cae.aspx?p=${b64}`;
  // toDataURL retorna "data:image/png;base64,..." — extraemos el buffer PNG explícitamente
  // 'L' = menor corrección de errores → QR menos denso → más escaneable a menor tamaño
  // width:400 = alta resolución para que no se pixele al imprimir
  const dataUrl = await QRCode.toDataURL(url, { width: 400, margin: 1, errorCorrectionLevel: 'L' });
  const pngBase64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  const pngBuffer = Buffer.from(pngBase64, 'base64');
  return pngBuffer;
}

const TIPO_NOMBRE = {
  FA:  'FACTURA',        FB:  'FACTURA',        FC:  'FACTURA',
  NCA: 'NOTA DE CRÉDITO', NCB: 'NOTA DE CRÉDITO', NCC: 'NOTA DE CRÉDITO',
};

const COPIAS    = ['ORIGINAL', 'DUPLICADO', 'TRIPLICADO'];
const LOGO_PATH = path.join(__dirname, '../assets/logo.png');

function fmtMoney(n) {
  return new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);
}

function fmtFecha(str) {
  if (!str) return '';
  const d = str.length === 8 ? dayjs(str, 'YYYYMMDD') : dayjs(str);
  return d.isValid() ? d.format('DD/MM/YYYY') : '';
}

function drawWatermark(doc, PAGE_W, PAGE_H) {
  if (fs.existsSync(LOGO_PATH)) {
    try {
      doc.save();
      doc.opacity(0.07);
      doc.image(LOGO_PATH, PAGE_W / 2 - 170, PAGE_H / 2 - 75, { width: 340 });
      doc.restore();
    } catch (_) {}
  }
}

function drawTableHeader(doc, C, y) {
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#000000');
  doc.text('Código',              C.cod.x,  y, { width: C.cod.w  });
  doc.text('Producto / Servicio', C.desc.x, y, { width: C.desc.w });
  doc.text('Cantidad',            C.cant.x, y, { width: C.cant.w, align: 'right' });
  doc.text('U. Medida',           C.umes.x, y, { width: C.umes.w, align: 'right' });
  doc.text('Precio Unit.',        C.pu.x,   y, { width: C.pu.w,   align: 'right' });
  doc.text('% Bonif',             C.bonp.x, y, { width: C.bonp.w, align: 'right' });
  doc.text('Imp. Bonif.',         C.boni.x, y, { width: C.boni.w, align: 'right' });
  doc.text('Subtotal',            C.sub.x,  y, { width: C.sub.w,  align: 'right' });
  doc.lineWidth(1).strokeColor('#000000');
  doc.moveTo(C.cod.x, y + 11).lineTo(C.sub.x + C.sub.w, y + 11).stroke();
  return y + 14;
}

function drawFooter(doc, factura, L, R, W, MID, PAGE_H, qrBuffer) {
  const yPie = PAGE_H - 105; // footer más alto para dar espacio al QR escaneable
  const QR_SIZE = 80;        // 80 puntos ≈ 28mm — tamaño mínimo para escanear

  doc.lineWidth(1).strokeColor('#000000');
  doc.moveTo(L, yPie).lineTo(R, yPie).stroke();

  // Fondo blanco explícito bajo el QR para garantizar contraste
  doc.rect(L, yPie + 4, QR_SIZE + 2, QR_SIZE + 2).fill('#ffffff');

  // QR code oficial AFIP
  if (qrBuffer) {
    try {
      doc.image(qrBuffer, L + 1, yPie + 5, { width: QR_SIZE, height: QR_SIZE });
    } catch (e) {
      console.error('[QR] Error al insertar imagen en PDF:', e.message);
      doc.rect(L, yPie + 5, QR_SIZE, QR_SIZE).stroke();
      doc.font('Helvetica').fontSize(6).fillColor('#888888')
         .text('QR', L + QR_SIZE / 2 - 5, yPie + QR_SIZE / 2 - 3, { lineBreak: false });
    }
  } else {
    doc.rect(L, yPie + 5, QR_SIZE, QR_SIZE).stroke();
    doc.font('Helvetica').fontSize(6).fillColor('#888888')
       .text('QR', L + QR_SIZE / 2 - 5, yPie + QR_SIZE / 2 - 3, { lineBreak: false });
  }

  // ARCA label — a la derecha del QR
  const xArc = L + QR_SIZE + 10;
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#000000')
     .text('ARCA', xArc, yPie + 6, { lineBreak: false });
  doc.font('Helvetica').fontSize(6.5)
     .text('AGENCIA DE RECAUDACIÓN', xArc, yPie + 18, { lineBreak: false });
  doc.text('Y CONTROL ADUANERO',     xArc, yPie + 26, { lineBreak: false });

  // CAE (derecha)
  const xCae = MID + 30;
  doc.font('Helvetica').fontSize(8)
     .text(`CAE N°: ${factura.cae || ''}`,                       xCae, yPie + 6,  { width: R - xCae, lineBreak: false })
     .text(`Fecha de Vto. de CAE: ${fmtFecha(factura.cae_vto)}`, xCae, yPie + 20, { width: R - xCae, lineBreak: false });
  doc.font('Helvetica-Bold').fontSize(7.5)
     .text('Comprobante Autorizado', xCae, yPie + 34, { width: R - xCae, lineBreak: false });

  // Disclaimer
  doc.font('Helvetica').fontSize(6.5).fillColor('#444444')
     .text(
       'Esta Agencia no se responsabiliza por los datos ingresados en el detalle de la operación',
       L, yPie + 90, { width: W, align: 'center', lineBreak: false }
     );
}

function renderPage(doc, factura, copia, qrBuffer) {
  const PAGE_W = doc.page.width;
  const PAGE_H = doc.page.height;
  const L      = 40;
  const R      = PAGE_W - 40;
  const W      = R - L;
  const MID    = PAGE_W / 2;
  // Safe bottom: leave room for footer (105px) + 20px buffer
  const CONTENT_BOTTOM = PAGE_H - 125;

  const emp    = factura.empresa || {};
  const cli    = factura.cliente  || {};
  const LETRA  = (factura.tipo_cbte_key || '').slice(-1) || '?';
  const sinIVA = ['FC', 'NCC'].includes(factura.tipo_cbte_key);

  // ── WATERMARK ────────────────────────────────────────────────
  drawWatermark(doc, PAGE_W, PAGE_H);

  // ── COPIA LABEL ──────────────────────────────────────────────
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#000000');
  doc.text(copia, L, 20, { width: W, align: 'center' });

  // ── HEADER ───────────────────────────────────────────────────
  const BOX_Y    = 38;
  const BOX_SIZE = 82;
  const BOX_X    = MID - 35;

  doc.lineWidth(1).strokeColor('#000000');
  doc.rect(BOX_X, BOX_Y, 70, BOX_SIZE).stroke();
  doc.font('Helvetica-Bold').fontSize(40).fillColor('#000000')
    .text(LETRA, BOX_X, BOX_Y + 13, { width: 70, align: 'center' });
  const tipoCod = String(factura.tipo_cbte || 0).padStart(3, '0');
  doc.font('Helvetica').fontSize(8)
    .text(`COD. ${tipoCod}`, BOX_X, BOX_Y + 58, { width: 70, align: 'center' });

  // Columna izquierda: emisor
  const colLeftW = BOX_X - L - 8;
  let yL = BOX_Y;
  if (fs.existsSync(LOGO_PATH)) {
    try {
      doc.image(LOGO_PATH, L, yL, { height: 38, fit: [colLeftW, 38] });
      yL += 44;
    } catch (_) {}
  }
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#000000')
    .text(emp.razon_social || '', L, yL, { width: colLeftW });
  yL += 13;
  doc.font('Helvetica').fontSize(7.5)
    .text(`Domicilio Comercial: ${emp.domicilio || ''}`,          L, yL, { width: colLeftW });
  yL += 10;
  doc.text(`Condición frente al IVA: ${emp.condicion_iva || ''}`, L, yL, { width: colLeftW });

  // Columna derecha: tipo + nros
  const xR        = BOX_X + 70 + 8;
  const colRightW = R - xR;

  doc.font('Helvetica-Bold').fontSize(13).fillColor('#000000')
    .text(TIPO_NOMBRE[factura.tipo_cbte_key] || 'FACTURA', xR, BOX_Y, { width: colRightW });
  doc.font('Helvetica').fontSize(8)
    .text(
      `Punto de Venta: ${String(factura.punto_venta || 0).padStart(5, '0')}   Comp. Nro: ${String(factura.nro_cbte || 0).padStart(8, '0')}`,
      xR, BOX_Y + 17, { width: colRightW }
    )
    .text(`Fecha de Emisión: ${fmtFecha(factura.fecha)}`,   xR, BOX_Y + 28, { width: colRightW })
    .text(`Concepto: ${factura.concepto === 1 ? 'Productos' : factura.concepto === 2 ? 'Servicios' : 'Productos y Servicios'}`,
      xR, BOX_Y + 39, { width: colRightW }
    )
    .text(`CUIT: ${emp.cuit || ''}`,                         xR, BOX_Y + 50, { width: colRightW })
    .text(`Ingresos Brutos: ${emp.ingresos_brutos || emp.cuit || ''}`,
      xR, BOX_Y + 61, { width: colRightW }
    )
    .text(`Fecha de Inicio de Actividades: ${fmtFecha(emp.fecha_inicio_actividades)}`,
      xR, BOX_Y + 72, { width: colRightW }
    );

  // ── SEPARADOR 1 ──────────────────────────────────────────────
  const yLine1 = BOX_Y + BOX_SIZE + 10;
  doc.lineWidth(1).strokeColor('#000000');
  doc.moveTo(L, yLine1).lineTo(R, yLine1).stroke();

  // ── SECCIÓN RECEPTOR ─────────────────────────────────────────
  let yRec = yLine1 + 6;

  if (factura.concepto !== 1) {
    doc.font('Helvetica').fontSize(8)
      .text(`Período Facturado Desde: ${fmtFecha(factura.fch_serv_desde)}   Hasta: ${fmtFecha(factura.fch_serv_hasta)}`,
        L, yRec, { continued: true }
      )
      .text(`   Fecha de Vto. para el pago: ${fmtFecha(factura.fch_vto_pago)}`, { align: 'left' });
    yRec += 11;
  }

  const docId = cli.cuit || cli.dni || '0';
  doc.font('Helvetica').fontSize(8)
    .text(`CUIT: ${docId}`, L, yRec, { continued: true })
    .text(`   Apellido y Nombre / Razón Social: ${cli.razon_social || ''}`, { align: 'left' });
  yRec += 11;

  doc.text(`Condición frente al IVA: ${cli.condicion_iva || ''}`, L, yRec, { continued: true })
    .text(`   Domicilio: ${cli.domicilio || ''}`, { align: 'left' });
  yRec += 11;

  if (factura.condicion_venta) {
    doc.text(`Condición de venta: ${factura.condicion_venta}`, L, yRec);
    yRec += 11;
  }

  // Comprobante asociado (Notas de Crédito)
  const cbteAsocArr = factura.cbtes_asoc;
  if (cbteAsocArr && cbteAsocArr.length > 0) {
    const asoc    = cbteAsocArr[0];
    const asocNro = `${String(asoc.punto_venta || 0).padStart(4, '0')}-${String(asoc.nro_cbte || 0).padStart(8, '0')}`;
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000')
       .text(
         `Comprobante Asociado: ${asoc.tipo_cbte_key} ${asocNro}${asoc.fecha ? '  —  ' + fmtFecha(asoc.fecha) : ''}`,
         L, yRec
       );
    yRec += 11;
  }

  // ── SEPARADOR 2 ──────────────────────────────────────────────
  const yLine2 = yRec + 4;
  doc.lineWidth(1).strokeColor('#000000');
  doc.moveTo(L, yLine2).lineTo(R, yLine2).stroke();

  // ── TABLA DE ÍTEMS ───────────────────────────────────────────
  const C = {
    cod:  { x: L,       w: 33  },
    desc: { x: L + 33,  w: 172 },
    cant: { x: L + 205, w: 46  },
    umes: { x: L + 251, w: 48  },
    pu:   { x: L + 299, w: 63  },
    bonp: { x: L + 362, w: 38  },
    boni: { x: L + 400, w: 55  },
    sub:  { x: L + 455, w: 60  },
  };

  let yItem = drawTableHeader(doc, C, yLine2 + 6);

  doc.font('Helvetica').fontSize(8).fillColor('#000000');

  for (const item of (factura.items || [])) {
    const subtotal = Number(item.cantidad) * Number(item.precio_unitario);
    const descH    = doc.heightOfString(item.descripcion || '', { width: C.desc.w });
    const rowH     = Math.max(14, descH) + 5;

    // Salto de página si el renglón no entra
    if (yItem + rowH > CONTENT_BOTTOM) {
      drawFooter(doc, factura, L, R, W, MID, PAGE_H, qrBuffer);
      doc.addPage();
      drawWatermark(doc, PAGE_W, PAGE_H);
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#000000')
         .text(`${copia} (cont.)`, L, 20, { width: W, align: 'center' });
      doc.lineWidth(1).strokeColor('#000000');
      yItem = drawTableHeader(doc, C, 35);
      doc.font('Helvetica').fontSize(8).fillColor('#000000');
    }

    doc.text('',                             C.cod.x,  yItem, { width: C.cod.w  });
    doc.text(item.descripcion || '',         C.desc.x, yItem, { width: C.desc.w });
    doc.text(
      new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2 }).format(item.cantidad),
      C.cant.x, yItem, { width: C.cant.w, align: 'right' }
    );
    doc.text('unidades',                     C.umes.x, yItem, { width: C.umes.w, align: 'right' });
    doc.text(fmtMoney(item.precio_unitario), C.pu.x,   yItem, { width: C.pu.w,   align: 'right' });
    doc.text('0,00',                         C.bonp.x, yItem, { width: C.bonp.w, align: 'right' });
    doc.text('0,00',                         C.boni.x, yItem, { width: C.boni.w, align: 'right' });
    doc.text(fmtMoney(subtotal),             C.sub.x,  yItem, { width: C.sub.w,  align: 'right' });

    doc.moveTo(L, yItem + rowH - 2).lineTo(R, yItem + rowH - 2)
       .lineWidth(0.3).strokeColor('#cccccc').stroke();

    yItem += rowH;
  }

  doc.lineWidth(1).strokeColor('#000000');
  doc.moveTo(L, yItem).lineTo(R, yItem).stroke();

  // ── TOTALES ──────────────────────────────────────────────────
  // Salto de página si totales + mínimo de espacio no entran
  if (yItem + 8 + 65 > CONTENT_BOTTOM) {
    drawFooter(doc, factura, L, R, W, MID, PAGE_H, qrBuffer);
    doc.addPage();
    drawWatermark(doc, PAGE_W, PAGE_H);
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#000000')
       .text(`${copia} (cont.)`, L, 20, { width: W, align: 'center' });
    yItem = 35;
  }

  let yTot   = yItem + 8;
  const xLbl = R - 178;
  const xVal = R - 70;
  const wVal = 70;

  doc.font('Helvetica').fontSize(9).fillColor('#000000');

  if (!sinIVA && Number(factura.importe_iva) > 0) {
    doc.text('Subtotal:',         xLbl, yTot)
       .text(`$ ${fmtMoney(factura.importe_neto)}`,  xVal, yTot, { width: wVal, align: 'right' });
    yTot += 13;
    doc.text('IVA:',              xLbl, yTot)
       .text(`$ ${fmtMoney(factura.importe_iva)}`,   xVal, yTot, { width: wVal, align: 'right' });
    yTot += 13;
  } else {
    doc.text('Subtotal:',         xLbl, yTot)
       .text(`$ ${fmtMoney(factura.importe_total)}`, xVal, yTot, { width: wVal, align: 'right' });
    yTot += 13;
  }

  doc.text('Importe Otros Tributos:', xLbl, yTot)
     .text('$ 0,00',                  xVal, yTot, { width: wVal, align: 'right' });
  yTot += 13;

  doc.font('Helvetica-Bold').fontSize(10)
    .text('Importe Total:',       xLbl, yTot)
    .text(`$ ${fmtMoney(factura.importe_total)}`,    xVal, yTot, { width: wVal, align: 'right' });

  // ── OBSERVACIONES ────────────────────────────────────────────
  if (factura.observaciones) {
    const obsText = String(factura.observaciones).slice(0, 2000);
    yTot += 20;

    // Salto de página si las obs no entran
    const obsH = doc.font('Helvetica').fontSize(8).heightOfString(obsText, { width: W });
    if (yTot + 11 + obsH > CONTENT_BOTTOM) {
      drawFooter(doc, factura, L, R, W, MID, PAGE_H, qrBuffer);
      doc.addPage();
      drawWatermark(doc, PAGE_W, PAGE_H);
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#000000')
         .text(`${copia} (cont.)`, L, 20, { width: W, align: 'center' });
      yTot = 35;
    }

    doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000')
       .text('Observaciones:', L, yTot);
    yTot += 11;
    doc.font('Helvetica').fontSize(8)
       .text(obsText, L, yTot, { width: W });
  }

  // ── PIE DE PÁGINA (última página de esta copia) ───────────────
  drawFooter(doc, factura, L, R, W, MID, PAGE_H, qrBuffer);
  // Reset cursor para que pdfkit no lleve texto a la siguiente página
  doc.y = 10;
}

async function generarPDF(factura, res) {
  const qrBuffer = await generarQRAfip(factura).catch(() => null);

  const doc = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: false });

  const nroFmt    = String(factura.nro_cbte).padStart(8, '0');
  const pvFmt     = String(factura.punto_venta || 1).padStart(4, '0');
  const fechaFmt  = (factura.fecha || '').replace(/-/g, '');
  const clienteRaw = (factura.cliente?.razon_social || 'CLIENTE').toUpperCase();
  const clienteFmt = clienteRaw.replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const filename  = `LUVAFC-${clienteFmt}-${fechaFmt}-${pvFmt}-${nroFmt}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  for (const copia of COPIAS) {
    doc.addPage();
    renderPage(doc, factura, copia, qrBuffer);
  }

  doc.end();
}

async function generarPDFBuffer(factura) {
  const qrBuffer = await generarQRAfip(factura).catch(() => null);

  return new Promise((resolve, reject) => {
    const doc    = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: false });
    const chunks = [];
    doc.on('data',  c   => chunks.push(c));
    doc.on('end',   ()  => resolve(Buffer.concat(chunks)));
    doc.on('error', err => reject(err));

    for (const copia of COPIAS) {
      doc.addPage();
      renderPage(doc, factura, copia, qrBuffer);
    }

    doc.end();
  });
}

module.exports = { generarPDF, generarPDFBuffer };
