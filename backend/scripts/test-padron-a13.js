/**
 * Script de prueba para ws_sr_padron_a13
 * Uso: node scripts/test-padron-a13.js [CUIT_A_CONSULTAR]
 * Ejemplo: node scripts/test-padron-a13.js 20352023567
 */

require('dotenv').config();
const path = require('path');

// Fix Windows: agregar OpenSSL de Git al PATH (igual que index.js)
const GIT_OPENSSL = 'C:\\Program Files\\Git\\usr\\bin';
if (!process.env.PATH.includes(GIT_OPENSSL)) {
  process.env.PATH = GIT_OPENSSL + ';' + process.env.PATH;
}

const { getTA }           = require('arca-facturacion/lib/core/auth');
const { createSoapClient } = require('arca-facturacion/lib/core/soapClient');

const CERTS_PATH   = process.env.CERTS_PATH || 'C:\\Users\\marti\\Desktop\\Luva\\Certificados';
const EMPRESA_ID   = 'f27a866e-d420-4351-9fd7-1f5fd05110e3';
const CUIT_EMISOR  = 20352023567;

const WSDL = 'https://aws.afip.gov.ar/sr-padron/webservices/personaServiceA13/personaServiceA13.wsdl';

const config = {
  certPath:   path.join(CERTS_PATH, `${EMPRESA_ID}.crt`),
  keyPath:    path.join(CERTS_PATH, `${EMPRESA_ID}.key`),
  cuit:       CUIT_EMISOR,
  production: true,
};

async function consultarPersona(cuitConsultar) {
  console.log(`\n🔐 Obteniendo token WSAA para ws_sr_padron_a13...`);
  const ta = await getTA('ws_sr_padron_a13', config);
  console.log(`✅ Token OK — vence: ${ta.expirationTime}`);

  const https = require('https');
  const axios = require('axios');
  const agent = new https.Agent({ rejectUnauthorized: false, ciphers: 'ALL:@SECLEVEL=0', minVersion: 'TLSv1' });

  // SOAP directo — sin WSDL, envelope manual
  const SOAP_URL = 'https://aws.afip.gov.ar/sr-padron/webservices/personaServiceA13';

  const envelope = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope
  xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
  xmlns:per="http://a13.soap.ws.server.puc.sr/">
  <soapenv:Header/>
  <soapenv:Body>
    <per:getPersona>
      <token>${ta.token}</token>
      <sign>${ta.sign}</sign>
      <cuitRepresentada>${CUIT_EMISOR}</cuitRepresentada>
      <idPersona>${cuitConsultar}</idPersona>
    </per:getPersona>
  </soapenv:Body>
</soapenv:Envelope>`;

  console.log(`\n📡 Llamando SOAP directo: ${SOAP_URL}`);
  const resp = await axios.post(SOAP_URL, envelope, {
    httpsAgent: agent,
    headers: {
      'Content-Type': 'text/xml;charset=UTF-8',
      'SOAPAction':   '',
    },
    validateStatus: () => true,
  });

  console.log(`HTTP ${resp.status} — ${resp.headers['content-type']}`);
  console.log('\nRespuesta:\n', typeof resp.data === 'string' ? resp.data.slice(0, 1500) : JSON.stringify(resp.data, null, 2));
}

const cuitArg = process.argv[2] || String(CUIT_EMISOR);
consultarPersona(cuitArg).catch(err => {
  console.error('\n❌ Error:', err.message || err);
  process.exit(1);
});
