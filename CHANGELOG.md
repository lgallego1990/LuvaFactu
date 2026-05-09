# Notas de Versión — LuvaFactu

---

## Versión 1.1.0 — 9 de mayo de 2026

Integración completa del módulo de Presupuestos dentro de LuvaFactu, reestructuración
del sidebar y catálogo de productos compartido entre Facturación y Presupuestos.

---

### Nuevas funcionalidades

#### Módulo de Presupuestos integrado (sin iframe)

El módulo de presupuestos, que antes corría como una aplicación separada
(FastAPI + MongoDB) embebida en un iframe, fue migrado completamente dentro
de LuvaFactu (Express + PostgreSQL). La URL `presupuestos.luva.ar` sigue
funcionando de forma independiente; la integración agrega las mismas
funcionalidades dentro del panel principal.

**Páginas nuevas en `frontend/src/pages/presupuestos/`:**

| Archivo | Descripción |
|---------|-------------|
| `PresupuestosList.jsx` | Listado de presupuestos con filtros, cambio de estado inline, selección múltiple y eliminación masiva (Super Admin) |
| `PresupuestosForm.jsx` | Formulario de creación y edición con líneas de ítems, descuento porcentual, notas y bloqueo automático si el cliente ya respondió |
| `PresupuestosPreview.jsx` | Vista previa con generación de PDF (html2canvas + jsPDF), envío por email y visualización de respuesta del cliente |
| `PresupuestoPublico.jsx` | Página pública accesible sin login via `/p/:token`; el cliente puede aceptar o rechazar el presupuesto con sus datos |

**Rutas registradas en `App.jsx`:**
```
/presupuestos                 → PresupuestosList
/presupuestos/nuevo           → PresupuestosForm
/presupuestos/:id/editar      → PresupuestosForm
/presupuestos/:id/preview     → PresupuestosPreview
/p/:token                     → PresupuestoPublico (pública, fuera de ProtectedRoute)
```

**Adaptaciones técnicas respecto a la app original:**
- Auth: axios + AuthContext → fetch-based `api.js` + Zustand `useAuthStore`
- Campos MongoDB → campos PostgreSQL: `number`→`numero`, `status`→`estado`, `empresa`→`razon_social`, `discount.percentage`→`descuento_pct`, `discount.reason`→`descuento_motivo`, `public_response`→`respuesta_publica`, items: `description`→`descripcion`, `quantity`→`cantidad`, `unit_price`→`precio_unitario`
- `respuesta_publica` JSONB almacena: `{ accion: 'aceptado'|'rechazado', nombre, apellido, dni, fecha }`
- Logo URL eliminado: reemplazado por caja estilizada con la inicial de la empresa (compatible con html2canvas)
- Feature de preguntas al presupuesto eliminada (no existe endpoint en el backend de Facturación)

---

#### Catálogo de productos compartido en Presupuestos

El formulario de presupuesto (`PresupuestosForm`) incluye un picker "Desde catálogo"
que permite agregar ítems directamente desde la tabla `productos` de PostgreSQL,
la misma que usa Facturación. No se requirieron cambios en el backend.

Al hacer clic en "Desde catálogo" se abre un desplegable con buscador que filtra
productos por nombre (máximo 8 resultados visibles), mostrando precio, unidad e IVA.
Seleccionar un producto añade una línea con `descripcion` y `precio_unitario` prellenados.

**Archivos modificados:** `frontend/src/pages/presupuestos/PresupuestosForm.jsx`

---

#### Sidebar reestructurado en secciones con acordeones

El menú lateral fue reorganizado en tres secciones principales:

**Facturación** (acordeón):
- Nueva operación → `/facturas/nueva`
- Facturas realizadas → `/facturas`
- Métricas → `/dashboard`

**Presupuestos** (acordeón):
- Nuevo presupuesto → `/presupuestos/nuevo`
- Presupuestos realizados → `/presupuestos`

**Área de clientes:**
- Clientes → `/clientes`
- Productos → `/productos`
- Empresas → `/empresas`

Los acordeones se abren automáticamente cuando la ruta activa corresponde a
uno de sus ítems. El estado de colapso del sidebar se mantiene por sección.

**Archivo modificado:** `frontend/src/components/layout/Layout.jsx`

---

### Cambios en el backend

#### Migraciones PostgreSQL: tablas de presupuestos

**Archivo nuevo:** `backend/migrations/002_presupuestos.sql`

