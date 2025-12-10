// services/authorizationService.ts
import { prisma } from "../libs/prisma";

export const authorizationService = {
  //  VERIFICAR SE USUÁRIO É ADMIN
  isUserAdmin: async (userId: number): Promise<boolean> => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true
                }
              }
            }
          }
        }
      });

      if (!user || !user.role) return false;
      
      // Verificar se tem permissão de admin
      const hasAdminPermission = user.role.permissions.some(rp => 
        rp.permission.resource === 'admin' && rp.permission.action === 'access'
      );
      
      return hasAdminPermission;
    } catch (error) {
      console.error('Erro ao verificar permissões:', error);
      return false;
    }
  },

  //  VERIFICAR PERMISSÃO ESPECÍFICA
  hasPermission: async (userId: number, resource: string, action: string): Promise<boolean> => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true
                }
              }
            }
          }
        }
      });

      if (!user || !user.role) return false;
      
      return user.role.permissions.some(rp => 
        rp.permission.resource === resource && rp.permission.action === action
      );
    } catch (error) {
      console.error('Erro ao verificar permissão:', error);
      return false;
    }
  },

  //  VERIFICAR SE PODE ACESSAR RECURSO DE OUTRO USUÁRIO
  canAccessUserResource: async (requestingUserId: number, targetUserId: number, action: string): Promise<boolean> => {
    try {
      // Se for o próprio usuário
      if (requestingUserId === targetUserId) {
        return await authorizationService.hasPermission(requestingUserId, 'user', action);
      }
      
      // Se for admin tentando acessar outro usuário
      const hasAdminPermission = await authorizationService.hasPermission(
        requestingUserId, 
        'admin', 
        action
      );
      
      return hasAdminPermission;
    } catch (error) {
      console.error('Erro ao verificar acesso:', error);
      return false;
    }
  },

  //  OBTER TODAS AS PERMISSÕES DO USUÁRIO
  getUserPermissions: async (userId: number): Promise<string[]> => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true
                }
              }
            }
          }
        }
      });

      if (!user || !user.role) return [];
      
      return user.role.permissions.map(rp => 
        `${rp.permission.resource}:${rp.permission.action}`
      );
    } catch (error) {
      console.error('Erro ao buscar permissões:', error);
      return [];
    }
  }
};