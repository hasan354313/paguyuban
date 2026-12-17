"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import { type User, type UserRole } from "@/lib/types";
import { mockUsers } from "@/lib/mock-data";
import { ROLE_PERMISSIONS } from "@/lib/constants";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<boolean>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  updateUserState: (updatedUser: User) => void;
  hasPermission: (module: string, action: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const LOCAL_USER_KEY = "paguyuban_active_user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(data.user));
        } else if (data && data.user === null) {
          // Server menolak / tidak memiliki sesi cookie yang valid -> bersihkan sesi lokal agar tidak half-logged-in
          localStorage.removeItem(LOCAL_USER_KEY);
          setUser(null);
        } else {
          const saved = localStorage.getItem(LOCAL_USER_KEY);
          if (saved) {
            try {
              setUser(JSON.parse(saved) as User);
            } catch {
              localStorage.removeItem(LOCAL_USER_KEY);
            }
          }
        }
      })
      .catch(() => {
        if (!active) return;
        const saved = localStorage.getItem(LOCAL_USER_KEY);
        if (saved) {
          try {
            setUser(JSON.parse(saved) as User);
          } catch {}
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const isAuthenticated = !!user;

  const login = useCallback(async (identifier: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(data.user));
          return true;
        }
      }
      if (!res.ok) {
        return false;
      }
    } catch {
      // Fallback ke mock login jika API/DB belum terhubung
    }

    const q = identifier.trim().toLowerCase();
    const found = mockUsers.find(
      (u) => u.username.toLowerCase() === q || u.email.toLowerCase() === q
    );
    if (found) {
      setUser(found);
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(found));
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    localStorage.removeItem(LOCAL_USER_KEY);
    setUser(null);
  }, []);

  const switchRole = useCallback((role: UserRole) => {
    const found = mockUsers.find((u) => u.role === role);
    if (found) {
      setUser(found);
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(found));
    }
  }, []);

  const updateUserState = useCallback((updatedUser: User) => {
    setUser(updatedUser);
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(updatedUser));
  }, []);

  const hasPermission = useCallback(
    (module: string, action: string): boolean => {
      if (!user) return false;
      const perms = ROLE_PERMISSIONS[user.role];
      if (!perms) return false;
      const modulePerm = perms[module as keyof typeof perms];
      if (!modulePerm) return false;
      return !!(modulePerm as Record<string, boolean>)[action];
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isLoading, login, logout, switchRole, updateUserState, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
