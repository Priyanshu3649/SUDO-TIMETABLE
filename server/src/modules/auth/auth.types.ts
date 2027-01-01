import type { UserRole } from "@school-scheduler/shared";

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: Exclude<UserRole, "Visitor">;
  isActive: boolean;
  teacher: {
    id: string;
    fullName: string;
    employeeCode: string;
    department: string;
    color: string | null;
  } | null;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  refreshExpiresIn: number;
  user: AuthenticatedUser;
};
