import { requireOwner } from "@/lib/auth";
import { addDays, toDayString, todayUTC } from "@/lib/dates";
import { resolvePropertyFilter } from "@/lib/properties";
import { assignableUsers, loadPlanning, syncCleaningTasks, userLabel } from "@/lib/cleaning";
import { loadVisits } from "@/lib/external-visits";
import { setDefaultCleaner } from "@/lib/cleaning-actions";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";
import PlanningList from "@/components/cleaning/PlanningList";
import PlanningTabs from "@/components/cleaning/PlanningTabs";
import TaskCard from "@/components/cleaning/TaskCard";
import VisitCard from "@/components/cleaning/VisitCard";
import VisitForm from "@/components/cleaning/VisitForm";
import AutoSubmitSelect from "@/components/cleaning/AutoSubmitSelect";

export const metadata = { title: "Ménage et interventions" };

const TABS = [
  { key: "", label: "Ménage à venir" },
  { key: "externes", label: "Sociétés externes" },
  { key: "faites", label: "Ménages faits" },
];

// Planning du ménage (une intervention se crée toute seule pour chaque départ)
// et passages des sociétés externes (pisciniste, électricien, plombier…).
export default async function CleaningPlanningPage({ searchParams }: PageProps<"/proprio/menage">) {
  await requireOwner();
  const sp = await searchParams;
  const vue = sp.vue === "faites" || sp.vue === "externes" ? sp.vue : "";
  const today = todayUTC();
  const { all, current, multi } = await resolvePropertyFilter(sp.logement);
  const lgq = multi && current ? `logement=${current.id}` : "";
  const base = `/proprio/menage${vue ? `?vue=${vue}&` : "?"}`;
  const showProperty = multi && !current;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Ménage et interventions</h1>
        <p className="mt-1 text-sm text-stone-600">
          Une intervention de ménage est créée automatiquement le jour de chaque départ. Ajoutez aussi les passages des
          sociétés externes (piscine, jardin, électricien, plombier…) : l&apos;équipe ménage les voit dans son planning.
        </p>
      </div>
      <PropertySwitcher all={all} currentId={current?.id} href={(id) => `${base}logement=${id}`} allHref={base.slice(0, -1)} />
      <PlanningTabs base="/proprio/menage" active={vue} query={lgq} tabs={TABS} />
      {vue === "externes" ? (
        <ExternalTab
          today={today}
          all={all}
          currentId={current?.id ?? null}
          showProperty={showProperty}
          back={`/proprio/menage?vue=externes${lgq ? `&${lgq}` : ""}`}
          error={typeof sp.erreur === "string" ? sp.erreur : undefined}
          ok={typeof sp.ok === "string" ? Number(sp.ok) : 0}
        />
      ) : (
        <CleaningTab done={vue === "faites"} today={today} props={current ? [current] : all} currentId={current?.id ?? null} showProperty={showProperty} />
      )}
    </div>
  );
}

async function CleaningTab({
  done,
  today,
  props,
  currentId,
  showProperty,
}: {
  done: boolean;
  today: Date;
  props: { id: number; name: string; cleanerId: number | null }[];
  currentId: number | null;
  showProperty: boolean;
}) {
  await syncCleaningTasks();
  const [{ tasks }, users] = await Promise.all([
    done
      ? loadPlanning({ from: addDays(today, -90), to: addDays(today, 30), propertyId: currentId, status: "faite", order: "desc", take: 100 })
      : loadPlanning({ from: addDays(today, -30), to: addDays(today, 120), propertyId: currentId }),
    assignableUsers(),
  ]);
  // « À venir » : les interventions passées déjà faites vont dans « Ménages faits ».
  const list = done ? tasks : tasks.filter((t) => t.date >= today || t.status !== "faite");
  const card = { mode: "owner" as const, users, showProperty, canExit: true };
  const options = [
    { value: "", label: "Toute l'équipe" },
    ...users.map((u) => ({ value: String(u.id), label: `${userLabel(u)}${u.role === "menage" ? "" : " (propriétaire)"}` })),
  ];

  if (done) {
    return list.length === 0 ? (
      <p className="card text-sm text-stone-500">Aucun ménage fait ces 3 derniers mois.</p>
    ) : (
      <ul className="space-y-3">{list.map((t) => <TaskCard key={t.id} t={t} {...card} />)}</ul>
    );
  }
  return (
    <>
      <section className="card space-y-2">
        <h2 className="font-semibold">Personne par défaut</h2>
        <p className="text-sm text-stone-600">
          Les nouvelles interventions lui sont confiées d&apos;office, ainsi que celles à venir encore laissées à toute
          l&apos;équipe. Elle reçoit une alerte sur son téléphone quand vous lui confiez un ménage.
          {!users.some((u) => u.role === "menage") && " Ajoutez les comptes ménage dans Équipe."}
        </p>
        <ul className="space-y-2">
          {props.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
              {props.length > 1 && <span className="min-w-32 font-medium">{p.name}</span>}
              <form action={setDefaultCleaner.bind(null, p.id)}>
                <AutoSubmitSelect name="cleanerId" label={`Personne par défaut pour ${p.name}`} defaultValue={String(p.cleanerId ?? "")} options={options} />
              </form>
            </li>
          ))}
        </ul>
      </section>
      <PlanningList tasks={list} today={today} empty="Aucun départ prévu dans les 4 prochains mois." {...card} />
    </>
  );
}

async function ExternalTab({
  today,
  all,
  currentId,
  showProperty,
  back,
  error,
  ok,
}: {
  today: Date;
  all: { id: number; name: string }[];
  currentId: number | null;
  showProperty: boolean;
  back: string;
  error?: string;
  ok: number;
}) {
  const [upcoming, past] = await Promise.all([
    loadVisits({ from: today, to: addDays(today, 365), propertyId: currentId }),
    loadVisits({ from: addDays(today, -60), to: addDays(today, -1), propertyId: currentId, order: "desc", take: 30 }),
  ]);
  return (
    <>
      {ok > 0 && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {ok === 1 ? "Passage ajouté." : `${ok} passages ajoutés.`}
        </p>
      )}
      <VisitForm properties={all} currentId={currentId} back={back} error={error} defaultDate={toDayString(today)} />
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-stone-700">Prochains passages <span className="font-normal text-stone-400">({upcoming.length})</span></h2>
        {upcoming.length === 0 ? (
          <p className="card text-sm text-stone-500">Aucun passage prévu.</p>
        ) : (
          <ul className="space-y-3">{upcoming.map((v) => <VisitCard key={v.id} v={v} owner showProperty={showProperty} />)}</ul>
        )}
      </section>
      {past.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-stone-700">2 derniers mois</h2>
          <ul className="space-y-3">{past.map((v) => <VisitCard key={v.id} v={v} owner showProperty={showProperty} />)}</ul>
        </section>
      )}
    </>
  );
}
