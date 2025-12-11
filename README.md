Visão Geral da Arquitetura

Este é um sistema backend completo desenvolvido em Node.js com TypeScript, utilizando uma arquitetura em camadas bem definidas. O projeto implementa funcionalidades de usuários, produtos, administração e segurança, seguindo boas práticas de desenvolvimento e separação de responsabilidades.
📊 Diagrama Mental do Fluxo
text

🌐 Requisição HTTP
    ↓
🛣️ Routes (Define endpoint)
    ↓
🔒 Middleware (Valida/Autentica)
    ↓
🎮 Controller (Recebe/Formata)
    ↓
⚙️ Service (Lógica de Negócio)
    ↓
🗄️ Prisma (Banco de Dados)
    ↓
📤 Resposta HTTP

📂 EXPLICAÇÃO DETALHADA DE CADA PASTA
1. src/controllers/ 🎮 → "Os Recepcionistas"

Função: São os primeiros a receber as requisições depois das rotas. Validam a entrada básica e chamam os serviços.

    adminControllers.ts
    Controla tudo que apenas administradores podem fazer
    Exemplo: Listar todos os usuários, bloquear contas, ver logs do sistema

    products.ts
    Gerencia operações com produtos
    Exemplo: Criar produto, listar produtos, atualizar estoque

    securityControllers.ts
    Lida com questões de segurança
    Exemplo: Mudar senha, ativar 2FA, verificar tentativas de login

    userProfileControllers.ts
    Gerencia o perfil do usuário
    Exemplo: Atualizar foto, mudar email, ver dados pessoais

    verificationControllers.ts
    Controla verificações do sistema
    Exemplo: Verificar email, confirmar telefone, validar código

2. src/middleware/ 🔒 → "Os Seguranças"

Função: Ficam entre a rota e o controller, verificando se a requisição pode passar.

    authMiddleware.ts → "Checador de Credenciais"
    Verifica se o usuário está logado (tem token JWT válido)
    Se não tiver: Retorna erro "Não autorizado"

    adminMiddleware.ts → "Checador de Cargo"
    Verifica se o usuário tem permissão de administrador
    Se não for admin: Retorna erro "Acesso negado"

    securityChecks.ts → "Detector de Comportamento Suspeito"
    Verifica padrões suspeitos na requisição
    Exemplo: Muitas tentativas de login, IP suspeito, payload muito grande

3. src/routes/ 🛣️ → "Os Mapeadores"

Função: Definem quais URLs (endpoints) existem na API e para onde cada uma vai.

    admin.ts → Rotas como /admin/users, /admin/stats

    main.ts → Rotas principais como /, /health, /status

    userProfile.ts → Rotas como /profile, /profile/update

    security.ts → Rotas como /change-password, /enable-2fa

4. src/services/ ⚙️ → "Os Executores"

Função: Contêm a lógica real do negócio. É aqui que as regras do sistema são aplicadas.

    adminService.ts → "Gerente do Sistema"
    Faz: Criar novos administradores, gerar relatórios, moderar conteúdo

    userService.ts → "Atendente de Usuários"
    Faz: Cadastrar usuário, buscar usuário por ID, atualizar dados

    securityService.ts → "Especialista em Segurança"
    Faz: Criptografar senhas, validar tokens, registrar tentativas de login

    emailServices.ts → "Carteiro Digital"
    Faz: Enviar emails de boas-vindas, recuperação de senha, notificações

    auditService.ts → "Fiscal do Sistema"
    Faz: Registrar ações importantes (quem fez o que e quando)

    authorizationService.ts → "Controlador de Acessos"
    Faz: Verificar permissões específicas (pode editar? pode deletar?)

5. src/libs/ 📚 → "Os Conectores"

    prisma.ts → "Ponte para o Banco de Dados"
    Cria uma única conexão com o banco que é reutilizada em toda aplicação

6. src/utils/ 🛠️ → "Os Auxiliares"

Função: Funções pequenas e reutilizáveis que ajudam em várias partes do sistema.

    jwt.ts → "Criador de Passaportes Digitais"
    Faz: Gerar tokens JWT, verificar tokens, renovar tokens

    loginSchema.ts → "Validador de Login"
    Faz: Garantir que email e senha estão no formato correto

    registerSchema.ts → "Validador de Cadastro"
    Faz: Validar todos os dados ao criar uma nova conta

7. src/types/ 📝 → "Os Definidores"

Função: Definem "contratos" (tipos) que o TypeScript usa para evitar erros.

    userTypes.ts → Define como um usuário deve se parecer
    typescript

type User = {
  id: string;
  email: string;
  name: string;
  // ... outros campos
}

    adminTypes.ts → Define tipos específicos para administração

8. src/scripts/ 📜 → "Os Preparadores"

    initRoles.ts → "Inicializador do Sistema"
    Roda uma vez quando o sistema é instalado para criar as permissões básicas

🗄️ ARQUIVOS IMPORTANTES NA RAIZ
app.ts 🚀 → "O Coração da Aplicação"

    Configura o servidor Express

    Conecta todos os middlewares globais

    Inicializa as rotas

    Trata erros globais

    Sobe o servidor na porta definida

prisma.config.ts 🗃️ → "Configurador do Banco"

    Configura como o Prisma se conecta ao banco

    Define usuário, senha, host do banco de dados

docker-compose.yml 🐳 → "Container do Banco"

    Configura um container Docker com PostgreSQL/MySQL

    Faz o banco de dados rodar isoladamente

package.json 📦 → "Lista de Dependências"

    Todas as bibliotecas que o projeto usa

    Scripts para rodar/testar/construir a aplicação

🔄 EXEMPLO PRÁTICO: Usuário faz login

    POST /login chega ao servidor

    routes/main.ts manda para securityControllers.ts

    authMiddleware.ts NÃO roda (login é público)

    securityControllers.ts recebe email/senha

    loginSchema.ts valida formato dos dados

    securityService.ts verifica se senha está correta

    userService.ts busca usuário no banco

    jwt.ts gera um token se tudo estiver certo

    auditService.ts registra o login bem-sucedido

    Controller retorna { token, user } para o cliente

🛡️ SISTEMA DE SEGURANÇA EM CAMADAS

    Camada 1: Validação de Schema (evita dados inválidos)

    Camada 2: Middleware de Auth (bloqueia não logados)

    Camada 3: Middleware de Admin (bloqueia não administradores)

    Camada 4: Security Checks (detecta comportamentos suspeitos)

    Camada 5: Auditoria (registra tudo para análise futura)

💡 POR QUE ESTA ARQUITETURA?

    Separação clara: Cada parte tem uma responsabilidade única

    Fácil manutenção: Problema no email? Vá para emailServices.ts

    Testabilidade: Services podem ser testados isoladamente

    Escalabilidade: Novas funcionalidades cabem na estrutura existente

    Segurança: Múltiplas camadas de proteção

🚦 PARA COMEÇAR A TRABALHAR

    Configuração: docker-compose up (sobe o banco)

    Banco: npx prisma migrate dev (cria tabelas)

    Desenvolvimento: npm run dev (roda o servidor)

    Scripts: npm run script:initRoles (cria permissões)
