import { RequestHandler } from "express";
import { registerSchema } from "../utils/registerSchema";
import { verify2FALogin as verify2FALoginService } from "../services/userService"
import { loginSchema } from "../utils/loginSchema";
import { createUser, loginUser, googleLogin } from "../services/user";
import { TokenManager } from "../utils/jwt";
import bcrypt from "bcrypt";
import { generateVerificationToken } from "../services/verificationService"; 
import { prisma } from "../libs/prisma"; 


//  HELPER CORRIGIDO para respostas padronizadas
export const sendResponse = (res: any, statusCode: number, data: any) => {
  const response = {
    success: statusCode >= 200 && statusCode < 300,
    ...data
  };
  res.status(statusCode).json(response);
};

// HELPER CORRIGIDO para erros
export const sendError = (res: any, status: number, message: string, details?: any) => {
  const errorResponse: any = {
    success: false,
    error: message
  };

  // Incluir detalhes apenas em desenvolvimento
  if (process.env.NODE_ENV === 'development' && details) {
    errorResponse.details = details;
  }

  // CORREÇÃO: RETORNAR A RESPOSTA
  return res.status(status).json(errorResponse);
};
//inicializa o controller de registro
export const register: RequestHandler = async (req, res) => {
  console.log('🚀 Register controller INICIADO'); // DEBUG
  
  try {
    // VALIDAÇÃO DOS DADOS DE ENTRADA
    const result = registerSchema.safeParse(req.body);
    if (!result.success) {
      console.log('❌ Validação falhou');
      return sendError(res, 400, "Dados de registro inválidos", result.error.format());
    }

    const { email, password, name, sobrenome, cpf, nascimento } = result.data;
    console.log('✅ Dados validados, chamando createUser...');

    // CRIAR USUÁRIO
    //  userResult (sem typo)
    const userResult = await createUser(email, password, name, sobrenome, cpf, nascimento);
    console.log('📨 createUser retornou:', userResult);

    if (!userResult || !userResult.success) {
      //  userResult.error em vez de .message
      const errorMsg = userResult?.error || 'Erro desconhecido ao criar usuário';
      return sendError(res, 400, errorMsg);
    }

    //Verificar se data existe
    if (!userResult) {
      return sendError(res, 500, 'Dados do usuário não retornados');
    }

    // RESPOSTA DE SUCESSO
    //  sendResponse (sem typo)
    return sendResponse(res, 201, {
      message: 'Usuário registrado com sucesso',
      user: userResult
    });

  } catch (err) {
    console.error('💥 Erro no registro do usuário:', err);
    //  500 em vez de 400 para erros internos
    return sendError(res, 500, 'Erro ao registrar usuário');
  }
};
//inicializa o controller de login
export const login: RequestHandler = async (req, res) => {
  console.log('🚀 Login controller INICIADO'); // DEBUG
  
  try {
    // VALIDAÇÃO DOS DADOS DE ENTRADA
    const result = loginSchema.safeParse(req.body);
    if (!result.success) {
      return sendError(res, 400, "Dados de login inválidos", result.error.format());
    }

    const { email, password } = result.data;
    console.log('✅ Dados validados, chamando loginUser...');

    // AUTENTICAÇÃO DO USUÁRIO
    const loginResult = await loginUser(email, password);
    console.log('📨 loginUser retornou:', loginResult);
    

    if (!loginResult || !loginResult.success) {
      const errorMsg = loginResult?.error || 'Credenciais inválidas';
      const status = errorMsg.includes('bloqueada') ? 423 : 401;
      return sendError(res, status, errorMsg);
    }

     // ✅ CORREÇÃO: Verificar se data existe
     if (!loginResult.data) {
      return sendError(res, 500, 'Dados de login não retornados');
    }

    if(loginResult.requires2FA) {
       const twoFAResult = loginResult as any; 
       return sendResponse(res, 200, {
         message: 'Autenticação de dois fatores necessária',
         requires2FA: true,
         tempToken: twoFAResult.tempToken,
         user: twoFAResult.user
       });
    }
    

    // RESPOSTA DE SUCESSO
    return sendResponse(res, 200, {
      message: 'Login realizado com sucesso',
      token: loginResult.data.token,
      user: {
        id: loginResult.data.userId,
        name: loginResult.data.name,
        email: loginResult.data.email
      },
      expiresAt: loginResult.data.expiresAt
    });

  } catch (err) {
    console.error('💥 Erro no login do usuário:', err);
    return sendError(res, 500, 'Erro ao realizar login');
  }
};
//inicializa o controller de autenticação do google
export const googleAuth: RequestHandler = async (req, res) => {
  console.log('🚀 GoogleAuth controller INICIADO'); // DEBUG
  
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return sendError(res, 400, "ID Token do Google é obrigatório");
    }

    console.log('✅ Token recebido, chamando logUserWithGoogle...');
    
    // ✅ CORREÇÃO: googleLogin → logUserWithGoogle (verifique o nome correto no seu services/user.ts)
    const authResult = await googleLogin (idToken);
    console.log('📨 logUserWithGoogle retornou:', authResult);

    if (!authResult || !authResult.success) {
      const errorMsg = authResult?.error || 'Erro na autenticação com Google';
      return sendError(res, 401, errorMsg);
    }

    //  Verificar se data existe
    if (!authResult) {
      return sendError(res, 500, 'Dados de autenticação não retornados');
    }

    // RESPOSTA DE SUCESSO
    return sendResponse(res, 200, {
      message: authResult
        ? 'Conta criada e login realizado com sucesso'
        : 'Login com Google realizado com sucesso',
      token: authResult,
      user: {
        id: authResult,
        name: authResult,
        email: authResult,
        avatar: authResult
      },
      expiresAt: authResult,
      isNewUser: authResult,
    });

  } catch (err) {
    console.error('💥 Erro na autenticação do Google:', err);
    return sendError(res, 500, 'Erro ao autenticar com o Google');
  }
};

