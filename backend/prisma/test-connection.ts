import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as dotenv from 'dotenv';
dotenv.config();

const adapter = new PrismaPg(process.env.DATABASE_URL as string);
const prisma = new PrismaClient({ adapter });

async function main() {
    console.log('Testing connection...');
    console.log('DB URL:', process.env.DATABASE_URL);
    const count = await prisma.estabelecimento.count();
    console.log(`Estabelecimentos count: ${count}`);

    // Try to find one
    const first = await prisma.estabelecimento.findFirst();
    console.log('First:', first);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
