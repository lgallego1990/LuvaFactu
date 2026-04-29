const router   = require('express').Router();
const supabase  = require('../utils/supabase');
const padronSvc = require('../services/padron');

// GET /api/padron/:cuit
// Consulta ws_sr_padron_a13 y devuelve datos del contribuyente
router.get('/:cuit', async (req, res, next) => {
  try {
    const cuit = req.params.cuit.replace(/\D/g, '');
    if (cuit.length !== 11) {
      return res.status(400).json({ error: 'CUIT inválido — debe tener 11 dígitos' });
    }

    // Usar la primera empresa del usuario autenticado que tenga certificados
    const isAdmin = req.user?.role === 'admin';
    let qEmp = supabase
      .from('empresas')
      .select('id, cuit, production, tiene_certificados')
      .eq('tiene_certificados', true);
    if (!isAdmin) qEmp = qEmp.eq('user_id', req.user.id);
    const { data: empresas } = await qEmp.limit(1);

    if (!empresas?.length) {
      return res.status(400).json({ error: 'No hay empresa con certificados configurada' });
    }

    const resultado = await padronSvc.consultarCuit(empresas[0], cuit);

    if (!resultado) {
      return res.status(404).json({ error: 'CUIT no encontrado en padrón ARCA' });
    }

    res.json(resultado);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
