import { length } from "class-validator";
import { prisma } from "../libs/prisma"; 
import { authenticator } from "otplib";
import  QRCode  from "qrcode";
import { array, success } from "zod";
import { verify } from "jsonwebtoken";
import { merge } from "zod/v4/core/util.cjs";

export const securityService = {
  // GET DE SESSÕES ATIVAS 
    getActiveSessions : async ( userId : number ) => {
      try {
        const sessions = await prisma.userSession.findMany({
          where: {
            userId,
            isActive: true,
            expiresAt: { gt: new Date() }
          },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            ipAddress: true,
            userAgent: true,
            device: true,
            location: true,
            authMethod: true,
            createdAt: true,
            expiresAt: true
          }
        });

        return {
          success: true,
          data: sessions
        };
      }catch(error) {
        console.error('Erro ao buscar sessôes: ', error);
        return { success: false, error: ' Erro ao buscar sessões' }
      }
    },

    // FINALIZAÇÃO DE UMA SESSÃO 
    terminateSession: async ( userId: number, sessionId: string ) => {
      try {
        const session = await prisma.userSession.findFirst({
          where: {
            id: sessionId,
            userId: userId
          }
        });

        if(!session) {
          return { success: false, error: 'Sessão não encontrada' };
        }

        await prisma.userSession.update({
          where: { id: sessionId },
          data : { isActive: false }
        });

        return { success: true, message: 'Sessão finalizada com sucesso'}

      }catch(error) {
        console.error('Erro ao finalizar sessão: ', error);
        return { success: false, error: 'Erro ao finalizar sessão'}
      }
    },

    // FINALIZAÇÃO DE TODAS AS SESSÕES ( exceto a atual )
    terminateAllSessions: async ( userId: number, currentSessionId: string) => {
      try {
        await prisma.userSession.updateMany({
          where: {
            userId,
            id: { not: currentSessionId },
            isActive: true
          },
          data: { isActive: false}
        });

        return { success: true, message: 'Todas as outras sessôes foram finalizadas'}

      }catch( error) {
        console.error('Erro ao finalizar sessões: ', error);
        return { success: false, error :' Erro ao finalizar sessões' };
      }
    },

    // ATIVAÇÃO DO 2FA 
    enable2FA : async ( userId: number )=> {
      try {
        const user = await prisma.user.findUnique({
          where: { id: userId }
        });

        if(!user) {
          return { success: false, error:' Usuario não encontrado'}
        }

        //GERAR SECRET PARA O 2FA   
        const secret = authenticator.generateSecret();

        // Gerar codigo QR
        const otpauth = authenticator.keyuri(user.email, 'seu app ', secret);
        const qrCodeUrl = await QRCode.toDataURL(otpauth);

        // gerar codigos de backup 
        const backupCodes = Array.from({ length: 8}, () => 
        Math.random().toString(36).substring(2, 8).toUpperCase()
        );

        // Salvar secret e backup codes ()

        await prisma.user.update({
          where: { id: userId },
          data: {
            twoFactorSecret: secret,
            backupCodes: backupCodes
          }
        });

        return {
          success: true,
          data: {
            qrCodeUrl,
            backupCodes,
            secret
          }
        };
      }catch( error ) {
        console.error('Erro ao ativar o 2FA: ', error)
        return { success: false , error: 'Erro na ativação do 2FA'}
      };
    },

    // VERIFICAR CODIGO 2FA 
    verify2FACode : async ( userId: number, code: string ) => {
      try {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { twoFactorSecret: true}
        });
        
        if(!user || ! user.twoFactorSecret) {
          return { success: false, error: '2FA não configurado'}
        }

        // Verifcar codigo ToTP
         const isVAlid = authenticator.verify({
          token: code,
          secret: user.twoFactorSecret
         });

         if(!isVAlid) {
          // Verificar se e codigo de backup
          const backupVAlid = await verifyBackupCode(userId, code);
          if(!backupVAlid) {
            return { success: false, error:' Codigo invalido'}
          }
         }

         // ATIVAR O 2FA SE AINDA NÃO ESTIVER ATIVADO 
         await prisma.user.update({
          where: { id: userId },
          data: { twoFactorEnabled: true}
         });

         return { success : true, message:' 2FA verificado e ativado com sucesso'}
      }catch (error) {
        console.error('Errro ao verificar 2FA:', error);
        return { success: false, error: ' error verificar codigo'}
      }
    },

    // DESATIVAR 2FA 
    disable2FA: async (userId: number, password: string) => {
      try {
        // verificação de senha o user
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { password: true }
        });

        if(!user) {
           return { success: false, error:'Usuario não encontrado'}
        }

        // TODO: Verificar senha (implementar bcrypt.compare)

        // Desativar 2FA 
        await prisma.user.update({
          where: { id: userId },
          data: {
            twoFactorEnabled: false,
            twoFactorSecret: null,
            backupCodes: []
          }
        });

        return { success : true, message: '2FA desativado com sucesso'}
      }catch(error) {
        console.error('Error ao Desativar 2FA : ', error);
        return { success: false, error:'Erro ao desativar 2FA'}
      }
    },

     // GERAR NOVOS CÓDIGOS DE BACKUP
  generateNewBackupCodes: async (userId: number) => {
    try {
      const backupCodes = Array.from({ length: 8 }, () => 
        Math.random().toString(36).substring(2, 8).toUpperCase()
      );

      await prisma.user.update({
        where: { id: userId },
        data: { backupCodes }
      });

      return {
        success: true,
        data: { backupCodes },
        message: 'Novos códigos de backup gerados'
      };
    } catch (error) {
      console.error('Erro ao gerar backup codes:', error);
      return { success: false, error: 'Erro ao gerar códigos' };
    }
  }
};


async function verifyBackupCode( userId: number, code: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { backupCodes: true}
  });

  if(!user || !user.backupCodes) return false;

  const index = user.backupCodes.indexOf(code);
  if(index === -1) return false;

  // remover codigo usado 
  const newBackupCodes = user.backupCodes.filter((_, i) => i !== index);
  await prisma.user.update({
    where: { id: userId },
    data: { backupCodes: newBackupCodes }
  });

  return true;
}

