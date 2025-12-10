import { RequestHandler } from "express";
import { securityService } from "../services/securityService";
import { sendResponse, sendError } from "./user"; // Reutilize seus helpers
import { prisma } from "../libs/prisma";

//  GET SESSÕES ATIVAS 
export const getActiveSessions: RequestHandler = async (req, res) => {
  try {
    const userId = req.user?.id;

    if(!userId) {
      return sendError (res, 401, 'Não autentica')
    }

    const result = await securityService.getActiveSessions(userId);
    
    if(!result.success) {
      return sendError( res, 400, result.error || 'Erro ao buscar sessão ');
    }

    return sendResponse(res, 200, {
      message: 'Sessões ativas recuperadas',
      sessions: result.data
    });
  }catch(error) {
    console.error('error na sessão: ', error);
    return sendError(res, 500, 'erro interno no servidor')
  }
};

// FINALIZAR SESSÃO ESPECIFICA
export const terminateSession: RequestHandler = async (req, res ) => {
  try {
    const userId = req.user?.id;
    const { sessionId } = req.params;

    if(!userId) {
      return sendError( res, 401, "Não autenticado")
    }

    const result = await securityService.terminateAllSessions(userId,sessionId);

    if(!result.success) {
      return sendError(res, 400 ,result.error || 'Erro ao finalizar sessão')
    }

    return sendResponse(res, 200, {
      message: result.message
    });
  }catch(error) {
    console.error('Erro no termninateSession: ', error);
    return sendError(res, 500, 'erro interno do servidor');
  }
};

// FINALIZAR TODAS AS SESSÕES
export const terminateAllSessions: RequestHandler = async (req, res ) => {
  try {
    const userId = req.user?.id;
    const currentSessionId = req.user?.sessionId;

    if(!userId || !currentSessionId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const result = await securityService.terminateAllSessions(userId, currentSessionId);

    if(!result.success) {
      return sendError(res, 400, result.error || ' Erro ao finalizar sessões');
    }

    return sendResponse(res, 200, {
      message: result.message
    });
  }catch( error) {
    console.error('erro no terminateAllSessions :', error);
    return sendError(res, 500, 'Erro interno no servidor')
  }
};


//  ATIVAR 2FA
export const enable2FA: RequestHandler = async (req, res) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const result = await securityService.enable2FA(userId);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao ativar 2FA');
    }

    return sendResponse(res, 200, {
      message: 'Escaneie o QR Code com seu app autenticador',
      qrCodeUrl: result.data?.qrCodeUrl,
      backupCodes: result.data?.backupCodes // ⚠️ Mostrar apenas uma vez
    });
  } catch (error) {
    console.error('Erro no enable2FA:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  VERIFICAR CÓDIGO 2FA
export const verify2FA: RequestHandler = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { code } = req.body;

    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    if (!code || code.length !== 6) {
      return sendError(res, 400, 'Código de 6 dígitos é obrigatório');
    }

    const result = await securityService.verify2FACode(userId, code);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Código inválido');
    }

    // Atualizar sessão para marcar que 2FA foi validado
    if (req.user?.sessionId) {
      await prisma.userSession.update({
        where: { id: req.user.sessionId },
        data: { authMethod: '2fa' }
      });
    }

    return sendResponse(res, 200, {
      message: result.message
    });
  } catch (error) {
    console.error('Erro no verify2FA:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  DESATIVAR 2FA
export const disable2FA: RequestHandler = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { password } = req.body;

    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    if (!password) {
      return sendError(res, 400, 'Senha é obrigatória para desativar 2FA');
    }

    const result = await securityService.disable2FA(userId, password);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao desativar 2FA');
    }

    return sendResponse(res, 200, {
      message: result.message
    });
  } catch (error) {
    console.error('Erro no disable2FA:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  GERAR NOVOS CÓDIGOS DE BACKUP
export const generateNewBackupCodes: RequestHandler = async (req, res) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const result = await securityService.generateNewBackupCodes(userId);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao gerar códigos');
    }

    return sendResponse(res, 200, {
      message: result.message,
      backupCodes: result.data?.backupCodes
    });
  } catch (error) {
    console.error('Erro no generateNewBackupCodes:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};