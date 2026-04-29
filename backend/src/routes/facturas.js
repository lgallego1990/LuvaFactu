const router = require('express').Router();
const ctrl   = require('../controllers/facturas');

router.get('/',                    ctrl.listar);
router.post('/preview-pdf',        ctrl.previewPDF);
router.post('/preview-email',      ctrl.previewEmail);
router.get('/:id',                 ctrl.obtener);
router.post('/',                   ctrl.emitir);
router.get('/:id/pdf',             ctrl.descargarPDF);
router.post('/:id/enviar-email',   ctrl.enviarEmail);
router.patch('/:id/estado',        ctrl.actualizarEstado);

module.exports = router;
