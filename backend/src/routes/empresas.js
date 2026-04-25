const router  = require('express').Router();
const multer  = require('multer');
const ctrl    = require('../controllers/empresas');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get('/',                            ctrl.listar);
router.get('/:id',                         ctrl.obtener);
router.post('/',                           ctrl.crear);
router.put('/:id',                         ctrl.actualizar);
router.delete('/:id',                      ctrl.eliminar);
router.post('/:id/certificados',           upload.fields([{ name: 'cert', maxCount: 1 }, { name: 'key', maxCount: 1 }]), ctrl.subirCertificados);
router.get('/:id/arca/test',               ctrl.testArca);

module.exports = router;
