const router  = require('express').Router();
const multer  = require('multer');
const ctrl    = require('../controllers/empresas');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 }, // certificados PEM: típicamente 2-4 KB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.crt', '.key', '.pem'];
    const ext = require('path').extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

router.get('/',                            ctrl.listar);
router.get('/:id',                         ctrl.obtener);
router.post('/',                           require('../middleware/auth').requireRole('admin','super_admin'), ctrl.crear);
router.put('/:id',                         ctrl.actualizar);
router.delete('/:id',                      require('../middleware/auth').requireSuperAdmin, ctrl.eliminar);
router.post('/:id/certificados',           upload.fields([{ name: 'cert', maxCount: 1 }, { name: 'key', maxCount: 1 }]), ctrl.subirCertificados);
router.get('/:id/arca/test',               ctrl.testArca);

module.exports = router;
