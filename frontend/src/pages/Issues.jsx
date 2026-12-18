import { Link, useSearchParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { PRIORITIES, STATUSES, TYPES, label } from "../constants";
import { Empty, ErrorBox, PageHeader, PriorityBadge, Spinner, StatusBadge } from "../components/ui";

export default function Issues() {
  const [sp, setSp] = useSearchParams();
  const get = (k, d = "") => sp.get(k) ?? d;
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== "page") n.delete("page"); setSp(n); };
  const params = { q: get("q") || undefined, status: get("status") || undefined, priority: get("priority") || undefined,
    type: get("type") || undefined, project_id: get("project") || undefined, mine: get("mine") === "1" || undefined,
    sort: get("sort", "created_desc"), page: Number(get("page", 1)), page_size: 15 };
  const { data, loading, error } = useFetch("/api/issues/", params);
  const projects = useFetch("/api/projects/");
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const Select = ({ k, placeholder, options }) => (
    <select aria-label={placeholder} className="input w-auto" value={get(k)} onChange={(e) => set(k, e.target.value)}>
      <option value="">{placeholder}</option>{options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
    </select>);
  return (
    <>
      <PageHeader title={get("mine") === "1" ? "My issues" : "All issues"}><Link to="/issues/new" className="btn-primary">New issue</Link></PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder="Search issues" value={get("q")} onChange={(e) => set("q", e.target.value)} />
        <Select k="status" placeholder="Any status" options={STATUSES} />
        <Select k="priority" placeholder="Any priority" options={PRIORITIES} />
        <Select k="type" placeholder="Any type" options={TYPES} />
        <Select k="project" placeholder="Any project" options={(projects.data ?? []).map((p) => ({ value: p.id, label: p.name }))} />
        <Select k="sort" placeholder="Newest first" options={[{ value: "created_desc", label: "Newest first" }, { value: "created_asc", label: "Oldest first" }, { value: "priority_desc", label: "Highest priority" }, { value: "priority_asc", label: "Lowest priority" }]} />
      </div>
      <ErrorBox message={error} />
      <div className="card overflow-x-auto">
        {loading ? <Spinner /> : data?.items.length === 0 ? <Empty title="No issues match" hint="Adjust the filters or create a new issue." /> : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-paper-line text-ink-soft"><tr><th className="p-3">ID</th><th>Title</th><th>Type</th><th>Priority</th><th>Status</th><th>Assignee</th></tr></thead>
            <tbody>{data.items.map((i) => (
              <tr key={i.id} className="border-b border-paper-line last:border-0 hover:bg-paper">
                <td className="p-3 text-ink-faint">#{i.id}</td>
                <td><Link className="font-medium hover:text-brand" to={`/issues/${i.id}`}>{i.title}</Link></td>
                <td>{label(TYPES, i.type)}</td><td><PriorityBadge value={i.priority} /></td><td><StatusBadge value={i.status} /></td>
                <td>{i.assignee?.full_name ?? <span className="text-ink-faint">Unassigned</span>}</td>
              </tr>))}</tbody>
          </table>)}
      </div>
      {data && <div className="mt-4 flex items-center justify-between text-sm text-ink-soft">
        <span>{data.total} issues</span>
        <span className="flex items-center gap-2">
          <button className="btn-ghost" disabled={data.page <= 1} onClick={() => set("page", String(data.page - 1))}>Previous</button>
          Page {data.page} of {pages}
          <button className="btn-ghost" disabled={data.page >= pages} onClick={() => set("page", String(data.page + 1))}>Next</button>
        </span></div>}
    </>
  );
}
