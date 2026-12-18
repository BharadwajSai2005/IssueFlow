import { useFetch } from "../hooks/useFetch";
import { api, errorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ErrorBox, PageHeader, Spinner } from "../components/ui";

export default function Team() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch("/api/users/");
  const changeRole = async (id, role) => {
    try { await api.put(`/api/users/${id}`, { role }); toast("Role updated"); reload(); } catch (e) { toast(errorMessage(e), "error"); }
  };
  return (
    <>
      <PageHeader title="Team" />
      <ErrorBox message={error} />
      {loading ? <Spinner /> : (
        <div className="card overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="border-b border-paper-line text-ink-soft"><tr><th className="p-3">Name</th><th>Email</th><th>Role</th><th>Skills</th></tr></thead>
          <tbody>{data.map((u) => (
            <tr key={u.id} className="border-b border-paper-line last:border-0">
              <td className="p-3 font-medium">{u.full_name}</td><td>{u.email}</td>
              <td>{user.role === "admin" && u.id !== user.id ? (
                <select aria-label={`Role for ${u.full_name}`} className="input w-auto" value={u.role} onChange={(e) => changeRole(u.id, e.target.value)}>
                  {["admin", "project_manager", "developer", "tester"].map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}</select>) : u.role.replace("_", " ")}</td>
              <td className="text-ink-soft">{u.skills.join(", ") || "—"}</td>
            </tr>))}</tbody></table></div>)}
    </>
  );
}
