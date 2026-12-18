import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../services/api";
import { useToast } from "../context/ToastContext";
import { ErrorBox, Field, PageHeader } from "../components/ui";

export default function ProjectForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ name: "", description: "", start_date: "", due_date: "", status: "active" });
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    if (id) api.get(`/api/projects/${id}`).then((r) => setForm({ ...r.data, start_date: r.data.start_date ?? "", due_date: r.data.due_date ?? "" }));
  }, [id]);

  const submit = async (e) => {
    e.preventDefault();
    const body = { name: form.name, description: form.description, start_date: form.start_date || null, due_date: form.due_date || null };
    try {
      const { data } = id ? await api.put(`/api/projects/${id}`, { ...body, status: form.status }) : await api.post("/api/projects/", body);
      toast(id ? "Project saved" : "Project created");
      navigate(`/projects/${data.id}`);
    } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <>
      <PageHeader title={id ? "Edit project" : "New project"} />
      <form onSubmit={submit} className="card max-w-xl space-y-4 p-5">
        <ErrorBox message={error} />
        <Field label="Name"><input required className="input" value={form.name} onChange={set("name")} /></Field>
        <Field label="Description"><textarea className="input" rows={3} value={form.description} onChange={set("description")} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date"><input type="date" className="input" value={form.start_date} onChange={set("start_date")} /></Field>
          <Field label="Due date"><input type="date" className="input" value={form.due_date} onChange={set("due_date")} /></Field>
        </div>
        {id && <Field label="Status"><select className="input" value={form.status} onChange={set("status")}><option value="active">Active</option><option value="completed">Completed</option><option value="archived">Archived</option></select></Field>}
        <button className="btn-primary">Save project</button>
      </form>
    </>
  );
}
