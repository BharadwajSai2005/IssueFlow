import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../services/api";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem("token"));

  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    api.get("/api/auth/me").then((r) => setUser(r.data)).catch(() => localStorage.removeItem("token")).finally(() => setLoading(false));
  }, []);

  const authenticate = async (path, payload) => {
    const { data } = await api.post(`/api/auth/${path}`, payload);
    localStorage.setItem("token", data.access_token);
    setUser(data.user);
  };
  const value = {
    user, loading, setUser,
    login: (email, password) => authenticate("login", { email, password }),
    register: (payload) => authenticate("register", payload),
    logout: () => { localStorage.removeItem("token"); setUser(null); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
