export type UserRole = "ROLE_ADMIN" | "ROLE_GUEST" | (string & {});

export interface AuthUser {
  email: string;
  fullName: string;
  role: UserRole;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  email: string;
  fullName: string;
  role: UserRole;
}
