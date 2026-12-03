-- Continuidad segura de sesión Unity -> EduWeb. No modifica datos existentes.
CREATE TABLE "WebForumAccessCode" (
    "tokenHash" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "sessionExpiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WebForumAccessCode_pkey" PRIMARY KEY ("tokenHash"),
    CONSTRAINT "WebForumAccessCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "WebForumAccessCode_expiresAt_idx" ON "WebForumAccessCode"("expiresAt");
CREATE INDEX "WebForumAccessCode_userId_idx" ON "WebForumAccessCode"("userId");
