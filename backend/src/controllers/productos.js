const supabase = require('../utils/supabase');
const { getEmpresaIds } = require('../utils/tenant');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validarUUID = (id, res) => {
  if (!UUID_RE.test(id)) { res.status(400).json({ error: 'ID inválido' }); return false; }
  return true;
};

async function listar(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'admin';
    let q = supabase.from('productos').select('*, empresas(id, razon_social)').eq('activo', true).order('descripcion').limit(2000);

    if (req.query.empresa_id) {
      q = q.eq('empresa_id', req.query.empresa_id);
    } else if (!isAdmin) {
      // Limitar a productos sin empresa (globales) o de empresas del usuario
      const ids = await getEmpresaIds(req.user.id, false);
      // Productos sin empresa_id son accesibles a todos; con empresa_id solo los del usuario
      q = q.or(`empresa_id.is.null${ids.length ? `,empresa_id.in.(${ids.join(',')})` : ''}`);
    }

    if (req.query.search) q = q.ilike('descripcion', `%${req.query.search}%`);
    const { data, error } = await q;
    if (error) throw error;
    res.json(data);
  } catch (e) { next(e); }
}

async function obtener(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return;
    const { data, error } = await supabase.from('productos').select('*, empresas(id, razon_social)').eq('id', req.params.id).single();
    if (error) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(data);
  } catch (e) { next(e); }
}

async function crear(req, res, next) {
  try {
    const { empresa_id, descripcion, precio_unitario, alicuota_iva, unidad } = req.body;
    const { data, error } = await supabase.from('productos')
      .insert({ empresa_id: empresa_id || null, descripcion, precio_unitario, alicuota_iva, unidad })
      .select('*').single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (e) { next(e); }
}

async function actualizar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return;
    const { empresa_id, descripcion, precio_unitario, alicuota_iva, unidad, activo } = req.body;
    const { data, error } = await supabase.from('productos')
      .update({ empresa_id: empresa_id || null, descripcion, precio_unitario, alicuota_iva, unidad, activo })
      .eq('id', req.params.id).select('*').single();
    if (error) throw error;
    res.json(data);
  } catch (e) { next(e); }
}

async function eliminar(req, res, next) {
  try {
    if (!validarUUID(req.params.id, res)) return;
    const { error } = await supabase.from('productos').update({ activo: false }).eq('id', req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
