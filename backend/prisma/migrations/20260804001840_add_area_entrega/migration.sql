-- CreateTable
CREATE TABLE "areas_entrega" (
    "id" TEXT NOT NULL,
    "estabelecimento_id" TEXT NOT NULL,
    "bairro" TEXT NOT NULL,
    "taxa_entrega" DECIMAL(10,2) NOT NULL,
    "pedido_minimo" DECIMAL(10,2),
    "tempo_estimado_min" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "areas_entrega_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "areas_entrega_estabelecimento_id_idx" ON "areas_entrega"("estabelecimento_id");

-- CreateIndex
CREATE UNIQUE INDEX "areas_entrega_estabelecimento_id_bairro_key" ON "areas_entrega"("estabelecimento_id", "bairro");

-- AddForeignKey
ALTER TABLE "areas_entrega" ADD CONSTRAINT "areas_entrega_estabelecimento_id_fkey" FOREIGN KEY ("estabelecimento_id") REFERENCES "estabelecimentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
