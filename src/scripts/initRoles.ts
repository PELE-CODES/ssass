// scripts/initRoles.ts
import { prisma } from "../libs/prisma";

export async function initializeRolesAndPermissions() {
  try {
    console.log('🔄 Inicializando sistema de roles e permissões...');

    // Criar roles
    const adminRole = await prisma.role.upsert({
      where: { name: 'admin' },
      update: {},
      create: {
        name: 'admin',
        description: 'Administrador do sistema'
      }
    });

    const userRole = await prisma.role.upsert({
      where: { name: 'user' },
      update: {},
      create: {
        name: 'user',
        description: 'Usuário padrão'
      }
    });

    // Criar permissões
    const permissions = [
      // Permissões de admin
      { resource: 'admin', action: 'access', description: 'Acesso ao painel admin' },
      { resource: 'admin', action: 'read', description: 'Ler dados administrativos' },
      { resource: 'admin', action: 'update', description: 'Atualizar dados administrativos' },
      { resource: 'admin', action: 'delete', description: 'Deletar dados administrativos' },
      
      // Permissões de usuário
      { resource: 'user', action: 'read', description: 'Ler dados do próprio usuário' },
      { resource: 'user', action: 'update', description: 'Atualizar dados do próprio usuário' },
      { resource: 'user', action: 'delete', description: 'Deletar própria conta' },
      
      // Permissões de auditoria
      { resource: 'audit', action: 'read', description: 'Ler logs de auditoria' },
    ];

    for (const perm of permissions) {
      await prisma.permission.upsert({
        where: { resource_action: { resource: perm.resource, action: perm.action } },
        update: {},
        create: perm
      });
    }

    // Associar permissões às roles
    const adminPermissions = await prisma.permission.findMany({
      where: { resource: 'admin' }
    });

    const userPermissions = await prisma.permission.findMany({
      where: { 
        OR: [
          { resource: 'user' },
          { resource: 'audit', action: 'read' } // Usuários podem ver seus próprios logs
        ]
      }
    });

    // Limpar associações existentes
    await prisma.rolePermission.deleteMany({
      where: { roleId: adminRole.id }
    });

    await prisma.rolePermission.deleteMany({
      where: { roleId: userRole.id }
    });

    // Criar novas associações
    for (const perm of adminPermissions) {
      await prisma.rolePermission.create({
        data: {
          roleId: adminRole.id,
          permissionId: perm.id
        }
      });
    }

    for (const perm of userPermissions) {
      await prisma.rolePermission.create({
        data: {
          roleId: userRole.id,
          permissionId: perm.id
        }
      });
    }

    console.log('✅ Sistema de roles e permissões inicializado com sucesso!');
    
  } catch (error) {
    console.error('❌ Erro ao inicializar roles e permissões:', error);
    throw error;
  }
}

// Execute quando iniciar o servidor
// initializeRolesAndPermissions();