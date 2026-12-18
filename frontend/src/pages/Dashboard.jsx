import { Link } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { ErrorBox, Empty, PageHeader, PriorityBadge, Spinner, StatusBadge } from "../components/ui";
import { PriorityChart, StatusChart } from "../components/Charts";

export default function Dashboard() {
  const { data, loading, error } = useFetch("/api/analytics/dashboard");
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} />;
  const t = data.totals;
  const cards = [["Projects", t.projects], ["Total issues", t.issues], ["Open", t.open], ["In progress", t.in_progress],
    ["Resolved", t.resolved], ["Critical (unresolved)", t.critical], ["Assigned to me", t.assigned_to_me]];
  return (
    <>
      <PageHeader title="Dashboard"><Link to="/issues/new" className="btn-primary">New issue</Link></PageHeader>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([name, n]) => (
          <div key={name} className="card p-4"><p className="text-2xl font-semibold">{n}</p><p className="text-sm text-ink-soft">{name}</p></div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2"><StatusChart data={data.by_status} /><PriorityChart data={data.by_priority} /></div>
      <div className="card mt-6">
        <h2 className="border-b border-paper-line px-4 py-3 text-sm font-semibold">Recently created</h2>
        {data.recent_issues.length === 0 ? <Empty title="No issues yet" hint="Create a project, then report your first issue." /> :
          data.recent_issues.map((i) => (
            <Link key={i.id} to={`/issues/${i.id}`} className="flex items-center justify-between gap-3 border-b border-paper-line px-4 py-3 last:border-0 hover:bg-paper">
              <span className="truncate text-sm"><b className="text-ink-faint">#{i.id}</b> {i.title}</span>
              <span className="flex gap-2"><PriorityBadge value={i.priority} /><StatusBadge value={i.status} /></span>
            </Link>))}
      </div>
    </>
  );
}
