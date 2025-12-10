import { Router } from "express";
import { requireAuth, require2FAIfEnabled } from "../middleware/authMiddleware";
import {
  getActiveSessions,
  terminateSession,
  terminateAllSessions,
  enable2FA,
  verify2FA,
  disable2FA,
  generateNewBackupCodes
} from '../controllers/securityController'

const router = Router();

router.use(requireAuth);

router.get('/sessions', getActiveSessions);
router.delete('/sessions/:sessionId', terminateSession);
router.delete('/sessions', terminateAllSessions);

router.post('/2fa/enable', enable2FA);
router.post('/2fa/verify', verify2FA);
router.post('/2fa/disable', disable2FA);
router.post('/2fa/backup-codes', generateNewBackupCodes);

export default router;