Tablas creadas:
- `presupuestos` — cabecera del presupuesto con `public_token` único, `estado`, `respuesta_publica` (JSONB), referencias a `clientes` y `users`
- `presupuesto_items` — líneas de ítems (CASCADE al eliminar presupuesto)
- `presupuesto_counters` — contador atómico para numeración `PRES-XXXX`

Trigger `presupuestos_updated_at` reutiliza la función existente `update_updated_at_column`.

```bash
# Migración aplicada con:
psql "postgresql://facturador:...@localhost:5432/facturador" -f backend/migrations/002_presupuestos.sql
```

---

#### Nuevas rutas y controlador de presupuestos

**Archivos nuevos:**
- `backend/src/routes/presupuestos.js` — rutas autenticadas
- `backend/src/routes/presupuestosPublico.js` — rutas públicas (sin JWT)
- `backend/src/controllers/presupuestos.js` — controlador completo

**Endpoints autenticados (`/api/presupuestos`):**

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/` | Listar (admin/super_admin ven todos; user solo los propios) |
| GET | `/empresa` | Datos de empresa para el PDF (desde variables de entorno) |
| GET | `/:id` | Obtener presupuesto con ítems y datos del cliente |
| POST | `/` | Crear presupuesto (genera número atómico `PRES-XXXX`) |
| PUT | `/:id` | Actualizar (bloqueado si tiene `respuesta_publica`) |
| PATCH | `/:id/estado` | Cambiar estado |
| DELETE | `/:id` | Eliminar (solo Super Admin) |
| POST | `/bulk-delete` | Eliminación masiva (solo Super Admin) |
| POST | `/:id/duplicar` | Duplicar con nuevo número y `public_token` |
| POST | `/:id/email` | Enviar presupuesto por email al cliente |

**Endpoints públicos (`/api/presupuestos/publico`):**

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/:token` | Obtener presupuesto por token público |
| POST | `/:token/responder` | Registrar respuesta del cliente (aceptado/rechazado) |

Las rutas públicas se registran en `index.js` **antes** del middleware de autenticación.

**Numeración atómica:**
```javascript
UPDATE presupuesto_counters SET seq = seq + 1 WHERE key = 'quote_number' RETURNING seq
// → PRES-0001, PRES-0002, ...
```

---

#### Variables de entorno para datos de empresa en presupuestos

**Archivo modificado:** `backend/.env`

```env
COMPANY_NAME=LUVA
COMPANY_CUIT=20-35202356-7
COMPANY_ADDRESS=Av. Roosevelt 5621
COMPANY_PHONE=+54-9-11-7097-6688
COMPANY_EMAIL=hablemos@luva.ar
```

Estos valores son devueltos por el endpoint `GET /api/presupuestos/empresa` y
se usan en el PDF y en los emails de presupuesto.

---

### Correcciones técnicas

#### Fix: alias `@` faltaba en vite.config.js

Los componentes UI copiados desde la app de presupuestos usaban el alias
`@/lib/utils` (convención shadcn). Facturación no tenía este alias configurado,
lo que causaba un error de build `Cannot resolve @/lib/utils`.

**Archivo modificado:** `frontend/vite.config.js`

```javascript
import path from 'path'
resolve: {
  alias: { '@': path.resolve(__dirname, 'src') }
}
```

---

### Archivos creados en esta versión

| Archivo | Tipo |
|---------|------|
| `backend/migrations/002_presupuestos.sql` | Migración SQL |
| `backend/src/routes/presupuestos.js` | Rutas Express |
| `backend/src/routes/presupuestosPublico.js` | Rutas públicas Express |
| `backend/src/controllers/presupuestos.js` | Controlador |
| `frontend/src/pages/presupuestos/PresupuestosList.jsx` | Página React |
| `frontend/src/pages/presupuestos/PresupuestosForm.jsx` | Página React |
| `frontend/src/pages/presupuestos/PresupuestosPreview.jsx` | Página React |
| `frontend/src/pages/presupuestos/PresupuestoPublico.jsx` | Página React |
| `frontend/src/presupuestos.css` | CSS Tailwind (solo utilities, sin preflight) |
| `frontend/tailwind.config.js` | Config Tailwind con `preflight: false` |
| `frontend/src/lib/utils.js` | Helper `cn()` (clsx + tailwind-merge) |
| `frontend/src/components/ui/` | Componentes Radix UI (shadcn) |

