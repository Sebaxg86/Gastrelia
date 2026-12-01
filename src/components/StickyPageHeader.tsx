"use client";

import React, { useEffect, useState } from "react";

interface StickyPageHeaderProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Keeps page titles (and segmented tab switchers when present) pinned at the
 * top of the workspace while scrolling. Stays 100% transparent at rest and
 * smoothly fades in a frosted glass blur backdrop only when scrolled.
 */
export function StickyPageHeader({
  children,
  className = "",
}: StickyPageHeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => {
      const next = window.scrollY > 8;
      setScrolled((prev) => (prev === next ? prev : next));
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <div
      style={{ top: "var(--mobile-bar-h)" }}
      className={`sticky z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 -mt-4 pt-3.5 pb-3 lg:-mt-6 lg:pt-6 lg:pb-3.5 ${className}`}
    >
      {/* Opacity-faded frosted glass backdrop (only visible once scrolled) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[#F8FAFC]/84 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(15,23,42,0.18)] 2xl:rounded-b-2xl 2xl:border-x transition-opacity duration-200 ease-out ${
          scrolled ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Foreground Header & Tab Content */}
      <div className="relative z-10 space-y-2.5 lg:space-y-3.5">{children}</div>
    </div>
  );
}
