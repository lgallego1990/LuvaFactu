const supabase = require('./supabase');

/**
 * Para un usuario no-admin: verifica que la empresa con `empresaId`
 * pertenezca a `userId`. Si no pertenece, responde 403 y retorna false.
 * Admin (isAdmin=true) siempre pasa.
 */
async function checkOwnEmpresa(empresaId, userId, isAdmin, res) {
  if (isAdmin) return true;
  const { data } = await supabase
    .from('empresas')
    .select('id')
    .eq('id', empresaId)
    .eq('user_id', userId)
    .single();
  if (!data) {
    res.status(403).json({ error: 'No tenés acceso a esta empresa' });
    return false;
  }
  return true;
}

/**
 * Devuelve un array con los IDs de las empresas del usuario.
 * Admin recibe null (sin restricción).
 */
async function getEmpresaIds(userId, isAdmin) {
  if (isAdmin) return null;
  const { data } = await supabase
    .from('empresas')
    .select('id')
    .eq('user_id', userId);
  return (data || []).map(e => e.id);
}

module.exports = { checkOwnEmpresa, getEmpresaIds };
