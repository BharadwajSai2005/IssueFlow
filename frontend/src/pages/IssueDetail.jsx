import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useFetch } from "../hooks/useFetch";
import { PRIORITIES, STATUSES, TYPES, isManager, label } from "../constants";
import { ErrorBox, PriorityBadge, Spinner, when } from "../components/ui";
import { AiTag, Recommendations } from "../components/AiPanels";

export default function IssueDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const issue = useFetch(`/api/issues/${id}`);
  const comments = useFetch(`/api/comments/${id}`);
  const activity = useFetch(`/api/issues/${id}/activity`);
  const files = useFetch(`/api/issues/${id}/attachments`);
  const project = useFetch(issue.data ? `/api/projects/${issue.data.project_id}` : null);
  const [comment, setComment] = useState("");
  const [ai, setAi] = useState({ debug: null, recs: null, busy: false });
  const i = issue.data;
  if (issue.loading) return <Spinner />;
  if (issue.error) return <ErrorBox message={issue.error} />;
  const manager = isManager(user) && (user.role === "admin" || project.data?.owner.id === user.id);

  const run = async (fn, msg) => {
    try { await fn(); if (msg) toast(msg); issue.reload(); activity.reload(); } catch (e) { toast(errorMessage(e), "error"); }
  };
  const addComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    try { await api.post(`/api/comments/${id}`, { body: comment }); setComment(""); comments.reload(); } catch (err) { toast(errorMessage(err), "error"); }
  };
  const upload = async (e) => {
    const form = new FormData(); form.append("file", e.target.files[0]);
    try { await api.post(`/api/issues/${id}/attachments`, form); toast("File uploaded"); files.reload(); } catch (err) { toast(errorMessage(err), "error"); }
    e.target.value = "";
  };
  const download = async (a) => {
    const { data } = await api.get(`/api/issues/attachments/${a.id}/download`, { responseType: "blob" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(data); link.download = a.filename; link.click();
  };
  const askDebug = async () => {
    setAi((s) => ({ ...s, busy: true }));
    try { const { data } = await api.post("/api/ai/debug-assistance", { issue_id: Number(id) }); setAi((s) => ({ ...s, debug: data })); }
    catch (e) { toast(errorMessage(e), "error"); } finally { setAi((s) => ({ ...s, busy: false })); }
  };
  const recommend = async () => {
    const { data } = await api.post("/api/ai/developer-recommendations", { project_id: i.project_id, title: i.title, description: i.description, category: i.category });
    setAi((s) => ({ ...s, recs: data }));
  };
  const assign = (assignee_id) => run(() => api.patch(`/api/issues/${id}/assign`, { assignee_id }), "Assignee updated");

  const List = ({ title, items }) => items?.length ? <div><p className="font-medium">{title}</p><ul className="ml-5 list-disc text-ink-soft">{items.map((x, n) => <li key={n}>{x}</li>)}</ul></div> : null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="card p-5">
          <p className="text-sm text-ink-faint">#{i.id} · {project.data?.name}</p>
          <h1 className="mt-1 text-xl font-semibold">{i.title}</h1>
          <p className="mt-3 whitespace-pre-wrap text-sm">{i.description || "No description provided."}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">{i.labels.map((l) => <span key={l} className="rounded bg-paper px-2 py-0.5">{l}</span>)}</div>
        </div>

        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">AI debugging assistant</h2>
            <button className="btn-ghost" disabled={ai.busy} onClick={askDebug}>{ai.busy ? "Thinking…" : "Get suggestions"}</button></div>
          {ai.debug ? (
            <div className="space-y-3 text-sm">
              <AiTag source={ai.debug.source} /><p className="text-xs text-ink-soft">{ai.debug.disclaimer}</p>
              <List title="Possible causes (hypotheses)" items={ai.debug.possible_causes} />
              <List title="Debugging steps" items={ai.debug.debugging_steps} />
              <List title="Suggested test cases" items={ai.debug.suggested_tests} />
              <List title="Possible solutions" items={ai.debug.possible_solutions} />
              <List title="Missing information in this report" items={ai.debug.missing_information} />
            </div>) : <p className="text-sm text-ink-soft">Generate hypotheses, debugging steps and test ideas from this report.</p>}
        </div>

        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Comments</h2>
          <div className="space-y-3">
            {comments.data?.length === 0 && <p className="text-sm text-ink-soft">No comments yet.</p>}
            {comments.data?.map((c) => <div key={c.id} className="text-sm"><p className="text-xs text-ink-soft"><b className="text-ink">{c.author.full_name}</b> · {when(c.created_at)}</p><p className="whitespace-pre-wrap">{c.body}</p></div>)}
          </div>
          <form onSubmit={addComment} className="mt-4 flex gap-2"><input className="input" placeholder="Add a comment" value={comment} onChange={(e) => setComment(e.target.value)} /><button className="btn-primary">Post</button></form>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="card space-y-3 p-4 text-sm">
          <label className="block"><span className="label">Status</span>
            <select className="input" value={i.status} onChange={(e) => run(() => api.patch(`/api/issues/${id}/status`, { status: e.target.value }), "Status updated")}>{STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
          <label className="block"><span className="label">Priority</span>
            <select className="input" value={i.priority} onChange={(e) => run(() => api.put(`/api/issues/${id}`, { priority: e.target.value }), "Priority updated")}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
          <p><span className="text-ink-soft">Type:</span> {label(TYPES, i.type)}</p>
          <p><span className="text-ink-soft">Severity:</span> {i.severity ?? "—"} · <span className="text-ink-soft">Category:</span> {i.category ?? "—"}</p>
          <p><span className="text-ink-soft">Reporter:</span> {i.reporter.full_name}</p>
          <p><span className="text-ink-soft">Created:</span> {when(i.created_at)}</p>
          {manager ? (
            <label className="block"><span className="label">Assignee</span>
              <select className="input" value={i.assignee?.id ?? ""} onChange={(e) => assign(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Unassigned</option>{project.data?.members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select></label>
          ) : <p><span className="text-ink-soft">Assignee:</span> {i.assignee?.full_name ?? "Unassigned"}</p>}
          {manager && <><button className="btn-ghost w-full" onClick={recommend}>Recommend assignee</button><Recommendations data={ai.recs} onPick={assign} /></>}
          {manager && <button className="btn-danger w-full" onClick={() => window.confirm("Delete this issue?") && run(async () => { await api.delete(`/api/issues/${id}`); navigate("/issues"); }, "Issue deleted")}>Delete issue</button>}
        </div>

        <div className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">Attachments</h2>
          {files.data?.map((a) => <button key={a.id} className="block text-brand hover:underline" onClick={() => download(a)}>{a.filename} ({Math.ceil(a.size_bytes / 1024)} KB)</button>)}
          {files.data?.length === 0 && <p className="text-ink-soft">None yet.</p>}
          <input type="file" className="mt-3 text-xs" onChange={upload} aria-label="Upload attachment" />
        </div>

        <div className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">Activity</h2>
          <ul className="space-y-2">
            {activity.data?.map((a) => (
              <li key={a.id} className="text-ink-soft"><b className="text-ink">{a.user.full_name}</b> {a.action.replace("_", " ")}
                {a.field && <> ({a.field}: {a.old_value ?? "—"} → {a.new_value ?? "—"})</>}<br /><span className="text-xs">{when(a.created_at)}</span></li>))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
