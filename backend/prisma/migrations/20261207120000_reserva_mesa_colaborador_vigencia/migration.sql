-- Reserva: mesa reservada, colaborador que agendou e vigência (duração).
-- Somente acréscimo: colunas opcionais/com padrão; reservas existentes seguem válidas.
ALTER TABLE "reservas" ADD COLUMN "mesa_id" TEXT;
ALTER TABLE "reservas" ADD COLUMN "criado_por_id" TEXT;
ALTER TABLE "reservas" ADD COLUMN "duracao_minutos" INTEGER NOT NULL DEFAULT 120;

CREATE INDEX "reservas_mesa_id_idx" ON "reservas"("mesa_id");

ALTER TABLE "reservas" ADD CONSTRAINT "reservas_mesa_id_fkey" FOREIGN KEY ("mesa_id") REFERENCES "mesas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
