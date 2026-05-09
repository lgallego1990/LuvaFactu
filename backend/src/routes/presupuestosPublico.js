const router = require('express').Router()
const ctrl   = require('../controllers/presupuestos')

router.get('/:token',            ctrl.obtenerPublico)
router.post('/:token/responder', ctrl.responderPublico)

module.exports = router
