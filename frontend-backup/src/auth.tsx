import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api, setToken } from "./api";
import type { User } from "./types";

interface AuthCtx {
  user: User | null;
  ready: boolean;
  authEnabled: boolean;
  login: (u: string, p: string) => Promise<void>;
  logout: () => void;
}
const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(false);

  const load = useCallback(async () => {
    try {
      const h = await api<{ auth_enabled: boolean }>("/api/health");
      setAuthEnabled(h.auth_enabled);
      try { setUser(await api<User>("/api/me")); } catch { setUser(null); }
    } catch { /* backend offline */ }
    setReady(true);
  }, []);

  useEffect(() => {
    load();
    const out = () => setUser(null);
    window.addEventListener("ts-logout", out);
    return () => window.removeEventListener("ts-logout", out);
  }, [load]);

  const login = async (username: string, password: string) => {
    const r = await api<{ token: string; role: User["role"]; username: string }>("/api/login", { body: { username, password } });
    setToken(r.token);
    setUser({ username: r.username, role: r.role });
  };
  const logout = () => { setToken(""); setUser(null); };

  return <Ctx.Provider value={{ user, ready, authEnabled, login, logout }}>{children}</Ctx.Provider>;
}