### Archivos modificados en esta versión

| Archivo | Cambio |
|---------|--------|
| `backend/src/index.js` | Registro de rutas de presupuestos (públicas antes del auth) |
| `backend/src/services/email.js` | Funciones `enviarPresupuesto` y `enviarRespuestaPresupuesto` |
| `backend/.env` | Variables `COMPANY_*` |
| `frontend/vite.config.js` | Alias `@` → `src/` |
| `frontend/src/App.jsx` | Rutas de presupuestos + `<Toaster>` global |
| `frontend/src/pages/PresupuestosPage.jsx` | Reemplazado iframe por `<Navigate to="/presupuestos" />` |
| `frontend/src/components/layout/Layout.jsx` | Sidebar reestructurado con secciones y acordeones |

---

**Para aplicar:** Ejecutar la migración SQL + `npm run build` en frontend + `pm2 restart luva-backend`

---

## Versión 1.0.2 — 6 de mayo de 2026

Correcciones de bugs, mejoras de UX y actualización de infraestructura de caché.

### Correcciones

#### Bug: Fechas de facturas mostraban el día anterior

Las fechas de los comprobantes se mostraban con un día de desfase (ej: 01/05/2026
en la DB aparecía como 30/04/2026 en pantalla). La causa era doble:

1. La función `normalizarFechas` del backend existía pero no se llamaba en el
   endpoint `GET /api/facturas`, por lo que las fechas llegaban al frontend como
   objetos `Date` serializados en UTC (`"2026-05-01T00:00:00.000Z"`).
2. El frontend parseaba esas fechas con `dayjs()`, que en Argentina (UTC-3)
   interpretaba medianoche UTC como las 21hs del día anterior.

**Archivos modificados:**
- `backend/src/controllers/facturas.js` — agregado `rows.map(normalizarFechas)`
  en `listar`
- `frontend/src/pages/FacturasPage.jsx` — reemplazado `dayjs(f.fecha).format()`
  por `fmtFecha()`, formatter de string puro sin parseo de timezone
- `frontend/src/pages/DashboardPage.jsx` — mismo fix en "Últimas facturas"
- `frontend/src/pages/FacturasPage.jsx` — `isImpaga` usa `.slice(0,7)` directo
  en lugar de `dayjs().format('YYYY-MM')`

**Para aplicar:** `pm2 restart luva-backend` + rebuild frontend

---

#### Bug: Error ARCA 10213 al emitir Nota de Crédito — fecha inválida en CbteAsoc

Al emitir una NC, ARCA rechazaba el comprobante con el mensaje:
`10213: Si informa el campo CbteAsoc.CbteFch, debe corresponder a una fecha
valida con formato YYYYMMDD.`

La causa: PostgreSQL serializa columnas `date` como strings ISO completos
(`"2026-04-29T03:00:00.000Z"`). El código aplicaba `.replace(/-/g, '')`
directamente, produciendo `"20260429T03:00:00.000Z"`.

**Archivo modificado:** `backend/src/services/arca.js`

- `CbteFch` ahora aplica `.slice(0, 10)` antes de `.replace(/-/g, '')`

---

### Mejoras

#### Botón "Emitir NC" en el historial de facturas

Cada fila de Factura A, B o C en el historial muestra un botón para emitir la
Nota de Crédito correspondiente. El formulario de Nueva Operación se abre
precompletado con empresa, cliente, tipo NC y comprobante asociado.

**Archivos modificados:**
- `frontend/src/pages/FacturasPage.jsx`
- `frontend/src/pages/NuevaFacturaPage.jsx`

---

#### Las facturas anuladas y en estado "Otro" no suman en totales

Los KPIs del Dashboard, los gráficos y el total por cliente en FacturasPage
ahora solo suman comprobantes con estado `emitida` o `pagada`. Los estados
`anulada` y `otro` quedan excluidos de todos los cálculos financieros.

**Archivos modificados:**
- `frontend/src/pages/DashboardPage.jsx`
- `frontend/src/pages/FacturasPage.jsx`

---

#### Dashboard sin badges de porcentaje mes-a-mes

Se eliminaron los indicadores de variación porcentual (`+140166510.3%`) de las
cuatro KPI cards. El número era matemáticamente correcto pero visualmente
poco útil al comparar meses con volúmenes muy distintos.

**Archivo modificado:** `frontend/src/pages/DashboardPage.jsx`

---

#### Actualización inmediata al cambiar estados

