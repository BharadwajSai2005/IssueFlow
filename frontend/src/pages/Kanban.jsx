import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../services/api";
import { useToast } from "../context/ToastContext";
import { useFetch } from "../hooks/useFetch";
import { ErrorBox, PageHeader, PriorityBadge, Spinner } from "../components/ui";

const COLUMNS = [
  { key: "todo", title: "To Do", includes: ["open", "todo"] },
  { key: "in_progress", title: "In Progress", includes: ["in_progress"] },
  { key: "in_review", title: "In Review", includes: ["in_review"] },
  { key: "resolved", title: "Resolved", includes: ["resolved"] },
];

export default function Kanban() {
  const toast = useToast();
  const [projectId, setProjectId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [overCol, setOverCol] = useState(null);
  const projects = useFetch("/api/projects/", { status: "active" });
  const users = useFetch("/api/users/");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/api/issues/", { params: { project_id: projectId || undefined, assignee_id: assigneeId || undefined, page_size: 100, sort: "priority_desc" } });
      setIssues(data.items); setError("");
    } catch (e) { setError(errorMessage(e)); } finally { setLoading(false); }
  }, [projectId, assigneeId]);
  useEffect(() => { load(); }, [load]);

  const drop = async (e, column) => {
    e.preventDefault(); setOverCol(null);
    const id = Number(e.dataTransfer.getData("text/plain"));
    const issue = issues.find((x) => x.id === id);
    if (!issue || column.includes.includes(issue.status)) return;
    const previous = issues;
    setIssues(issues.map((x) => (x.id === id ? { ...x, status: column.key } : x))); // optimistic
    try { await api.patch(`/api/issues/${id}/status`, { status: column.key }); toast(`#${id} moved to ${column.title}`); load(); }
    catch (err) { setIssues(previous); toast(errorMessage(err), "error"); }
  };

  return (
    <>
      <PageHeader title="Kanban board">
        <select aria-label="Project" className="input w-auto" value={projectId} onChange={(e) => setProjectId(e.target.value)}><option value="">All projects</option>{projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select aria-label="Assignee" className="input w-auto" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}><option value="">Anyone</option>{users.data?.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}</select>
      </PageHeader>
      <ErrorBox message={error} />
      {loading ? <Spinner /> : (
        <div className="grid gap-3 overflow-x-auto md:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = issues.filter((i) => col.includes.includes(i.status));
            return (
              <section key={col.key} aria-label={col.title} onDragOver={(e) => { e.preventDefault(); setOverCol(col.key); }} onDragLeave={() => setOverCol(null)} onDrop={(e) => drop(e, col)}
                className={`min-h-[16rem] min-w-[14rem] rounded-lg border p-2 ${overCol === col.key ? "border-brand bg-brand-tint/50" : "border-paper-line bg-paper"}`}>
                <h2 className="mb-2 px-1 text-sm font-semibold">{col.title} <span className="font-normal text-ink-faint">{items.length}</span></h2>
                <div className="space-y-2">
                  {items.map((i) => (
                    <article key={i.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i.id))} className="card cursor-grab p-3 active:cursor-grabbing">
                      <div className="flex items-center justify-between text-xs text-ink-faint"><span>#{i.id}</span><PriorityBadge value={i.priority} /></div>
                      <Link to={`/issues/${i.id}`} className="mt-1 block text-sm font-medium hover:text-brand">{i.title}</Link>
                      <p className="mt-2 text-xs text-ink-soft">{i.assignee?.full_name ?? "Unassigned"}</p>
                    </article>))}
                </div>
              </section>);
          })}
        </div>)}
    </>
  );
}
