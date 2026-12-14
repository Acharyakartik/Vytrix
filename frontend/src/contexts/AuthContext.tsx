import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  apiRequest,
  getStoredBusinessId,
  getStoredTokens,
  setStoredBusinessId,
  setStoredTokens,
} from "../api/client";
import type {
  AuthTokens,
  Business,
  BusinessSummary,
  User,
} from "../types/api";

interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

interface MeResponse {
  user: User;
  businesses: BusinessSummary[];
}

interface RegisterPayload {
  email: string;
  full_name: string;
  phone?: string;
  password: string;
}

interface CreateBusinessPayload {
  name: string;
  gstin?: string;
  phone?: string;
  address?: string;
}

interface AuthContextValue {
  user: User | null;
  businesses: BusinessSummary[];
  activeBusiness: BusinessSummary | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  selectBusiness: (businessId: string) => void;
  createBusiness: (payload: CreateBusinessPayload) => Promise<Business>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(() =>
    getStoredBusinessId()
  );
  const [loading, setLoading] = useState(true);

  const syncActiveBusiness = useCallback((list: BusinessSummary[], preferredId?: string | null) => {
    const candidate = preferredId ?? getStoredBusinessId();
    const match = list.find((b) => b.id === candidate) ?? list[0] ?? null;
    const nextId = match?.id ?? null;
    setActiveBusinessId(nextId);
    setStoredBusinessId(nextId);
  }, []);

  const refreshMe = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens) {
      setUser(null);
      setBusinesses([]);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<MeResponse>("/auth/me/");
      setUser(data.user);
      setBusinesses(data.businesses);
      syncActiveBusiness(data.businesses);
    } catch {
      setStoredTokens(null);
      setStoredBusinessId(null);
      setUser(null);
      setBusinesses([]);
      setActiveBusinessId(null);
    } finally {
      setLoading(false);
    }
  }, [syncActiveBusiness]);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<AuthResponse>("/auth/login/", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ email, password }),
      });
      setStoredTokens(data.tokens);
      setUser(data.user);
      const me = await apiRequest<MeResponse>("/auth/me/");
      setBusinesses(me.businesses);
      syncActiveBusiness(me.businesses);
    },
    [syncActiveBusiness]
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const data = await apiRequest<AuthResponse>("/auth/register/", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify(payload),
      });
      setStoredTokens(data.tokens);
      setUser(data.user);
      setBusinesses([]);
      setActiveBusinessId(null);
      setStoredBusinessId(null);
    },
    []
  );

  const logout = useCallback(() => {
    setStoredTokens(null);
    setStoredBusinessId(null);
    setUser(null);
    setBusinesses([]);
    setActiveBusinessId(null);
  }, []);

  const selectBusiness = useCallback((businessId: string) => {
    setActiveBusinessId(businessId);
    setStoredBusinessId(businessId);
  }, []);

  const createBusiness = useCallback(
    async (payload: CreateBusinessPayload): Promise<Business> => {
      const created = await apiRequest<Business>("/businesses/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const me = await apiRequest<MeResponse>("/auth/me/");
      setBusinesses(me.businesses);
      syncActiveBusiness(me.businesses, created.id);
      return created;
    },
    [syncActiveBusiness]
  );

  const activeBusiness = useMemo(
    () => businesses.find((b) => b.id === activeBusinessId) ?? null,
    [businesses, activeBusinessId]
  );

  const value: AuthContextValue = {
    user,
    businesses,
    activeBusiness,
    loading,
    login,
    register,
    logout,
    refreshMe,
    selectBusiness,
    createBusiness,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