Se redujo el `staleTime` de React Query de 30-60 segundos a 0. Al navegar
entre páginas los datos se consideran stale de inmediato y se refetchean en
segundo plano, sin espera visible. El Dashboard usaba un `queryKey` distinto
(`dashboard-facturas`) que no recibía las invalidaciones de FacturasPage;
con `staleTime: 0` cada navegación obtiene datos frescos.

**Archivo modificado:** `frontend/src/main.jsx`, `frontend/src/pages/DashboardPage.jsx`

---

#### Sidebar colapsable

El menú lateral puede contraerse a modo icónico (56px) con el botón `‹` al
pie del sidebar. El estado se persiste en `localStorage`. En modo colapsado
los ítems de navegación muestran solo el ícono con tooltip al hacer hover.

**Archivo modificado:** `frontend/src/components/layout/Layout.jsx`

---

#### Botón "Nueva factura" renombrado a "Nueva Operación"

El botón de acceso rápido y el título del formulario pasaron a "Nueva Operación"
para reflejar que el formulario cubre facturas y notas de crédito.

**Archivos modificados:**
- `frontend/src/pages/FacturasPage.jsx`
- `frontend/src/pages/NuevaFacturaPage.jsx`

---

#### Versión visible en el pie del sidebar

La versión actual (`v1.0.2`) aparece en el pie del sidebar junto al botón de
colapso, en tipografía JetBrains Mono con tono muy sutil.

**Archivo modificado:** `frontend/src/components/layout/Layout.jsx`

### Correcciones

#### Bug: Error ARCA 10213 al emitir Nota de Crédito — fecha inválida en CbteAsoc

Al emitir una NC, ARCA rechazaba el comprobante con el mensaje:
`10213: Si informa el campo CbteAsoc.CbteFch, debe corresponde a una fecha valida con formato YYYYMMDD.`

La causa: PostgreSQL serializa columnas de tipo `date` como strings ISO completos
(`"2026-04-29T03:00:00.000Z"`) al devolver JSON. El código aplicaba `.replace(/-/g, '')`
directamente sobre ese string, produciendo `"20260429T03:00:00.000Z"` en lugar de
`"20260429"`.

**Archivo modificado:** `backend/src/services/arca.js`

- `CbteFch` ahora aplica `.slice(0, 10)` antes de `.replace(/-/g, '')` para extraer
  solo la porción `YYYY-MM-DD` antes de formatear.

**Para aplicar:** `pm2 restart luva-backend`

---

### Mejoras

#### Botón "Emitir NC" en el historial de facturas

Cada fila de Factura A, B o C en el historial ahora muestra un botón de acceso
rápido para emitir la Nota de Crédito correspondiente.

Al hacer clic, el formulario de Nueva Operación se abre precompletado con:
- Empresa emisora y cliente de la factura original
- Tipo de comprobante: NCA/NCB/NCC según corresponda (FA→NCA, FB→NCB, FC→NCC)
- Comprobante asociado preseleccionado

**Archivos modificados:**
- `frontend/src/pages/FacturasPage.jsx`
- `frontend/src/pages/NuevaFacturaPage.jsx`

---

#### Las facturas anuladas ya no se suman en el Dashboard

Los totales del Dashboard (facturado del mes, KPIs, gráfico de barras, sparklines,
donut por tipo, top clientes) ahora excluyen los comprobantes con estado `anulada`.
Una factura anulada solo aparece en el historial de FacturasPage.

**Archivo modificado:** `frontend/src/pages/DashboardPage.jsx`

---

#### Botón "Nueva factura" renombrado a "Nueva Operación"

El botón de acceso rápido en la página de Facturas y el título del formulario de
emisión pasaron a llamarse "Nueva Operación" para reflejar que el formulario cubre
tanto facturas como notas de crédito.

**Archivos modificados:**
- `frontend/src/pages/FacturasPage.jsx`
- `frontend/src/pages/NuevaFacturaPage.jsx`

---

## Versión 1.0.1 — 4 de mayo de 2026

Corrección de dos bugs presentes desde el lanzamiento inicial y una mejora
en la gestión de copias de email.

### Correcciones

#### Bug: Productos no se mostraban al seleccionar "Todas las empresas"

El controlador de productos importaba una función `getEmpresaIds` que no
existía en el módulo de permisos (`utils/tenant.js`). Esto producía un error
500 en cada llamada a `GET /api/productos` sin filtro de empresa: el frontend
recibía un array vacío tanto en la página de Productos como en el formulario
de Nueva Factura, donde el botón "↗ Catálogo" quedaba oculto.

