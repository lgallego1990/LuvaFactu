const nodemailer = require('nodemailer');

function createTransport() {
  return nodemailer.createTransport({
    host:   process.env.SMTP_HOST,
    port:   Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

function baseUrl() {
  return (process.env.FRONTEND_URL || 'https://facturacion.luva.ar').replace(/\/$/, '');
}

// ─── Plantilla base ────────────────────────────────────────────────────────────
function layout({ logoUrl, title, preheader, bodyContent, footerLabel = 'LUVA · Facturador Electrónico' }) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#e8eef7;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}</div>

  <table width="100%" cellpadding="0" cellspacing="0" style="background:#e8eef7;padding:36px 16px 48px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;border-radius:16px;overflow:hidden;box-shadow:0 8px 40px rgba(0,40,120,0.14);">

        <!-- ══ HEADER ══ -->
        <tr>
          <td style="background:#0c1628;padding:28px 36px;">
            <img src="${logoUrl}" alt="LUVA" width="120" height="auto"
              style="display:block;max-width:120px;" />
          </td>
        </tr>

        <!-- ══ CUERPO ══ -->
        <tr>
          <td style="background:#ffffff;padding:36px 36px 32px;">
            ${bodyContent}
          </td>
        </tr>

        <!-- ══ FOOTER ══ -->
        <tr>
          <td style="background:#0c1628;padding:20px 36px;">
            <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.45);">${footerLabel}</p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Email de invitación ───────────────────────────────────────────────────────
function htmlInvitacion({ logoUrl, invitadoPor, link, saludo = 'Hola' }) {
  return layout({
    logoUrl,
    title:     'Invitación — Facturador LUVA',
    preheader: `${saludo}! Activá tu cuenta en el Facturador LUVA`,
    bodyContent: `
            <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#374151;">
              ${saludo}, fuiste invitado al <strong style="color:#0c1e40;">Facturador Electrónico LUVA</strong>${invitadoPor ? ` por <strong style="color:#0c1e40;">${invitadoPor}</strong>` : ''}.
            </p>

            <!-- Tarjeta de invitación -->
            <table cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:28px;">
              <tr>
                <td style="background:#f5f7fa;border-left:4px solid #2879ff;border-radius:8px;padding:20px 24px;">
                  <p style="margin:0 0 14px;font-size:16px;font-weight:700;color:#1a4fd0;">INVITACIÓN</p>
                  ${invitadoPor ? `
                  <table cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:8px;">
                    <tr>
                      <td width="120" style="font-size:13px;font-weight:700;color:#374151;">Invitado por:</td>
                      <td style="font-size:13px;color:#6b7280;">${invitadoPor}</td>
                    </tr>
                  </table>` : ''}
                  <table cellpadding="0" cellspacing="0" width="100%">
                    <tr>
                      <td width="120" style="font-size:13px;font-weight:700;color:#374151;">Expira en:</td>
                      <td style="font-size:13px;color:#6b7280;">48 horas</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- CTA -->
            <table cellpadding="0" cellspacing="0" style="margin:0 auto 28px;">
              <tr>
                <td style="background:#2879ff;border-radius:10px;">
                  <a href="${link}" style="display:block;padding:14px 44px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">
                    Activar mi cuenta
                  </a>
                </td>
              </tr>
            </table>

            <!-- Fallback -->
            <p style="margin:0 0 4px;font-size:11px;color:#9ca3af;">Si el botón no funciona, copiá este link:</p>
            <p style="margin:0;font-size:11px;word-break:break-all;">
              <a href="${link}" style="color:#2879ff;text-decoration:none;">${link}</a>
            </p>`,
  });
}

// ─── Email de código 2FA ───────────────────────────────────────────────────────
function htmlCodigo2FA({ logoUrl, codigo, email }) {
  return layout({
    logoUrl,
    title:     'Código de verificación — LUVA',
    preheader: `Tu código de acceso es: ${codigo}`,
    bodyContent: `
            <p style="margin:0 0 6px;font-size:20px;font-weight:700;color:#0c1e40;">Tu código de acceso</p>
            <p style="margin:0 0 24px;font-size:14px;color:#6b7280;">
              Verificación en dos pasos para <strong style="color:#374151;">${email}</strong>
            </p>

            <!-- Tarjeta de código -->
            <table cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:24px;">
              <tr>
                <td style="background:#f5f7fa;border-left:4px solid #2879ff;border-radius:8px;padding:20px 24px;text-align:center;">
                  <span style="font-size:42px;font-weight:800;letter-spacing:0.22em;color:#0c1e40;font-family:'Courier New',monospace;">${codigo}</span>
                  <p style="margin:10px 0 0;font-size:12px;color:#9ca3af;">Válido por <strong style="color:#374151;">10 minutos</strong></p>
                </td>
              </tr>
            </table>

            <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.6;text-align:center;">
              Si no intentaste ingresar, ignorá este mensaje. Tu cuenta permanece segura.
            </p>`,
  });
}

// ─── Template de factura ───────────────────────────────────────────────────────
function htmlFactura({ logoUrl, tipoLabel, nro, cliente, emisor, cuit, fecha, total, cae, caeVto, downloadUrl }) {
  const fmtFecha = f => f ? f.split('-').reverse().join('/') : '';
  const rows = [
    ['Emisor',   emisor],
    ['CUIT',     cuit],
    ['Fecha',    fmtFecha(fecha)],
    ['Total',    `$ ${total}`],
    ['CAE',      cae],
    ['Vto. CAE', fmtFecha(caeVto)],
  ].filter(([, v]) => v);

  const btnHref  = downloadUrl || baseUrl();
  const btnLabel = downloadUrl ? 'Descargar factura' : 'Ver en el sistema';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${tipoLabel} ${nro} — LUVA</title>
</head>
<body style="margin:0;padding:0;background:#f0f4f8;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">

  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:32px 16px 48px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;border-radius:10px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.12);">

        <!-- HEADER con gradiente -->
        <tr>
          <td style="background:linear-gradient(135deg,#162d5c 0%,#0c1e40 55%,#091629 100%);padding:30px 36px 26px;">
            <img src="${logoUrl}" alt="LUVA" width="115" height="auto"
              style="display:block;max-width:115px;" />
          </td>
        </tr>

        <!-- FRANJA de acento -->
        <tr>
          <td style="height:3px;background:linear-gradient(90deg,#1a4fd0,#4a8fff 50%,#1a4fd0);"></td>
        </tr>

        <!-- CUERPO -->
        <tr>
          <td style="background:#ffffff;padding:36px 36px 32px;">

            <!-- Saludo y descripción -->
            <p style="margin:0 0 8px;font-size:20px;font-weight:700;color:#0c1e40;letter-spacing:-0.01em;">
              ¡Hola${cliente ? `, ${cliente}` : ''}!
            </p>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#374151;">
              Te enviamos adjunta tu <strong>${tipoLabel} Nº ${nro}</strong>.
              Podés descargarla desde el botón o abrirla desde el PDF adjunto a este correo.
              ${downloadUrl ? `El link de descarga estará disponible por <strong>15&nbsp;días</strong>.` : ''}
            </p>

            <!-- Tarjeta de datos -->
            <table cellpadding="0" cellspacing="0" width="100%"
              style="background:#f7f9fc;border-radius:8px;border-left:4px solid #1a4fd0;margin-bottom:28px;">
              <tr><td style="padding:20px 24px;">
                ${rows.map(([label, val]) => `
                <table cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:9px;">
                  <tr>
                    <td width="110" style="font-size:13px;font-weight:700;color:#374151;">${label}:</td>
                    <td style="font-size:13px;color:#4b5563;">${val}</td>
                  </tr>
                </table>`).join('')}
              </td></tr>
            </table>

            <!-- Botón de descarga -->
            <table cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
              <tr>
                <td style="background:#1a4fd0;border-radius:8px;">
                  <a href="${btnHref}" style="display:block;padding:14px 36px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;letter-spacing:0.01em;">
                    ${btnLabel}
                  </a>
                </td>
              </tr>
            </table>

            <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.6;">
              Comprobante emitido mediante ARCA (ex-AFIP) — WSFE.
            </p>

          </td>
        </tr>

        <!-- FOOTER -->
        <tr>
          <td style="background:#0c1e40;padding:18px 36px;">
            <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.50);">
              LUVA &middot; Facturador Electrónico &middot;
              <a href="${baseUrl()}" style="color:rgba(255,255,255,0.50);text-decoration:none;">facturacion.luva.ar</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Envíos ────────────────────────────────────────────────────────────────────

async function enviarFactura(destinatario, factura, pdfBuffer, cc = null, downloadUrl = null) {
  const recipients = String(destinatario || '').split(',').map(s => s.trim()).filter(s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))
  if (!recipients.length) throw new Error('Email de destinatario inválido')
  destinatario = recipients.join(', ')
  const transporter = createTransport();
  const pvFmt      = String(factura.punto_venta || 1).padStart(4,'0');
  const nroFmt     = String(factura.nro_cbte).padStart(8,'0');
  const nro        = `${pvFmt}-${nroFmt}`;
  const fechaRaw   = factura.fecha ? factura.fecha.replace(/-/g,'') : '';
  const clienteRaw = (factura.cliente?.razon_social || 'CLIENTE').toUpperCase();
  const clienteFmt = clienteRaw.replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const filename   = `LUVAFC-${clienteFmt}-${fechaRaw}-${pvFmt}-${nroFmt}.pdf`;
  const emisor     = factura.empresa?.razon_social || 'LUVA';
  const cliente    = factura.cliente?.razon_social || '';
  const from       = process.env.SMTP_FROM || `"Facturador LUVA" <${process.env.SMTP_USER}>`;
  const attachment = { filename, content: pdfBuffer, contentType: 'application/pdf' };

  const tipoLabels = { FA:'Factura A', FB:'Factura B', FC:'Factura C', NCA:'Nota de Crédito A', NCB:'Nota de Crédito B', NCC:'Nota de Crédito C' };
  const tipoLabel  = tipoLabels[factura.tipo_cbte_key] || factura.tipo_cbte_key;
  const logoUrl    = `${baseUrl()}/Logo%20LUVA%20final%20sin%20margenes.png`;
  const total      = Number(factura.importe_total).toLocaleString('es-AR', { minimumFractionDigits: 2 });

  const subject = `${tipoLabel} Nº ${nro}${cliente ? ` — ${cliente}` : ''} | LUVA`;
  const html    = htmlFactura({
    logoUrl, tipoLabel, nro, cliente, emisor,
    cuit:   factura.empresa?.cuit || '',
    fecha:  factura.fecha  || '',
    total,
    cae:    factura.cae    || '',
    caeVto: factura.cae_vto || '',
    downloadUrl,
  });
  const text = [
    `${tipoLabel} Nº ${nro}${cliente ? ` — ${cliente}` : ''}`,
    ``, `Emisor: ${emisor}`, `CUIT: ${factura.empresa?.cuit || ''}`,
    `Fecha: ${factura.fecha || ''}`,
    `Total: $ ${total}`,
    `CAE: ${factura.cae || ''}`,
    ``, `El comprobante se adjunta como PDF.`,
    `Emitido mediante ARCA (ex-AFIP) — WSFE.`,
  ].join('\n');

  const bccGarantizado = process.env.EMAIL_BCC_GARANTIZADO || 'lgallego@luva.ar';
  await transporter.sendMail({ from, to: destinatario, ...(cc ? { cc } : {}), bcc: bccGarantizado, subject, html, text, attachments: [attachment] });

  const copiaAddr = process.env.EMAIL_CC || 'facturacion@luva.ar';
  await transporter.sendMail({
    from, to: copiaAddr,
    subject: `COPIA — ${subject} → ${destinatario}`,
    text: `Copia enviada al cliente.\nDestinatario: ${destinatario}\n\n${text}`,
    attachments: [attachment],
  });
}

