import { text } from 'express';
import { auth } from 'google-auth-library';
import { token } from 'morgan';
import nodeemailer from 'nodemailer';
import { Token } from 'nodemailer/lib/xoauth2';
import { email, success } from 'zod';

//configure o tarnsporter de email
const createTransporter = async () => {
  return nodeemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

export const sendVerificationEmail = async ( email: string, subject: Token, userName: string ) => {
  try {
    const tarnsporter = await createTransporter();

    const verificationUrl = `${process.env.APP_URL || 'http://localhost:3000'}/verify-email?token=${token}`;

    const mailOptions = {
      from: `${process.env.EMAIL_FROM_NAME || 'Seu App'} <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Verificação de Email',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <style>
                .container { max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif; }
                .header { background: #4F46E5; color: white; padding: 20px; text-align: center; }
                .content { padding: 30px; background: #f9f9f9; }
                .button { background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; }
                .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Bem-vindo ao Nosso App!</h1>
                </div>
                <div class="content">
                    <h2>Olá, ${userName}!</h2>
                    <p>Obrigado por se cadastrar. Para ativar sua conta, clique no botão abaixo:</p>
                    <p style="text-align: center;">
                        <a href="${verificationUrl}" class="button">Verificar Email</a>
                    </p>
                    <p>Ou copie e cole este link no seu navegador:</p>
                    <p style="word-break: break-all; color: #4F46E5;">${verificationUrl}</p>
                    <p><strong>Este link expira em 24 horas.</strong></p>
                </div>
                <div class="footer">
                    <p>Se você não se cadastrou em nosso app, ignore este email.</p>
                    <p>&copy; ${new Date().getFullYear()} Seu App. Todos os direitos reservados.</p>
                </div>
            </div>
        </body>
        </html>
      `,
      text:`Ola ${userName}!, por favor seu email acessando: ${verificationUrl}\n\nEste link expira em 24 horas.`
    };

    const result = await tarnsporter.sendMail(mailOptions);
    console.log('Email enviado: ', email);
    return { success: true, messageId: result.messageId };
  }catch (error) {
    console.error('error ao enviar email:' , error);
    return { success: false, error: 'falha ao enviar email de verificação'}
  }
};

// versão para desenvolvimento 
 
export const sendDevVerificationEmail = async ( email: string, token:string, userName: string ) => {
  const verificationUrl = `${process.env.APP_URL || 'http://localhost:3000'}/verify-email?token=${token}`;

  console.log('\n📧 === EMAIL DE VERIFICAÇÃO (DESENVOLVIMENTO) ===');
  console.log('Para:', email);
  console.log('Nome:', userName);
  console.log('Link de verificação:', verificationUrl);
  console.log('Token:', token);
  console.log('============================================\n');

  return { success: true, messageId: 'dev-mode'};
};