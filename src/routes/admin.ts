import { Router } from "express";
import {
  requireAdmin, 
  requirePermission,
  requireUserAccess 
} from '../middleware/adminMiddleware'
import {
  listUsers,
  getUserDetails,
  toggleUserStatus,
  deleteUser,
  getAdminStats
} from '../controllers/adminController'

const router = Router();


// 🔐 TODAS AS ROTAS ADMIN PRECISAM DE PERMISSÃO
router.use(requireAdmin);

// GERENCIAMENTO DO USUARIO
router.get('/users',
  requirePermission('admin', 'read'),
  listUsers
);

router.get('/users/:id',
  requirePermission('admin', 'read'),
  requireUserAccess('read'),
  getUserDetails
);
router.put('/users/:id/status', 
  requirePermission('admin', 'update'),
  requireUserAccess('update'),
  toggleUserStatus
);

router.delete('/users/:id', 
  requirePermission('admin', 'delete'),
  requireUserAccess('delete'),
  deleteUser
);

// 📊 ESTATÍSTICAS
router.get('/stats', 
  requirePermission('admin', 'read'),
  getAdminStats
);

export default router;