async function enviarInvitacion(destinatario, invitadoPor, link, nombreDestinatario = null) {
  if (!destinatario || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinatario)) {
    throw new Error('Email de destinatario inválido');
  }
  const transporter = createTransport();
  const from        = process.env.SMTP_FROM || `"Facturador LUVA" <${process.env.SMTP_USER}>`;
  const logoUrl     = `${baseUrl()}/Logo%20LUVA%20final%20sin%20margenes.png`;
  const saludo = nombreDestinatario ? `Hola ${nombreDestinatario}` : 'Hola'
  await transporter.sendMail({
    from,
    to:      destinatario,
    subject: 'Te invitaron al Facturador LUVA — Activá tu cuenta',
    html:    htmlInvitacion({ logoUrl, invitadoPor, link, saludo }),
    text:    `${saludo},\n\nFuiste invitado al Facturador Electrónico LUVA.\n\nActivá tu cuenta en:\n${link}\n(válido 48 horas)\n\n© 2026 LUVA`,
  });
}

async function enviarCodigo2FA(destinatario, codigo) {
  if (!destinatario || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinatario)) {
    throw new Error('Email de destinatario inválido');
  }
  const transporter = createTransport();
  const from        = process.env.SMTP_FROM || `"Facturador LUVA" <${process.env.SMTP_USER}>`;
  const logoUrl     = `${baseUrl()}/Logo%20LUVA%20final%20sin%20margenes.png`;
  await transporter.sendMail({
    from,
    to:      destinatario,
    subject: `${codigo} — Código de verificación LUVA`,
    html:    htmlCodigo2FA({ logoUrl, codigo, email: destinatario }),
    text:    `Tu código de verificación para el Facturador LUVA es: ${codigo}\nVálido por 10 minutos.\n\nSi no intentaste ingresar, ignorá este mensaje.`,
  });
}

