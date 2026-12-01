import type { User, UserRole } from "../types";

// Keep authentication types consistent across the application.
export type { User, UserRole };


// Login request

export interface LoginRequest {
  username: string;
  password: string;
}


// Login response returned by the backend

export interface LoginResponse {
  token: string;
  username: string;
  role: UserRole;
}


// Current authenticated user

export type CurrentUserResponse = User;


// Backend health and authentication status

export interface AuthHealthResponse {
  ok: boolean;
  auth_enabled: boolean;
  time: string;
}


// Authentication context

export interface AuthContextValue {
  user: User | null;

  ready: boolean;
  authEnabled: boolean;

  login: (
    username: string,
    password: string
  ) => Promise<void>;

  logout: () => Promise<void>;
}