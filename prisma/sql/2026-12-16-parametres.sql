-- Page Paramètres : fenêtre du lien client par logement et droits de l'équipe ménage.
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "guestDaysAfter" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS "guestDaysBefore" INTEGER NOT NULL DEFAULT 2;

CREATE TABLE IF NOT EXISTS "AppSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "cleanerPermissions" TEXT[] DEFAULT ARRAY['sorties']::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSettings_pkey" PRIMARY KEY ("id")
);

-- Comme les autres tables : RLS activé sans règle (seul le serveur, via Prisma, y accède).
ALTER TABLE "AppSettings" ENABLE ROW LEVEL SECURITY;
