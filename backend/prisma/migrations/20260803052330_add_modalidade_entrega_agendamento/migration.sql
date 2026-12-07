-- CreateEnum
CREATE TYPE "ModalidadeEntrega" AS ENUM ('delivery', 'retirada');

-- AlterTable
ALTER TABLE "comandas" ADD COLUMN "modalidade_entrega" "ModalidadeEntrega" NOT NULL DEFAULT 'delivery';

-- AlterTable
ALTER TABLE "pedidos" ADD COLUMN "agendado_para" TIMESTAMP(3);
