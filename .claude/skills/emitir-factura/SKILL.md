---
name: emitir-factura
description: Checklist guiado para emitir una factura electrónica ARCA/AFIP en LuvaFactu. Cubre todo el flujo desde validación de datos hasta guardado en Supabase.
disable-model-invocation: true
---

# Skill: Emitir Factura ARCA

Cuando el usuario invoca este skill, ejecutá el siguiente flujo de checklist paso a paso. No avances al siguiente paso hasta confirmar el anterior.

## Contexto del proyecto
- Servicio ARCA: `backend/src/services/arca.js`
- Controlador: `backend/src/controllers/facturas.js`
- Ruta: `POST /api/facturas`
- Tipos de comprobante soportados: FA (1), FB (6), FC (11), NCA (3), NCB (8), NCC (13)
- IVA alícuotas → IDs AFIP: 0%→3, 10.5%→4, 21%→5, 27%→6
- Conceptos: 1=Productos, 2=Servicios, 3=Ambos (servicios requiere FchServDesde/Hasta/VtoPago)

## Checklist de emisión

### Paso 1 — Validar datos de la empresa
- [ ] La empresa tiene `tiene_certificados = true` en Supabase
- [ ] Existen `{empresa_id}.crt` y `{empresa_id}.key` en `CERTS_PATH`
- [ ] El campo `production` de la empresa coincide con el entorno (dev/prod)
- [ ] El `punto_venta` está activo en ARCA (`puntosVenta()`)

### Paso 2 — Validar datos del cliente
- [ ] Si es Factura A: el cliente debe tener CUIT válido (DocTipo=80)
- [ ] Si es Factura B: puede tener CUIT, DNI o ser Consumidor Final (DocTipo=99, DocNro=0)
- [ ] Si es Factura C: monotributista/exento — sin desglose de IVA

### Paso 3 — Obtener último comprobante
- Llamar `ultimoComprobante(empresa, ptoVta, tipoCbteKey)`
- El `nroCbte` a emitir = resultado + 1
- Si el resultado es 0, es el primer comprobante del punto de venta

### Paso 4 — Validar ítems
- [ ] Cada ítem tiene `cantidad`, `precio_unitario`, `alicuota_iva`
- [ ] La `alicuota_iva` es uno de los valores soportados: 0, 10.5, 21, 27
- [ ] Para Factura C: el precio ingresado ES el total (sin desglose de IVA)
- [ ] Para Factura A/B: el precio incluye IVA y se desglosa internamente

### Paso 5 — Solicitar CAE
- Llamar `solicitarCAE(empresa, factura, nroCbte)`
- Verificar que `detResp.Resultado === 'A'`
- Si el resultado es 'R' (rechazado): leer `detResp.Observaciones.Obs` para el código de error AFIP

### Paso 6 — Guardar en Supabase
- Guardar en tabla `facturas`: CAE, cae_vto, nro_cbte, imp_neto, imp_iva, imp_total, respuesta_raw
- Guardar ítems en tabla `factura_items`
- Actualizar estado de la factura a `'emitida'`

### Paso 7 — Post-emisión
- [ ] Generar PDF (`backend/src/services/pdf.js`)
- [ ] Enviar por email si el cliente tiene email configurado (`backend/src/services/email.js`)

## Errores frecuentes AFIP
| Código | Significado | Solución |
|--------|-------------|----------|
| 10016 | El número de comprobante no es el esperado | Reintentar con `ultimoComprobante` actualizado |
| 10015 | CAE ya emitido para ese nro | Comprobante duplicado, no reintentar |
| 10043 | Certificado vencido o inválido | Renovar certificados en ARCA |
| 10001 | CUIT no autorizado | Verificar que el CUIT esté habilitado en ARCA |
