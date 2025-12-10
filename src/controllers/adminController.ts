// controllers/adminController.ts
import { RequestHandler } from "express";
import { adminService } from "../services/adminService";


const sendResponse = (res: any, status: number, data: any) => {
  res.status(status).json({
    success: status >= 200 && status < 300,
    ...data
  });
};

const sendError = (res: any, status: number, message: string, details?: any) => {
  const response: any = {
    success: false,
    error: message
  };

  if (process.env.NODE_ENV === 'development' && details) {
    response.details = details;
  }

  res.status(status).json(response);
};

//  1. LISTAR USUÁRIOS
export const listUsers: RequestHandler = async (req, res) => {
  try {
    // Verificar se é admin
    const userId = req.user?.id;
    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const isAdmin = await adminService.isUserAdmin(userId);
    if (!isAdmin) {
      return sendError(res, 403, 'Acesso restrito a administradores');
    }

    const {
      page = 1,
      limit = 10,
      search = '',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      status
    } = req.query;

    const result = await adminService.listUsers({
      page: Number(page),
      limit: Number(limit),
      search: String(search),
      sortBy: String(sortBy),
      sortOrder: sortOrder as 'asc' | 'desc',
      status: status as 'active' | 'inactive' | 'locked'
    });

    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao listar usuários');
    }

    return sendResponse(res, 200, {
      message: 'Usuários listados com sucesso',
      users: result.data?.data,
      pagination: result.data?.pagination
    });

  } catch (error) {
    console.error('Erro no listUsers:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

// 2. DETALHES DO USUÁRIO
export const getUserDetails: RequestHandler = async (req, res) => {
  try {
    // Verificar se é admin
    const userId = req.user?.id;
    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const isAdmin = await adminService.isUserAdmin(userId);
    if (!isAdmin) {
      return sendError(res, 403, 'Acesso restrito a administradores');
    }

    const targetUserId = parseInt(req.params.id);
    if (isNaN(targetUserId)) {
      return sendError(res, 400, 'ID de usuário inválido');
    }

    const result = await adminService.getUserDetails(targetUserId);

    if (!result.success) {
      return sendError(res, 404, result.error || 'Usuário não encontrado');
    }

    return sendResponse(res, 200, {
      message: 'Detalhes do usuário recuperados com sucesso',
      user: result.data
    });

  } catch (error) {
    console.error('Erro no getUserDetails:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  3. ATIVAR/DESATIVAR USUÁRIO
export const toggleUserStatus: RequestHandler = async (req, res) => {
  try {
    // Verificar se é admin
    const userId = req.user?.id;
    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const isAdmin = await adminService.isUserAdmin(userId);
    if (!isAdmin) {
      return sendError(res, 403, 'Acesso restrito a administradores');
    }

    const targetUserId = parseInt(req.params.id);
    if (isNaN(targetUserId)) {
      return sendError(res, 400, 'ID de usuário inválido');
    }

    const { action } = req.body;
    if (!action || !['activate', 'deactivate'].includes(action)) {
      return sendError(res, 400, 'Ação inválida. Use "activate" ou "deactivate"');
    }

    // Impedir que admin desative a si mesmo
    if (targetUserId === userId) {
      return sendError(res, 400, 'Não é possível alterar o status da sua própria conta');
    }

    const result = await adminService.toggleUserStatus(targetUserId, action as 'activate' | 'deactivate');

    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao alterar status');
    }

    return sendResponse(res, 200, {
      message: result.message
    });

  } catch (error) {
    console.error('Erro no toggleUserStatus:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  4. DELETAR USUÁRIO
export const deleteUser: RequestHandler = async (req, res) => {
  try {
    // Verificar se é admin
    const userId = req.user?.id;
    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const isAdmin = await adminService.isUserAdmin(userId);
    if (!isAdmin) {
      return sendError(res, 403, 'Acesso restrito a administradores');
    }

    const targetUserId = parseInt(req.params.id);
    if (isNaN(targetUserId)) {
      return sendError(res, 400, 'ID de usuário inválido');
    }

    // Impedir que admin delete a si mesmo
    if (targetUserId === userId) {
      return sendError(res, 400, 'Não é possível deletar sua própria conta');
    }

    const result = await adminService.deleteUser(targetUserId);

    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao deletar usuário');
    }

    return sendResponse(res, 200, {
      message: result.message
    });

  } catch (error) {
    console.error('Erro no deleteUser:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};

//  5. ESTATÍSTICAS
export const getAdminStats: RequestHandler = async (req, res) => {
  try {
    // Verificar se é admin
    const userId = req.user?.id;
    if (!userId) {
      return sendError(res, 401, 'Não autenticado');
    }

    const isAdmin = await adminService.isUserAdmin(userId);
    if (!isAdmin) {
      return sendError(res, 403, 'Acesso restrito a administradores');
    }

    const result = await adminService.getAdminStats();

    if (!result.success) {
      return sendError(res, 400, result.error || 'Erro ao buscar estatísticas');
    }

    return sendResponse(res, 200, {
      message: 'Estatísticas recuperadas com sucesso',
      stats: result.data
    });

  } catch (error) {
    console.error('Erro no getAdminStats:', error);
    return sendError(res, 500, 'Erro interno do servidor');
  }
};