**Archivos modificados:** `backend/src/controllers/productos.js`

- Eliminada la importación y llamada a `getEmpresaIds` (función inexistente)
- Sin filtro de empresa, ahora se devuelven todos los productos activos
- La página de Productos y el selector de catálogo en Nueva Factura funcionan
  correctamente en todos los roles

**Para aplicar:** `pm2 restart luva-backend`

---

#### Bug: No se podían ingresar múltiples correos en Para ni en CC

La validación del controlador de facturas usaba una regex de email único.
Al ingresar múltiples correos separados por coma en los campos "Para" o "CC",
la validación fallaba en silencio: el campo "Para" caía al email del cliente
y el campo "CC" se descartaba.

Además, los campos de email en el formulario tenían `type="email"`, que el
navegador valida como una dirección única y bloquea la entrada de comas.

**Archivos modificados:**
- `backend/src/controllers/facturas.js`
- `frontend/src/pages/FacturasPage.jsx`
- `frontend/src/pages/NuevaFacturaPage.jsx`

- Validación reemplazada por `validarMultiEmail`: divide por coma y valida
  cada dirección individualmente
- Campos "Para" y "CC" cambiados a `type="text"` con placeholders descriptivos

---

#### Mejora: BCC garantizado a lgallego@luva.ar en cada factura enviada

Cada email de factura al cliente ahora incluye `lgallego@luva.ar` como BCC
(copia oculta) automática. El destinatario del cliente no ve esta dirección.
Configurable mediante la variable de entorno `EMAIL_BCC_GARANTIZADO`.

**Archivos modificados:** `backend/src/services/email.js`

---

## Versión 1.0.0 — 4 de mayo de 2026

**Primera versión estable en producción.**
Sistema completo de facturación electrónica para Argentina, integrado con el
Web Service WSFE de ARCA (ex-AFIP) para emisión de comprobantes con CAE en
tiempo real.

---

### Resumen ejecutivo

LuvaFactu es un sistema web de facturación electrónica multi-empresa que
permite emitir y gestionar comprobantes fiscales electrónicos (FA, FB, FC y
notas de crédito) en cumplimiento con la normativa AFIP/ARCA vigente. Incluye
generación de PDFs fiscales, envío por email y un dashboard de métricas de
facturación.

---

### Stack tecnológico

| Componente        | Tecnología                                        |
|-------------------|---------------------------------------------------|
| Frontend          | React 18 + Vite + Tailwind CSS (build estático)   |
| Backend           | Node.js 20 + Express                              |
| Base de datos     | PostgreSQL (instancia local)                      |
| Autenticación     | JWT personalizado                                 |
| Proceso manager   | PM2                                               |
| Integración AFIP  | npm: `arca-facturacion` (WSFE)                    |
| Generación PDF    | PDFKit                                            |
| Email             | Nodemailer — SMTP Ferozo (puerto 465)             |
| Reverse proxy     | Nginx Proxy Manager (servidor externo)            |

---

### Funcionalidades incluidas

#### Gestión de empresas facturadoras
- Alta, edición y baja de empresas emisoras (baja restringida a Administradores)
- Carga de certificados digitales ARCA (.crt + .key) desde la interfaz
- Test de conectividad con ARCA en tiempo real (AppServer / DbServer / AuthServer)
- Modo de operación configurable por empresa: producción o homologación
- Datos fiscales completos: CUIT, punto de venta, condición IVA, domicilio,
  ingresos brutos, fecha de inicio de actividades

#### Gestión de clientes
- Alta, edición y baja de clientes (baja restringida a Administradores)
- Campos: razón social, CUIT, DNI, condición IVA (RI / CF / Monotributista / Exento),
  domicilio, email, teléfono y notas internas
- Buscador en tiempo real
- Sistema de permisos multi-tenant: cada usuario accede solo a los clientes asignados

#### Catálogo de productos y servicios
- Catálogo independiente por empresa
- Campos: descripción, precio unitario (con IVA incluido), alícuota IVA y unidad de medida
- Alícuotas disponibles: 0%, 10,5%, 21%, 27%
- Baja restringida a Administradores

#### Emisión de comprobantes electrónicos

