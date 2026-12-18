import { useState } from "react";
import { api, errorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ErrorBox, Field, PageHeader } from "../components/ui";

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.full_name);
  const [skills, setSkills] = useState(user.skills.join(", "));
  const [error, setError] = useState("");
  const save = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put(`/api/users/${user.id}`, { full_name: name, skills: skills.split(",").map((s) => s.trim()).filter(Boolean) });
      setUser(data); toast("Profile saved"); setError("");
    } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <>
      <PageHeader title="Profile and settings" />
      <form onSubmit={save} className="card max-w-xl space-y-4 p-5">
        <ErrorBox message={error} />
        <Field label="Email"><input className="input" value={user.email} disabled /></Field>
        <Field label="Full name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Skills (comma separated, used for assignee recommendations)"><input className="input" placeholder="python, react, authentication" value={skills} onChange={(e) => setSkills(e.target.value)} /></Field>
        <button className="btn-primary">Save changes</button>
      </form>
    </>
  );
}
