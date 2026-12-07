-- Usuário em várias lojas (usuario_estabelecimentos) e superadmin.
-- Esta mudança foi aplicada no banco local sem migração (divergência anotada
-- em docs/ESTADO.md); bancos criados só pelo histórico ficavam sem ela.
-- Preserva dados: o vínculo atual de cada usuário (estabelecimento_id + tipo)
-- é copiado para a tabela nova antes de as colunas antigas saírem.

-- CreateTable
CREATE TABLE "usuario_estabelecimentos" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "estabelecimento_id" TEXT NOT NULL,
    "tipo" "TipoUsuario" NOT NULL,

    CONSTRAINT "usuario_estabelecimentos_pkey" PRIMARY KEY ("id")
);

-- Copia os vínculos existentes
INSERT INTO "usuario_estabelecimentos" ("id", "usuario_id", "estabelecimento_id", "tipo")
SELECT gen_random_uuid()::text, "id", "estabelecimento_id", "tipo"
FROM "usuarios"
WHERE "estabelecimento_id" IS NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "usuario_estabelecimentos_usuario_id_estabelecimento_id_key" ON "usuario_estabelecimentos"("usuario_id", "estabelecimento_id");

-- AddForeignKey
ALTER TABLE "usuario_estabelecimentos" ADD CONSTRAINT "usuario_estabelecimentos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_estabelecimentos" ADD CONSTRAINT "usuario_estabelecimentos_estabelecimento_id_fkey" FOREIGN KEY ("estabelecimento_id") REFERENCES "estabelecimentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Superadmin
ALTER TABLE "usuarios" ADD COLUMN "is_superadmin" BOOLEAN NOT NULL DEFAULT false;

-- Colunas antigas (dados já copiados acima)
ALTER TABLE "usuarios" DROP CONSTRAINT "usuarios_estabelecimento_id_fkey";
ALTER TABLE "usuarios" DROP COLUMN "estabelecimento_id",
DROP COLUMN "tipo";
