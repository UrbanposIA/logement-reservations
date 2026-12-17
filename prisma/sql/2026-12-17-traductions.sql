-- Traductions EN/NL du contenu montré au client (17/12).
-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "translations" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "PropertyPhoto" ADD COLUMN     "translations" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "InventoryCategory" ADD COLUMN     "translations" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "HouseInfoSection" ADD COLUMN     "translations" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "translations" JSONB NOT NULL DEFAULT '{}';


-- Clé DeepL saisie dans Paramètres (chiffrée par lib/secret-box.ts).
ALTER TABLE "AppSettings" ADD COLUMN "deeplKey" TEXT;
