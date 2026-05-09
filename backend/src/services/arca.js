const { callWsfe } = require('arca-facturacion');
const path = require('path');

const CERTS_PATH = process.env.CERTS_PATH || '/app/certs';

const TIPO_CBTE = {
  FA: 1, FB: 6, FC: 11, NCA: 3, NCB: 8, NCC: 13,
};

// IVA alícuota (%) → Id AFIP
const IVA_ID = {
  0: 3, 10.5: 4, 21: 5, 27: 6,
};

// Condición IVA del receptor (texto) → CondicionIVAReceptorId AFIP (RG 5616)
const CONDICION_IVA_RECEPTOR_ID = {
  'IVA Responsable Inscripto':                         1,
  'IVA Sujeto Exento':                                 4,
  'Consumidor Final':                                  5,
  'Responsable Monotributo':                           6,
  'Sujeto No Categorizado':                            7,
  'Proveedor del Exterior':                            8,
  'Cliente del Exterior':                              9,
  'IVA Liberado - Ley N° 19.640':                     10,
  'Monotributista Social':                             11,
  'IVA No Alcanzado':                                  15,
  'Monotributista Trabajador Independiente Promovido': 14,
};

function buildConfig(empresa) {
  return {
    certPath: path.join(CERTS_PATH, `${empresa.id}.crt`),
    keyPath:  path.join(CERTS_PATH, `${empresa.id}.key`),
    cuit:     Number(empresa.cuit.replace(/-/g, '')),
    production: empresa.production,
  };
}

async function dummy(empresa) {
  return callWsfe('FEDummy', {}, buildConfig(empresa));
}

async function ultimoComprobante(empresa, ptoVta, tipoCbteKey) {
  const CbteTipo = TIPO_CBTE[tipoCbteKey];
  if (!CbteTipo) throw new Error(`Tipo de comprobante inválido: ${tipoCbteKey}`);
  return callWsfe(
    'FECompUltimoAutorizado',
    { PtoVta: ptoVta, CbteTipo },
    buildConfig(empresa)
  );
}

async function tiposCbte(empresa) {
  return callWsfe('FEParamGetTiposCbte', {}, buildConfig(empresa));
}

async function puntosVenta(empresa) {
  return callWsfe('FEParamGetPtosVenta', {}, buildConfig(empresa));
}

async function consultarComprobante(empresa, ptoVta, tipoCbteKey, nroCbte) {
  const CbteTipo = TIPO_CBTE[tipoCbteKey];
  return callWsfe(
    'FECompConsultar',
    { FeCompConsReq: { CbteTipo, PtoVta: ptoVta, CbteNro: nroCbte } },
    buildConfig(empresa)
  );
}

/**
 * Solicita CAE para una factura completa.
 * @param {object} empresa  - registro de empresa (id, cuit, punto_venta, production)
 * @param {object} factura  - { tipo_cbte_key, concepto, cliente, fecha, items[] }
 * @param {number} nroCbte  - número de comprobante a emitir
 */
