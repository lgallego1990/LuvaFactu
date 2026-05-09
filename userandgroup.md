# Usuarios y Grupos — LuvaFactu

Archivo de referencia para la implementación del sistema de permisos.
Última actualización: 2026-05-01

---

## Roles definidos

### `user` — Usuario estándar
- Crear clientes (el cliente creado queda asignado automáticamente a ese usuario)
- Agregar/editar categorías de ítems
- Crear facturas
- Ver y descargar sus propias facturas (solo de clientes asignados)
- **Ver y facturar únicamente a los clientes que tenga asignados**
- No puede invitar usuarios ni gestionar cuentas
- No puede eliminar clientes, empresas ni facturas
- No puede ver usuarios del sistema

### `admin` — Administrador
Todo lo del usuario, más:
- Invitar nuevos usuarios al sistema
- Resetear contraseñas de usuarios
- Desbloquear cuentas bloqueadas por intentos fallidos
- Eliminar/editar categorías de ítems
- Eliminar clientes (de cualquiera, no solo los suyos)
- Crear y configurar una empresa (agregar empresa)
- Cambiar estado de facturas incluyendo estado "otro" (bloqueado)
- **Ver y facturar únicamente a los clientes que tenga asignados**
- No puede borrar empresas ni facturas
- No puede gestionar super-admins
- No puede modificar políticas de seguridad

### `super_admin` — Super Administrador
Todo lo de admin y usuario, más:
- **Borrar cualquier cosa**: clientes, empresas, facturas, usuarios, categorías
- **Asignar clientes a usuarios/admins** (dar permiso para ver y facturar a un cliente)
- **Ver todos los clientes y empresas** sin restricción de asignación
- Ver el total facturado por cliente asignado a cada usuario
- **Deshabilitar empresas o clientes** sin necesidad de borrarlos (campo `activa`/`activo`)
- **Promover a otro usuario a super_admin** (actualmente solo: lgallego@luva.ar)
- **Gestionar políticas de seguridad de contraseñas**:
  - Longitud mínima de contraseña
  - Requerir caracteres especiales (sí/no)
  - Requerir combinación alfanumérica (sí/no)
  - Expiración de contraseña (N días, o NUNCA)
  - Cantidad de intentos fallidos antes de bloquear cuenta
  - Duración del bloqueo por intentos (minutos, o permanente hasta desbloqueo manual)
- **Ver auditoría completa**: quién hizo qué y cuándo
- Modificar cualquier dato de usuario (rol, email, nombre)
- Editar cualquier cliente sin restricción de permiso

**Super-admin inicial y único:** lgallego@luva.ar (CUIT 20352023567)

---

## Estado actual del sistema (snapshot al 2026-05-01)

### Base de datos — usuarios actuales
| email | role |
|---|---|
| lgallego@luva.ar | super_admin ✓ |
| lgallego1990@gmail.com | admin |
| arossi@luva.ar | user |
| mguarnieri@luva.ar | admin |

### Base de datos — tabla `users`
```sql
CREATE TABLE users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text NOT NULL UNIQUE,
  password_hash   text NOT NULL,
  role            text NOT NULL DEFAULT 'user'
                  CHECK (role = ANY (ARRAY['admin','user','super_admin'])),
  nombre          text,
  apellido        text,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_at       timestamptz,
  last_sign_in_at timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
```

### Base de datos — tabla `empresas`
```sql
-- user_id vincula la empresa al usuario que la creó
-- activa: permite deshabilitar sin borrar
user_id   uuid REFERENCES users(id) ON DELETE SET NULL
activa    boolean NOT NULL DEFAULT true
```

### Base de datos — tablas de permisos
```sql
-- Asignación usuario ↔ cliente con nivel de permiso (YA EXISTE en producción)
CREATE TABLE user_cliente_permisos (
  user_id    uuid REFERENCES users(id) ON DELETE CASCADE,
  cliente_id uuid REFERENCES clientes(id) ON DELETE CASCADE,
  permiso    text NOT NULL DEFAULT 'readwrite' CHECK (permiso IN ('read','write','readwrite')),
  -- 'read' = puede ver el cliente; 'write' = puede facturarle; 'readwrite' = ambos
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, cliente_id)
);

-- Asignación usuario ↔ empresa con nivel de permiso (YA EXISTE en producción)
CREATE TABLE user_empresa_permisos (
  user_id    uuid REFERENCES users(id) ON DELETE CASCADE,
  empresa_id uuid REFERENCES empresas(id) ON DELETE CASCADE,
  permiso    text NOT NULL DEFAULT 'readwrite' CHECK (permiso IN ('read','write','readwrite')),
  -- 'read' = puede ver/usar la empresa en facturas; 'write' = puede editar configuración; 'readwrite' = ambos
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, empresa_id)
);

-- Tabla de políticas de seguridad (YA EXISTE en producción)
CREATE TABLE security_policies (
  id                    integer PRIMARY KEY DEFAULT 1,
  password_min_length   integer NOT NULL DEFAULT 8,
  password_require_special boolean NOT NULL DEFAULT false,
  password_require_alphanum boolean NOT NULL DEFAULT true,
  password_expires_days integer,  -- NULL = nunca expira
  max_failed_attempts   integer NOT NULL DEFAULT 5,
  lockout_minutes       integer,  -- NULL = bloqueo permanente hasta desbloqueo manual
  updated_at            timestamptz NOT NULL DEFAULT now(),
  updated_by            uuid REFERENCES users(id)
);
```

