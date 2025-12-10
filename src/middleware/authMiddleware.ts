// middleware/authMiddleware.ts
import { RequestHandler } from "express";
import { TokenManager } from "../utils/jwt";
import { prisma } from "../libs/prisma";

export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Token de autenticação não fornecido'
      });
    }

    const token = authHeader.split(' ')[1];
    
    // Verificar token JWT
    const payload = TokenManager.verifyToken(token);
    
    // Verificar se sessão existe e está ativa
    const session = await prisma.userSession.findFirst({
      where: {
        token: token,
        userId: payload.userId,
        isActive: true,
        expiresAt: { gt: new Date() }
      }
    });

    if (!session) {
      return res.status(401).json({
        success: false,
        error: 'Sessão inválida ou expirada'
      });
    }

    // Adicionar dados ao request
    req.user = {
      id: payload.userId,
      email: payload.email,
      sessionId: session.id
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Não autorizado'
    });
  }
};

// MIDDLEWARE PARA VERIFICAR SE 2FA ESTÁ ATIVO
export const require2FAIfEnabled: RequestHandler = async (req, res, next) => {
  if (!req.user) return next();

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { twoFactorEnabled: true }
  });

  // Se 2FA estiver ativado, verificar se foi validado nesta sessão
  if (user?.twoFactorEnabled) {
    const session = await prisma.userSession.findUnique({
      where: { id: req.user.sessionId },
      select: { authMethod: true }
    });

    if (session?.authMethod !== '2fa') {
      return res.status(403).json({
        success: false,
        error: 'Autenticação de dois fatores necessária'
      });
    }
  }

  next();
};