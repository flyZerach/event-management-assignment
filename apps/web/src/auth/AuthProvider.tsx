import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { setUnauthorizedHandler, type ApiSession, type SessionUser } from "../lib/api";

const TOKEN_KEY = "event-booking-token";
const USER_KEY = "event-booking-user";

interface AuthContextValue {
  token: string | null;
  user: SessionUser | null;
  isAuthenticated: boolean;
  signIn(session: ApiSession): void;
  signOut(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readUser(): SessionUser | null {
  try {
    const user = sessionStorage.getItem(USER_KEY);
    if (!user) return null;
    const parsed: unknown = JSON.parse(user);
    if (typeof parsed !== "object" || parsed === null || !("id" in parsed) || !("name" in parsed)) return null;
    return parsed as SessionUser;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<SessionUser | null>(readUser);

  const clearSession = useCallback((notice: string) => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    navigate("/login", { replace: true, state: { notice } });
  }, [navigate]);

  useEffect(() => {
    setUnauthorizedHandler(() => clearSession("Your session expired. Please sign in again."));
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const signIn = useCallback((session: ApiSession) => {
    sessionStorage.setItem(TOKEN_KEY, session.token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(session.user));
    setToken(session.token);
    setUser(session.user);
  }, []);

  const signOut = useCallback(() => {
    clearSession("You’re signed out.");
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(() => ({
    token,
    user,
    isAuthenticated: Boolean(token),
    signIn,
    signOut,
  }), [token, user, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
