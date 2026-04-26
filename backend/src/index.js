require('dotenv').config();
const fs = require('fs');

// En Windows, agregar openssl de Git al PATH para que arca-facturacion pueda firmarlo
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

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

// Advertencias de configuración al arrancar
if (!process.env.FRONTEND_URL || process.env.FRONTEND_URL === '*') {
  console.warn('[WARN] FRONTEND_URL no está configurado — CORS abierto a todos los orígenes. Configurá FRONTEND_URL en producción.');
}
if (!process.env.SUPABASE_JWT_SECRET) {
  console.warn('[WARN] SUPABASE_JWT_SECRET no está configurado — usando verificación de token remota (más lenta). Agregá el JWT secret de Supabase al .env para verificación local.');
}

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}));
app.use(morgan('combined'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/health', (_req, res) => res.json({ ok: true }));

const auth = require('./middleware/auth');
app.use('/api', auth);

app.use('/api/empresas',  require('./routes/empresas'));
app.use('/api/clientes',  require('./routes/clientes'));
app.use('/api/productos', require('./routes/productos'));
app.use('/api/facturas',  require('./routes/facturas'));
app.use('/api/arca',      require('./routes/arca'));
app.use('/api/usuarios',  require('./routes/usuarios'));

app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.status || 500;
  const message = status < 500 ? (err.message || 'Error en la solicitud') : 'Error interno del servidor';
  res.status(status).json({ error: message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend escuchando en :${PORT}`));