| Clave | Tipo                  | Código AFIP |
|-------|-----------------------|-------------|
| FA    | Factura A             | 1           |
| FB    | Factura B             | 6           |
| FC    | Factura C             | 11          |
| NCA   | Nota de Crédito A     | 3           |
| NCB   | Nota de Crédito B     | 8           |
| NCC   | Nota de Crédito C     | 13          |

- Conexión en tiempo real con ARCA/WSFE — obtención automática del CAE
- Cálculo de IVA: las facturas A y B desglosan neto + IVA automáticamente;
  las facturas C y NCC no aplican IVA (precio final directo)
- Conceptos: Productos (1), Servicios (2), Productos y Servicios (3)
- Fechas de servicio obligatorias para conceptos 2 y 3: período desde/hasta
  y fecha de vencimiento de pago
- Notas de crédito con referencia obligatoria al comprobante original
- Condición de venta: Contado, Transferencia, Tarjeta, Cuenta Corriente, Otro
- Campo de observaciones libre por comprobante
- Creación de cliente nuevo directamente desde el formulario de emisión
- Flujo con vista previa PDF → confirmación → emisión; el CAE solo se solicita
  al confirmar
- Validaciones de cumplimiento AFIP: máximo 5 días de antigüedad en la fecha,
  máximo 500 ítems por comprobante

#### PDFs fiscales
- Generación de PDF de 3 páginas por comprobante: ORIGINAL, DUPLICADO, TRIPLICADO
- QR oficial AFIP embebido en cada hoja (conforme RG 4291 Anexo II)
- Vista previa del PDF antes de confirmar la emisión (sin consumir CAE)
- Descarga de PDF individual desde el historial
- Descarga masiva de múltiples PDFs con selección por factura, por cliente o total;
  barra flotante de acciones
- Previsualización de PDF emitido en modal sin salir de la página

#### Envío por email
- Envío del PDF adjunto al email del cliente con un clic
- CC automático a `facturacion@luva.ar` en cada envío (correo adicional separado)
- Campo CC editable por envío (uno o más destinatarios separados por coma)
- Soporte de múltiples destinatarios en el campo "Para" (separados por coma)
- Link de descarga seguro incluido en el cuerpo del email (token JWT, validez 15 días)
- Vista previa del email: envío de prueba al usuario antes de enviar al cliente

#### Historial de facturas
- Vista agrupada por cliente con acordeón expandible
- Total facturado acumulado visible en la cabecera de cada cliente
- Filtros: empresa, rango de fechas (desde / hasta) y búsqueda libre (cliente,
  número de comprobante, CAE)
- Los acordeones se abren automáticamente al buscar
- Registro de "facturado por": nombre del usuario que emitió el comprobante

**Estados de factura:**

| Estado  | Descripción                                                                           |
|---------|---------------------------------------------------------------------------------------|
| Emitida | Comprobante con CAE válido, pendiente de cobro                                        |
| Pagada  | Comprobante cobrado                                                                   |
| Anulada | Comprobante anulado administrativamente                                               |
| Otro    | Estado especial con observación obligatoria; bloquea modificaciones posteriores (solo Administradores pueden cambiar) |
| Impaga  | Indicador visual automático: factura Emitida de un mes anterior (no se guarda en la base de datos) |

- Cambio de estado inline sin recargar la página
- Baja de facturas restringida a Super Admin

#### Dashboard de métricas

**KPIs del mes actual con comparación contra el mes anterior:**
- Facturado total del mes
- Cantidad de comprobantes emitidos
- IVA del mes
- Clientes activos en el sistema

**Gráficos:**
- Sparklines de los últimos 30 días en cada KPI card
- Gráfico de barras: ingresos mensuales de los últimos 6 meses con tooltip interactivo
- Donut chart: distribución del año en curso por tipo de comprobante, con leyenda
  y barra de progreso por tipo

**Tablas y listas:**
- Top 5 clientes por monto facturado con barra de progreso proporcional
- Últimas 8 facturas emitidas (número, cliente, usuario, importe y fecha)
- Estado de empresas: certificados ARCA cargados y modo de operación

**Comportamiento:**
- Filtro global por empresa (visible únicamente cuando hay más de una empresa)
- Alerta de facturas impagas: aparece automáticamente cuando hay comprobantes
  del mes anterior o anteriores sin cobrar, con monto total pendiente y
  listado de clientes deudores
- Modo día y modo oscuro con tema cohesivo en todos los widgets
- Contadores animados con easing cúbico al cargar

