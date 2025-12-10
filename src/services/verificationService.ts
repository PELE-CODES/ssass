// services/verificationService.ts - CORRIGIDO
import { v4 as uuidv4 } from 'uuid';
import { prisma } from "../libs/prisma"; // 

export const generateVerificationToken = async (userId: number, userEmail: string, userName: string) => {
  try {
    // ✅ LOGS DE DEBUG DENTRO DO TRY
    console.log('🎯 [DEBUG] generateVerificationToken CHAMADO!');
    console.log('📝 Dados recebidos:', { userId, userEmail, userName });

    // Gerar token único
    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 horas

    console.log('🔐 Token gerado:', token);

    // Salvar token no banco
    await prisma.user.update({
      where: { id: userId },
      data: {
        verificationToken: token,
        verificationTokenExpiry: expiresAt,
      },
    });

    console.log('💾 Token salvo no banco com sucesso');

    // ✅ LOG SEMPRE VISÍVEL (independente do ambiente)
    console.log('\n✨✨✨ EMAIL DE VERIFICAÇÃO ✨✨✨');
    console.log('📧 Para:', userEmail);
    console.log('👤 Nome:', userName);
    console.log('🔐 Token:', token);
    console.log('🔗 Link:', `http://localhost:3000/verify-email?token=${token}`);
    console.log('⏰ Expira em:', expiresAt);
    console.log('✨✨✨✨✨✨✨✨✨✨✨✨✨✨✨\n');

    // ✅ LOG ANTES DE CHAMAR sendTempEmail
    console.log('📨 [DEBUG] Chamando sendTempEmail...');

    // Função local temporária para testar
    const emailResult = await sendTempEmail(userEmail, token, userName);

    console.log('✅ [DEBUG] sendTempEmail retornou:', emailResult);
    
    return { 
      success: true, 
      token, 
      emailSent: emailResult.success 
    };
  } catch (error) {
    console.error('❌ [DEBUG] Erro no generateVerificationToken:', error);
    return { success: false, error: 'Erro ao gerar token de verificação' };
  }
};
//  FUNÇÃO TEMPORÁRIA para testar sem dependências externas
const sendTempEmail = async (email: string, token: string, userName: string) => {
  if (process.env.NODE_ENV === 'production') {
    console.log('📧 [PRODUÇÃO] Email seria enviado para:', email);
    console.log('🔗 Token:', token);
    // Aqui você implementaria o envio real
    return { success: true };
  } else {
    console.log('\n📧 === EMAIL DE VERIFICAÇÃO (DESENVOLVIMENTO) ===');
    console.log('Para:', email);
    console.log('Nome:', userName);
    console.log('Token:', token);
    console.log('Link:', `${process.env.APP_URL || 'http://localhost:3000'}/verify-email?token=${token}`);
    console.log('============================================\n');
    return { success: true };
  }
};

export const verifyEmailToken = async (token: string) => {
  try {
    const user = await prisma.user.findFirst({
      where: {
        verificationToken: token,
        verificationTokenExpiry: {
          gt: new Date(), // Token não expirado
        },
      },
    });

    if (!user) {
      return { 
        success: false, 
        error: 'Token inválido ou expirado' 
      };
    }

    // Marcar email como verificado e limpar token
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
      },
    });

    return { 
      success: true, 
      message: 'Email verificado com sucesso!',
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      }
    };
  } catch (error) {
    console.error('Erro ao verificar token:', error);
    return { success: false, error: 'Erro ao verificar token' };
  }
};

export const resendVerificationEmail = async (email: string) => {
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        emailVerified: true,
        verificationToken: true,
        verificationTokenExpiry: true,
      },
    });

    if (!user) {
      return { success: false, error: 'Usuário não encontrado' };
    }

    if (user.emailVerified) {
      return { success: false, error: 'Email já verificado' };
    }

    // Verificar se pode reenviar (evitar spam)
    if (user.verificationTokenExpiry && user.verificationTokenExpiry > new Date()) {
      const timeLeft = Math.round((user.verificationTokenExpiry.getTime() - Date.now()) / (60 * 1000));
      if (timeLeft > 1380) { // Mais de 23 horas (evitar spam)
        return { 
          success: false, 
          error: 'Email de verificação já enviado. Verifique sua caixa de entrada.' 
        };
      }
    }
  } catch (error) {
    console.error('Erro ao reenviar email:', error);
    return { success: false, error: 'Erro ao reenviar email' };
  }
};


