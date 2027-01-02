-- v15: cada login vira uma "família" de refresh tokens, com o aparelho de onde veio.
ALTER TABLE "RefreshToken" ADD COLUMN "rotatedAt" TIMESTAMP(3);
ALTER TABLE "RefreshToken" ADD COLUMN "familyId" TEXT;
ALTER TABLE "RefreshToken" ADD COLUMN "client" TEXT NOT NULL DEFAULT 'WEB';
ALTER TABLE "RefreshToken" ADD COLUMN "device" TEXT;
ALTER TABLE "RefreshToken" ADD COLUMN "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- As sessões que já existem continuam valendo: cada token aberto vira a própria família.
UPDATE "RefreshToken" SET "familyId" = "id", "startedAt" = "createdAt";
ALTER TABLE "RefreshToken" ALTER COLUMN "familyId" SET NOT NULL;
CREATE INDEX "RefreshToken_familyId_idx" ON "RefreshToken"("familyId");

-- E-mail sem diferença de maiúsculas: o teclado do celular começa a palavra com maiúscula, e
-- "Ana@ufg.br" e "ana@ufg.br" eram duas contas. Em cada grupo de e-mails iguais, uma conta fica
-- com a forma minúscula (a que já tem, ou a mais antiga). As outras não mudam nem são mescladas,
-- e continuam entrando com o e-mail digitado exatamente como foi cadastrado (lib/email.ts).
UPDATE "User" SET "email" = lower(btrim("email"))
WHERE "email" <> lower(btrim("email"))
  AND "id" IN (
    SELECT DISTINCT ON (lower(btrim("email"))) "id" FROM "User"
    ORDER BY lower(btrim("email")), ("email" = lower(btrim("email"))) DESC, "createdAt"
  );

-- Teto de links de redefinição por conta e por hora.
ALTER TABLE "InviteToken" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
