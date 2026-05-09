const router = require('express').Router()
const ctrl   = require('../controllers/presupuestos')
const { requireRole } = require('../middleware/auth')

router.get('/',              ctrl.listar)
router.get('/empresa',       ctrl.empresaInfo)
router.post('/bulk-delete',  requireRole('super_admin'), ctrl.bulkEliminar)
router.get('/:id',           ctrl.obtener)
router.post('/',             ctrl.crear)
router.put('/:id',           ctrl.actualizar)
router.patch('/:id/estado',  ctrl.actualizarEstado)
router.delete('/:id',        requireRole('super_admin'), ctrl.eliminar)
router.post('/:id/duplicar', ctrl.duplicar)
router.post('/:id/email',    ctrl.enviarEmail)

module.exports = router
