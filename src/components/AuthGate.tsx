"use client";

import React from "react";
import { usePathname } from "next/navigation";
import {
  ShieldCheck,
  Cloud,
  Sparkles,
  Loader2,
  AlertTriangle,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useGastrelia } from "@/lib/store";

function GoogleLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    isLoading,
    isSigningIn,
    authError,
    isAuthEnabled,
    clearAuthError,
    signInWithGoogle,
  } = useAuth();
  const { isHydrated } = useGastrelia();

  // Never gate the OAuth callback route
  if (pathname.startsWith("/auth/callback")) {
    return <>{children}</>;
  }

  // Local offline fallback when Supabase isn't configured
  if (!isAuthEnabled) {
    return <>{children}</>;
  }

  // Calm branded splash while checking session or hydrating private workspace
  if (isLoading || (user && !isHydrated)) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 p-6">
        <div className="flex flex-col items-center gap-3.5 text-center">
          <div className="h-14 w-14 rounded-2xl bg-slate-900 text-white font-bold text-2xl flex items-center justify-center shadow-lg shadow-slate-900/15">
            G
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Loader2 className="h-3.5 w-3.5 text-indigo-600 animate-spin" />
            <span>
              {user ? "Cargando tu espacio privado…" : "Verificando sesión…"}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Unauthenticated -> Show flagship Google Sign-In screen
  if (!user) {
    return (
      <div className="min-h-dvh relative overflow-hidden bg-slate-50 flex items-center justify-center p-5 sm:p-8">
        {/* Subtle Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[620px] rounded-full blur-3xl opacity-60"
          style={{
            background:
              "radial-gradient(circle, rgba(79,70,229,0.18) 0%, rgba(15,23,42,0.04) 55%, rgba(248,250,252,0) 75%)",
          }}
        />

        <div className="relative z-10 w-full max-w-md rounded-3xl bg-white border border-slate-200/90 shadow-2xl shadow-slate-900/8 overflow-hidden page-enter">
          <div className="h-1.5 w-full bg-indigo-600" />

          <div className="p-7 sm:p-9 space-y-6">
            {/* Brand Identity */}
            <div className="text-center space-y-3">
              <div className="h-14 w-14 rounded-2xl bg-slate-900 text-white font-bold text-2xl tracking-tight flex items-center justify-center mx-auto shadow-lg shadow-slate-900/15">
                G
              </div>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Gastrelia
                </h1>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Pedidos, cocina, recetario, precios y finanzas de tus
                  temporadas en un solo lugar.
                </p>
              </div>
            </div>

            {/* Inline Error Alert */}
            {authError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200/90 p-3.5 flex items-start gap-2.5 text-left animate-tab-enter">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="text-xs font-medium text-rose-900 leading-relaxed flex-1">
                  {authError}
                </p>
                <button
                  type="button"
                  onClick={clearAuthError}
                  aria-label="Cerrar aviso"
                  className="cursor-pointer h-6 w-6 rounded-lg text-rose-400 hover:text-rose-700 hover:bg-rose-100 flex items-center justify-center shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Primary Google CTA */}
            <div className="space-y-3">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void signInWithGoogle()}
                className="cursor-pointer w-full h-12 px-5 rounded-2xl bg-white border border-slate-300/90 text-slate-900 text-sm sm:text-[15px] font-semibold shadow-sm hover:bg-slate-50 hover:border-slate-400 hover:shadow-md active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none flex items-center justify-center gap-3 transition-all duration-150"
              >
                {isSigningIn ? (
                  <>
                    <Loader2 className="h-5 w-5 text-indigo-600 animate-spin" />
                    <span>Abriendo Google…</span>
                  </>
                ) : (
                  <>
                    <GoogleLogo className="h-5 w-5 shrink-0" />
                    <span>Continuar con Google</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-slate-400">
                Crea tu cuenta o inicia sesión automáticamente con tu cuenta de
                Google.
              </p>
            </div>

            {/* Security & Sync Highlights */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    Información privada y protegida
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Tus recetas, clientes y finanzas están aislados solo para tu
                    cuenta.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-xl bg-indigo-50 border border-indigo-200/70 text-indigo-600 flex items-center justify-center shrink-0">
                  <Cloud className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    Sincronizado en iPad y iPhone
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Todos tus cambios se guardan al instante en la nube.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-xl bg-slate-100 border border-slate-200/80 text-slate-600 flex items-center justify-center shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    Sin contraseñas que recordar
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Acceso seguro con autenticación OAuth 2.0 (PKCE) de Google.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
