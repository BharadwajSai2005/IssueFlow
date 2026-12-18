import { useState } from "react";
import { api, errorMessage } from "../services/api";
import { useFetch } from "../hooks/useFetch";
import { ErrorBox, Field, PageHeader } from "../components/ui";
import { ClassificationResult, DuplicateList } from "../components/AiPanels";

export default function AIAssistant() {
  const projects = useFetch("/api/projects/");
  const status = useFetch("/api/ai/status");
  const [form, setForm] = useState({ project_id: "", title: "", description: "" });
  const [result, setResult] = useState({});
  const [error, setError] = useState("");
  const run = async (e) => {
    e.preventDefault(); setError("");
    try {
      const calls = [api.post("/api/ai/classify", { title: form.title, description: form.description })];
      if (form.project_id) calls.push(api.post("/api/ai/duplicate-detection", { project_id: Number(form.project_id), title: form.title || "Untitled", description: form.description }));
      const [c, d] = await Promise.all(calls);
      setResult({ classification: c.data, duplicates: d?.data });
    } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <>
      <PageHeader title="AI bug assistant" />
      {status.data && <p className="mb-4 text-sm text-ink-soft">{status.data.note} Open an issue to use the debugging assistant and assignee recommendations.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <form onSubmit={run} className="card space-y-4 p-5">
          <ErrorBox message={error} />
          <Field label="Project (for duplicate check)"><select className="input" value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })}><option value="">Skip duplicate check</option>{projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Bug description"><textarea className="input" rows={6} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <button className="btn-primary" disabled={form.description.length < 10}>Analyse</button>
        </form>
        <div className="space-y-3">
          {result.classification && <ClassificationResult result={result.classification} />}
          <DuplicateList result={result.duplicates} />
        </div>
      </div>
    </>
  );
}
