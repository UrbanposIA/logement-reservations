import { addDays, todayUTC } from "@/lib/dates";
import { resolvePropertyFilter } from "@/lib/properties";
import { permissionsFor, requirePermission } from "@/lib/settings";
import { loadPlanning, syncCleaningTasks } from "@/lib/cleaning";
import PropertySwitcher from "@/app/proprio/PropertySwitcher";
import PlanningList from "@/components/cleaning/PlanningList";
import PlanningTabs from "@/components/cleaning/PlanningTabs";
import TaskCard from "@/components/cleaning/TaskCard";
import VisitCard from "@/components/cleaning/VisitCard";
import { loadVisits } from "@/lib/external-visits";

export const metadata = { title: "Planning ménage" };

// Espace ménage : mes interventions et celles confiées à toute l'équipe.
export default async function CleanerPlanningPage({ searchParams }: PageProps<"/menage/planning">) {
  const user = await requirePermission("planning");
  const sp = await searchParams;
  const done = sp.vue === "faites";
  const today = todayUTC();
  await syncCleaningTasks();
  const { all, current, multi } = await resolvePropertyFilter(sp.logement);
  const lgq = multi && current ? `logement=${current.id}` : "";
  const base = `/menage/planning${done ? "?vue=faites&" : "?"}`;
  const forUserId = user.role === "proprietaire" ? undefined : user.id;
  const { tasks } = done
    ? await loadPlanning({ from: addDays(today, -60), to: addDays(today, 30), propertyId: current?.id, forUserId, status: "faite", order: "desc", take: 60 })
    : await loadPlanning({ from: addDays(today, -14), to: addDays(today, 90), propertyId: current?.id, forUserId });
  const visits = done ? [] : await loadVisits({ from: today, to: addDays(today, 30), propertyId: current?.id });
  const list = done ? tasks : tasks.filter((t) => t.date >= today || t.status !== "faite");
  const canExit = (await permissionsFor(user)).includes("sorties");
  const card = { mode: "cleaner" as const, showProperty: multi && !current, canExit, me: user.id };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Planning ménage</h1>
        <p className="mt-1 text-sm text-stone-600">
          Vos prochaines interventions, après chaque départ. Touchez « Ménage fait » une fois la maison prête.
        </p>
      </div>
      <PropertySwitcher all={all} currentId={current?.id} href={(id) => `${base}logement=${id}`} allHref={base.slice(0, -1)} />
      <PlanningTabs
        base="/menage/planning"
        active={done ? "faites" : ""}
        query={lgq}
        tabs={[{ key: "", label: "Prochaines interventions" }, { key: "faites", label: "Faites" }]}
      />
      {done ? (
        list.length === 0 ? (
          <p className="card text-sm text-stone-500">Aucune intervention faite ces 2 derniers mois.</p>
        ) : (
          <ul className="space-y-3">{list.map((t) => <TaskCard key={t.id} t={t} {...card} />)}</ul>
        )
      ) : (
        <PlanningList tasks={list} today={today} empty="Aucune intervention prévue pour vous dans les 3 prochains mois." {...card} />
      )}
      {visits.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-stone-700">Passages de sociétés externes (30 prochains jours)</h2>
          <ul className="space-y-3">{visits.map((v) => <VisitCard key={v.id} v={v} owner={false} showProperty={card.showProperty} />)}</ul>
        </section>
      )}
    </div>
  );
}
