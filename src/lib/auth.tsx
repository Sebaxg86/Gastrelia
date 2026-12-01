"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export interface AuthProfileSummary {
  displayName: string;
  email: string;
  avatarUrl: string | null;
  initials: string;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: AuthProfileSummary | null;
  isLoading: boolean;
  isSigningIn: boolean;
  authError: string | null;
  isAuthEnabled: boolean;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractProfile(user: User | null): AuthProfileSummary | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const email = user.email ?? "";
  const rawName =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    email.split("@")[0] ||
    "Chef";
  const avatarUrl =
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    null;

  const parts = rawName.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : rawName.slice(0, 2).toUpperCase();

  return {
    displayName: rawName.trim(),
    email,
    avatarUrl,
    initials,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    sb.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          console.error("Error leyendo sesión:", error.message);
        }
        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
        setIsLoading(false);
      })
      .catch(() => {
        if (mounted) setIsLoading(false);
      });

    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);
      setIsLoading(false);
      if (nextSession) {
        setIsSigningIn(false);
        setAuthError(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    const sb = getSupabaseClient();
    if (!sb) return;

    setAuthError(null);
    setIsSigningIn(true);

    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("provider") && msg.includes("not enabled")) {
          setAuthError(
            "Google aún no está activado en tu proyecto de Supabase. Actívalo en Supabase Dashboard → Authentication → Providers → Google."
          );
        } else {
          setAuthError(
            "No pudimos iniciar sesión con Google. Intenta de nuevo en un momento."
          );
        }
        setIsSigningIn(false);
      }
    } catch {
      setAuthError(
        "Ocurrió un problema de conexión al abrir Google. Intenta de nuevo."
      );
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    const sb = getSupabaseClient();
    // Wipe cached workspace data for privacy before clearing session
    try {
      if (user?.id) {
        window.localStorage.removeItem(`gastrelia_state_v3_${user.id}`);
      }
      window.localStorage.removeItem("gastrelia_state_v2");
    } catch {
      // ignore storage errors
    }

    if (sb) {
      await sb.auth.signOut();
    }
    setSession(null);
    setUser(null);
  }, [user?.id]);

  const profile = useMemo(() => extractProfile(user), [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      isLoading,
      isSigningIn,
      authError,
      isAuthEnabled: isSupabaseConfigured,
      clearAuthError,
      signInWithGoogle,
      signOut,
    }),
    [
      user,
      session,
      profile,
      isLoading,
      isSigningIn,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return ctx;
}
