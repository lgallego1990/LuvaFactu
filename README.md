# Facturador Electrónico Argentina — ARCA/AFIP

Sistema web de facturación electrónica conectado al Web Service WSFE de ARCA (ex-AFIP). Gestiona múltiples empresas emisoras, cada una con sus propios certificados digitales.

## Stack

- **Frontend**: React 18 + Vite + Tailwind CSS
- **Backend**: Node.js + Express
- **Base de datos**: Supabase (PostgreSQL + Auth)
- **Deploy**: Docker Compose + Nginx en Ubuntu Server

---

## Setup paso a paso

### 1. Supabase

1. Crear un proyecto en [supabase.com](https://supabase.com)
2. Ir a **SQL Editor** y ejecutar el contenido de `supabase_schema.sql`
3. En **Authentication → Settings** habilitar Email/Password
4. Crear el primer usuario administrador en **Authentication → Users**
5. Copiar de **Settings → API**:
   - Project URL
   - `anon` public key
   - `service_role` secret key
   - JWT Secret

### 2. Variables de entorno

```bash
# Backend
cp backend/.env.example backend/.env
# Editar backend/.env con los valores de Supabase

# Frontend
cp frontend/.env.example frontend/.env
# Editar frontend/.env con los valores de Supabase
```

### 3. Certificados ARCA

Cada empresa emisora necesita un certificado digital emitido por ARCA:
- Solicitar en [https://wsass.afip.gov.ar/wsass/](https://wsass.afip.gov.ar/wsass/)
- Generar CSR y obtener el par `.crt` + `.key`
- Los archivos se suben desde la UI en **Empresas → Subir Certificados**

### 4. Docker Compose

```bash
# Construir y levantar todos los servicios
docker compose up --build -d

# Ver logs
docker compose logs -f

# Detener
docker compose down
```

La aplicación queda disponible en `http://tu-servidor`.

### 5. Primer uso

1. Abrir `http://tu-servidor` → login con el usuario creado en Supabase
2. Ir a **Empresas** → crear empresa con CUIT y punto de venta
3. Subir certificados `.crt` y `.key` de ARCA
4. Hacer clic en **Test ARCA** para verificar la conectividad (homologación)
5. Crear clientes y productos
6. Ir a **Nueva Factura** → seleccionar empresa → emitir

### 6. HTTPS en producción

Usar Certbot con Nginx en el servidor host:

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d tu-dominio.com
```

Actualizar `nginx/nginx.conf` para escuchar en 443 y redirigir 80→443.

---

## Estructura del proyecto

```
facturador/
├── docker-compose.yml
├── supabase_schema.sql
├── nginx/nginx.conf
├── backend/
│   ├── Dockerfile
│   ├── .env.example
│   └── src/
│       ├── index.js
│       ├── middleware/auth.js
│       ├── routes/
│       ├── controllers/
│       ├── services/arca.js
│       ├── services/pdf.js
│       └── utils/supabase.js
└── frontend/
    ├── Dockerfile
    ├── .env.example
    └── src/
        ├── App.jsx
        ├── store/auth.js
        ├── lib/api.js
        ├── components/layout/Layout.jsx
        └── pages/
```

---

## Tipos de comprobante soportados

| Clave | Descripción | Código AFIP |
|-------|-------------|-------------|
| FA    | Factura A   | 1           |
| FB    | Factura B   | 6           |
| FC    | Factura C   | 11          |
| NCA   | Nota de Crédito A | 3     |
| NCB   | Nota de Crédito B | 8     |
| NCC   | Nota de Crédito C | 13    |

## Alícuotas de IVA soportadas

| Alícuota | ID AFIP |
|----------|---------|
| 0%       | 3       |
| 10.5%    | 4       |
| 21%      | 5       |
| 27%      | 6       |

---

## Notas importantes

- Los certificados ARCA se guardan en el volumen Docker `certs_data` → `/app/certs`
- El backend usa `service_role` de Supabase (bypasea RLS)
- El frontend usa `anon` key solo para autenticación (login/logout)
- Para facturar en producción, activar el flag `production` en la empresa y usar certificados de producción de ARCA
