-- Planning du ménage et passages des sociétés externes (appliqué en prod le 17/12)
-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "cleanerId" INTEGER;

-- CreateTable
CREATE TABLE "CleaningTask" (
    "id" SERIAL NOT NULL,
    "reservationId" INTEGER NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "assigneeId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'a_faire',
    "note" TEXT NOT NULL DEFAULT '',
    "doneAt" TIMESTAMP(3),
    "doneById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CleaningTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CleaningTask_reservationId_key" ON "CleaningTask"("reservationId");

-- CreateIndex
CREATE INDEX "CleaningTask_date_idx" ON "CleaningTask"("date");

-- CreateIndex
CREATE INDEX "CleaningTask_assigneeId_date_idx" ON "CleaningTask"("assigneeId", "date");

-- CreateIndex
CREATE INDEX "CleaningTask_propertyId_date_idx" ON "CleaningTask"("propertyId", "date");

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_cleanerId_fkey" FOREIGN KEY ("cleanerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CleaningTask" ADD CONSTRAINT "CleaningTask_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CleaningTask" ADD CONSTRAINT "CleaningTask_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CleaningTask" ADD CONSTRAINT "CleaningTask_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CleaningTask" ADD CONSTRAINT "CleaningTask_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CleaningTask" ENABLE ROW LEVEL SECURITY;
UPDATE "AppSettings" SET "cleanerPermissions" = array_append("cleanerPermissions", 'planning') WHERE NOT ('planning' = ANY("cleanerPermissions"));

-- CreateTable
CREATE TABLE "ExternalVisit" (
    "id" SERIAL NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "time" TEXT NOT NULL DEFAULT '',
    "trade" TEXT NOT NULL DEFAULT 'autre',
    "company" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'prevue',
    "seriesId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalVisit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExternalVisit_propertyId_date_idx" ON "ExternalVisit"("propertyId", "date");

-- CreateIndex
CREATE INDEX "ExternalVisit_date_idx" ON "ExternalVisit"("date");

-- CreateIndex
CREATE INDEX "ExternalVisit_seriesId_idx" ON "ExternalVisit"("seriesId");

-- AddForeignKey
ALTER TABLE "ExternalVisit" ADD CONSTRAINT "ExternalVisit_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalVisit" ENABLE ROW LEVEL SECURITY;
