import { sign, verify, TokenExpiredError, JsonWebTokenError } from "jsonwebtoken";
import { prisma } from "../libs/prisma";
import { v4 } from "uuid";
import { authenticator } from "otplib";

export const verify2FALogin = async (tempToken: string, twoFACode: string) => {
  try {
    // VERIFICAR TOKEN TEMPORÁRIO
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET não configurado');
    }

    const decoded = verify(tempToken, jwtSecret) as any;
    
    if (decoded.type !== '2fa_required') {
      return { success: false, error: 'Token inválido' };
    }

    const userId = decoded.userId;

    // VERIFICAR CÓDIGO 2FA
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorSecret: true, backupCodes: true }
    });

    if (!user || !user.twoFactorSecret) {
      return { success: false, error: '2FA não configurado' };
    }

    const isValid = authenticator.verify({
      token: twoFACode,
      secret: user.twoFactorSecret
    });

    // VERIFICAR SE É CÓDIGO DE BACKUP
    let isBackupCode = false;
    if (!isValid && user.backupCodes && user.backupCodes.includes(twoFACode)) {
      isBackupCode = true;
      // REMOVER CÓDIGO DE BACKUP USADO
      const newBackupCodes = user.backupCodes.filter(code => code !== twoFACode);
      await prisma.user.update({
        where: { id: userId },
        data: { backupCodes: newBackupCodes }
      });
    }

    if (!isValid && !isBackupCode) {
      return { success: false, error: 'Código 2FA inválido' };
    }

    // BUSCAR INFORMAÇÕES COMPLETAS DO USUÁRIO
    const fullUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        emailVerified: true
      }
    });

    if (!fullUser) {
      return { success: false, error: 'Usuário não encontrado' };
    }

    // GERAR TOKEN DE SESSÃO COMPLETO
    const token = sign(
      {
        userId: fullUser.id,
        email: fullUser.email,
        sessionId: v4()
      },
      jwtSecret,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        issuer: process.env.JWT_ISSUER || "your-app-name"
      } as any 
    );

    // CRIAR SESSÃO COM authMethod = '2fa'
    const session = await prisma.userSession.create({
      data: {
        userId: fullUser.id,
        token: token,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ipAddress: "", // Preenchido no controller
        userAgent: "", // Preenchido no controller
        authMethod: '2fa'
      }
    });

    return {
      success: true,
      data: {
        token,
        userId: fullUser.id,
        name: fullUser.name,
        email: fullUser.email,
        sessionId: session.id,
        expiresAt: session.expiresAt,
        usedBackupCode: isBackupCode
      }
    };

  } catch (error: any) { 
    console.error('Erro na verificação 2FA:', error);
    
    
    if (error.name === 'TokenExpiredError') {
      return { success: false, error: 'Token expirado. Faça login novamente.' };
    }
    
    if (error.name === 'JsonWebTokenError') {
      return { success: false, error: 'Token inválido' };
    }

    return { success: false, error: 'Erro na verificação 2FA' };
  }
};