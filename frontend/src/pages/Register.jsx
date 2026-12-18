import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../services/api";
import { ErrorBox, Field } from "../components/ui";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "developer" });
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return setError("Password must be at least 8 characters");
    try { await register(form); navigate("/"); } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6" noValidate>
        <h1 className="text-xl font-semibold">Create your account</h1>
        <ErrorBox message={error} />
        <Field label="Full name"><input className="input" value={form.full_name} onChange={set("full_name")} /></Field>
        <Field label="Email"><input className="input" type="email" value={form.email} onChange={set("email")} /></Field>
        <Field label="Password (8+ characters)"><input className="input" type="password" value={form.password} onChange={set("password")} /></Field>
        <Field label="Role">
          <select className="input" value={form.role} onChange={set("role")}><option value="developer">Developer</option><option value="tester">Tester</option></select>
        </Field>
        <button className="btn-primary w-full">Create account</button>
        <p className="text-sm text-ink-soft">Already registered? <Link className="text-brand" to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
