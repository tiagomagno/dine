-- CreateTable
CREATE TABLE "banners" (
    "id" TEXT NOT NULL,
    "estabelecimento_id" TEXT NOT NULL,
    "imagem_url" TEXT NOT NULL,
    "titulo" TEXT,
    "subtitulo" TEXT,
    "cupom_codigo" TEXT,
    "link_url" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "data_inicio" TIMESTAMP(3),
    "data_fim" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "banners_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "banners_estabelecimento_id_idx" ON "banners"("estabelecimento_id");

-- AddForeignKey
ALTER TABLE "banners" ADD CONSTRAINT "banners_estabelecimento_id_fkey" FOREIGN KEY ("estabelecimento_id") REFERENCES "estabelecimentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
