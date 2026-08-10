-- AlterTable
ALTER TABLE "produtos" ADD COLUMN "ingredientes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "pedido_itens" ADD COLUMN "ingredientes_removidos" TEXT[] DEFAULT ARRAY[]::TEXT[];