async function solicitarCAE(empresa, factura, nroCbte) {
  const CbteTipo = TIPO_CBTE[factura.tipo_cbte_key];
  if (!CbteTipo) throw new Error(`Tipo de comprobante inválido: ${factura.tipo_cbte_key}`);

  const esNC = ['NCA', 'NCB', 'NCC'].includes(factura.tipo_cbte_key);
  if (esNC && !factura.cbte_asoc) {
    throw new Error('Las Notas de Crédito requieren indicar el comprobante original (CbtesAsoc)');
  }

  const config = buildConfig(empresa);

  // Determinar DocTipo y DocNro del receptor
  let DocTipo, DocNro;
  const cuitNum = factura.cliente.cuit ? Number(factura.cliente.cuit.replace(/-/g, '')) : 0;
  const dniNum  = factura.cliente.dni  ? Number(factura.cliente.dni.replace(/\D/g, '')) : 0;

  // FA y NCA exigen receptor RI con CUIT — rechazar antes de llamar a ARCA
  if (['FA', 'NCA'].includes(factura.tipo_cbte_key) && !(cuitNum > 0)) {
    throw new Error('Factura A / NC-A requiere que el receptor tenga CUIT (Responsable Inscripto)');
  }

  if (cuitNum > 0) {
    DocTipo = 80;
    DocNro  = cuitNum;
  } else if (dniNum > 0) {
    DocTipo = 96;
    DocNro  = dniNum;
  } else {
    DocTipo = 99; // Consumidor Final — sin documento
    DocNro  = 0;
  }

  // CondicionIVAReceptorId: derivado de la condición IVA real del cliente (RG 5616 obligatorio desde 01/06/2026)
  // Fallback al tipo de comprobante si la condición no está registrada
  const CondicionIVAReceptorId =
    CONDICION_IVA_RECEPTOR_ID[factura.cliente.condicion_iva] ||
    (['FA', 'NCA'].includes(factura.tipo_cbte_key) ? 1 : 5);

  // Monotributistas y Exentos emiten Factura C/NC C sin IVA desglosado.
  // Responsables Inscriptos emiten Factura A/B con IVA desglosado.
  const sinIVA = ['FC', 'NCC'].includes(factura.tipo_cbte_key);

  let ImpNeto = 0, ImpIVA = 0;
  const ivaMap = {};

  for (const item of factura.items) {
    const cantidad     = Number(item.cantidad);
    const precio       = Number(item.precio_unitario);
    const alicuota     = Number(item.alicuota_iva);

    if (sinIVA) {
      // Factura C: el precio ingresado ES el total, sin desglose de IVA
      ImpNeto += precio * cantidad;
    } else {
      // Factura A/B: precio_unitario se asume CON IVA incluido (precio de lista al público).
      // neto = precio / (1 + alicuota/100)
      const neto = precio / (1 + alicuota / 100) * cantidad;
      const iva  = precio * cantidad - neto;
      ImpNeto += neto;
      ImpIVA  += iva;
      if (!ivaMap[alicuota]) ivaMap[alicuota] = { BaseImp: 0, Importe: 0 };
      ivaMap[alicuota].BaseImp += neto;
      ivaMap[alicuota].Importe += iva;
    }
  }

  // Construir array Iva con valores redondeados.
  // Filtrar por BaseImp (no por Importe) para incluir alícuota 0% en FA,
  // lo que hace que sum(Iva.BaseImp) cuadre con ImpNeto y AFIP no rechace.
  const Iva = sinIVA ? [] : Object.entries(ivaMap)
    .filter(([, val]) => parseFloat(val.BaseImp.toFixed(2)) > 0)
    .map(([alicuota, val]) => {
      const ivaId = IVA_ID[parseFloat(alicuota)];
      if (!ivaId) throw new Error(`Alícuota de IVA inválida: ${alicuota}. Valores válidos: 0, 10.5, 21, 27`);
      return {
        Id:      ivaId,
        BaseImp: parseFloat(val.BaseImp.toFixed(2)),
        Importe: parseFloat(val.Importe.toFixed(2)),
      };
    });

  ImpNeto = parseFloat(ImpNeto.toFixed(2));
  // ImpIVA calculado desde los Iva ya redondeados para evitar descuadre con AFIP (error 10148)
  ImpIVA  = sinIVA ? 0 : parseFloat(Iva.reduce((s, x) => s + x.Importe, 0).toFixed(2));
  const ImpTotal = parseFloat((ImpNeto + ImpIVA).toFixed(2));

  const fechaStr = (factura.fecha || new Date().toISOString().slice(0, 10))
    .replace(/-/g, '');

  // Conceptos 2 (Servicios) y 3 (Ambos) requieren fechas de período y vto. de pago
  const necesitaFechasServicio = [2, 3].includes(Number(factura.concepto));
  const fchServDesde = necesitaFechasServicio
    ? (factura.fch_serv_desde || fechaStr)
    : undefined;
  const fchServHasta = necesitaFechasServicio
    ? (factura.fch_serv_hasta || fechaStr)
    : undefined;
  const fchVtoPago = necesitaFechasServicio
    ? (factura.fch_vto_pago || fechaStr)
    : undefined;

  const detalle = {
    Concepto:               factura.concepto,
    DocTipo,
    DocNro,
    CbteDesde:              nroCbte,
    CbteHasta:              nroCbte,
    CbteFch:                fechaStr,
    ...(necesitaFechasServicio && {
      FchServDesde: fchServDesde,
      FchServHasta: fchServHasta,
      FchVtoPago:   fchVtoPago,
    }),
    ImpNeto,
    ImpTotConc:             0,
    ImpOpEx:                0,
    ImpTrib:                0,
    ImpIVA,
    ImpTotal,
    MonId:                  'PES',
    MonCotiz:               1,
    CondicionIVAReceptorId,
    ...(Iva.length > 0 && { Iva: { AlicIva: Iva } }),
    ...(esNC && factura.cbte_asoc && {
      CbtesAsoc: {
        CbteAsoc: [{
          Tipo:    TIPO_CBTE[factura.cbte_asoc.tipo_cbte_key],
          PtoVta:  Number(factura.cbte_asoc.punto_venta),
          Nro:     Number(factura.cbte_asoc.nro_cbte),
          Cuit:    Number(empresa.cuit.replace(/-/g, '')),
          CbteFch: String(factura.cbte_asoc.fecha || '').slice(0, 10).replace(/-/g, ''),
        }],
      },
    }),
  };

  const params = {
    FeCAEReq: {
      FeCabReq: {
        CantReg:  1,
        PtoVta:   empresa.punto_venta,
        CbteTipo,
      },
      FeDetReq: {
        FECAEDetRequest: [detalle],
      },
    },
  };

  const response = await callWsfe('FECAESolicitar', params, config);

  const cabResp = response?.FECAESolicitarResult?.FeCabResp;
  const detResp = response?.FECAESolicitarResult?.FeDetResp?.FECAEDetResponse?.[0];

  if (!detResp) {
    throw new Error('Respuesta inesperada de ARCA');
  }

  if (detResp.Resultado !== 'A') {
    // No loguear la respuesta completa: contiene el token WSAA (Token+Sign) vigente
    const { FECAESolicitarResult: { FeCabResp: cab, FeDetResp: det } = {} } = response || {};
    console.error('ARCA rechazo — cabecera:', JSON.stringify(cab));
    console.error('ARCA rechazo — detalle:', JSON.stringify(det));

    // AFIP puede devolver errores en Observaciones.Obs y/o en Errores.Err
    const toArr = v => Array.isArray(v) ? v : v ? [v] : [];
    const issues = [
      ...toArr(detResp.Observaciones?.Obs),
      ...toArr(detResp.Errores?.Err),
      ...toArr(cabResp?.Errores?.Err),
    ];
    const msg = issues.length > 0
      ? issues.map(o => `${o.Code}: ${o.Msg}`).join(' | ')
      : 'Sin detalle';
    throw Object.assign(new Error(`ARCA rechazó el comprobante: ${msg}`), { arcaResponse: response });
  }

  return {
    cae:          detResp.CAE,
    cae_vto:      detResp.CAEFchVto, // YYYYMMDD
    nro_cbte:     detResp.CbteDesde,
    resultado:    detResp.Resultado,
    respuesta_raw: response,
    ImpNeto:  parseFloat(ImpNeto.toFixed(2)),
    ImpIVA:   parseFloat(ImpIVA.toFixed(2)),
    ImpTotal: parseFloat(ImpTotal.toFixed(2)),
  };
}

module.exports = { dummy, ultimoComprobante, solicitarCAE, tiposCbte, puntosVenta, consultarComprobante, TIPO_CBTE };
