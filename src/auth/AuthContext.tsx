import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: "FREE" | "PRO" | "ADMIN";
  emailVerified: boolean;
  authProvider: string;
  company?: string;
  createdAt?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  isPro: boolean;
  isAdmin: boolean;
  csrfToken: string | null;
  login: (email: string, password?: string) => Promise<{ success: boolean; error?: string; debugCodeNotice?: string }>;
  register: (email: string, fullName: string, password?: string) => Promise<{ success: boolean; error?: string; debugCodeNotice?: string }>;
  verifyEmail: (email: string, code: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: (credential: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  secureFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);

  // Fetch CSRF token
  const fetchCsrfToken = useCallback(async (): Promise<string | null> => {
    try {
      const res = await fetch("/api/csrf", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setCsrfToken(data.csrfToken);
        return data.csrfToken;
      }
    } catch (err) {
      console.warn("Could not fetch CSRF token:", err);
    }
    return null;
  }, []);

  // Fetch current user from /api/auth/me
  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCsrfToken();
    refreshUser();
  }, [fetchCsrfToken, refreshUser]);

  // Secure Fetch helper that injects CSRF header and credentials
  const secureFetch = useCallback(
    async (url: string, init: RequestInit = {}): Promise<Response> => {
      let currentToken = csrfToken;
      const method = (init.method || "GET").toUpperCase();

      if (["POST", "PUT", "DELETE", "PATCH"].includes(method)) {
        if (!currentToken) {
          currentToken = await fetchCsrfToken();
        }
      }

      const headers = new Headers(init.headers || {});
      if (currentToken && ["POST", "PUT", "DELETE", "PATCH"].includes(method)) {
        headers.set("x-csrf-token", currentToken);
      }
      if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
      }

      const response = await fetch(url, {
        ...init,
        headers,
        credentials: "include",
      });

      return response;
    },
    [csrfToken, fetchCsrfToken]
  );

  const login = async (email: string, password?: string) => {
    try {
      const res = await secureFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || "Authentication failed" };
      }
      setUser(data.user);
      return { success: true, debugCodeNotice: data.debugCodeNotice };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error during login" };
    }
  };

  const register = async (email: string, fullName: string, password?: string) => {
    try {
      const res = await secureFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, fullName, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || "Registration failed" };
      }
      setUser(data.user);
      return { success: true, debugCodeNotice: data.debugCodeNotice };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error during registration" };
    }
  };

  const verifyEmail = async (email: string, code: string) => {
    try {
      const res = await secureFetch("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || "Verification failed" };
      }
      setUser(data.user);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error during verification" };
    }
  };

  const loginWithGoogle = async (credential: string) => {
    try {
      const res = await secureFetch("/api/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || "Google login failed" };
      }
      setUser(data.user);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error during Google login" };
    }
  };

  const logout = async () => {
    try {
      await secureFetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  };

  const isAuthenticated = Boolean(user);
  // Free & Open Source CAD: all professional geometry, CAM, and export tools are unlocked for everyone
  const isPro = true;
  const isAdmin = user?.role === "ADMIN";

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated,
        isPro,
        isAdmin,
        csrfToken,
        login,
        register,
        verifyEmail,
        loginWithGoogle,
        logout,
        refreshUser,
        secureFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
