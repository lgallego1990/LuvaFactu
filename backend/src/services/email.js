const nodemailer = require('nodemailer');

function createTransport() {
  return nodemailer.createTransport({
    host:   process.env.SMTP_HOST,
    port:   Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

/**
 * Envía la factura por email con el PDF adjunto.
 * @param {string} destinatario - email del receptor
 * @param {object} factura - datos de la factura (con empresa, cliente)
 * @param {Buffer} pdfBuffer - PDF generado en memoria
 */
async function enviarFactura(destinatario, factura, pdfBuffer) {
  if (!destinatario || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinatario)) {
    throw new Error('Email de destinatario inválido');
  }
  const transporter = createTransport();

  const nro = `${String(factura.punto_venta).padStart(4,'0')}-${String(factura.nro_cbte).padStart(8,'0')}`;
  const fecha = factura.fecha ? factura.fecha.replace(/-/g,'') : '';
  const filename = `LUVA${factura.tipo_cbte_key}${String(factura.nro_cbte).padStart(8,'0')}-${fecha}.pdf`;

  const emisor = factura.empresa?.razon_social || 'LUVA';

  await transporter.sendMail({
    from:    process.env.SMTP_FROM || `"Facturador LUVA" <${process.env.SMTP_USER}>`,
    to:      destinatario,
    cc:      process.env.EMAIL_CC || undefined,
    subject: `${factura.tipo_cbte_key} ${nro} — ${emisor}`,
    text: [
      `Se adjunta el comprobante ${factura.tipo_cbte_key} Nº ${nro}.`,
      ``,
      `Emisor: ${emisor}`,
      `CUIT: ${factura.empresa?.cuit || ''}`,
      `Fecha: ${factura.fecha || ''}`,
      `Total: $ ${Number(factura.importe_total).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
      `CAE: ${factura.cae || ''}`,
      ``,
      `Este comprobante fue emitido mediante ARCA (ex-AFIP) — WSFE.`,
    ].join('\n'),
    attachments: [{
      filename,
      content:     pdfBuffer,
      contentType: 'application/pdf',
    }],
  });
}

module.exports = { enviarFactura };
