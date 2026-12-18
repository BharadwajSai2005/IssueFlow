import { useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { ErrorBox, PageHeader, Spinner } from "../components/ui";
import { CompletionChart, PriorityChart, StatusChart, TimeChart, WorkloadChart } from "../components/Charts";

export default function Analytics() {
  const [projectId, setProjectId] = useState("");
  const projects = useFetch("/api/projects/");
  const dash = useFetch(projectId ? null : "/api/analytics/dashboard");
  const proj = useFetch(projectId ? `/api/analytics/projects/${projectId}` : null);
  const d = projectId ? proj.data : dash.data;
  const loading = projectId ? proj.loading : dash.loading;
  return (
    <>
      <PageHeader title="Analytics">
        <select aria-label="Project" className="input w-auto" value={projectId} onChange={(e) => setProjectId(e.target.value)}><option value="">All my projects</option>{projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </PageHeader>
      <ErrorBox message={dash.error || proj.error} />
      {loading || !d ? <Spinner /> : (
        <div className="grid gap-4 md:grid-cols-2">
          <StatusChart data={d.by_status} /><PriorityChart data={d.by_priority} />
          <TimeChart data={d.created_over_time} />
          {projectId ? <div className="card p-4"><p className="text-3xl font-semibold">{d.completion_percent}%</p><p className="text-sm text-ink-soft">{d.completed} of {d.total_issues} issues resolved or closed</p></div>
            : <CompletionChart data={d.project_completion} />}
          <WorkloadChart data={d.developer_workload} />
        </div>)}
    </>
  );
}
