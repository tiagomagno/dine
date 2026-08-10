-- CreateEnum
CREATE TYPE "ProviderAuth" AS ENUM ('local', 'google', 'microsoft');

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "provider" "ProviderAuth" NOT NULL DEFAULT 'local',
ADD COLUMN     "provider_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_provider_provider_id_key" ON "usuarios"("provider", "provider_id");

