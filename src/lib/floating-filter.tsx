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

interface FloatingFilterContextValue {
  filterConfig: FloatingFilterConfig | null;
  setFilterConfig: (config: FloatingFilterConfig | null) => void;
  hideDock: boolean;
  setHideDock: (hidden: boolean) => void;
  fabContext: string | null;
  setFabContext: (ctx: string | null) => void;
}

const FloatingFilterContext = createContext<FloatingFilterContextValue>({
  filterConfig: null,
  setFilterConfig: () => {},
  hideDock: false,
  setHideDock: () => {},
  fabContext: null,
  setFabContext: () => {},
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

  const setFilterConfig = useCallback((config: FloatingFilterConfig | null) => {
    setFilterConfigState(config);
  }, []);

  const setHideDock = useCallback((hidden: boolean) => {
    setHideDockState(hidden);
  }, []);

  const setFabContext = useCallback((ctx: string | null) => {
    setFabContextState(ctx);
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
      }}
    >
      {children}
    </FloatingFilterContext.Provider>
  );
}

export function useFloatingFilter() {
  return useContext(FloatingFilterContext);
}
