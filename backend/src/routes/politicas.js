const router = require('express').Router()
const ctrl   = require('../controllers/politicas')
const { requireSuperAdmin } = require('../middleware/auth')

router.get('/', requireSuperAdmin, ctrl.obtener)
router.put('/', requireSuperAdmin, ctrl.actualizar)

module.exports = router
