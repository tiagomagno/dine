-- CreateTable
CREATE TABLE "feature_flags" (
    "chave" TEXT NOT NULL,
    "habilitada" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("chave")
);
