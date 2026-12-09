"use client";

import React from "react";
import { Grid } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export default function CoveragePage() {
  const { locale, t } = useApp();

  return (
    <div className="max-w-5xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-3">
      <div className="mx-auto h-12 w-12 rounded-2xl bg-secondary text-primary flex items-center justify-center">
        <Grid className="h-6 w-6" />
      </div>
      <h1 className="text-xl font-bold">{t.coverageMatrix}</h1>
      <p className="text-sm text-muted-foreground max-w-xl mx-auto">
        {locale === "ar"
          ? "سيتم بناء مصفوفة التغطية الكاملة لـ 127 ميزة مع ربط كل ميزة بشاشتها وحالتها (تعمل بالكامل / نموذج تفاعلي / مخطط لها) تدريجياً واكتمالها في المرحلة 9."
          : "The full 127-feature Coverage Matrix linking each requirement to its screen and status (Working / Interactive prototype / Planned) will be populated across phases and finalized in Phase 9."}
      </p>
    </div>
  );
}
