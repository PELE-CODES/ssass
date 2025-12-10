import { compare, hash } from "bcryptjs";
import { email, jwt, success, uuidv4 } from "zod";
import { v4 } from "uuid";
import { prisma } from "../libs/prisma"
import { registerSchema } from "../utils/registerSchema";
import type { RegisterOutput } from "../utils/registerSchema";
import { sign } from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { id } from "zod/locales";
import { generateVerificationToken } from './verificationService';

//--------------------------- Registro ------------------------------------------//

export const createUser = async (
  email: string,
  password: string,
  name: string,
  sobrenome: string,
  cpf: string,
  nascimento: string
) => {
  try {
    console.log('🔍 [DEBUG] createUser INICIADO');

    const validaDados = registerSchema.safeParse({
      email,
      password,
      name,
      sobrenome,
      cpf,
      nascimento
    });
    
    if (!validaDados.success) {
      console.error('❌ Validação falhou:', validaDados.error);
      return {
        success: false,
        error: 'Dados inválidos',
        details: validaDados.error
      };
    }

    const validateData = validaDados.data;

    // ✅ VERIFICAÇÃO DE DUPLICADAS
    const existerUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: validateData.email },
          { cpf: validateData.cpf }
        ]
      },
      select: { email: true, cpf: true }
    });

    if (existerUser) {
      if (existerUser.email === validateData.email) {
        console.log('❌ Email já existe:', validateData.email);
        return { success: false, error: 'Email já cadastrado' };
      }
      if (existerUser.cpf === validateData.cpf) {
        console.log('❌ CPF já existe:', validateData.cpf);
        return { success: false, error: 'CPF já cadastrado' };
      }
    }

    // Hash da senha
    const hashedPassword = await hash(validateData.password, 12);
    console.log('🔐 Senha hasheada com sucesso');

    //  CRIAÇÃO DO USUÁRIO
    const user = await prisma.user.create({
      data: {
        email: validateData.email,
        password: hashedPassword,
        name: validateData.name,
        sobrenome: validateData.sobrenome,
        cpf: validateData.cpf,
        nascimento: new Date(validateData.nascimento),
        emailVerified: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        emailVerified: true,
      }
    });

    console.log('✅ [DEBUG] Usuário criado no banco. ID:', user.id);
    console.log('🔍 [DEBUG] Chamando generateVerificationToken...');

    //  CHAMADA DA FUNÇÃO DE VERIFICAÇÃO
    const verificationResult = await generateVerificationToken(
      user.id,
      user.email,
      user.name
    );

    console.log('🔍 [DEBUG] Resultado da verificação:', verificationResult);

    return {
      success: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        emailVerified: user.emailVerified,
        verificationEmailSent: verificationResult.success && verificationResult.emailSent,
      }
    };

  } catch (error) {
    console.error('❌ [DEBUG] Erro no createUser:', error);
    return { 
      success: false, 
      error: 'Erro interno do servidor' 
    };
  }
};

//--------------------------- Login ------------------------------------------//

export const loginUser = async ( email:string, password:string ) => {
  try {
    //VALIDAÇÃO DOS INPUTS
    if(!email || !password) {
      return { success: false, error: 'Email e senha são obrigatórios' };
  }
  // BUSCANDO SEGURA DO USUARIO( COM PROTEÇÃO CONTRA INJEÇÃO SQL)
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    select: {
      id: true,
      email: true,
      password: true,
      name: true,
      loginAttempts: true,
      lockUntil: true,
      emailVerified: true,
      twoFactorEnabled: true

    }
  });
  //  VERIFICAÇÃO DE CONTA BLOQUEADA POR EXCESSO DE TENTATIVAS
  if (user?.lockUntil && user.lockUntil > new Date()) {
    return { 
      success: false, 
      error: "Conta temporariamente bloqueada. Tente novamente mais tarde." 
    };
  }
  // VERIFICAÇAO DE CREDENCIAIS COM TEMPO CONSTANTE PARA EVITAR ATAQUES DE TEMPO
  let isValisCredentials = false;
  //sempre executar o hash de comparação(mesmo tempo indepedente do usuario existir)
  const fakeHash = "$2a$12$KIXQJY1K1J1K1J1K1J1K1O1K1J1K1J1K1J1K1J1K1J1K1J1K1J1K"; // hash falso
  const provideHash = user ? user.password : fakeHash;

  isValisCredentials = await compare(password, provideHash);

     // ATUALIZAR TENTATIVAS DE LOGIN EM CASO DE FALHA
     if (user && !isValisCredentials) {
      const newAttempts = (user.loginAttempts || 0) + 1;
      const lockUntil = newAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null; // 15 minutos

      await prisma.user.update({
        where: { id: user.id },
        data: {
          loginAttempts: newAttempts,
          lockUntil: lockUntil
        }
      });

      const message = newAttempts >= 5 
        ? "Muitas tentativas falhas. Conta bloqueada por 15 minutos."
        : "Credenciais inválidas";

      return { success: false, error: message };
    }
    // verificar se o email foi verificado
    if(user && !user.emailVerified) {
      return {
        success: false,
        error: 'Email não verificado. Por favor, verifique seu email antes de fazer login.'
      };
    }

    // SE 2FA ESTIVER ATIVADO, RETORNAR QUE PRECISA DE VERIFICAÇÃO
    if (user && isValisCredentials && user.twoFactorEnabled) {
       // Criar token temporário para 2FA (válido por 5 minutos)
      const tempToken = sign(
        {
          userId: user.id,
          email: user.email,
          type: '2fa_required'
        },
        process.env.JWT_SECRET as string,
        { expiresIn: '5m' }
      );

      return {
        success: true,
        requires2FA: true, 
        tempToken: tempToken, 
        user: {
          id: user.id,
          email: user.email,
          name: user.name
        }
      };
    }

    // SE AS CREDENCIAS FOREM VALIDAS - GERAR O TOKEN DE SESSÃO
    if(user && isValisCredentials) {
      // resetar tentativas de login
      await prisma.user.update({
        where: { id: user.id },
        data: {
          loginAttempts: 0,
          lockUntil: null,
        }
      });


      //TOKEN DE SESSÃO - A SER IMPLEMENTADO
      const jwtSecret = process.env.JWT_SECRET;
      if(!jwtSecret) {
        throw new Error('JWT_SECRET não está definido nas variáveis de ambiente');
      }

      const token = sign(
        {
          userId: user.id,
          email: user.email,
          sessionID: v4()
        }, 
        jwtSecret as string,
        {
          expiresIn: process.env.JWT_EXPIRES_IN || '1h',
          issuer: process.env.JWT_ISSUER || "your-app-name"
        } as import("jsonwebtoken").SignOptions
      );

      const session = await prisma.userSession.create({
        data: {
          userId: user.id,
          token: token,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 dias
          ipAddress: "", // Será preenchido no controller
          userAgent: "" , // Será preenchido no controller
          authMethod: 'email' // Método de autenticação
        }
      });

      return {
        success: true,
        data: {
          token,
          userId: user.id,
          name: user.name,
          email: user.email,
          sessionId: session.id,
          expiresAt: session.expiresAt,
          requires2FA: false
        }
      };
    }
    return { 
      success: false, 
      error: "Credenciais inválidas" 
    };

}catch (error) {
  console.error('Erro no servidor ao fazer login do usuário:', error);
  return {
    success: false,
    error: 'Erro no servidor ao fazer login do usuário'
  }
 }
};

