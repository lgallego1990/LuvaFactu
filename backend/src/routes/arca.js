const router   = require('express').Router();
const supabase = require('../utils/supabase');
const arcaSvc  = require('../services/arca');

async function getEmpresa(id, req, res) {
  const isAdmin = req.user?.role === 'admin';
  let q = supabase.from('empresas').select('*').eq('id', id);
  if (!isAdmin) q = q.eq('user_id', req.user.id);
  const { data, error } = await q.single();
  if (error || !data) { res.status(404).json({ error: 'Empresa no encontrada' }); return null; }
  if (!data.tiene_certificados) { res.status(400).json({ error: 'Sin certificados' }); return null; }
  return data;
}

router.get('/empresa/:id/tipos-cbte', async (req, res, next) => {
  try {
    const empresa = await getEmpresa(req.params.id, req, res);
    if (!empresa) return;
    const result = await arcaSvc.tiposCbte(empresa);
    res.json(result);
  } catch (e) { next(e); }
});

router.get('/empresa/:id/puntos-venta', async (req, res, next) => {
  try {
    const empresa = await getEmpresa(req.params.id, req, res);
    if (!empresa) return;
    const result = await arcaSvc.puntosVenta(empresa);
    res.json(result);
  } catch (e) { next(e); }
});

router.get('/empresa/:id/ultimo-cbte', async (req, res, next) => {
  try {
    const empresa = await getEmpresa(req.params.id, req, res);
    if (!empresa) return;
    const { pto_vta, tipo_cbte } = req.query;
    if (!pto_vta || !tipo_cbte) return res.status(400).json({ error: 'Faltan pto_vta y tipo_cbte' });
    const result = await arcaSvc.ultimoComprobante(empresa, Number(pto_vta), tipo_cbte);
    res.json(result);
  } catch (e) { next(e); }
});

module.exports = router;
