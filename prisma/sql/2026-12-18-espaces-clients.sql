-- Espaces clients (préparation du SaaS Casaraku, étape 1).
-- Chaque donnée appartient à une Organisation. Ici, une seule : celle d'Alex (id 1).
--
-- Deux verrous :
--   1. le code (lib/db.ts) fixe app.org_id dans chaque transaction ;
--   2. la base : règles RLS sur chaque table, pour le rôle casaraku_app (sans contournement).
-- Le rôle postgres (propriétaire des tables) ignore RLS : appliquer ce SQL ne change rien tant
-- que DATABASE_URL utilise postgres. Le mot de passe de casaraku_app se règle à part (jamais ici).
--
-- À appliquer AVANT de pousser le code. Rejouable sans erreur.

BEGIN;

-- Rôle applicatif sans contournement de RLS (LOGIN + mot de passe réglés hors dépôt).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'casaraku_app') THEN
    CREATE ROLE casaraku_app NOLOGIN NOBYPASSRLS;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "Organization" (
  "id"        SERIAL PRIMARY KEY,
  "name"      TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Membership" (
  "id"             SERIAL PRIMARY KEY,
  "organizationId" INTEGER NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "userId"         INTEGER NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "role"           TEXT NOT NULL DEFAULT 'proprietaire',
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Membership_organizationId_userId_key" ON "Membership"("organizationId", "userId");
CREATE INDEX IF NOT EXISTS "Membership_userId_idx" ON "Membership"("userId");

INSERT INTO "Organization" ("id", "name")
SELECT 1, COALESCE((SELECT "name" FROM "Property" ORDER BY "id" LIMIT 1), 'Mon espace')
WHERE NOT EXISTS (SELECT 1 FROM "Organization" WHERE "id" = 1);
SELECT setval(pg_get_serial_sequence('"Organization"', 'id'), GREATEST((SELECT MAX("id") FROM "Organization"), 1));

-- Comptes existants sans espace → espace 1 (rejouable sans toucher aux autres espaces).
INSERT INTO "Membership" ("organizationId", "userId", "role")
SELECT 1, u."id", u."role" FROM "User" u
WHERE NOT EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id")
ON CONFLICT ("organizationId", "userId") DO NOTHING;

-- Espace choisi à la connexion.
ALTER TABLE "Session" ADD COLUMN IF NOT EXISTS "organizationId" INTEGER;

-- Réglages : une ligne par espace (l'id n'est plus fixé à 1).
CREATE SEQUENCE IF NOT EXISTS "AppSettings_id_seq" OWNED BY "AppSettings"."id";
SELECT setval('"AppSettings_id_seq"', GREATEST((SELECT MAX("id") FROM "AppSettings"), 1));
ALTER TABLE "AppSettings" ALTER COLUMN "id" SET DEFAULT nextval('"AppSettings_id_seq"');

-- organizationId sur chaque table d'un espace : 1 pour l'existant, puis app.org_id par défaut.
-- Pas de clé étrangère vers Organization : Prisma ne la déclare pas (un « db push » la supprimerait).
DO $$
DECLARE
  t TEXT;
  org_expr CONSTANT TEXT := '(NULLIF(current_setting(''app.org_id'', true), ''''))::integer';
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'Property', 'PropertyPhoto', 'InventoryCategory', 'AppSettings', 'PushSubscription', 'Client',
    'Reservation', 'Payment', 'HouseInfoSection', 'InventoryItem', 'InventoryCheck',
    'InventorySubmission', 'GuestMessage', 'ExitCheck', 'ExitSubmission', 'InspectionPhoto',
    'Anomaly', 'EmailLog', 'CleaningTask', 'ExternalVisit'
  ] LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = t AND column_name = 'organizationId') THEN
      EXECUTE format('ALTER TABLE %I ADD COLUMN "organizationId" INTEGER NOT NULL DEFAULT 1', t);
    END IF;
    EXECUTE format('ALTER TABLE %I ALTER COLUMN "organizationId" SET DEFAULT %s', t, org_expr);
    IF t <> 'AppSettings' THEN
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I ("organizationId")', t || '_organizationId_idx', t);
    END IF;
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I TO casaraku_app
                    USING ("organizationId" = %s) WITH CHECK ("organizationId" = %s)', t, org_expr, org_expr);
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "AppSettings_organizationId_key" ON "AppSettings"("organizationId");

-- Tables communes à tous les espaces (connexion) : visibles par l'appli, filtrées par le code.
ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Membership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS app_all ON "Organization";
CREATE POLICY app_all ON "Organization" TO casaraku_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS app_all ON "Membership";
CREATE POLICY app_all ON "Membership" TO casaraku_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS app_all ON "Session";
CREATE POLICY app_all ON "Session" TO casaraku_app USING (true) WITH CHECK (true);

-- Comptes : sans espace en cours (connexion), tous ; dans un espace, seulement ses membres.
DROP POLICY IF EXISTS user_scope ON "User";
CREATE POLICY user_scope ON "User" TO casaraku_app
  USING (
    NULLIF(current_setting('app.org_id', true), '') IS NULL
    OR EXISTS (SELECT 1 FROM "Membership" m
               WHERE m."userId" = "User"."id"
                 AND m."organizationId" = (NULLIF(current_setting('app.org_id', true), ''))::integer)
  )
  WITH CHECK (true);

-- Lien client /s/[token] et cookie de session → espace, sans voir le reste.
CREATE OR REPLACE FUNCTION guest_org(token TEXT) RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT "organizationId" FROM "Reservation" WHERE "accessToken" = token
$$;

CREATE OR REPLACE FUNCTION session_org(sid TEXT) RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT m."organizationId" FROM "Membership" m
      WHERE m."userId" = s."userId" AND m."organizationId" = s."organizationId"),
    (SELECT MIN(m."organizationId") FROM "Membership" m WHERE m."userId" = s."userId"))
  FROM "Session" s JOIN "User" u ON u."id" = s."userId"
  WHERE s."id" = sid AND s."expiresAt" > now() AND u."active"
$$;

REVOKE ALL ON FUNCTION guest_org(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION session_org(TEXT) FROM PUBLIC;
-- Supabase donne par défaut ces fonctions à anon/authenticated (API publique) : on retire.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION guest_org(TEXT) FROM anon, authenticated;
    REVOKE ALL ON FUNCTION session_org(TEXT) FROM anon, authenticated;
  END IF;
END $$;
GRANT EXECUTE ON FUNCTION guest_org(TEXT) TO casaraku_app;
GRANT EXECUTE ON FUNCTION session_org(TEXT) TO casaraku_app;

GRANT USAGE ON SCHEMA public TO casaraku_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO casaraku_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO casaraku_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO casaraku_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO casaraku_app;

COMMIT;
