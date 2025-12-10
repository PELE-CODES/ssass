// services/adminService.ts
import { prisma } from "../libs/prisma";

interface UserForAdmin {
  id: number;
  name: string;
  email: string;
  username?: string;
  avatar?: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  isActive: boolean;
  loginAttempts: number;
  lockUntil?: Date;
  role?: string;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date;
}

interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: 'active' | 'inactive' | 'locked';
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  newUsersToday: number;
  newUsersThisWeek: number;
  newUsersThisMonth: number;
  usersWith2FA: number;
  lockedAccounts: number;
  totalSessionsToday: number;
  totalSessionsThisWeek: number;
  avgLoginPerDay: number;
}

export const adminService = {
  //  1. LISTAR USUÁRIOS COM PAGINAÇÃO
  listUsers: async (params: PaginationParams = {}): Promise<{ success: boolean; data?: PaginatedResponse<UserForAdmin>; error?: string }> => {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        sortBy = 'createdAt',
        sortOrder = 'desc',
        status
      } = params;

      const skip = (page - 1) * limit;

      // Construir filtro de busca
      const where: any = {};

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { username: { contains: search, mode: 'insensitive' } }
        ];
      }

      // Filtrar por status
      if (status === 'locked') {
        where.lockUntil = { gt: new Date() };
      } else if (status === 'active') {
        where.OR = [
          { lockUntil: null },
          { lockUntil: { lt: new Date() } }
        ];
      } else if (status === 'inactive') {
        where.lockUntil = { gt: new Date() };
      }

      // Contar total
      const total = await prisma.user.count({ where });

      // Buscar usuários
      const users = await prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          username: true,
          avatar: true,
          emailVerified: true,
          twoFactorEnabled: true,
          loginAttempts: true,
          lockUntil: true,
          createdAt: true,
          updatedAt: true,
          sessions: {
            where: { isActive: true },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { createdAt: true }
          }
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit
      });

      // Formatar dados
      const formattedUsers: UserForAdmin[] = users.map(user => ({
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username || undefined,
        avatar: user.avatar || undefined,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        isActive: !user.lockUntil || user.lockUntil <= new Date(),
        loginAttempts: user.loginAttempts,
        lockUntil: user.lockUntil || undefined,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        lastLogin: user.sessions[0]?.createdAt
      }));

      return {
        success: true,
        data: {
          data: formattedUsers,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasNext: page < Math.ceil(total / limit),
            hasPrev: page > 1
          }
        }
      };
    } catch (error) {
      console.error('Erro ao listar usuários:', error);
      return { 
        success: false, 
        error: 'Erro interno ao listar usuários' 
      };
    }
  },

  //  2. DETALHES DE UM USUÁRIO ESPECÍFICO
  getUserDetails: async (userId: number): Promise<{ success: boolean; data?: any; error?: string }> => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          username: true,
          avatar: true,
          sobrenome: true,
          cpf: true,
          nascimento: true,
          bio: true,
          emailVerified: true,
          twoFactorEnabled: true,
          loginAttempts: true,
          lockUntil: true,
          createdAt: true,
          updatedAt: true,
          preferences: true,
          sessions: {
            orderBy: { createdAt: 'desc' },
            take: 10,
            select: {
              id: true,
              ipAddress: true,
              userAgent: true,
              device: true,
              location: true,
              authMethod: true,
              createdAt: true,
              expiresAt: true,
              isActive: true
            }
          }
        }
      });

      if (!user) {
        return { success: false, error: 'Usuário não encontrado' };
      }

      return { success: true, data: user };
    } catch (error) {
      console.error('Erro ao buscar detalhes do usuário:', error);
      return { 
        success: false, 
        error: 'Erro interno ao buscar detalhes do usuário' 
      };
    }
  },

  //  3. ATIVAR/DESATIVAR USUÁRIO
  toggleUserStatus: async (userId: number, action: 'activate' | 'deactivate'): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId }
      });

      if (!user) {
        return { success: false, error: 'Usuário não encontrado' };
      }

      let updateData = {};

      if (action === 'deactivate') {
        // Bloquear por 100 anos (basicamente desativar)
        updateData = {
          lockUntil: new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000),
          loginAttempts: 5
        };
      } else {
        // Ativar (remover bloqueio)
        updateData = {
          lockUntil: null,
          loginAttempts: 0
        };
      }

      await prisma.user.update({
        where: { id: userId },
        data: updateData
      });

      return { 
        success: true, 
        message: `Usuário ${action === 'activate' ? 'ativado' : 'desativado'} com sucesso` 
      };
    } catch (error) {
      console.error('Erro ao alterar status do usuário:', error);
      return { 
        success: false, 
        error: 'Erro interno ao alterar status do usuário' 
      };
    }
  },

  // 4. DELETAR USUÁRIO (ADMIN)
  deleteUser: async (userId: number): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId }
      });

      if (!user) {
        return { success: false, error: 'Usuário não encontrado' };
      }

      // Deletar todas as sessões primeiro
      await prisma.userSession.deleteMany({
        where: { userId }
      });

      // Deletar usuário
      await prisma.user.delete({
        where: { id: userId }
      });

      return { 
        success: true, 
        message: 'Usuário deletado com sucesso' 
      };
    } catch (error) {
      console.error('Erro ao deletar usuário:', error);
      return { 
        success: false, 
        error: 'Erro interno ao deletar usuário' 
      };
    }
  },

  //  5. ESTATÍSTICAS DO SISTEMA
  getAdminStats: async (): Promise<{ success: boolean; data?: AdminStats; error?: string }> => {
    try {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

      const [
        totalUsers,
        activeUsers,
        newUsersToday,
        newUsersThisWeek,
        newUsersThisMonth,
        usersWith2FA,
        lockedAccounts,
        totalSessionsToday,
        totalSessionsThisWeek
      ] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({
          where: {
            OR: [
              { lockUntil: null },
              { lockUntil: { lt: now } }
            ]
          }
        }),
        prisma.user.count({
          where: {
            createdAt: { gte: today }
          }
        }),
        prisma.user.count({
          where: {
            createdAt: { gte: weekAgo }
          }
        }),
        prisma.user.count({
          where: {
            createdAt: { gte: monthAgo }
          }
        }),
        prisma.user.count({
          where: { twoFactorEnabled: true }
        }),
        prisma.user.count({
          where: {
            lockUntil: { gt: now }
          }
        }),
        prisma.userSession.count({
          where: {
            createdAt: { gte: today }
          }
        }),
        prisma.userSession.count({
          where: {
            createdAt: { gte: weekAgo }
          }
        })
      ]);

      const stats: AdminStats = {
        totalUsers,
        activeUsers,
        newUsersToday,
        newUsersThisWeek,
        newUsersThisMonth,
        usersWith2FA,
        lockedAccounts,
        totalSessionsToday,
        totalSessionsThisWeek,
        avgLoginPerDay: totalSessionsThisWeek > 0 ? Math.round(totalSessionsThisWeek / 7) : 0
      };

      return { success: true, data: stats };
    } catch (error) {
      console.error('Erro ao buscar estatísticas:', error);
      return { 
        success: false, 
        error: 'Erro interno ao buscar estatísticas' 
      };
    }
  },

  //  6. VERIFICAR SE USUÁRIO É ADMIN (Simples - verifica email)
  isUserAdmin: async (userId: number): Promise<boolean> => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true }
      });

      if (!user) return false;

      // Lista de emails admin (configure no .env)
      const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
      
      return adminEmails.includes(user.email);
    } catch (error) {
      console.error('Erro ao verificar se usuário é admin:', error);
      return false;
    }
  }
};