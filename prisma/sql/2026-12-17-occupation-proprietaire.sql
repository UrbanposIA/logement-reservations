-- Occupation propriétaire : séjour sans paiement, exclu des statistiques de location.
ALTER TABLE "Reservation" ADD COLUMN IF NOT EXISTS "ownerStay" BOOLEAN NOT NULL DEFAULT false;
