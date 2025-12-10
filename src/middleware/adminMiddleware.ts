import { RequestHandler } from "express";
import { authorizationService } from "../services/authorizationService";
import { success } from "zod";
import { fa } from "zod/locales";

// Middleware para verificar se e admin
export const requireAdmin: RequestHandler = async ( req, res, next ) => {
  try {
    const userId = req.user?.id;

    if(!userId) {
      return res.status(401).json({
        success: false, 
        error: 'Não autenticado'
      });
    }

    const isAdmin = await authorizationService.isUserAdmin(userId);

    if(!isAdmin) {
      return res.status(403).json({
        success: false,
        error: 'Acesso restrito a administradores',
        requiredPermission: 'admin:access'
      });
    }

    next();
  }catch(error) {
    console.error('Erro no Middleware admin:', error);
    return res.status(500).json({
      success: false,
      error: 'Erro interno no servidor'
    });
  }
};

// Middleware para verificar permissão específica
export const requirePermission = (resorce: string, action: string): RequestHandler => {
  return async (req , res , next ) => {
    try { 
      const userId = req.user?.id;
      
      if(!userId) {
        return res.status(401).json({
          success: false,
          error: 'Não autenticado'
        });
      }

      const hasPermission = await authorizationService.hasPermission(userId , resorce, action);

      if(!hasPermission) {
        return res.status(403).json({
          success: false,
          error: 'Permissão negada ',
          requiredPermission: `${resorce}:${action}`
        })
      }

      next()
    }catch(error) {
      console.error('Erro no Middleware de permissão:', error)
      return res.status(500).json({
        success: false,
        error: 'Erro interno do servidor'
      });
    }
  };
};

// Middleware para verificar acesso a recurso de usuário específico
export const requireUserAccess = ( action: string): RequestHandler => {
  return async (req , res , next ) => {
    try {
      const requestingUserId = req.user?.id;
      const targetUserId = parseInt(req.params.id || req.params.userId);

      if(!requestingUserId) {
        return res.status(401).json({
          success: false,
          error: 'Não autenticado'
        });
      }

      if(isNaN(targetUserId)) {
        return res.status(400).json({
          success: 'false',
          error: 'ID de ussuario invalido'
        });
      }

      const canAccess = await authorizationService.canAccessUserResource(
        requestingUserId,
        targetUserId,
        action
      );

      if(!canAccess) {
        return res.status(403).json({
          success: false,
          error: 'Acesso negado a este recurso de usuario'
        });
      }

      next()
    }catch(error) { 
      console.error('Erro no Middleware de acesso: ', error);
      return res.status(500).json({
        success: false,
        error: 'Erro  interno do servidor'
      });
    }
  };
};