export const verify2FALogin: RequestHandler = async (req, res, next) => { // 
  try {
    const { tempToken, twoFACode } = req.body;

    if (!tempToken || !twoFACode) {
      return sendError(res, 400, "Token temporário e código 2FA são obrigatórios");
    }

    const result = await verify2FALoginService(tempToken, twoFACode);

    if (!result.success) {
      return sendError(res, 400, "Erro de validação", result.error);
    }

    return sendResponse(res, 200, {
      message: 'Login com 2FA realizado com sucesso',
      token: result.data?.token,
      user: {
        id: result.data?.userId,
        name: result.data?.name,
        email: result.data?.email
      },
      expiresAt: result.data?.expiresAt,
      usedBackupCode: result.data?.usedBackupCode
    });

  } catch (err) {
    
    console.error('💥 Erro na verificação 2FA:', err);
    return sendError(res, 500, 'Erro ao verificar 2FA');
  }
};



// ✅ CONTROLLER LOGOUT CORRIGIDO
export const logout: RequestHandler = async (req, res) => {
  console.log('🚀 Logout controller INICIADO');
  try {
    
    return sendResponse(res, 200, {
      message: 'Logout realizado com sucesso'
    });
  } catch (err) {
    console.error('💥 Erro no logout:', err);
    return sendError(res, 500, 'Erro ao realizar logout');
  }
};

// ✅ CONTROLLER FORGOT PASSWORD CORRIGIDO
export const forgotPassword: RequestHandler = async (req, res) => {
  console.log("🚀 ForgotPassword Controller INICIADO");

  try {
    const { email } = req.body;

    if (!email) {
      return sendError(res, 400, "Email é obrigatório");
    }

    console.log('📧 Solicitação de reset de senha para:', email);

    // ✅ Usar Prisma em vez de User.findOne
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (user) {
      // ✅ Usar TokenManager corretamente
      const resetToken = TokenManager.generateResetToken(user.id, user.email);
      
      // ✅ Salvar token no banco para validação posterior
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetToken: resetToken,
          resetTokenExpiry: new Date(Date.now() + 60 * 60 * 1000) // 1 hora
        }
      });

      if (process.env.NODE_ENV === 'development') {
        console.log('🔗 Token de reset (DEV ONLY):', resetToken);
        console.log('🔗 Link simulado:', `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`);

        return sendResponse(res, 200, { //Vírgula faltando
          message: 'Email de reset enviado com sucesso',
          development_info: {
            token: resetToken,
            reset_link: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`
          }
        });
      }
    }

    // ✅  Vírgula faltando
    return sendResponse(res, 200, {
      message: 'Se o email existir em nosso sistema, enviaremos instruções para resetar sua senha'
    });

  } catch (err) {
    console.error('💥 Erro no forgot password:', err);
    return sendError(res, 500, 'Erro ao processar solicitação de reset de senha');
  }
};

// ✅ CONTROLLER RESET PASSWORD CORRIGIDO
export const resetPassword: RequestHandler = async (req, res) => {
  console.log('🚀 ResetPassword controller INICIADO');
  
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return sendError(res, 400, "Token e nova senha são obrigatórios");
    }

    if (newPassword.length < 6) {
      return sendError(res, 400, "A senha deve ter pelo menos 6 caracteres");
    }

    console.log('🔄 Processando reset de senha...');

    try {
      // ✅ Verificar token JWT
      const payload = TokenManager.verifyToken(token);
      
      console.log('✅ Token válido para usuário:', payload.userId);

      // ✅  Buscar usuário com Prisma e verificar token no banco
      const user = await prisma.user.findFirst({
        where: {
          id: payload.userId,
          resetToken: token,
          resetTokenExpiry: {
            gt: new Date() // Token não expirado
          }
        }
      });

      if (!user) {
        return sendError(res, 400, "Token inválido ou expirado");
      }

      // ✅  Hash da nova senha
      const hashedPassword = await bcrypt.hash(newPassword, 12);
      
      // ✅  Atualizar senha e limpar token no banco
      await prisma.user.update({
        where: { id: payload.userId },
        data: {
          password: hashedPassword,
          resetToken: null,
          resetTokenExpiry: null,
          updatedAt: new Date()
        }
      });

      console.log('✅ Senha atualizada para usuário:', payload.userId);

      // 🔥
      if (process.env.NODE_ENV === 'development') {
        console.log(`📧 [SIMULAÇÃO] Email de confirmação enviado para: ${user.email}`);
      }

      return sendResponse(res, 200, {
        message: 'Senha alterada com sucesso'
      });

    } catch (tokenError) {
      console.error('❌ Erro no token:', tokenError);
      return sendError(res, 400, 'Token inválido ou expirado');
    }

  } catch (err) {
    console.error('💥 Erro no reset password:', err);
    return sendError(res, 500, 'Erro ao resetar senha');
  }
};