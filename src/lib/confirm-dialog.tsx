"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warning";
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmDialogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((opts) => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setIsClosing(false);
      setOptions(opts);
    });
  }, []);

  const settle = useCallback((result: boolean) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setIsClosing(true);
  }, []);

  useEffect(() => {
    if (!isClosing) return;
    const t = setTimeout(() => {
      setOptions(null);
      setIsClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [isClosing]);

  useEffect(() => {
    if (!options || isClosing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        settle(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [options, isClosing, settle]);

  const isWarning = options?.tone === "warning";

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}

      {options && (
        <div
          onClick={() => settle(false)}
          role="dialog"
          aria-modal="true"
          className={`fixed inset-0 lg:pl-64 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/45 ${
            isClosing
              ? "modal-backdrop-out pointer-events-none"
              : "modal-backdrop-in pointer-events-auto"
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden ${
              isClosing ? "modal-card-out" : "modal-card-in"
            }`}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-0 bg-white">
              <div className="h-1 w-10 rounded-full bg-slate-300/80" />
            </div>
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                    isWarning
                      ? "bg-amber-50 text-amber-600 border-amber-200/80"
                      : "bg-rose-50 text-rose-600 border-rose-200/80"
                  }`}
                >
                  {isWarning ? (
                    <AlertTriangle className="h-5 w-5" />
                  ) : (
                    <Trash2 className="h-5 w-5" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => settle(false)}
                  aria-label="Cerrar"
                  className="cursor-pointer h-8 w-8 rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center transition-all"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  {options.title}
                </h2>
                {options.description && (
                  <p className="text-sm text-slate-500 leading-relaxed">
                    {options.description}
                  </p>
                )}
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/80 flex items-center gap-2.5 pb-safe">
              <button
                type="button"
                onClick={() => settle(false)}
                className="cursor-pointer flex-1 h-11 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.97] transition-all"
              >
                {options.cancelLabel ?? "Cancelar"}
              </button>
              <button
                type="button"
                onClick={() => settle(true)}
                className={`cursor-pointer flex-1 h-11 rounded-xl text-white text-sm font-semibold shadow-sm hover:shadow-md active:scale-[0.97] transition-all ${
                  isWarning
                    ? "bg-amber-500 hover:bg-amber-600"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {options.confirmLabel ?? "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm debe usarse dentro de ConfirmDialogProvider");
  }
  return ctx;
}
