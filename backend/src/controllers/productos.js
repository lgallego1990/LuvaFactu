const supabase = require('../utils/supabase');

async function listar(req, res, next) {
  try {
    let q = supabase.from('productos').select('*, empresas(id, razon_social)').eq('activo', true).order('descripcion').limit(2000);
    if (req.query.empresa_id) q = q.eq('empresa_id', req.query.empresa_id);
    if (req.query.search) q = q.ilike('descripcion', `%${req.query.search}%`);
    const { data, error } = await q;
    if (error) throw error;
    res.json(data);
  } catch (e) { next(e); }
}

async function obtener(req, res, next) {
  try {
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
    const { error } = await supabase.from('productos').update({ activo: false }).eq('id', req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