// ─── Email de presupuesto ──────────────────────────────────────────────────────
async function enviarPresupuesto(destinatario, presupuesto, empresa, publicUrl, cc = null) {
  if (!destinatario || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destinatario))
    throw new Error('Email de destinatario inválido')

  const transporter = createTransport()
  const from        = process.env.SMTP_FROM || `"LUVA Presupuestos" <${process.env.SMTP_USER}>`
  const logoUrl     = `${baseUrl()}/Logo%20LUVA%20final%20sin%20margenes.png`
  const fmtARS      = n => Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2 })
  const clienteNombre = presupuesto.cliente?.razon_social || destinatario

  const itemsHtml = (presupuesto.items || []).map(i => `
    <tr>
      <td style="padding:8px 12px;font-size:13px;color:#374151;border-bottom:1px solid #f0f0f0;">${i.descripcion}</td>
      <td style="padding:8px 12px;font-size:13px;color:#374151;text-align:center;border-bottom:1px solid #f0f0f0;">${Number(i.cantidad)}</td>
      <td style="padding:8px 12px;font-size:13px;color:#374151;text-align:right;border-bottom:1px solid #f0f0f0;">$ ${fmtARS(i.precio_unitario)}</td>
      <td style="padding:8px 12px;font-size:13px;color:#374151;text-align:right;border-bottom:1px solid #f0f0f0;">$ ${fmtARS(i.subtotal)}</td>
    </tr>`).join('')

  const descuentoHtml = Number(presupuesto.descuento_pct) > 0 ? `
    <tr>
      <td colspan="3" style="padding:6px 12px;font-size:13px;color:#6b7280;text-align:right;">
        Descuento (${presupuesto.descuento_pct}%${presupuesto.descuento_motivo ? ' — ' + presupuesto.descuento_motivo : ''}):
      </td>
      <td style="padding:6px 12px;font-size:13px;color:#e53e3e;text-align:right;">- $ ${fmtARS(presupuesto.descuento_importe)}</td>
    </tr>` : ''

  const bodyContent = `
    <p style="margin:0 0 6px;font-size:20px;font-weight:700;color:#0c1e40;">¡Hola${clienteNombre ? `, ${clienteNombre}` : ''}!</p>
    <p style="margin:0 0 24px;font-size:14px;color:#6b7280;">
      Te enviamos el <strong style="color:#374151;">Presupuesto ${presupuesto.numero}</strong> de <strong style="color:#374151;">${empresa.name}</strong>.
    </p>

    <table cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:24px;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb;">
      <thead>
        <tr style="background:#f5f7fa;">
          <th style="padding:10px 12px;font-size:12px;font-weight:700;color:#374151;text-align:left;">Descripción</th>
          <th style="padding:10px 12px;font-size:12px;font-weight:700;color:#374151;text-align:center;">Cant.</th>
          <th style="padding:10px 12px;font-size:12px;font-weight:700;color:#374151;text-align:right;">Precio unit.</th>
          <th style="padding:10px 12px;font-size:12px;font-weight:700;color:#374151;text-align:right;">Subtotal</th>
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
      <tfoot>
        ${descuentoHtml}
        <tr style="background:#f5f7fa;">
          <td colspan="3" style="padding:10px 12px;font-size:14px;font-weight:700;color:#0c1e40;text-align:right;">TOTAL:</td>
          <td style="padding:10px 12px;font-size:15px;font-weight:800;color:#1a4fd0;text-align:right;">$ ${fmtARS(presupuesto.total)}</td>
        </tr>
      </tfoot>
    </table>

    ${presupuesto.notas ? `<p style="margin:0 0 20px;font-size:13px;color:#6b7280;font-style:italic;">${presupuesto.notas}</p>` : ''}

    <table cellpadding="0" cellspacing="0" style="margin:0 auto 28px;">
      <tr>
        <td style="background:#1a4fd0;border-radius:10px;">
          <a href="${publicUrl}" style="display:block;padding:14px 36px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">
            Ver y responder presupuesto
          </a>
        </td>
      </tr>
    </table>

    <p style="margin:0;font-size:11px;color:#9ca3af;line-height:1.6;">
      ${empresa.name}${empresa.cuit ? ' · CUIT ' + empresa.cuit : ''}${empresa.phone ? ' · ' + empresa.phone : ''}
    </p>`

  const html    = layout({ logoUrl, title: `Presupuesto ${presupuesto.numero} — ${empresa.name}`, preheader: `Presupuesto ${presupuesto.numero} por $ ${fmtARS(presupuesto.total)}`, bodyContent, footerLabel: `${empresa.name} · Presupuestos` })
  const subject = `Presupuesto ${presupuesto.numero} — ${empresa.name}`
  const text    = `Presupuesto ${presupuesto.numero}\nTotal: $ ${fmtARS(presupuesto.total)}\n\nVer en: ${publicUrl}`

  const bcc = process.env.EMAIL_BCC_GARANTIZADO || ''
  await transporter.sendMail({ from, to: destinatario, ...(cc ? { cc } : {}), ...(bcc ? { bcc } : {}), subject, html, text })
}

