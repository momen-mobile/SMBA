"use client";

import React from "react";
import { useApp } from "@/components/providers/AppProviders";

interface SmbaLoaderProps {
  messageAr?: string;
  messageEn?: string;
  compact?: boolean;
}

export function SmbaLoader({
  messageAr = "جاري تحميل البيانات...",
  messageEn = "Loading data...",
  compact = false,
}: SmbaLoaderProps) {
  const { locale } = useApp();

  return (
    <div
      className={
        compact
          ? "flex flex-col items-center justify-center py-10 gap-3"
          : "flex flex-col items-center justify-center min-h-[280px] py-14 gap-4 rounded-2xl border border-border bg-card/70 backdrop-blur-xs"
      }
      role="status"
      aria-live="polite"
    >
      <div className="relative flex items-center justify-center h-20 w-20">
        {/* Outer architectural spinning ring */}
        <div className="absolute inset-0 rounded-2xl border-2 border-primary/15" />
        <div className="absolute inset-0 rounded-2xl border-2 border-transparent border-t-primary border-e-accent animate-spin" />
        {/* Inner logo */}
        <div className="h-14 w-14 rounded-xl bg-white p-1.5 shadow-sm border border-border flex items-center justify-center">
          <img
            src="/brand/logo.png"
            alt="SMBA"
            className="h-full w-full object-contain animate-pulse"
          />
        </div>
      </div>

      <div className="text-center space-y-1">
        <div className="text-sm font-bold text-foreground">
          {locale === "ar" ? messageAr : messageEn}
        </div>
        <div className="text-[11px] text-muted-foreground font-mono">
          SMBA Contracting System
        </div>
      </div>

      {/* Subtle architectural progress bar */}
      <div className="w-44 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-primary via-accent to-primary animate-[pulse_1.2s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}

export function SmbaTableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3 animate-pulse">
      <div className="h-9 rounded-lg bg-muted/80 w-full" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 rounded-lg bg-muted/50 w-full" />
      ))}
    </div>
  );
}
