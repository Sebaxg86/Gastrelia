"use client";

import React, { useId } from "react";

interface GastreliaLogoProps {
  className?: string;
}

/**
 * Minimalist geometric Gastrelia brand emblem:
 * Architectural white "G" platter monogram paired with an indigo 4-point
 * culinary/festive star inside an obsidian squircle.
 */
export function GastreliaLogo({ className = "h-8 w-8" }: GastreliaLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `g-bg-${uid}`;
  const glowId = `g-glow-${uid}`;
  const starId = `g-star-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="Gastrelia"
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="8"
          y1="4"
          x2="56"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="55%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#090E1A" />
        </linearGradient>

        <radialGradient
          id={glowId}
          cx="47"
          cy="19"
          r="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#6366F1" stopOpacity="0.36" />
          <stop offset="60%" stopColor="#4F46E5" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#4F46E5" stopOpacity="0" />
        </radialGradient>

        <linearGradient
          id={starId}
          x1="41"
          y1="12"
          x2="53"
          y2="25"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#C7D2FE" />
          <stop offset="48%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
      </defs>

      {/* Obsidian Squircle Base */}
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />

      {/* Subtle Indigo Glow Behind the Culinary Star */}
      <rect width="64" height="64" rx="16" fill={`url(#${glowId})`} />

      {/* Whisper-Thin Specular Inner Border */}
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="15.25"
        stroke="white"
        strokeOpacity="0.11"
        strokeWidth="1.5"
      />

      {/* Precision Geometric Monogram "G" / Fine-Dining Platter Arc */}
      <path
        d="M 36.12 20.59 A 15 15 0 1 0 45.5 34.5 L 33 34.5"
        stroke="#FFFFFF"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 4-Point Culinary & Festive Star Accent */}
      <path
        d="M 47.2 12 Q 48 18 54 18.8 Q 48 19.6 47.2 25.6 Q 46.4 19.6 40.4 18.8 Q 46.4 18 47.2 12 Z"
        fill={`url(#${starId})`}
      />
    </svg>
  );
}
