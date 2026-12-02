import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import type { ReactNode } from "react";

import authService from "./services/auth.service";

import {
  api,
  ApiError,
  getToken,
  setToken,
  clearToken,
} from "./services/api";

import type {
  User,
  AuthContextValue,
} from "./types/auth.types";

interface AuthProviderProps {
  children: ReactNode;
}

const AuthContext =
  createContext<AuthContextValue | null>(null);

function isValidUser(value: unknown): value is User {
  if (!value || typeof value !== "object") {
    return false;
  }

  const user = value as Record<string, unknown>;

  return (
    typeof user.username === "string" &&
    user.username.trim().length > 0 &&
    (user.role === "manager" || user.role === "waiter")
  );
}

function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(true);

  const mounted = useRef(false);
  const sessionVersion = useRef(0);
  const loginLock = useRef(false);
  const logoutLock = useRef(false);

  const restoreController =
    useRef<AbortController | null>(null);

  const invalidateSession = useCallback(() => {
    sessionVersion.current++;

    restoreController.current?.abort();

    clearToken();

    if (mounted.current) {
      setUser(null);
      setReady(true);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;

    const controller = new AbortController();
    restoreController.current = controller;

    const { signal } = controller;
    const version = ++sessionVersion.current;

    const timeout = window.setTimeout(() => {
      controller.abort();

      if (
        mounted.current &&
        sessionVersion.current === version
      ) {
        setUser(null);
        setReady(true);
      }
    }, 15_000);

    function isCurrentSession() {
      return (
        mounted.current &&
        !signal.aborted &&
        sessionVersion.current === version
      );
    }

    async function restoreSession() {
      try {
        const health =
          await authService.getAuthStatus(signal);

        if (!isCurrentSession()) return;

        if (
          !health ||
          typeof health.auth_enabled !== "boolean"
        ) {
          throw new Error(
            "Invalid authentication configuration."
          );
        }

        setAuthEnabled(health.auth_enabled);

        if (health.auth_enabled && !getToken()) {
          setUser(null);
          return;
        }

        const currentUser =
          await authService.getCurrentUser(signal);

        if (!isCurrentSession()) return;

        if (!isValidUser(currentUser)) {
          invalidateSession();
          return;
        }

        setUser({
          username: currentUser.username,
          role: currentUser.role,
        });
      } catch (error) {
        if (!isCurrentSession()) return;

        if (
          error instanceof ApiError &&
          error.status === 401
        ) {
          invalidateSession();
          return;
        }

        setUser(null);
      } finally {
        window.clearTimeout(timeout);

        if (restoreController.current === controller) {
          restoreController.current = null;
        }

        if (isCurrentSession()) {
          setReady(true);
        }
      }
    }

    function handleUnauthorized() {
      invalidateSession();
    }

    // Prevent another account's session from remaining active
    // when authentication changes in a different browser tab.

    function handleStorage(event: StorageEvent) {
      if (
        event.key !== "ts_token" &&
        event.key !== null
      ) {
        return;
      }

      if (event.storageArea !== window.localStorage) {
        return;
      }

      sessionVersion.current++;
      restoreController.current?.abort();

      setUser(null);
      setReady(false);

      window.location.reload();
    }

    window.addEventListener(
      "ts-logout",
      handleUnauthorized
    );

    window.addEventListener(
      "storage",
      handleStorage
    );

    void restoreSession();

    return () => {
      mounted.current = false;
      sessionVersion.current++;

      controller.abort();

      window.clearTimeout(timeout);

      if (restoreController.current === controller) {
        restoreController.current = null;
      }

      window.removeEventListener(
        "ts-logout",
        handleUnauthorized
      );

      window.removeEventListener(
        "storage",
        handleStorage
      );
    };
  }, [invalidateSession]);

  const login = useCallback(
    async (username: string, password: string) => {
      const cleanUsername = username.trim();

      if (!cleanUsername || !password) {
        throw new Error(
          "Username and password are required."
        );
      }

      if (loginLock.current || logoutLock.current) {
        throw new Error(
          "An authentication request is already in progress."
        );
      }

      loginLock.current = true;

      restoreController.current?.abort();

      const version = ++sessionVersion.current;

      try {
        const response = await authService.login({
          username: cleanUsername,
          password,
        });

        if (
          !mounted.current ||
          sessionVersion.current !== version
        ) {
          throw new Error(
            "The authentication request was cancelled."
          );
        }

        if (
          !isValidUser(response) ||
          typeof response.token !== "string" ||
          !response.token.trim() ||
          /[\s\x00-\x1F\x7F]/.test(response.token)
        ) {
          throw new Error(
            "Invalid authentication response."
          );
        }

        setToken(response.token);

        if (getToken() !== response.token) {
          clearToken();

          throw new Error(
            "Unable to store your session. Check your browser settings."
          );
        }

        setAuthEnabled(true);

        setUser({
          username: response.username,
          role: response.role,
        });
      } finally {
        loginLock.current = false;

        if (
          mounted.current &&
          sessionVersion.current === version
        ) {
          setReady(true);
        }
      }
    },
    []
  );

  const logout = useCallback(async () => {
    if (logoutLock.current) return;

    logoutLock.current = true;

    const token = getToken();

    const controller = new AbortController();

    const timeout = window.setTimeout(
      () => controller.abort(),
      5000
    );

    try {
      // Start server logout before removing the local token.

      const request =
        authEnabled && token
          ? api("/api/logout", {
              method: "POST",
              signal: controller.signal,
            })
          : Promise.resolve();

      invalidateSession();

      await request;
    } catch {
      // Local logout remains effective if the
      // server is temporarily unavailable.
    } finally {
      window.clearTimeout(timeout);
      logoutLock.current = false;
    }
  }, [authEnabled, invalidateSession]);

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
    throw new Error(
      "useAuth must be used inside AuthProvider."
    );
  }

  return context;
}

export { AuthProvider, useAuth };

export type {
  AuthContextValue,
  AuthProviderProps,
};