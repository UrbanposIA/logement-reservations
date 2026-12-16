-- Paramètres (suite) : page client par logement, notifications et conservation des photos.
-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "checkInTime" TEXT NOT NULL DEFAULT '16:00',
ADD COLUMN     "checkOutTime" TEXT NOT NULL DEFAULT '10:00',
ADD COLUMN     "contactEmail" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "contactName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "contactPhone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "depositAmount" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "depositTerms" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "emergencyInfo" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "guestLanguage" TEXT NOT NULL DEFAULT 'auto',
ADD COLUMN     "logoKey" TEXT,
ADD COLUMN     "publicName" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "AppSettings" ADD COLUMN     "notifyAnomalies" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyExitToClose" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyMessages" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "photoRetentionMonths" INTEGER;

