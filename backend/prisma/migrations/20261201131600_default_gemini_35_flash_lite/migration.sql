-- Set the new default without changing API keys or enabled flags.
ALTER TABLE "InstitutionServiceConfig"
  ALTER COLUMN "geminiModel" SET DEFAULT 'gemini-3.5-flash-lite';

-- Replace the previous default for existing institutions; preserve other models.
UPDATE "InstitutionServiceConfig"
SET "geminiModel" = 'gemini-3.5-flash-lite'
WHERE "geminiModel" = 'gemini-2.5-flash';
