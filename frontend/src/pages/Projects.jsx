import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../hooks/useFetch";
import { isManager } from "../constants";
import { Empty, ErrorBox, PageHeader, Spinner } from "../components/ui";

export default function Projects() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const { data, loading, error } = useFetch("/api/projects/", { q: q || undefined, status: status || undefined });
  return (
    <>
      <PageHeader title="Projects">{isManager(user) && <Link to="/projects/new" className="btn-primary">New project</Link>}</PageHeader>
      <div className="mb-4 flex gap-2">
        <input className="input max-w-xs" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input max-w-[10rem]" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option><option value="active">Active</option><option value="completed">Completed</option><option value="archived">Archived</option>
        </select>
      </div>
      <ErrorBox message={error} />
      {loading ? <Spinner /> : data?.length === 0 ? (
        <div className="card"><Empty title="No projects found" hint={isManager(user) ? "Create a project to start tracking issues." : "Ask a project manager to add you to a project."} /></div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data?.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="card p-4 hover:border-brand">
              <div className="flex items-center justify-between"><h2 className="font-semibold">{p.name}</h2><span className="text-xs text-ink-soft">{p.status}</span></div>
              <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{p.description || "No description"}</p>
              <p className="mt-3 text-xs text-ink-faint">{p.issue_count} issues · {p.members.length} members · owner {p.owner.full_name}</p>
            </Link>))}
        </div>)}
    </>
  );
}
