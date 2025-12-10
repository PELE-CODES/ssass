import z from "zod";

export const loginSchema = z.object({
  email: z.string()
    .email('Email inválido')
    .min(5, 'Email muito curto')
    .max(100, 'Email muito longo')
    .toLowerCase()
    .transform((email) => email.trim()),
    
  password: z.string()
    .min(1, 'Senha é obrigatória') 
    .max(100, 'Senha muito longa')
});