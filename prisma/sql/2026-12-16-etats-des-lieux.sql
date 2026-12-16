-- AlterTable
ALTER TABLE "ExitSubmission" ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "closedById" INTEGER,
ADD COLUMN     "closingNote" TEXT,
ADD COLUMN     "ownerSignatureKey" TEXT,
ADD COLUMN     "signatureKey" TEXT,
ADD COLUMN     "signatureName" TEXT;

-- AlterTable
ALTER TABLE "InspectionPhoto" ADD COLUMN     "anomalyId" INTEGER;

-- AlterTable
ALTER TABLE "InventorySubmission" ADD COLUMN     "signatureKey" TEXT;

-- CreateTable
CREATE TABLE "Anomaly" (
    "id" SERIAL NOT NULL,
    "reservationId" INTEGER NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "phase" TEXT NOT NULL,
    "itemId" INTEGER,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "comment" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ouverte',
    "resolution" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Anomaly_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Anomaly_status_createdAt_idx" ON "Anomaly"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Anomaly_propertyId_createdAt_idx" ON "Anomaly"("propertyId", "createdAt");

-- CreateIndex
CREATE INDEX "Anomaly_reservationId_phase_idx" ON "Anomaly"("reservationId", "phase");

-- AddForeignKey
ALTER TABLE "ExitSubmission" ADD CONSTRAINT "ExitSubmission_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionPhoto" ADD CONSTRAINT "InspectionPhoto_anomalyId_fkey" FOREIGN KEY ("anomalyId") REFERENCES "Anomaly"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anomaly" ADD CONSTRAINT "Anomaly_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anomaly" ADD CONSTRAINT "Anomaly_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anomaly" ADD CONSTRAINT "Anomaly_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anomaly" ADD CONSTRAINT "Anomaly_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "Anomaly" ENABLE ROW LEVEL SECURITY;

-- Reprise : les remarques déjà saisies deviennent des anomalies (ouvertes si le départ date de moins de 14 jours).
INSERT INTO "Anomaly" ("reservationId","propertyId","phase","itemId","kind","comment","status","resolvedAt","updatedAt")
SELECT c."reservationId", r."propertyId", 'entree', c."itemId", c.status, c.comment,
       CASE WHEN r."checkOut" >= now() - interval '14 days' THEN 'ouverte' ELSE 'traitee' END,
       CASE WHEN r."checkOut" >= now() - interval '14 days' THEN NULL ELSE now() END, now()
FROM "InventoryCheck" c JOIN "Reservation" r ON r.id = c."reservationId" WHERE c.status <> 'ok';
INSERT INTO "Anomaly" ("reservationId","propertyId","phase","itemId","kind","comment","status","resolvedAt","updatedAt")
SELECT c."reservationId", r."propertyId", 'sortie', c."itemId", c.status, c.comment,
       CASE WHEN r."checkOut" >= now() - interval '14 days' THEN 'ouverte' ELSE 'traitee' END,
       CASE WHEN r."checkOut" >= now() - interval '14 days' THEN NULL ELSE now() END, now()
FROM "ExitCheck" c JOIN "Reservation" r ON r.id = c."reservationId" WHERE c.status <> 'ok';
