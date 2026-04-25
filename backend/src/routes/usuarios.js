const router = require('express').Router();
const ctrl   = require('../controllers/usuarios');
const { requireAdmin } = require('../middleware/auth');

router.use(requireAdmin);

router.get('/',              ctrl.listar);
router.put('/:id/rol',       ctrl.cambiarRol);
router.put('/:id/email',     ctrl.actualizarEmail);
router.delete('/:id',        ctrl.eliminar);
router.post('/invitar',      ctrl.invitar);

module.exports = router;
