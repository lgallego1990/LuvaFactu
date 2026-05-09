require('dotenv').config();
const fs   = require('fs');
const path = require('path');

// En Windows: agregar openssl de Git al PATH
if (process.platform === 'win32') {
  const candidates = [
    'C:\\Program Files\\Git\\usr\\bin',
    'C:\\Program Files (x86)\\Git\\usr\\bin',
    'C:\\Program Files\\OpenSSL-Win64\\bin',
    'C:\\Program Files\\OpenSSL\\bin',
  ];
  const found = candidates.find(p => fs.existsSync(p + '\\openssl.exe'));
  if (found) {
    process.env.PATH = found + ';' + process.env.PATH;
    console.log(`[INFO] OpenSSL encontrado en: ${found}`);
  } else {
    console.warn('[WARN] OpenSSL no encontrado en ubicaciones comunes. Las llamadas a ARCA pueden fallar.');
  }
}

const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const morgan    = require('morgan');
const rateLimit = require('express-rate-limit');

if (!process.env.FRONTEND_URL || process.env.FRONTEND_URL === '*') {
  console.warn('[WARN] FRONTEND_URL no configurado — CORS abierto a todos los orígenes.');
}
if (process.env.NODE_ENV === 'production' && (!process.env.FRONTEND_URL || process.env.FRONTEND_URL === '*')) {
  console.error('[FATAL] FRONTEND_URL no configurado en producción.');
  process.exit(1);
}
if (!process.env.JWT_SECRET) {
  console.error('[FATAL] JWT_SECRET no configurado.');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('[FATAL] DATABASE_URL no configurado.');
  process.exit(1);
}

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false })); // CSP deshabilitado — no interfiere con la SPA
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}));

app.use(morgan(':method :url :status :res[content-length] - :response-time ms'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting general
app.use('/api', rateLimit({
  windowMs: 60_000, max: 120, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Esperá un momento y volvé a intentar.' },
}));

// Rate limiting para emisión de facturas (llaman a AFIP con CAE reales)
app.use('/api/facturas', rateLimit({
  windowMs: 60_000, max: 15, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Límite de emisiones alcanzado. Esperá un minuto.' },
  skip: (req) => req.method === 'GET',
}));

// Rate limiting para creación de usuarios
app.use('/api/usuarios/invitar', rateLimit({
  windowMs: 3_600_000, max: 10, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Límite de creación de usuarios alcanzado. Esperá una hora.' },
}));

app.get('/health', (_req, res) => res.json({ ok: true }));

// Ruta de auth — SIN middleware de auth (es el login)
app.use('/api/auth', require('./routes/auth'));

// Descarga pública de facturas por token (no requiere sesión)
app.get('/api/facturas/descargar/:token', require('./controllers/facturas').descargarPorToken);

// Rutas públicas de presupuestos (sin auth — para clientes externos)
app.use('/api/presupuestos/publico', require('./routes/presupuestosPublico'));

// Middleware de auth para todas las rutas /api restantes
const auth = require('./middleware/auth');
app.use('/api', auth);

app.use('/api/empresas',  require('./routes/empresas'));
app.use('/api/clientes',  require('./routes/clientes'));
app.use('/api/productos', require('./routes/productos'));
app.use('/api/facturas',  require('./routes/facturas'));
app.use('/api/arca',      require('./routes/arca'));
app.use('/api/usuarios',  require('./routes/usuarios'));
app.use('/api/politicas', require('./routes/politicas'));
app.use('/api/padron',       require('./routes/padron'));
app.use('/api/presupuestos', require('./routes/presupuestos'));

// Servir frontend estático (React build)
const distPath = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath, { etag: true, lastModified: true }));
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  console.warn('[WARN] frontend/dist no encontrado — ejecutar: cd frontend && npm run build');
}

// Error handler
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  console.error(`[${new Date().toISOString()}] ${status} ${err.message}${isProd ? '' : '\n' + err.stack}`);
  const message = status < 500 ? (err.message || 'Error en la solicitud') : 'Error interno del servidor';
  res.status(status).json({ error: message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend escuchando en :${PORT}`));
