-- E-mail d'accueil au client quand son lien s'ouvre (17/12).
-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "emailBody" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "emailSubject" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "AppSettings" ADD COLUMN     "emailAuto" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "emailFrom" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "resendKey" TEXT;

-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN     "welcomeEmailAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "EmailLog" (
    "id" SERIAL NOT NULL,
    "reservationId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'bienvenue',
    "to" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "subject" TEXT NOT NULL DEFAULT '',
    "auto" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL,
    "error" TEXT NOT NULL DEFAULT '',
    "providerId" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailLog_reservationId_idx" ON "EmailLog"("reservationId");

-- AddForeignKey
ALTER TABLE "EmailLog" ADD CONSTRAINT "EmailLog_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "EmailLog" ENABLE ROW LEVEL SECURITY;