//--------------------------- GOOGLE ------------------------------------------//

// Configurar o cliente OAuth2 do Google
const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET
)

export const googleLogin = async ( idToken: string) => {
  try {
    //verificação do token do google
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    
    const paylod = ticket.getPayload();

    if(!paylod || !paylod.email) {
      return { success: false, error: 'Token inválido' };
    }

    const {
      sub: googleId,
      email,
      email_verified,
      name,
      given_name: firstName,
      family_name: lasName,
      picture
    } = paylod;

    // verificar se o email esta verificado no google
    if(!email_verified){
      return { success: false, error: "Email do Google não verificado" };
    }
    // BUSCAR OU CRIAR USUARIO NO BANCO DE DADOS
    return await prisma.$transaction(async (tx) => {
      //verificar se o usuario ja existe
      let user = await tx.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          name: true,
          googleId: true,
          emailVerified: true,
          loginAttempts: true,
          lockUntil: true
        }
      });
      // SE O USUARIO NÃO EXISTE, CRIAR UM NOVO USUARIO
      if(!user) {
        user = await tx.user.create({
          data: {
            email,
            name: name || `${firstName} ${lasName}`.trim(),
            sobrenome: lasName || '',
             // Gerar senha aleatória (não será usada para login social)
            password: await generateRandomPassword(),
            // CPF PODE SER OPCIONAL PARA USUARIOS DO GOOGLE
            cpf: await generateTemporaryCpf(),
            nascimento: new Date('1990-01-01'), // Data de nascimento padrão
            googleId,
            avatar: picture,
            emailVerified:true,
            loginAttempts: 0,
            lockUntil: null,
          },
          select: {
            id: true,
            email: true,
            name: true,
            googleId:true,
            emailVerified: true,
            loginAttempts: true,
            lockUntil: true
          }
        });
      }else {
         // SE USUÁRIO EXISTE, ATUALIZAR DADOS DO GOOGLE
         if (!user.googleId) {
          // Vincular conta existente ao Google
          await tx.user.update({
            where: { id: user.id },
            data: {
              googleId,
              avatar: picture,
              emailVerified: true 
            }
          });
        }
        // GERAR TOKEN DE SESSÃO
        const jwtSecret = process.env.JWT_SECRET;
        if(!jwtSecret) {
          throw new Error('JWT_SECRET não está definido nas variáveis de ambiente');
        }

        const token = sign(
          {
            userId: user.id,
            email: user.email,
            sessionId: uuidv4(),
            authMethod: 'google',
          },
          jwtSecret as string,
          {
            expiresIn: process.env.JWT_EXPIRES_IN || "7d",
            issuer: process.env.JWT_ISSUER || "your-app-name",
          } as import("jsonwebtoken").SignOptions
        );
        // CRIAR SESSÃO NO BANCO DE DADOS
        const session = await tx.userSession.create({
          data: {
            userId: user.id,
            token: token,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 dias
            authMethod: 'google',
            ipAddress: "", // Será preenchido no controller
            userAgent: ""  // Será preenchido no controller
          }
        });
      };
    });
  } catch (error) {
    console.error('Erro no login com Google:', error);
    if (error instanceof Error) {
      if (error.message.includes('Token used too late')) {
        return { success: false, error: "Token expirado" };
      }
      if (error.message.includes('Wrong number of segments')) {
        return { success: false, error: "Token inválido" };
      }
    }

    return { success: false, error: 'Erro no servidor ao fazer login com Google' };
  }
};

async function generateRandomPassword(): Promise<string> {
  const bcrypt = await import('bcrypt');
  const randomPassword = Math.random().toString(36).slice(-16) + 
                        Math.random().toString(36).slice(-16);
  return await bcrypt.hash(randomPassword, 12);
}

// Função para gerar CPF temporário (se necessário no seu schema)
async function generateTemporaryCpf(): Promise<string> {
  // Gera um CPF temporário único
  const timestamp = Date.now().toString();
  const random = Math.random().toString().slice(2, 6);
  return `TEMP${timestamp}${random}`.slice(0, 14);
}



