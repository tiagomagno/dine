import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { logger } from './utils/logger.js';
import routes from './routes/index.js';
import { setIO } from './config/socket.js';
import prisma from './config/database.js';
import redisClient from './config/redis.js';
import { podeEntrarNaSalaDaLoja } from './utils/socketAuth.js';
import { errorHandler } from './middlewares/error.middleware.js';

// Carregar variáveis de ambiente
dotenv.config();

const app = express();
const httpServer = createServer(app);
const corsOrigin = process.env.CORS_ORIGIN === '*' 
    ? '*' 
    : (process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()) : 'http://localhost:3000');

const io = new Server(httpServer, {
    cors: {
        origin: corsOrigin,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        credentials: true
    },
});

// Middlewares
app.use(cors({
    origin: corsOrigin,
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Segurança: Proteção de headers
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" } // Permite carregar imagens de uploads
}));

// Atrás de proxy reverso (Traefik no Coolify), o IP real do cliente vem no
// X-Forwarded-For. Sem isso, todo mundo compartilha o IP do proxy e um único
// limite de requisições. Em produção: TRUST_PROXY=1 (um proxy na frente).
if (process.env.TRUST_PROXY) {
    const valor = process.env.TRUST_PROXY;
    app.set('trust proxy', /^\d+$/.test(valor) ? Number(valor) : valor === 'true');
}

// Segurança: Rate Limiting
// O painel faz polling (dashboard, badges, KDS) e um restaurante inteiro
// pode sair pelo mesmo IP (Wi-Fi da casa) — 150/15min derrubava o painel
// em poucos minutos. O limite geral é alto; o login tem limite próprio,
// mais estrito, contra força bruta.
const QUINZE_MIN = 15 * 60 * 1000;
const apiLimiter = rateLimit({
    windowMs: QUINZE_MIN,
    max: Number(process.env.RATE_LIMIT_MAX) || 3000, // por IP, a cada 15 min
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Muitas requisições detectadas, tente novamente em 15 minutos.' }
});

const loginLimiter = rateLimit({
    windowMs: QUINZE_MIN,
    max: Number(process.env.RATE_LIMIT_LOGIN_MAX) || 20, // tentativas falhas por IP
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Muitas tentativas de login. Tente novamente em 15 minutos.' }
});

// Aplicar Rate Limiter em todas as rotas da API
app.use('/api', apiLimiter);
app.use(['/api/auth/login', '/api/auth/forgot-password'], loginLimiter);

// Servir arquivos estáticos (uploads)
app.use('/uploads', express.static('uploads'));

// Rota de health check
app.get('/health', (_req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
    });
});

// Rota raiz
app.get('/', (_req, res) => {
    res.json({
        message: 'API do Sistema de Comandas Digitais',
        version: '1.0.0',
        docs: '/api/docs',
    });
});

// Usar rotas
app.use('/api', routes);

// WebSocket - Eventos
io.on('connection', (socket) => {
    logger.info('Cliente WebSocket conectado', { socketId: socket.id });

    // Sala do painel: exige o token de login (handshake auth.token) e que a
    // pessoa seja da equipe dessa loja. Antes bastava saber o id da loja.
    socket.on('join:estabelecimento', async (estabelecimentoId: unknown) => {
        const autorizado = await podeEntrarNaSalaDaLoja(socket.handshake.auth?.token, estabelecimentoId, {
            segredo: process.env.JWT_SECRET,
            estaRevogado: async (token) => Boolean(await redisClient.get(`bl_${token}`)),
        });
        if (!autorizado) {
            logger.warn('Socket recusado na sala da loja', { socketId: socket.id });
            socket.emit('erro:sala', 'Não autorizado');
            return;
        }
        socket.join(`estabelecimento:${estabelecimentoId}`);
        logger.debug('Socket entrou na sala', { socketId: socket.id, estabelecimentoId });
    });

    // Sair de uma sala
    socket.on('leave:estabelecimento', (estabelecimentoId: unknown) => {
        if (typeof estabelecimentoId !== 'string') return;
        socket.leave(`estabelecimento:${estabelecimentoId}`);
        logger.debug('Socket saiu da sala', { socketId: socket.id, estabelecimentoId });
    });

    // Loja do cliente: acompanha só a própria comanda. Precisa do código
    // (o mesmo que dá acesso à comanda na rota pública); a sala usa o id.
    socket.on('join:comanda', async (codigo: unknown) => {
        if (typeof codigo !== 'string' || !/^[A-Z0-9]{4,12}$/i.test(codigo)) return;
        try {
            const comanda = await prisma.comanda.findUnique({ where: { codigo: codigo.toUpperCase() }, select: { id: true } });
            if (comanda) socket.join(`comanda:${comanda.id}`);
        } catch (error) {
            logger.warn('Falha ao entrar na sala da comanda', { socketId: socket.id });
        }
    });

    // Loja aberta no celular: recebe só o sinal de que o cardápio mudou
    // (o cardápio é público, então não há o que proteger aqui)
    socket.on('join:cardapio', (estabelecimentoId: unknown) => {
        if (typeof estabelecimentoId !== 'string' || !/^[0-9a-f-]{36}$/i.test(estabelecimentoId)) return;
        socket.join(`cardapio:${estabelecimentoId}`);
    });

    socket.on('disconnect', () => {
        logger.info('Cliente WebSocket desconectado', { socketId: socket.id });
    });
});

// Configurar Socket.IO para uso em serviços
setIO(io);

// Middleware de erro (deve ser o último)
app.use(errorHandler);

// Tratamento de erros não capturados globais
process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection', new Error(String(reason)), {
        promise: String(promise),
    });
});

process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception', error);
    process.exit(1);
});

export { app, httpServer };
