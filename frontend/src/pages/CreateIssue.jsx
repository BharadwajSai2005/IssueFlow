import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useFetch } from "../hooks/useFetch";
import { PRIORITIES, TYPES, isManager } from "../constants";
import { ErrorBox, Field, PageHeader } from "../components/ui";
import { ClassificationResult, DuplicateList, Recommendations } from "../components/AiPanels";

export default function CreateIssue() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const projects = useFetch("/api/projects/", { status: "active" });
  const [form, setForm] = useState({ project_id: sp.get("project") ?? "", title: "", description: "", type: "bug", priority: "medium", severity: "", category: "", labels: "", due_date: "", assignee_id: "" });
  const [error, setError] = useState("");
  const [ai, setAi] = useState({ classification: null, duplicates: null, recs: null, busy: false });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const project = projects.data?.find((p) => String(p.id) === String(form.project_id));

  useEffect(() => { if (!form.project_id && projects.data?.length) setForm((f) => ({ ...f, project_id: String(projects.data[0].id) })); }, [projects.data]);

  const analyze = async () => {
    if (form.description.trim().length < 10 || !form.project_id) return setError("Choose a project and describe the bug (10+ characters) before analysing");
    setError(""); setAi((a) => ({ ...a, busy: true }));
    try {
      const body = { project_id: Number(form.project_id), title: form.title || "Untitled", description: form.description };
      const [c, d] = await Promise.all([api.post("/api/ai/classify", { title: form.title, description: form.description }), api.post("/api/ai/duplicate-detection", body)]);
      setAi((a) => ({ ...a, classification: c.data, duplicates: d.data }));
    } catch (e) { setError(errorMessage(e)); } finally { setAi((a) => ({ ...a, busy: false })); }
  };
  const recommend = async () => {
    try {
      const { data } = await api.post("/api/ai/developer-recommendations", { project_id: Number(form.project_id), title: form.title, description: form.description, category: form.category || ai.classification?.category });
      setAi((a) => ({ ...a, recs: data }));
    } catch (e) { setError(errorMessage(e)); }
  };
  const apply = () => { const c = ai.classification; setForm((f) => ({ ...f, category: c.category, severity: c.severity, priority: c.priority })); };

  const submit = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 3) return setError("Title must be at least 3 characters");
    const body = { ...form, project_id: Number(form.project_id), severity: form.severity || null, category: form.category || null,
      due_date: form.due_date || null, assignee_id: form.assignee_id ? Number(form.assignee_id) : null,
      labels: form.labels.split(",").map((l) => l.trim()).filter(Boolean) };
    try { const { data } = await api.post("/api/issues/", body); toast(`Issue #${data.id} created`); navigate(`/issues/${data.id}`); }
    catch (err) { setError(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title="Create issue" />
      <div className="grid gap-4 lg:grid-cols-3">
        <form onSubmit={submit} className="card space-y-4 p-5 lg:col-span-2" noValidate>
          <ErrorBox message={error} />
          <Field label="Project"><select className="input" value={form.project_id} onChange={set("project_id")}>{projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Title"><input className="input" value={form.title} onChange={set("title")} /></Field>
          <Field label="Description"><textarea className="input" rows={6} value={form.description} onChange={set("description")} placeholder="What happened? Steps to reproduce, expected vs actual behaviour, environment, error messages." /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Type"><select className="input" value={form.type} onChange={set("type")}>{TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></Field>
            <Field label="Priority"><select className="input" value={form.priority} onChange={set("priority")}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></Field>
            <Field label="Severity"><select className="input" value={form.severity} onChange={set("severity")}><option value="">Not set</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></Field>
            <Field label="Category"><input className="input" value={form.category} onChange={set("category")} /></Field>
            <Field label="Labels (comma separated)"><input className="input" value={form.labels} onChange={set("labels")} /></Field>
            <Field label="Due date"><input type="date" className="input" value={form.due_date} onChange={set("due_date")} /></Field>
          </div>
          {isManager(user) && project && (
            <Field label="Assign to"><select className="input" value={form.assignee_id} onChange={set("assignee_id")}><option value="">Unassigned</option>{project.members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select></Field>)}
          <button className="btn-primary">Create issue</button>
        </form>
        <aside className="space-y-3">
          <div className="card space-y-3 p-4">
            <p className="text-sm font-semibold">AI help</p>
            <button type="button" className="btn-ghost w-full" disabled={ai.busy} onClick={analyze}>{ai.busy ? "Analysing…" : "Classify and check duplicates"}</button>
            {ai.classification && <ClassificationResult result={ai.classification} onApply={apply} />}
            <DuplicateList result={ai.duplicates} />
            {isManager(user) && <><button type="button" className="btn-ghost w-full" onClick={recommend}>Suggest assignee</button>
              <Recommendations data={ai.recs} onPick={(id) => setForm({ ...form, assignee_id: String(id) })} /></>}
          </div>
        </aside>
      </div>
    </>
  );
}
