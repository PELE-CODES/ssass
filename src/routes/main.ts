import { Router, Request, Response } from "express";
import { register, login, googleAuth, logout, forgotPassword, resetPassword } from '../controllers/user';
import { verifyEmail, resendVerification } from '../controllers/verificationController';
import securityRoutes from './security'
import userProfileRoutes from './userProfile';
import adminRoutes from './admin';


export const router = Router();

router.get('/', (req: Request, res: Response) => {
  res.json({ 
    pong: true,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Health check endpoint
router.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'OK',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});
// rotas envolvidas diretamente com o usuario 
router.post('/auth/register', register);
router.post('/auth/login', login);
router.post('/auth/google', googleAuth);
router.get('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerification);
router.post('/auth/logout', logout);
router.post('/auth/forgot-password', forgotPassword);
router.post('/auth/reset-password', resetPassword);
router.use('/admin', adminRoutes);

// security
router.use('/auth', securityRoutes);

// usersPerfil
router.use('/user', userProfileRoutes);


router.get('/test', (req, res) => {
  res.json({ message: 'Router funcionando!' });
});


export default router;