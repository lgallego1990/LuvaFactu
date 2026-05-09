const router    = require('express').Router();
const pool      = require('../utils/db');
const padronSvc = require('../services/padron');

router.get('/:cuit', async (req, res, next) => {
  try {
    const cuit = req.params.cuit.replace(/\D/g, '');
    if (cuit.length !== 11) return res.status(400).json({ error: 'CUIT inválido — debe tener 11 dígitos' });

    const isAdmin = ['admin','super_admin'].includes(req.user?.role);
    const params  = [true];
    let where = 'WHERE tiene_certificados = $1';
    if (!isAdmin) { params.push(req.user.id); where += ` AND user_id = $2`; }

    const { rows } = await pool.query(
      `SELECT id, cuit, production, tiene_certificados FROM empresas ${where} LIMIT 1`,
      params
    );

    if (!rows.length) return res.status(400).json({ error: 'No hay empresa con certificados configurada' });

    const resultado = await padronSvc.consultarCuit(rows[0], cuit);
    if (!resultado) return res.status(404).json({ error: 'CUIT no encontrado en padrón ARCA' });

    res.json(resultado);
  } catch (e) { next(e); }
});

module.exports = router;
