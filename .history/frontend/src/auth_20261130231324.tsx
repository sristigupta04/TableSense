import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { api, setToken } from "./api";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  authEnabled: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

interface AuthProviderProps {
  children: ReactNode;
}

interface HealthResponse {
  auth_enabled: boolean;
}

interface LoginResponse extends User {
  token: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}

function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const health = await api<HealthResponse>("/api/health");

        if (!active) return;

        setAuthEnabled(health.auth_enabled);

        const currentUser = await api<User>("/api/me");

        if (active) {
          setUser(currentUser);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setReady(true);
        }
      }
    }

    function handleUnauthorized() {
      setUser(null);
    }

    window.addEventListener("ts-logout", handleUnauthorized);

    void restoreSession();

    return () => {
      active = false;

      window.removeEventListener(
        "ts-logout",
        handleUnauthorized
      );
    };
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const cleanUsername = username.trim();

      if (!cleanUsername || !password) {
        throw new Error("Username and password are required.");
      }

      const response = await api<LoginResponse>("/api/login", {
        method: "POST",
        body: {
          username: cleanUsername,
          password,
        },
      });

      if (
        !response.token ||
        !response.username ||
        !["manager", "waiter"].includes(response.role)
      ) {
        throw new Error("Invalid authentication response.");
      }

      setToken(response.token);

      setUser({
        username: response.username,
        role: response.role,
      });

      setAuthEnabled(true);
    },
    []
  );

  const logout = useCallback(() => {
    setToken("");
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        authEnabled,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export { AuthProvider, useAuth };
export type { AuthContextValue, AuthProviderProps };