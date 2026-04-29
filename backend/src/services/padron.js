const https  = require('https');
const axios  = require('axios');
const { parseStringPromise } = require('xml2js');
const { getTA } = require('arca-facturacion/lib/core/auth');
const path   = require('path');

const SOAP_URL   = 'https://aws.afip.gov.ar/sr-padron/webservices/personaServiceA13';
const CERTS_PATH = process.env.CERTS_PATH || '/app/certs';

const agent = new https.Agent({
  rejectUnauthorized: false,
  ciphers: 'ALL:@SECLEVEL=0',
  minVersion: 'TLSv1',
});

// Mapeo de descripciones AFIP → strings internos del sistema
const COND_MAP = {
  'IVA RESPONSABLE INSCRIPTO':                       'IVA Responsable Inscripto',
  'IVA SUJETO EXENTO':                               'IVA Sujeto Exento',
  'CONSUMIDOR FINAL':                                'Consumidor Final',
  'RESPONSABLE MONOTRIBUTO':                         'Responsable Monotributo',
  'MONOTRIBUTISTA SOCIAL':                           'Monotributista Social',
  'IVA NO ALCANZADO':                                'IVA No Alcanzado',
  'IVA LIBERADO - LEY N° 19.640':                    'IVA Liberado - Ley N° 19.640',
  'MONOTRIBUTISTA TRABAJADOR INDEPENDIENTE PROMOVIDO':'Monotributista Trabajador Independiente Promovido',
  'PROVEEDOR DEL EXTERIOR':                          'Proveedor del Exterior',
  'CLIENTE DEL EXTERIOR':                            'Cliente del Exterior',
};

function mapCondicionIva(impuestos) {
  const arr = Array.isArray(impuestos) ? impuestos : (impuestos ? [impuestos] : []);
  // IVA = idImpuesto 30; Monotributo = 32
  const iva   = arr.find(i => String(i.idImpuesto) === '30');
  const mono  = arr.find(i => String(i.idImpuesto) === '32');
  const desc  = (iva?.descripcionImpuesto || mono?.descripcionImpuesto || '').toUpperCase().trim();
  return COND_MAP[desc] || 'Consumidor Final';
}

async function consultarCuit(empresa, cuitConsultar) {
  const config = {
    certPath:   path.join(CERTS_PATH, `${empresa.id}.crt`),
    keyPath:    path.join(CERTS_PATH, `${empresa.id}.key`),
    cuit:       Number(empresa.cuit.replace(/-/g, '')),
    production: empresa.production !== false,
  };

  const ta = await getTA('ws_sr_padron_a13', config);

  const envelope = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope
  xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
  xmlns:per="http://a13.soap.ws.server.puc.sr/">
  <soapenv:Header/>
  <soapenv:Body>
    <per:getPersona>
      <token>${ta.token}</token>
      <sign>${ta.sign}</sign>
      <cuitRepresentada>${config.cuit}</cuitRepresentada>
      <idPersona>${cuitConsultar}</idPersona>
    </per:getPersona>
  </soapenv:Body>
</soapenv:Envelope>`;

  const resp = await axios.post(SOAP_URL, envelope, {
    httpsAgent: agent,
    headers: { 'Content-Type': 'text/xml;charset=UTF-8', 'SOAPAction': '' },
    timeout: 15000,
  });

  const parsed = await parseStringPromise(resp.data, { explicitArray: false, ignoreAttrs: true });
  const persona = parsed?.['soap:Envelope']?.['soap:Body']?.['ns2:getPersonaResponse']?.personaReturn?.persona;

  if (!persona) return null;

  // Razón social: jurídica tiene razonSocial, física tiene apellido + nombre
  const razon_social = persona.razonSocial
    || `${persona.apellido || ''} ${persona.nombre || ''}`.trim();

  // Domicilio fiscal
  const doms = Array.isArray(persona.domicilio) ? persona.domicilio : (persona.domicilio ? [persona.domicilio] : []);
  const fiscal = doms.find(d => d.tipoDomicilio === 'FISCAL') || doms[0];

  return {
    razon_social,
    estado:       persona.estadoClave,          // 'ACTIVO' | 'INACTIVO'
    tipo_persona: persona.tipoPersona,          // 'FISICA' | 'JURIDICA'
    domicilio:    fiscal?.direccion || '',
    condicion_iva: mapCondicionIva(persona.impuesto),
  };
}

module.exports = { consultarCuit };
