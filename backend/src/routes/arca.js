const router = require('express').Router();
const pool   = require('../utils/db');
const arcaSvc = require('../services/arca');

async function getEmpresa(id, req, res) {
  const isAdmin = ['admin','super_admin'].includes(req.user?.role);
  const params  = [id];
  let where = 'WHERE id = $1';
  if (!isAdmin) { params.push(req.user.id); where += ' AND user_id = $2'; }
  const { rows } = await pool.query(`SELECT * FROM empresas ${where}`, params);
  if (!rows[0]) { res.status(404).json({ error: 'Empresa no encontrada' }); return null; }
  if (!rows[0].tiene_certificados) { res.status(400).json({ error: 'Sin certificados' }); return null; }
  return rows[0];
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
