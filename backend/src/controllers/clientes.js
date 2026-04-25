const supabase = require('../utils/supabase');

async function listar(req, res, next) {
  try {
    let q = supabase.from('clientes').select('*').eq('activo', true).order('razon_social').limit(2000);
    if (req.query.search) {
      const search = String(req.query.search).trim().slice(0, 100);
      q = q.or(`razon_social.ilike.%${search}%,cuit.ilike.%${search}%,dni.ilike.%${search}%`);
    }
    const { data, error } = await q;
    if (error) throw error;
    res.json(data);
  } catch (e) { next(e); }
}

async function obtener(req, res, next) {
  try {
    const { data, error } = await supabase.from('clientes').select('*').eq('id', req.params.id).single();
    if (error) return res.status(404).json({ error: 'Cliente no encontrado' });
    res.json(data);
  } catch (e) { next(e); }
}

async function crear(req, res, next) {
  try {
    const { razon_social, cuit, dni, condicion_iva, domicilio, email, telefono, notas } = req.body;
    const { data, error } = await supabase.from('clientes')
      .insert({ razon_social, cuit, dni, condicion_iva, domicilio, email, telefono, notas })
      .select('*').single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (e) { next(e); }
}

async function actualizar(req, res, next) {
  try {
    const { razon_social, cuit, dni, condicion_iva, domicilio, email, telefono, notas, activo } = req.body;
    const { data, error } = await supabase.from('clientes')
      .update({ razon_social, cuit, dni, condicion_iva, domicilio, email, telefono, notas, activo })
      .eq('id', req.params.id).select('*').single();
    if (error) throw error;
    res.json(data);
  } catch (e) { next(e); }
}

async function eliminar(req, res, next) {
  try {
    const { error } = await supabase.from('clientes').update({ activo: false }).eq('id', req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
