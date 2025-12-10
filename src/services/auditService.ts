import { email, includes, success } from "zod";
import { prisma } from "../libs/prisma";

interface AuditLogParams {
  userId: number;
  action: string;
  targetUserId?: number;
  ipAddress?: string;
  userAgent?: string;
  details?: any;
}

export const auditService = {
  // LOG DE AÇÂO
  logAction: async (params:AuditLogParams ) => {
    try { 
      await prisma.auditLog.create({
        data: {
          userId: params.userId,
          action: params.action,
          targetUserId: params.targetUserId,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          details: params.details || {}
        }
      });
    }catch(error) {
      console.error('Erro ao registra log de auditoria:',error);
    }
  },

  // BUSCAR LOGS 
  getLogs: async( userId?:number, action?: string, startDate?: Date, endDate?: Date) => {
    try {
      const where: any = {};

      if(userId) where.userId = userId;
      if(action) where.action = action;
      if(startDate || endDate) {
        where.createdAt = {} ;
      if(startDate) where.createdAt.gte = startDate;
      if(endDate) where.createdAt.lte = endDate;
      }
      const logs = await prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true, 
              email: true
            }
          },
          targetUser: {
            select: {
              id: true, 
              name: true, 
              email: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 100
      });

      return { success: true, data: logs };
    }catch(error) {
      console.error('Erro ao buscar logs: ', error);
      return { success: false, error: 'Erro ao buscar logs' };
    }
  }
};