#### Sistema de usuarios y roles

| Rol           | Capacidades                                                                |
|---------------|----------------------------------------------------------------------------|
| Usuario       | Emitir comprobantes, ver historial, cambiar estados, descargar y enviar PDFs |
| Administrador | Todo lo anterior + gestión de usuarios + baja de clientes, empresas y productos |
| Super Admin   | Todo lo anterior + eliminación de facturas                                 |

- Panel de gestión de usuarios exclusivo para Administradores
- Acciones: listar usuarios, cambiar rol, editar email, eliminar usuario,
  invitar por email
- Protección: no es posible eliminar el propio usuario desde la interfaz
- Control de acceso multi-tenant: cada usuario accede únicamente a los clientes
  y facturas que tiene asignados mediante la tabla `user_cliente_permisos`

#### Interfaz y experiencia de usuario
- Modo oscuro (navy profundo `#07101f`) y modo día (azul claro `#eef3fb`)
  con persistencia de la preferencia
- Sistema tipográfico: Instrument Sans (títulos y UI), DM Sans (cuerpo),
  JetBrains Mono (números, códigos y montos)
- Color de acento principal: azul LUVA `#2879ff`; dorado `#d4a853` reservado
  para badges de rol Administrador
- Animaciones en gráficos: barras con easing spring, donut con transición
  CSS, contadores con animación cúbica
- Login con fondo animado de gradientes fluidos y card glassmorphism

---

### Infraestructura y despliegue

| Componente          | Detalle                                                        |
|---------------------|----------------------------------------------------------------|
| Servidor de app     | Ubuntu Server — usuario `luva`                                 |
| Backend             | `node src/index.js` gestionado con PM2 (`luva-backend`), puerto 3000 |
| Frontend            | Build estático Vite en `frontend/dist/`                        |
| Base de datos       | PostgreSQL local en `localhost:5432`, base `facturador`        |
| Certificados ARCA   | Almacenados en `/opt/luvaFactu/certs/`                         |
| Email               | SMTP Ferozo, puerto 465, remitente `facturacion@luva.ar`       |
| Reverse proxy/HTTPS | Nginx Proxy Manager en servidor externo — rutea hacia este servidor |

**Comandos de operación:**

```bash
# Ver estado del backend
pm2 status

# Reiniciar backend (aplicar cambios de código)
pm2 restart luva-backend

# Ver logs en tiempo real
pm2 logs luva-backend

# Guardar configuración PM2 para reinicio automático
pm2 save
```

---

### Migraciones de base de datos aplicadas

Ejecutar en PostgreSQL local antes del primer uso en producción:

```bash
psql -U facturador -d facturador -f backend/migrations/001_init.sql
psql -U facturador -d facturador -f backend/migrations/001_add_cbtes_asoc.sql
psql -U facturador -d facturador -f backend/migrations/002_idor_and_pending.sql
```

| Archivo                       | Descripción                                                                 |
|-------------------------------|-----------------------------------------------------------------------------|
| `001_init.sql`                | Schema completo: tablas `users`, `empresas`, `clientes`, `productos`, `facturas`, `factura_items`; índices y constraints |
| `001_add_cbtes_asoc.sql`      | Columna `cbtes_asoc` (JSONB) en `facturas` para comprobantes asociados en notas de crédito |
| `002_idor_and_pending.sql`    | Columna `user_id` en `empresas` (fix IDOR multi-tenant); columnas `condicion_venta`, `ingresos_brutos`, `fecha_inicio_actividades` |

---

### Notas y consideraciones

- El sistema opera en **modo producción** con la empresa GALLEGO LUCAS MANUEL
  (CUIT 20-35202356-7, Punto de Venta 0003). El certificado ARCA vigente
  vence el 23/04/2028.
- Los comprobantes emitidos con CAE son definitivos e irreversibles desde el
  punto de vista fiscal. La "eliminación" de una factura en el sistema solo
  borra el registro local; no anula el CAE ante AFIP. Para anular
  fiscalmente un comprobante debe emitirse la nota de crédito correspondiente.
- El estado **Impaga** es exclusivamente visual: no se almacena en la base de
  datos. Una factura aparece como impaga cuando tiene estado `Emitida` y su
  fecha pertenece a un mes anterior al mes en curso.

---

*LuvaFactu — Sistema de Facturación Electrónica Argentina*
*Versión 1.0.1 — Mayo 2026*
