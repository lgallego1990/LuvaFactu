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

async function enviarFactura(destinatario, factura, pdfBuffer, cc = null) {
  if (!destinatario || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinatario)) {
    throw new Error('Email de destinatario inválido');
  }

  const transporter = createTransport();

  const nro      = `${String(factura.punto_venta).padStart(4,'0')}-${String(factura.nro_cbte).padStart(8,'0')}`;
  const fecha    = factura.fecha ? factura.fecha.replace(/-/g,'') : '';
  const filename = `LUVA${factura.tipo_cbte_key}${String(factura.nro_cbte).padStart(8,'0')}-${fecha}.pdf`;
  const emisor   = factura.empresa?.razon_social || 'LUVA';
  const from     = process.env.SMTP_FROM || `"Facturador LUVA" <${process.env.SMTP_USER}>`;

  const attachment = {
    filename,
    content:     pdfBuffer,
    contentType: 'application/pdf',
  };

  const cuerpo = [
    `Se adjunta el comprobante ${factura.tipo_cbte_key} Nº ${nro}.`,
    ``,
    `Emisor: ${emisor}`,
    `CUIT: ${factura.empresa?.cuit || ''}`,
    `Fecha: ${factura.fecha || ''}`,
    `Total: $ ${Number(factura.importe_total).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
    `CAE: ${factura.cae || ''}`,
    ``,
    `Este comprobante fue emitido mediante ARCA (ex-AFIP) — WSFE.`,
  ].join('\n');

  const cliente    = factura.cliente?.razon_social || '';
  const subjectCliente = `FACTURA LUVA ${factura.tipo_cbte_key}${nro} - ${cliente}`;

  // 1. Email principal al destinatario (cliente)
  await transporter.sendMail({
    from,
    to:      destinatario,
    ...(cc ? { cc } : {}),
    subject: subjectCliente,
    text:    cuerpo,
    attachments: [attachment],
  });

  // 2. Copia interna a LUVA (siempre, independientemente del destinatario)
  const copiaAddr = process.env.EMAIL_CC || 'facturacion@luva.ar';
  await transporter.sendMail({
    from,
    to:      copiaAddr,
    subject: `COPIA ENVIADA — ${subjectCliente} → ${destinatario}`,
    text: [
      `Copia de factura enviada al cliente.`,
      ``,
      `Destinatario original: ${destinatario}`,
      ``,
      cuerpo,
    ].join('\n'),
    attachments: [attachment],
  });
}

module.exports = { enviarFactura };
