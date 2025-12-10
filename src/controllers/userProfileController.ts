// controllers/userProfileController.ts
import { RequestHandler } from "express";
import { userProfileService } from "../services/userProfileService";
import { UpdateProfileData, UpdatePasswordData } from "../types/userTypes";
import { sendResponse, sendError } from "./user";

//  GET /user/me
export const getMyProfile: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const result = await userProfileService.getUserProfile(userId);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao buscar perfil');
    }

    return sendResponse(res, 200, {
      message: 'Perfil recuperado com sucesso',
      user: result.data
    });
  } catch (error) {
    console.error('Erro no getMyProfile:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  PUT /user/me
export const updateMyProfile: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const updateData: UpdateProfileData = req.body;

    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    // Validação básica
    if (updateData.name && updateData.name.length < 2) {
      return sendError(res, 400, 'Nome deve ter pelo menos 2 caracteres');
    }

    if (updateData.username && updateData.username.length < 3) {
      return sendError(res, 400, 'Username deve ter pelo menos 3 caracteres');
    }

    const result = await userProfileService.updateProfile(userId, updateData);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao atualizar perfil');
    }

    return sendResponse(res, 200, {
      message: 'Perfil atualizado com sucesso',
      user: result.data
    });
  } catch (error) {
    console.error('Erro no updateMyProfile:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  PUT /user/me/password
export const updateMyPassword: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const passwordData: UpdatePasswordData = req.body;

    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const result = await userProfileService.updatePassword(userId, passwordData);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao atualizar senha');
    }

    return sendResponse(res, 200, {
      message: result.message || 'Senha atualizada com sucesso'
    });
  } catch (error) {
    console.error('Erro no updateMyPassword:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  DELETE /user/me
export const deleteMyAccount: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const { password } = req.body;

    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    if (!password) {
      return sendError(res, 400, 'Senha é obrigatória para deletar conta');
    }

    const result = await userProfileService.deleteAccount(userId, password);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao deletar conta');
    }

    return sendResponse(res, 200, {
      message: result.message || 'Conta deletada com sucesso'
    });
  } catch (error) {
    console.error('Erro no deleteMyAccount:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  PUT /user/me/preferences
export const updateMyPreferences: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const preferences = req.body;

    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const result = await userProfileService.updatePreferences(userId, preferences);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao atualizar preferências');
    }

    return sendResponse(res, 200, {
      message: 'Preferências atualizadas com sucesso',
      preferences: result.data
    });
  } catch (error) {
    console.error('Erro no updateMyPreferences:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  GET /user/me/preferences
export const getMyPreferences: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const result = await userProfileService.getPreferences(userId);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao buscar preferências');
    }

    return sendResponse(res, 200, {
      message: 'Preferências recuperadas com sucesso',
      preferences: result.data
    });
  } catch (error) {
    console.error('Erro no getMyPreferences:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

// GET /user/me/sessions
export const getMySessions: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const result = await userProfileService.getActiveSessions(userId);
    
    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao buscar sessões');
    }

    return sendResponse(res, 200, {
      message: 'Sessões recuperadas com sucesso',
      sessions: result.data
    });
  } catch (error) {
    console.error('Erro no getMySessions:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};