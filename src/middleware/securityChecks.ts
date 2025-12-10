// middleware/securityChecks.ts
import { RequestHandler } from "express";
import { prisma } from "../libs/prisma";

// Verificar se o alvo não é um admin superior
export const checkTargetNotSuperiorAdmin: RequestHandler = async (req, res, next) => {
  try {
    const adminId = req.user?.id;
    const targetUserId = parseInt(req.params.id || req.params.userId);
    
    if (!adminId || isNaN(targetUserId)) return next();

    // Buscar nível do admin atual
    const admin = await prisma.user.findUnique({
      where: { id: adminId },
      include: { role: true }
    });

    // Buscar nível do alvo
    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: { role: true }
    });

    // Se o alvo tiver role mais poderosa, bloquear
    if (admin?.role?.name === 'admin' && target?.role?.name === 'superadmin') {
      return res.status(403).json({
        success: false,
        error: 'Não é possível modificar um superadmin'
      });
    }

    next();
  } catch (error) {
    console.error('Erro na verificação de segurança:', error);
    next();
  }
};

// Rate limiting para ações administrativas
export const adminRateLimit: RequestHandler = async (req, res, next) => {
  const adminId = req.user?.id;
  
  // Implementar lógica de rate limiting
  // Ex: Máximo 10 ações por minuto por admin
  
  next();
};