### Middleware — `/backend/src/middleware/auth.js`
```js
auth(req, res, next)            // verifica JWT, pone req.user = { id, email, role }
requireRole(...roles)           // genérico, 403 si el rol no está en la lista
requireAdmin(req, res, next)    // requireRole('admin', 'super_admin')
requireSuperAdmin(req, res, next) // requireRole('super_admin')
```

### Rutas actuales y su protección
| Ruta | Método | Protección | Estado |
|---|---|---|---|
| `GET /api/usuarios` | GET | requireAdmin | ✓ implementado |
| `POST /api/usuarios/invitar` | POST | requireAdmin | ✓ implementado |
| `PUT /api/usuarios/:id/rol` | PUT | requireSuperAdmin | ✓ implementado |
| `DELETE /api/usuarios/:id` | DELETE | requireSuperAdmin | ✓ implementado |
| `PUT /api/usuarios/:id/desbloquear` | PUT | requireAdmin | ✓ implementado |
| `GET /api/usuarios/:id/clientes` | GET | requireSuperAdmin | ✓ implementado |
| `POST /api/usuarios/:id/clientes` | POST | requireSuperAdmin | ✓ implementado |
| `DELETE /api/usuarios/:id/clientes/:cid` | DELETE | requireSuperAdmin | ✓ implementado |
| `GET /api/clientes` | GET | auth + filtro user_cliente_permisos | ✓ implementado |
| `POST /api/clientes` | POST | auth (auto-asigna al creador) | ✓ implementado |
| `PUT /api/clientes/:id` | PUT | auth + verifica permiso sobre cliente | ✓ implementado |
| `DELETE /api/clientes/:id` | DELETE | requireAdmin | ✓ implementado |
| `GET /api/empresas` | GET | auth | ✓ implementado |
| `POST /api/empresas` | POST | requireRole('admin','super_admin') | ✓ implementado |
| `DELETE /api/empresas/:id` | DELETE | requireSuperAdmin | ✓ implementado |
| `GET /api/facturas` | GET | auth + filtro user_cliente_permisos | ✓ implementado |
| `POST /api/facturas` | POST | auth + verifica permiso sobre cliente | ✓ implementado |
| `DELETE /api/facturas/:id` | DELETE | requireSuperAdmin | ✓ implementado |
| `GET /api/politicas` | GET | requireSuperAdmin | ✓ implementado |
| `PUT /api/politicas` | PUT | requireSuperAdmin | ✓ implementado |
| `PATCH /api/facturas/:id/estado` | PATCH | auth (estado "otro" solo admin+) | ✓ implementado |
| `GET /api/padron/:cuit` | GET | auth | ✓ implementado |
| `GET /api/arca/*` | GET | auth | ✓ implementado |

### Controladores — lógica de filtrado y permisos
- **Facturas listar**: super_admin ve todo; otros ven solo facturas de sus clientes asignados
- **Facturas emitir**: verifica `write`|`readwrite` en cliente + cualquier permiso en empresa
- **Facturas eliminar**: solo super_admin
- **Empresas listar**: super_admin ve todas; otros solo las que tienen en user_empresa_permisos
- **Empresas crear**: admin/super_admin; se auto-asigna `readwrite` al creador (si no es super_admin)
- **Empresas actualizar/certs**: requiere permiso `write`|`readwrite` sobre la empresa
- **Empresas eliminar**: solo super_admin
- **Clientes listar**: super_admin ve todos; otros filtrado por user_cliente_permisos (cualquier permiso)
- **Clientes obtener**: verifica que tenga cualquier permiso
- **Clientes crear**: auto-asigna `readwrite` al creador (si no es super_admin)
- **Clientes actualizar**: requiere permiso `write`|`readwrite` sobre el cliente
- **Clientes eliminar**: admin o super_admin (requireRole)
- **Usuarios**: admin y super_admin gestionan; solo super_admin cambia roles, elimina y asigna permisos

### Frontend — control de visibilidad
```js
// store/auth.js — expone role directamente en el store
const role = useAuthStore(s => s.role)
const isAdmin = ['admin','super_admin'].includes(role)
const isSuperAdmin = role === 'super_admin'

// App.jsx — rutas protegidas
AdminRoute: permite role === 'admin' OR 'super_admin'  ← CORREGIDO (antes solo 'admin')
```

### Auth — JWT
- Token firmado con `JWT_SECRET`, expira en **7 días**
- Payload: `{ id, email, role }`
- No hay refresh token — cuando expira hay que re-loguear

### Auth — 2FA
- Código OTP de 6 dígitos por email
- Válido 10 minutos
- Dispositivos de confianza con cookie (omite 2FA por 30 días)

---

## Pendientes (no implementados aún)

### Backend
- Endpoint de reporte de facturación por usuario:
  - `GET /api/admin/reportes/usuario/:id` — total facturado por usuario (solicitado pero no pedido aún)

---

## Notas
- Al crear un cliente, el sistema lo asigna automáticamente al usuario que lo creó (excepto super_admin)
- El super_admin no usa user_cliente_permisos — tiene acceso directo a todo
- Las políticas de seguridad se aplican al momento de crear/cambiar contraseña, no retroactivamente
- La promoción a super_admin solo puede hacerla otro super_admin desde la UI de Usuarios
- No se puede autopromoverse (el sistema bloquea cambiar el propio rol)
