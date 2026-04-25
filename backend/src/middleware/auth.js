const jwt            = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');

// Fallback: verificación remota si no hay JWT secret configurado
const supabaseAuth = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  { auth: { persistSession: false } }
);

async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token requerido' });

  const secret = process.env.SUPABASE_JWT_SECRET;

  if (secret) {
    // Verificación local — sin llamada a red, mucho más rápido
    // El secret de Supabase viene en base64 y debe decodificarse antes de verificar
    try {
      const secretBuffer = Buffer.from(secret, 'base64');
      const decoded = jwt.verify(token, secretBuffer);
      req.user = {
        id:           decoded.sub,
        email:        decoded.email,
        app_metadata: decoded.app_metadata || {},
      };
      req.user.role = decoded.app_metadata?.role || 'user';
      return next();
    } catch {
      return res.status(401).json({ error: 'Token inválido o expirado' });
    }
  }

  // Fallback: verificación remota vía Supabase (usado si no hay SUPABASE_JWT_SECRET en .env)
  const { data: { user }, error } = await supabaseAuth.auth.getUser(token);
  if (error || !user) return res.status(401).json({ error: 'Token inválido o expirado' });

  req.user = user;
  req.user.role = user.app_metadata?.role || 'user';
  next();
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Se requiere rol administrador' });
  }
  next();
}

module.exports = auth;
module.exports.requireAdmin = requireAdmin;
