export type BusinessRole =
  | "OWNER"
  | "ADMIN"
  | "MANAGER"
  | "ACCOUNTANT"
  | "SALES"
  | "INVENTORY";

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  created_at: string;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface BusinessSummary {
  id: string;
  name: string;
  gstin: string;
  role: BusinessRole;
  membership_id: string;
}

export interface Business {
  id: string;
  name: string;
  gstin: string;
  phone: string;
  address: string;
  owner_id: string;
  is_active: boolean;
  created_at: string;
  role: BusinessRole | null;
}

export interface BusinessMember {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: BusinessRole;
  status: "ACTIVE" | "INVITED" | "SUSPENDED";
  created_at: string;
}

export interface TenantContextResponse {
  business: Business;
  role: BusinessRole;
  can_manage_team: boolean;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  checks: {
    database: { status: string; detail?: string };
    redis: { status: string; detail?: string };
  };
}
