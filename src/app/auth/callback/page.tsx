"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const sb = getSupabaseClient();
    if (!sb) {
      router.replace("/");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error");
    const oauthDesc = params.get("error_description");
    const code = params.get("code");

    if (oauthError) {
      setErrorMsg(
        oauthDesc
          ? `No se completó el acceso con Google: ${oauthDesc}`
          : "Se canceló o rechazó el inicio de sesión con Google."
      );
      return;
    }

    let redirected = false;
    const goHome = () => {
      if (redirected) return;
      redirected = true;
      router.replace("/");
    };

    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((_event, session) => {
      if (session) goHome();
    });

    async function completeAuth() {
      if (!sb) return;
      // 1. Check if detectSessionInUrl already exchanged the PKCE code
      const { data: existing } = await sb.auth.getSession();
      if (existing.session) {
        goHome();
        return;
      }

      // 2. Otherwise exchange PKCE code explicitly
      if (code) {
        const { error } = await sb.auth.exchangeCodeForSession(code);
        if (error) {
          // One final check in case detectSessionInUrl raced cleanly
          const { data: retry } = await sb.auth.getSession();
          if (retry.session) {
            goHome();
            return;
          }
          setErrorMsg(
            "El enlace de acceso expiró o ya fue utilizado. Intenta iniciar sesión de nuevo."
          );
          return;
        }
        goHome();
        return;
      }

      // No code and no session -> return to login screen
      goHome();
    }

    void completeAuth();

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-sm rounded-3xl bg-white border border-slate-200/90 shadow-xl p-8 text-center space-y-4">
        <div className="h-12 w-12 rounded-2xl bg-slate-900 text-white font-bold text-xl flex items-center justify-center mx-auto shadow-sm">
          G
        </div>

        {errorMsg ? (
          <>
            <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-bold text-slate-900">
                No pudimos completar el acceso
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                {errorMsg}
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.replace("/")}
              className="cursor-pointer w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 active:scale-[0.98] transition-all"
            >
              Volver al inicio de sesión
            </button>
          </>
        ) : (
          <div className="space-y-2.5 pt-1">
            <Loader2 className="h-6 w-6 text-indigo-600 animate-spin mx-auto" />
            <h1 className="text-base font-bold text-slate-900">
              Conectando tu cuenta…
            </h1>
            <p className="text-xs text-slate-400">
              Verificando credenciales y cargando tu espacio privado.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
