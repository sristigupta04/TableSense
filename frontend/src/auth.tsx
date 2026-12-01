import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import type { ReactNode } from "react";

import authService from "./services/auth.service";
import { api, ApiError, getToken, setToken, clearToken } from "./services/api";

import type {
  User,
  AuthContextValue,
} from "./types/auth.types";

interface AuthProviderProps {
  children: ReactNode;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function restoreSession() {
      try {
        const health = await authService.getAuthStatus(signal);

        if (signal.aborted) return;

        setAuthEnabled(health.auth_enabled);

        const currentUser = await authService.getCurrentUser(signal);

        if (!signal.aborted) {
          setUser(currentUser);
        }
      } catch (error) {
        if (signal.aborted) return;

        if (error instanceof ApiError && error.status === 401) {
          clearToken();
        }

        setUser(null);
      } finally {
        if (!signal.aborted) {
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
      controller.abort();

      window.removeEventListener(
        "ts-logout",
        handleUnauthorized
      );
    };
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const response = await authService.login({
        username,
        password,
      });

      if (
        !response.token ||
        !response.username ||
        !["manager", "waiter"].includes(response.role)
      ) {
        throw new Error("Invalid authentication response.");
      }

      const { token, ...authenticatedUser } = response;

      setToken(token);
      setUser(authenticatedUser);
      setAuthEnabled(true);
    },
    []
  );

  const logout = useCallback(async () => {
    const token = getToken();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    try {
      if (authEnabled && token) {
        await api("/api/logout", { method: "POST", signal: controller.signal });
      }
    } catch (err) {
      console.warn("Server logout could not be confirmed", err);
    } finally {
      window.clearTimeout(timeout);
      if (getToken() === token || !getToken()) {
        clearToken();
        setUser(null);
      }
    }
  }, [authEnabled]);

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

function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}

export { AuthProvider, useAuth };

export type { AuthContextValue, AuthProviderProps };