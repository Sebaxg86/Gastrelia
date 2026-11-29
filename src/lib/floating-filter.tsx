"use client";

import React, { createContext, useCallback, useContext, useState } from "react";

export interface FloatingFilterOption {
  value: string;
  label: string;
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
}

const FloatingFilterContext = createContext<FloatingFilterContextValue>({
  filterConfig: null,
  setFilterConfig: () => {},
});

export function FloatingFilterProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [filterConfig, setFilterConfigState] =
    useState<FloatingFilterConfig | null>(null);

  const setFilterConfig = useCallback((config: FloatingFilterConfig | null) => {
    setFilterConfigState(config);
  }, []);

  return (
    <FloatingFilterContext.Provider value={{ filterConfig, setFilterConfig }}>
      {children}
    </FloatingFilterContext.Provider>
  );
}

export function useFloatingFilter() {
  return useContext(FloatingFilterContext);
}
