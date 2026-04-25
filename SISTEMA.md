# Facturador Electrónico LUVA — Descripción del Sistema

## ¿Qué es?
Sistema web de facturación electrónica para Argentina, conectado al Web Service WSFE de ARCA (ex-AFIP). Permite emitir comprobantes electrónicos con CAE en tiempo real desde un navegador web.

## ¿Qué construimos?

### Infraestructura
- **3 contenedores Docker**: backend Node.js, frontend React, Nginx como proxy reverso
- **Base de datos**: Supabase (PostgreSQL en la nube) con autenticación integrada
- **Deploy**: `docker compose up --build` en cualquier máquina con Docker
- **URL local**: http://localhost

### Backend (Node.js + Express)
- API REST en puerto 3000 (accedida vía Nginx en /api/*)
- Autenticación con JWT de Supabase verificado en cada request
- Integración con ARCA/AFIP via paquete `arca-facturacion` (npm)
- Generación de PDFs fiscales con PDFKit (3 páginas: ORIGINAL/DUPLICADO/TRIPLICADO)
- Envío de facturas por email con nodemailer (SMTP Ferozo)
- Upload de certificados ARCA con Multer
- Soporte multi-empresa: cada empresa tiene sus propios certificados
- Sistema de roles Admin/Usuario via Supabase app_metadata

### Frontend (React 18 + Vite + Tailwind CSS)
- Diseño dark navy theme inspirado en presupuestos.luva.ar
- Fuentes: Syne (títulos) + IBM Plex Sans (cuerpo) + IBM Plex Mono (números) + Cormorant (login)
- Acento principal: azul LUVA `#2879ff` — dorado `#d4a853` solo para badges de rol Admin
- Login: fondo animado con gradientes fluidos CSS, card glassmorphism

## Tipos de comprobante

### ¿Qué factura emito según mi situación?

| Emisor | Receptor | Comprobante |
|---|---|---|
| **Responsable Inscripto (RI)** | Responsable Inscripto | **Factura A** — con IVA desglosado |
| **Responsable Inscripto (RI)** | Consumidor Final / Monotributista | **Factura B** — con IVA incluido |
| **Monotributista / Exento** | Cualquiera | **Factura C** — sin IVA (precio final) |

### Notas de Crédito
Se usan para anular o corregir una factura ya emitida:
- **NC A** → corrige una Factura A
- **NC B** → corrige una Factura B
- **NC C** → corrige una Factura C

### Conceptos
- **1 — Productos**: bienes físicos
- **2 — Servicios**: prestaciones (honorarios, desarrollo, consultoría, etc.)
- **3 — Ambos**: productos y servicios en el mismo comprobante

### IVA según tipo de comprobante
- **Factura A/B**: el precio ingresado incluye IVA → el sistema lo desglosa automáticamente en neto + IVA
- **Factura C / NCC**: el precio ingresado ES el total → no hay desglose de IVA. La columna IVA% se oculta automáticamente.

### Alícuotas disponibles
| Alícuota | Uso típico |
|---|---|
| 0% | Exento de IVA |
| 10.5% | Alimentos, medicina, algunos servicios |
| 21% | Alícuota general (la más común) |
| 27% | Servicios públicos, telecomunicaciones |

---

## ¿Qué podemos hacer hoy?

### ✅ Empresas
- Crear/editar/eliminar empresas emisoras (eliminar solo admins)
- Subir certificados ARCA (.crt + .key)
- Test de conectividad con ARCA en tiempo real
- Soporte homologación y producción por empresa
- Campos fiscales: ingresos brutos, fecha inicio de actividades

### ✅ Clientes
- CRUD completo de clientes (eliminar solo admins)
- Campos: razón social, CUIT, DNI, condición IVA, domicilio, email
- Buscador en tiempo real
- Crear cliente nuevo directamente desde el formulario de factura (botón standalone)

### ✅ Productos y Servicios
- Catálogo de productos/servicios por empresa (eliminar solo admins)
- Precio con IVA incluido, alícuotas: 0%, 10.5%, 21%, 27%

### ✅ Facturas
- Emitir Facturas A, B, C y Notas de Crédito A, B, C
- Conexión real con ARCA → obtiene CAE automáticamente
- Flujo con vista previa antes de confirmar + modal de doble confirmación
- Vista previa del PDF sin emitir (sin llamar a ARCA, sin guardar)
- Tabla de ítems editable con precarga desde catálogo
- Cálculo de totales en tiempo real (neto + IVA)
- Fechas por defecto = hoy (fecha, período desde/hasta, vto de pago)
- Condición de venta (Contado, Transferencia, Tarjeta, etc.)
- Observaciones por factura
- IVA automático: FC/NCC desactivan columna IVA y fuerzan 0%
- Descarga de PDF fiscal (ORIGINAL + DUPLICADO + TRIPLICADO en un mismo archivo)
- Envío por email al cliente (con PDF adjunto, CC a facturacion@luva.ar)
- Historial con filtros por empresa, fecha, estado

### ✅ Usuarios
- Panel exclusivo para administradores
- Listar todos los usuarios del sistema
- Cambiar rol entre Administrador y Usuario
- Editar email de cualquier usuario
- Eliminar usuarios (no se puede eliminar el propio usuario)
- Invitar nuevos usuarios por email (reciben link de Supabase)

### ✅ Roles
- **Admin**: acceso completo — puede eliminar registros, gestionar usuarios
- **Usuario**: puede emitir facturas, ver historial, pero no eliminar ni gestionar usuarios

---

## Estado actual (2026-04-25) — v2
- **Empresa configurada**: GALLEGO LUCAS MANUEL — CUIT 20352023567 — PV 0003
- **Modo**: Producción ✓
- **Conectividad ARCA**: OK ✓ (AppServer / DbServer / AuthServer = OK — probado 2026-04-25)
- **Certificado**: FacturadorLuva (vence 23/04/2028)
- **Sistema de roles**: ✓ (mguarnieri@luva.ar es admin)
- **Email**: ✓ (SMTP Ferozo configurado, sale desde facturacion@luva.ar)

## ⚠️ Pendiente — SQL migrations
Correr en Supabase SQL Editor antes de usar empresas/facturas con los campos nuevos:
```sql
ALTER TABLE facturas ADD COLUMN IF NOT EXISTS condicion_venta text;
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS ingresos_brutos text;
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS fecha_inicio_actividades date;
```

## Próximos pasos
1. Correr SQL migrations (ver arriba)
2. Configurar SMTP custom en Supabase dashboard (para que las invitaciones de usuario salgan desde facturacion@luva.ar)
3. Deploy a servidor Ubuntu con HTTPS (Certbot)
4. git init + primer commit

## Stack técnico completo
| Componente | Tecnología |
|---|---|
| Frontend | React 18 + Vite + Tailwind CSS |
| Backend | Node.js + Express |
| Base de datos | Supabase (PostgreSQL) |
| Auth + Roles | Supabase Auth (JWT + app_metadata) |
| ARCA/AFIP | npm: arca-facturacion |
| PDF | PDFKit |
| Email | nodemailer (SMTP Ferozo) |
| Proxy | Nginx |
| Deploy | Docker Compose |
