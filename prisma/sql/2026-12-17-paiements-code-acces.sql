-- Paiements et caution, code d'accès, formulaire avant l'arrivée (16/12).
-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "accessCode" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "accessCodeDaysBefore" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN     "accessCode" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "arrivalTime" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "depositCents" INTEGER,
ADD COLUMN     "guestCount" INTEGER,
ADD COLUMN     "guestRequests" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "preArrivalAt" TIMESTAMP(3),
ADD COLUMN     "totalCents" INTEGER,
ADD COLUMN     "vehiclePlate" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "Payment" (
    "id" SERIAL NOT NULL,
    "reservationId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "method" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Payment_reservationId_idx" ON "Payment"("reservationId");

-- CreateIndex
CREATE INDEX "Payment_date_idx" ON "Payment"("date");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Pas d accès direct par l API Supabase (comme les autres tables).
ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