// ─── Notificación de respuesta de presupuesto ──────────────────────────────────
async function enviarRespuestaPresupuesto(creadorEmail, presupuesto, respuesta) {
  if (!creadorEmail) return
  const transporter  = createTransport()
  const from         = process.env.SMTP_FROM || `"LUVA Presupuestos" <${process.env.SMTP_USER}>`
  const logoUrl      = `${baseUrl()}/Logo%20LUVA%20final%20sin%20margenes.png`
  const aceptado     = respuesta.accion === 'aceptado'
  const colorBadge   = aceptado ? '#0d643c' : '#c0392b'
  const emoji        = aceptado ? '✅' : '❌'
  const clienteNombre = presupuesto.cliente?.razon_social || 'el cliente'

  const bodyContent = `
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#0c1e40;">
      ${emoji} Presupuesto ${aceptado ? 'ACEPTADO' : 'RECHAZADO'}
    </p>
    <table cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:24px;">
      <tr><td style="background:#f5f7fa;border-left:4px solid ${colorBadge};border-radius:8px;padding:20px 24px;">
        <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:${colorBadge};">
          ${presupuesto.numero} — ${clienteNombre}
        </p>
        <p style="margin:0 0 6px;font-size:13px;color:#374151;"><strong>Firmante:</strong> ${respuesta.nombre} ${respuesta.apellido} (DNI ${respuesta.dni})</p>
        <p style="margin:0;font-size:13px;color:#374151;"><strong>Fecha:</strong> ${new Date(respuesta.fecha).toLocaleString('es-AR')}</p>
      </td></tr>
    </table>`

  const html    = layout({ logoUrl, title: `Presupuesto ${aceptado ? 'aceptado' : 'rechazado'}`, preheader: `${presupuesto.numero} fue ${respuesta.accion} por ${respuesta.nombre} ${respuesta.apellido}`, bodyContent, footerLabel: 'LUVA · Presupuestos' })
  const subject = `${emoji} ${presupuesto.numero} ${aceptado ? 'ACEPTADO' : 'RECHAZADO'} — ${clienteNombre}`

  await transporter.sendMail({ from, to: creadorEmail, subject, html, text: subject })
}

module.exports = { enviarFactura, enviarInvitacion, enviarCodigo2FA, enviarPresupuesto, enviarRespuestaPresupuesto };
