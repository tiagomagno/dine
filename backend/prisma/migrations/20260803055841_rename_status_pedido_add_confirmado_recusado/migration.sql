-- Renomeia valores do enum para nomenclatura mais clara para cliente/equipe
ALTER TYPE "StatusPedido" RENAME VALUE 'criado' TO 'recebido';
ALTER TYPE "StatusPedido" RENAME VALUE 'em_expedicao' TO 'saiu_para_entrega';

-- Novos estados: aceite explícito do estabelecimento e recusa
ALTER TYPE "StatusPedido" ADD VALUE 'confirmado' AFTER 'pago';
ALTER TYPE "StatusPedido" ADD VALUE 'recusado';

-- AlterTable
ALTER TABLE "pedidos" RENAME COLUMN "em_expedicao_at" TO "saiu_para_entrega_at";
ALTER TABLE "pedidos" ADD COLUMN "confirmado_at" TIMESTAMP(3);
ALTER TABLE "pedidos" ADD COLUMN "recusado_at" TIMESTAMP(3);

-- Novo default da coluna status
ALTER TABLE "pedidos" ALTER COLUMN "status" SET DEFAULT 'recebido';
