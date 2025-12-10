// routes/userProfile.ts
import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware';
import {
  getMyProfile,
  updateMyProfile,
  updateMyPassword,
  deleteMyAccount,
  updateMyPreferences,
  getMyPreferences,
  getMySessions
} from '../controllers/userProfileController';

const router = Router();

// 🔒 TODAS AS ROTAS PRECISAM DE AUTENTICAÇÃO
router.use(requireAuth);

// 🎯 PERFIL
router.get('/me', getMyProfile);
router.put('/me', updateMyProfile);
router.put('/me/password', updateMyPassword);
router.delete('/me', deleteMyAccount);

// 🎯 PREFERÊNCIAS
router.get('/me/preferences', getMyPreferences);
router.put('/me/preferences', updateMyPreferences);

// 🎯 SESSÕES
router.get('/me/sessions', getMySessions);

export default router;