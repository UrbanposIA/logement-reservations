# Partie client : intégration

Fichiers à copier tels quels dans `webapp/` (mêmes chemins). Rien ici ne remplace un fichier du squelette propriétaire.

## Étapes
1. Coller le contenu de `prisma/guest.prisma.txt` dans `prisma/schema.prisma`, et ajouter sur `Reservation` :
   `inventoryChecks InventoryCheck[]`, `inventorySubmission InventorySubmission?`, `guestMessages GuestMessage[]`.
2. `npm i server-only` puis `npx prisma db push`.
3. Contenu de départ (7 sections, 37 éléments d'inventaire, avec des [crochets] à compléter) : `node prisma/guest-seed.mjs`.
4. Sur `app/proprio/reservations/[id]` : `<OwnerReservationPanel reservationId={id} />` (dans un `<Suspense>`).
5. Nav propriétaire : liens `/proprio/maison`, `/proprio/inventaire`, `/proprio/messages`. Badge non lus : `countUnreadGuestMessages()` dans `lib/guest/owner-data.ts`.

## Dépendances attendues du squelette
- `lib/db.ts` → `prisma` ; `lib/auth.ts` → `requireOwner()` ; `lib/access.ts` → `findReservationByToken(token)` qui renvoie `{ reservation, client, open, opensAt, closesAt } | null`.
- Compatible `cacheComponents: true` (pas de `export const dynamic`, `await connection()` + `loading.tsx`).

## Testé (build de prod + appels réels)
- Lien ouvert, futur (« ouvrira le… »), terminé, annulé et inconnu (page « lien pas valide »).
- Contrôle d'un élément, « Tout est OK » par catégorie, refus de valider tant qu'il reste des éléments, verrouillage après validation.
- Message client → visible côté proprio avec badge non lu → réponse → visible côté client.
- Les actions refusent un lien expiré ou annulé. `noindex, nofollow` et `referrer: no-referrer` sur la page client.

## Hypothèses à confirmer
- Fuseau horaire d'affichage : Europe/Brussels (variable `HOUSE_TZ`).
- Pas de photos dans l'état des lieux pour la v1.
- Pas d'e-mail au propriétaire quand un client écrit : badge « non lu » dans l'espace propriétaire.
- Pas d'état des lieux de sortie pour l'instant.
- Une seule maison : infos et inventaire communs à toutes les réservations.
- Avec le streaming, un lien invalide affiche la page d'erreur mais répond en HTTP 200.
