import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, errorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useFetch } from "../hooks/useFetch";
import { Empty, ErrorBox, PageHeader, PriorityBadge, Spinner, StatusBadge } from "../components/ui";

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const project = useFetch(`/api/projects/${id}`);
  const issues = useFetch("/api/issues/", { project_id: id, page_size: 50 });
  const users = useFetch("/api/users/");
  const [newMember, setNewMember] = useState("");
  const p = project.data;
  if (project.loading) return <Spinner />;
  if (project.error) return <ErrorBox message={project.error} />;
  const canManage = user.role === "admin" || (user.role === "project_manager" && p.owner.id === user.id);

  const act = async (fn, msg) => { try { await fn(); toast(msg); project.reload(); } catch (e) { toast(errorMessage(e), "error"); } };
  const candidates = (users.data ?? []).filter((u) => !p.members.some((m) => m.id === u.id));

  return (
    <>
      <PageHeader title={p.name}>
        <Link className="btn-primary" to={`/issues/new?project=${p.id}`}>New issue</Link>
        {canManage && <Link className="btn-ghost" to={`/projects/${p.id}/edit`}>Edit</Link>}
        {canManage && p.status !== "archived" && <button className="btn-danger" onClick={() => act(() => api.delete(`/api/projects/${p.id}`), "Project archived")}>Archive</button>}
      </PageHeader>
      <p className="mb-4 text-sm text-ink-soft">{p.description || "No description"} · Status: {p.status} · Due: {p.due_date ?? "not set"}</p>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card md:col-span-2">
          <h2 className="border-b border-paper-line px-4 py-3 text-sm font-semibold">Issues</h2>
          {issues.loading ? <Spinner /> : issues.data?.items.length === 0 ? <Empty title="No issues in this project" /> :
            issues.data?.items.map((i) => (
              <Link key={i.id} to={`/issues/${i.id}`} className="flex items-center justify-between gap-2 border-b border-paper-line px-4 py-2.5 text-sm last:border-0 hover:bg-paper">
                <span className="truncate">#{i.id} {i.title}</span><span className="flex gap-2"><PriorityBadge value={i.priority} /><StatusBadge value={i.status} /></span>
              </Link>))}
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-semibold">Team ({p.members.length})</h2>
          <ul className="space-y-2 text-sm">
            {p.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between">
                <span>{m.full_name} <span className="text-xs text-ink-faint">{m.role.replace("_", " ")}</span></span>
                {canManage && m.id !== p.owner.id && <button className="text-xs text-red-700" onClick={() => act(() => api.delete(`/api/projects/${p.id}/members/${m.id}`), "Member removed")}>Remove</button>}
              </li>))}
          </ul>
          {canManage && (
            <div className="mt-4 flex gap-2">
              <select className="input" value={newMember} onChange={(e) => setNewMember(e.target.value)}>
                <option value="">Add member…</option>{candidates.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
              <button className="btn-ghost" disabled={!newMember} onClick={() => act(() => api.post(`/api/projects/${p.id}/members`, { user_id: Number(newMember) }), "Member added").then(() => setNewMember(""))}>Add</button>
            </div>)}
        </div>
      </div>
    </>
  );
}
