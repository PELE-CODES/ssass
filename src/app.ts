import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { router } from "./routes/main";

const server = express();

// 1. HELMET - Segurança de headers
server.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// 2. CORS - Controle de origens
server.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:5173'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true,
  maxAge: 86400,
}));

// 3. RATE LIMITING - Proteção contra força bruta
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
  message: {
    error: 'Muitas requisições deste IP. Tente novamente em 15 minutos.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});
server.use(limiter);

// 4. COMPRESSION - Otimização de performance
server.use(compression());

// 5. LOGGING - Apenas em desenvolvimento
if (process.env.NODE_ENV === 'development') {
  server.use(morgan('dev'));
} else {
  server.use(morgan('combined'));
}

// 6. STATIC FILES - Com cache seguro
server.use(express.static("public", {
  maxAge: '1d',
  etag: false
}));

// 7. JSON PARSER - Com limite de tamanho
server.use(express.json({
  limit: '10mb'
}));

// 8. URLENCODED PARSER - Para forms
server.use(express.urlencoded({
  extended: true,
  limit: '10mb'
}));

// 9. WEBHOOK STRIPE - Raw body para webhooks
server.use('/webhook/stripe', express.raw({
  type: 'application/json',
  limit: '1mb'
}));

// 10. ROTAS PRINCIPAIS
server.use('/api/v1', router);

// 11. HEALTH CHECK
server.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// 12. ROTA RAIZ
server.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'API de Autenticação',
    version: '1.0.0',
    status: 'operacional'
  });
});

//  404 HANDLER
server.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Rota não encontrada',
    path: req.originalUrl,
    method: req.method
  });
});

// 14. MIDDLEWARE DE ERRP DA APLICAÇÃO
server.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Erro não tratado:', err.stack);

  if (err.message.includes('Too many requests')) {
    return res.status(429).json({
      error: 'Muitas requisições',
      message: 'Limite de requisições excedido. Tente novamente mais tarde.'
    });
  }

  res.status(500).json({
    error: 'Erro interno do servidor',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Algo deu errado!'
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🛡️  Servidor seguro rodando na porta http://localhost:${PORT}`);
  console.log(`🌍 Ambiente: ${process.env.NODE_ENV || 'development'}`);
});