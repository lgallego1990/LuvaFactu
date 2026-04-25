// Patches arca-facturacion's soapClient to use a custom HTTPS agent with
// ciphers: 'ALL:@SECLEVEL=0' so Node 17+ with OpenSSL 3 accepts AFIP's
// legacy DHE keys (< 2048 bits).
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'node_modules', 'arca-facturacion', 'lib', 'core', 'soapClient.js');

const patched = `const soap = require("soap");
const https = require("https");
const axios = require("axios");

async function createSoapClient(wsdlUrl) {
  const agent = new https.Agent({
    rejectUnauthorized: false,
    ciphers: 'ALL:@SECLEVEL=0',
    minVersion: 'TLSv1',
  });
  const axiosInstance = axios.create({ httpsAgent: agent });
  return soap.createClientAsync(wsdlUrl, {
    wsdl_options: { agent, proxy: false },
    request: axiosInstance,
  });
}

module.exports = { createSoapClient };
`;

fs.writeFileSync(target, patched, 'utf8');
console.log('arca-facturacion soapClient patched for AFIP legacy TLS.');
