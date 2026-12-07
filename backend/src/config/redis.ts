import Redis from 'ioredis';
import { logger } from '../utils/logger.js';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

const redisClient = new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
});

redisClient.on('connect', () => {
    logger.info('✅ Conectado ao Redis');
});

redisClient.on('error', (err) => {
    logger.error('❌ Erro no Redis:', err);
});

export default redisClient;
