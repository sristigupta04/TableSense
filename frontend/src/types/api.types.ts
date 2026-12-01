import type { User } from "../types";

type UserRole = User["role"];

interface LoginRequest {
  username: string;
  password: string;
}

interface LoginResponse extends User {
  token: string;
}

interface AuthState {
  user: User | null;
  ready: boolean;
  authEnabled: boolean;
}

interface AuthActions {
  login: (
    username: string,
    password: string
  ) => Promise<void>;

  logout: () => void;
}

interface AuthContextValue extends AuthState, AuthActions {}

interface AuthHealthResponse {
  auth_enabled: boolean;
}

type CurrentUserResponse = User;

export type {
  User,
  UserRole,
  LoginRequest,
  LoginResponse,
  AuthState,
  AuthActions,
  AuthContextValue,
  AuthHealthResponse,
  CurrentUserResponse,
};