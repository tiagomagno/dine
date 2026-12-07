// Carrega o .env aqui (e não só em app.ts): com imports ESM, este módulo é
// avaliado antes do dotenv.config() de app.ts, e o PrismaPg lê DATABASE_URL
// na criação. Em produção as variáveis já vêm do ambiente e isto é no-op.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prismaClientSingleton = () => {
    const adapter = new PrismaPg(process.env.DATABASE_URL as string);
    return new PrismaClient({
        adapter,
        log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    });
};

declare global {
    var prisma: undefined | ReturnType<typeof prismaClientSingleton>;
}

const prisma = globalThis.prisma ?? prismaClientSingleton();

export default prisma;

if (process.env.NODE_ENV !== 'production') globalThis.prisma = prisma;
