import { prisma } from "../libs/prisma";
import { hash, compare } from "bcrypt" ;
import { UpdateProfileData, UpdatePasswordData, UserPreferences } from "../types/userTypes";
import { success } from "zod";

export const userProfileService = {
  // GET DE DADOS DO USUÁRIO
  getUserProfile: async (userId: number ) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          sobrenome: true,
          cpf: true,
          nascimento: true,
          avatar: true,
          username: true,
          bio: true,
          emailVerified: true,
          twoFactorEnabled: true,
          createdAt: true,
          updatedAt: true,
          preferences: true
        }
      });

      if(!user) {
        return { success: false, error: 'Usuario não encontrado' };
      }
      return { success: true, data: user };

    }catch(error) {
      console.error('Erro ao buscar perfile: ', error);
      return { success: false, error: 'Erro ao buscar perfile'}
    }
  },


  updateProfile: async (userId: number, data: UpdateProfileData) => {
    try {
      // verificar se username ja existe 
      if(data.username) {
        const existingUser = await prisma.user.findUnique({
          where: {
            username: data.username,
            id: { not: userId}
          }
        });

        if(existingUser) {
          return { success: false, error: 'username ja esta em uso '}
        }
      }

      const updateUser = await prisma.user.update({
        where: { id: userId },
        data: {
          name: data.name,
          sobrenome: data.sobrenome,
          avatar: data.avatar,
          username: data.username,
          bio: data.bio,
          updatedAt: new Date()
        },
        select: {
          id: true,
          name: true,
          email: true,
          sobrenome: true,
          avatar: true,
          username: true,
          bio: true,
          updatedAt: true
        }
      });

      return { success: true, data: updateUser}
    }catch(error) {
      console.error('Erro ao atualizar perfil:', error);
      return { success: false, error: 'erro ao atualizar perfil'}
    }
  },

  // ATUALIZAR SENHA 
  updatePassword: async (userId: number, data: UpdatePasswordData) => {
    try {
      //VALIDAR SENHAS 
      if(data.newPassword !== data.confirmPassword) {
        return { success: false, error: 'As senhas não coincidem'}
      }

      if(data.newPassword.length < 6) {
        return { success: false, error: ' A nova senha deve ter pelo menos 6 caracteres' };
      }

      // BUSCAR USUARIO COM SENHA   
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { password: true }
      });

      if(!user) {
        return { success: false, error: 'Usuario não encontrado'}
      }

      //verificar senha atual
      const isPasswordValid = await compare(data.currentPassword, user.password);
      if(!isPasswordValid) {
        return { success: false, error: 'Senha atual incorreta'}
      }

      // hash da nova senha 
      const hashedPassword = await hash(data.newPassword, 12 )

      //atualizar senha 
      await prisma.user.update({
        where: {id: userId },
        data: {
          password: hashedPassword,
          updatedAt: new Date()
        }
      });
      return { success: true, message: 'Senha atualizada com sucesso' };
    }catch(error) {
      console.error('Erro ao atualizar senha: ', error)
      return { success: false, error: 'erro ao atualizarsenha'}
    }
  },
  //deletar conta 
  deleteAccount: async(userId: number, password: string) => {
    try {
      //buscar usuario com senha 
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { password: true }
      });

      if(!user) {
        return { success: false, error: 'Usuario não encontrado'}
      }
      // deletar todas as sessôes primeiro
      await prisma.userSession.deleteMany({
        where: { userId }
      });
      // deletar user
      await prisma.user.delete({
        where: { id: userId }
      })
      return { success: true, message: 'Conta deletada com sucesso'}

    }catch(error) {
      console.error('Erro ao deletar conta: ', error);
      return { success: false, error: 'Erro ao deleatar Conta'}
    }
  },
  // ATUALIZAR PREFERÊNCIAS
  updatePreferences: async (userId: number, preferences: Partial<UserPreferences>) => {
    try {
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          preferences: preferences as any, // Prisma Json field
          updatedAt: new Date()
        },
        select: {
          id: true,
          preferences: true,
          updatedAt: true
        }
      });

      return { success: true, data: updatedUser.preferences };
    } catch (error) {
      console.error('Erro ao atualizar preferências:', error);
      return { success: false, error: 'Erro ao atualizar preferências' };
    }
  },

  //GET PREFERÊNCIAS
  getPreferences: async (userId: number) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select : { preferences: true}
      });

      if(!user) {
        return { success: false, error: 'Usuario não encontrado'}
      }

      // Valores padrão
      const defaultPreferences: UserPreferences = {
        theme: 'auto',
        language: 'pt-BR',
        emailNotifications: true,
        pushNotifications: true,
        twoFactorEnabled: false
      }

      const userPreferences = user.preferences || {};
      const mergedPreferences = { ...defaultPreferences, ...userPreferences };

      return { success: true, data: mergedPreferences };
    }catch(error) {
      console.error('Erro ao buscar preferências: ', error);
      return { success: false, error: 'Erro ao buscar preferências'}
    }
  },

  // GET SESSÕES ATIVAS (para logou remoto )
  getActiveSessions: async (userId: number) => {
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
          expiresAt: true,
          isActive: true
        }
      });

      return { success: true, data: sessions };
    } catch (error) {
      console.error('Erro ao buscar sessões:', error);
      return { success: false, error: 'Erro ao buscar sessões' };
    }
  }
};