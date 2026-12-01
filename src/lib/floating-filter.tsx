"use client";

import React, { createContext, useCallback, useContext, useState } from "react";

export interface FloatingFilterOption {
  value: string;
  label: string;
  dotClass?: string;
}

export interface FloatingFilterConfig {
  title: string;
  value: string;
  options: FloatingFilterOption[];
  onChange: (value: string) => void;
}

export interface QuickModalRequest {
  kind:
    | "order"
    | "recipe"
    | "package"
    | "shopping"
    | "ingredient"
    | "comparison"
    | "price"
    | "stock"
    | "expense"
    | "payment"
    | "client"
    | "supplier"
    | "note"
    | "season";
  ingredientId?: string;
}

interface FloatingFilterContextValue {
  filterConfig: FloatingFilterConfig | null;
  setFilterConfig: (config: FloatingFilterConfig | null) => void;
  hideDock: boolean;
  setHideDock: (hidden: boolean) => void;
  fabContext: string | null;
  setFabContext: (ctx: string | null) => void;
  quickModalRequest: QuickModalRequest | null;
  requestQuickModal: (req: QuickModalRequest) => void;
  clearQuickModalRequest: () => void;
}

const FloatingFilterContext = createContext<FloatingFilterContextValue>({
  filterConfig: null,
  setFilterConfig: () => {},
  hideDock: false,
  setHideDock: () => {},
  fabContext: null,
  setFabContext: () => {},
  quickModalRequest: null,
  requestQuickModal: () => {},
  clearQuickModalRequest: () => {},
});

export function FloatingFilterProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [filterConfig, setFilterConfigState] =
    useState<FloatingFilterConfig | null>(null);
  const [hideDock, setHideDockState] = useState(false);
  const [fabContext, setFabContextState] = useState<string | null>(null);
  const [quickModalRequest, setQuickModalRequest] =
    useState<QuickModalRequest | null>(null);

  const setFilterConfig = useCallback((config: FloatingFilterConfig | null) => {
    setFilterConfigState(config);
  }, []);

  const setHideDock = useCallback((hidden: boolean) => {
    setHideDockState(hidden);
  }, []);

  const setFabContext = useCallback((ctx: string | null) => {
    setFabContextState(ctx);
  }, []);

  const requestQuickModal = useCallback((req: QuickModalRequest) => {
    setQuickModalRequest(req);
  }, []);

  const clearQuickModalRequest = useCallback(() => {
    setQuickModalRequest(null);
  }, []);

  return (
    <FloatingFilterContext.Provider
      value={{
        filterConfig,
        setFilterConfig,
        hideDock,
        setHideDock,
        fabContext,
        setFabContext,
        quickModalRequest,
        requestQuickModal,
        clearQuickModalRequest,
      }}
    >
      {children}
    </FloatingFilterContext.Provider>
  );
}

export function useFloatingFilter() {
  return useContext(FloatingFilterContext);
}
