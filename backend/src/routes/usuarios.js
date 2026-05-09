const router = require('express').Router()
const ctrl   = require('../controllers/usuarios')
const { requireAdmin, requireSuperAdmin } = require('../middleware/auth')

// Admin + super_admin
router.get('/',                           requireAdmin, ctrl.listar)
router.get('/invitaciones',               requireAdmin, ctrl.listarInvitaciones)
router.post('/invitar',                   requireAdmin, ctrl.invitar)
router.put('/:id/desbloquear',            requireAdmin, ctrl.desbloquear)
router.put('/:id/password',               requireAdmin, ctrl.cambiarPassword)
router.put('/:id/email',                  requireAdmin, ctrl.actualizarEmail)
router.put('/:id/datos',                  requireAdmin, ctrl.actualizarDatos)
router.delete('/invitaciones/:id',        requireAdmin, ctrl.cancelarInvitacion)
router.post('/invitaciones/:id/reenviar', requireAdmin, ctrl.reenviarInvitacion)

// Roles: admin puede alternar user↔admin; super_admin puede todo
router.put('/:id/rol',                    requireAdmin, ctrl.cambiarRol)
router.delete('/:id',                     requireSuperAdmin, ctrl.eliminar)

// Solo super_admin — permisos de clientes
router.get('/:id/clientes',              requireSuperAdmin, ctrl.listarClientesUsuario)
router.post('/:id/clientes',             requireSuperAdmin, ctrl.asignarCliente)
router.delete('/:id/clientes/:cid',      requireSuperAdmin, ctrl.quitarCliente)

// Solo super_admin — permisos de empresas
router.get('/:id/empresas',              requireSuperAdmin, ctrl.listarEmpresasUsuario)
router.post('/:id/empresas',             requireSuperAdmin, ctrl.asignarEmpresa)
router.delete('/:id/empresas/:eid',      requireSuperAdmin, ctrl.quitarEmpresa)

module.exports = router
