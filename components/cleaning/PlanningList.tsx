import type { PlanningTask } from "@/lib/cleaning";
import { addDays, toDayString } from "@/lib/dates";
import TaskCard from "./TaskCard";

type Props = Omit<React.ComponentProps<typeof TaskCard>, "t">;

/** Interventions regroupées : en retard, aujourd'hui, demain, 7 prochains jours, plus tard. */
export default function PlanningList({ tasks, today, empty, ...card }: Props & { tasks: PlanningTask[]; today: Date; empty: string }) {
  const d = (x: Date) => toDayString(x);
  const t0 = d(today);
  const t1 = d(addDays(today, 1));
  const t7 = d(addDays(today, 7));
  const groups: [string, PlanningTask[]][] = [
    ["En retard", tasks.filter((t) => d(t.date) < t0 && t.status !== "faite")],
    ["Aujourd'hui", tasks.filter((t) => d(t.date) === t0)],
    ["Demain", tasks.filter((t) => d(t.date) === t1)],
    ["7 prochains jours", tasks.filter((t) => d(t.date) > t1 && d(t.date) <= t7)],
    ["Plus tard", tasks.filter((t) => d(t.date) > t7)],
  ];
  const shown = groups.filter(([, l]) => l.length);
  if (!shown.length) return <p className="card text-sm text-stone-500">{empty}</p>;
  return (
    <div className="space-y-5">
      {shown.map(([label, list]) => (
        <section key={label} className="space-y-2">
          <h2 className={`text-sm font-semibold ${label === "En retard" ? "text-rose-700" : "text-stone-700"}`}>
            {label} <span className="font-normal text-stone-400">({list.length})</span>
          </h2>
          <ul className="space-y-3">
            {list.map((t) => (
              <TaskCard key={t.id} t={t} {...card} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
