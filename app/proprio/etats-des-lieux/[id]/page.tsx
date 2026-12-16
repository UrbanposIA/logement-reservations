import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { formatDateTime, formatDayLong } from "@/lib/dates";
import { clientName } from "@/lib/format";
import { accessState } from "@/lib/access";
import { exitOpensAt } from "@/lib/guest/exit-rules";
import { isFuture } from "@/lib/guest/format";
import { getActiveInventory } from "@/lib/guest/data";
import { photoUrls } from "@/lib/storage";
import { entryBadge, exitBadge } from "@/lib/edl";
import { getAnomalies } from "@/lib/edl-data";
import { AnomalyCard } from "@/components/edl/AnomalyCard";
import { CloseExitForm, ReopenExitButton } from "@/components/edl/CloseExitForm";
import { CheckPill, StatusBadge, Thumbs } from "@/components/edl/ui";

export const metadata = { title: "État des lieux" };

type Check = { itemId: number; status: string; qty: number | null; comment: string | null };

// Fiche d'un séjour : comparaison entrée / sortie côte à côte, anomalies, signatures et clôture.
export default async function InspectionDetailPage({ params, searchParams }: PageProps<"/proprio/etats-des-lieux/[id]">) {
  await requireOwner();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const showAll = (await searchParams).tout === "1";

  const r = await prisma.reservation.findUnique({
    where: { id },
    include: {
      client: true,
      property: true,
      inventoryChecks: { include: { item: true } },
      exitChecks: { include: { item: true } },
      inventorySubmission: true,
      exitSubmission: { include: { user: true, closedBy: true } },
      inspectionPhotos: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!r) notFound();

  const [active, anomalies] = await Promise.all([getActiveInventory(r.propertyId), getAnomalies({ reservationId: r.id })]);
  const urls = await photoUrls([
    ...r.inspectionPhotos.map((p) => p.key),
    r.inventorySubmission?.signatureKey ?? "",
    r.exitSubmission?.signatureKey ?? "",
    r.exitSubmission?.ownerSignatureKey ?? "",
  ]);
  const photos = (phase: string, itemId: number | null) =>
    r.inspectionPhotos
      .filter((p) => p.phase === phase && p.itemId === itemId && !p.anomalyId)
      .flatMap((p) => (urls.get(p.key) ? [{ id: p.id, url: urls.get(p.key)! }] : []));

  // Lignes de la comparaison : inventaire actuel + objets retirés depuis mais vérifiés pendant ce séjour.
  const entry = new Map<number, Check>(r.inventoryChecks.map((c) => [c.itemId, c]));
  const exit = new Map<number, Check>(r.exitChecks.map((c) => [c.itemId, c]));
  const items = [...active];
  for (const c of [...r.inventoryChecks, ...r.exitChecks]) if (!items.some((i) => i.id === c.itemId)) items.push(c.item);
  const rows = items.map((it) => {
    const e = entry.get(it.id);
    const x = exit.get(it.id);
    const eBad = e && e.status !== "ok";
    const xBad = x && x.status !== "ok";
    const diff = xBad && !eBad ? "nouveau" : eBad && x && !xBad ? "regle" : eBad || xBad ? "connu" : null;
    return { it, e, x, diff };
  });
  const differing = rows.filter((row) => row.diff);
  const shown = showAll || differing.length === 0 ? rows : differing;
  const families = [...new Set(shown.map((row) => row.it.category))];

  const openAnomalies = anomalies.filter((a) => a.status === "ouverte").length;
  const guestOpen = accessState(r) === "ouvert";
  const exitOpen = !isFuture(exitOpensAt(r)) && r.status !== "annulee";
  const total = active.length;
  const sig = (key: string | null | undefined) => (key ? urls.get(key) : undefined);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/proprio/etats-des-lieux" className="text-sm text-teal-700 hover:underline">
        ← États des lieux
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{clientName(r.client)}</h1>
          <p className="mt-1 text-sm text-stone-600">
            {r.property.name} · du {formatDayLong(r.checkIn)} au {formatDayLong(r.checkOut)}
            {r.property.depositAmount && <> · caution {r.property.depositAmount}</>}
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            <span className="flex items-center gap-1.5">
              Entrée <StatusBadge b={entryBadge(r, Boolean(r.inventorySubmission), r.inventoryChecks.length, total)} />
            </span>
            <span className="flex items-center gap-1.5">
              Sortie <StatusBadge b={exitBadge(r, r.exitSubmission, r.exitChecks.length, total)} />
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/proprio/etats-des-lieux/${r.id}/pdf`} className="btn-secondary px-3 py-1.5">
            PDF
          </a>
          <a
            href={`/s/${r.accessToken}`}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary px-3 py-1.5"
            title={guestOpen ? "Page du client" : "Aperçu : le lien n'est pas ouvert au client en ce moment"}
          >
            {guestOpen ? "Vue client ↗" : "Aperçu client ↗"}
          </a>
          {exitOpen && !r.exitSubmission && (
            <Link href={`/menage/sorties/${r.id}`} className="btn-primary px-3 py-1.5">
              Faire la sortie
            </Link>
          )}
          <Link href={`/proprio/reservations/${r.id}`} className="btn-secondary px-3 py-1.5">
            Réservation
          </Link>
        </div>
      </header>

      {/* Comparaison côte à côte */}
      <section className="card p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
          <div>
            <h2 className="font-semibold">Entrée et sortie côte à côte</h2>
            <p className="text-sm text-stone-500">
              {differing.length === 0
                ? r.inventoryChecks.length + r.exitChecks.length === 0
                  ? "Aucun état des lieux commencé."
                  : "Aucune différence ni remarque."
                : `${differing.length} objet${differing.length > 1 ? "s" : ""} avec une remarque`}
            </p>
          </div>
          {differing.length > 0 && (
            <Link
              href={showAll ? `/proprio/etats-des-lieux/${r.id}` : `/proprio/etats-des-lieux/${r.id}?tout=1`}
              className="text-sm text-teal-700 hover:underline"
            >
              {showAll ? "Seulement les remarques" : `Tout l'inventaire (${rows.length})`}
            </Link>
          )}
        </div>
        <div className="grid grid-cols-[1fr_1fr] gap-x-3 border-b border-stone-100 bg-stone-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-stone-500 sm:grid-cols-[1.2fr_1fr_1fr]">
          <span className="hidden sm:block">Objet</span>
          <span>Entrée (client)</span>
          <span>Sortie (ménage)</span>
        </div>
        {families.map((fam) => (
          <div key={fam}>
            <h3 className="bg-stone-50/60 px-4 py-1.5 text-sm font-semibold text-stone-700">{fam}</h3>
            <ul className="divide-y divide-stone-100">
              {shown
                .filter((row) => row.it.category === fam)
                .map(({ it, e, x, diff }) => (
                  <li
                    key={it.id}
                    className={`grid grid-cols-[1fr_1fr] gap-x-3 gap-y-1 px-4 py-2.5 sm:grid-cols-[1.2fr_1fr_1fr] ${
                      diff === "nouveau" ? "bg-rose-50/70" : diff === "regle" ? "bg-emerald-50/50" : ""
                    }`}
                  >
                    <div className="col-span-2 sm:col-span-1">
                      <span className="font-medium">{it.name}</span>
                      {it.expectedQty > 1 && <span className="text-stone-500"> × {it.expectedQty}</span>}
                      {diff === "nouveau" && (
                        <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">Nouveau</span>
                      )}
                      {diff === "regle" && <span className="ml-2 text-xs text-emerald-700">réglé au départ</span>}
                    </div>
                    <Cell c={e} expected={it.expectedQty} photos={photos("entree", it.id)} />
                    <Cell c={x} expected={it.expectedQty} photos={photos("sortie", it.id)} />
                  </li>
                ))}
            </ul>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-3 border-t border-stone-100 px-4 py-3">
          <div>
            <p className="mb-1 text-xs font-medium text-stone-500">Photos générales à l&apos;entrée</p>
            {photos("entree", null).length ? <Thumbs photos={photos("entree", null)} /> : <p className="text-sm text-stone-400">Aucune</p>}
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-stone-500">Photos générales à la sortie</p>
            {photos("sortie", null).length ? <Thumbs photos={photos("sortie", null)} /> : <p className="text-sm text-stone-400">Aucune</p>}
          </div>
        </div>
      </section>

      {/* Anomalies */}
      {anomalies.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">
            Anomalies {openAnomalies > 0 && <span className="text-sm font-normal text-rose-700">({openAnomalies} à traiter)</span>}
          </h2>
          <ul className="space-y-3">
            {anomalies.map((a) => (
              <AnomalyCard key={a.id} a={a} showStay={false} />
            ))}
          </ul>
        </section>
      )}

      {/* Validation et signatures */}
      <section className="grid gap-3 sm:grid-cols-3">
        <SignatureBox
          title="Entrée validée par le client"
          done={r.inventorySubmission ? formatDateTime(r.inventorySubmission.submittedAt) : null}
          who={r.inventorySubmission?.signatureName}
          img={sig(r.inventorySubmission?.signatureKey)}
          comment={r.inventorySubmission?.generalComment}
          empty="Pas encore validée."
        />
        <SignatureBox
          title="Sortie validée par le ménage"
          done={r.exitSubmission ? formatDateTime(r.exitSubmission.submittedAt) : null}
          who={r.exitSubmission?.signatureName || r.exitSubmission?.user?.name || r.exitSubmission?.user?.email}
          img={sig(r.exitSubmission?.signatureKey)}
          comment={r.exitSubmission?.generalComment}
          empty="Pas encore validée."
        />
        <div className="card space-y-2 p-4">
          <h3 className="text-sm font-semibold">Clôture par le propriétaire</h3>
          {r.exitSubmission?.closedAt ? (
            <>
              <p className="text-sm text-emerald-700">
                Clôturé le {formatDateTime(r.exitSubmission.closedAt)}
                {r.exitSubmission.closedBy ? ` par ${r.exitSubmission.closedBy.name || r.exitSubmission.closedBy.email}` : ""}.
              </p>
              {sig(r.exitSubmission.ownerSignatureKey) && <SigImg src={sig(r.exitSubmission.ownerSignatureKey)!} />}
              {r.exitSubmission.closingNote && <p className="whitespace-pre-line text-sm text-stone-700">{r.exitSubmission.closingNote}</p>}
              <ReopenExitButton reservationId={r.id} />
            </>
          ) : r.exitSubmission ? (
            <CloseExitForm reservationId={r.id} openAnomalies={openAnomalies} />
          ) : (
            <p className="text-sm text-stone-500">Possible une fois la sortie validée par le ménage.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function Cell({ c, expected, photos }: { c?: Check; expected: number; photos: { id: number; url: string }[] }) {
  if (!c) return <div className="text-sm text-stone-400">—</div>;
  return (
    <div className="space-y-1 text-sm">
      <div className="flex flex-wrap items-center gap-1.5">
        <CheckPill status={c.status} />
        {c.qty != null && (
          <span className="text-stone-500">
            {c.qty}/{expected}
          </span>
        )}
      </div>
      {c.comment && <p className="text-stone-600">« {c.comment} »</p>}
      <Thumbs photos={photos} size="h-14 w-14" />
    </div>
  );
}

function SignatureBox(p: {
  title: string;
  done: string | null;
  who?: string | null;
  img?: string;
  comment?: string | null;
  empty: string;
}) {
  return (
    <div className="card space-y-2 p-4">
      <h3 className="text-sm font-semibold">{p.title}</h3>
      {p.done ? (
        <>
          <p className="text-sm text-emerald-700">
            Le {p.done}
            {p.who ? `, signé par ${p.who}` : ""}.
          </p>
          {p.img ? <SigImg src={p.img} /> : <p className="text-xs text-stone-400">Sans signature dessinée (validé avant sa mise en place).</p>}
          {p.comment && <p className="whitespace-pre-line rounded-lg bg-stone-50 p-2 text-sm">{p.comment}</p>}
        </>
      ) : (
        <p className="text-sm text-stone-500">{p.empty}</p>
      )}
    </div>
  );
}

function SigImg({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="Signature" className="h-20 w-full rounded-lg border border-stone-200 bg-white object-contain" />;
}
