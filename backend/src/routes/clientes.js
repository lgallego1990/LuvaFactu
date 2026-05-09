const router = require('express').Router()
const ctrl   = require('../controllers/clientes')
const { requireRole } = require('../middleware/auth')

router.get('/',       ctrl.listar)
router.get('/:id',    ctrl.obtener)
router.post('/',      ctrl.crear)
router.put('/:id',    ctrl.actualizar)
router.delete('/:id', requireRole('admin', 'super_admin'), ctrl.eliminar)

module.exports = router
