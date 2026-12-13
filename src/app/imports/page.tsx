"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatNumber } from "@/lib/dates";

type EntityType = "clients" | "suppliers" | "projects" | "contracts";

const SAMPLE_CSV: Record<EntityType, string> = {
  clients:
    "code,nameAr,nameEn,sector,contactName,phone,city\nCL-101,شركة البناء المتطور,Advanced Build Co.,private,أ. فيصل,+966500001111,الرياض\nCL-102,شركة الواحة التجارية,Oasis Commercial Co.,private,م. ريان,+966500002222,جدة",
  suppliers:
    "code,nameAr,nameEn,category,contactName,phone,city\nSUP-101,مؤسسة الصخور للخرسانة,Rocks Concrete Est.,materials,أ. خالد,+966500003333,الرياض",
  projects:
    "code,nameAr,nameEn,clientNameAr,region,category,contractValue\nPRJ-2026-99,مشروع توسعة مبنى إداري,Admin Building Expansion,شركة آفاق التعليمية,الرياض,مباني,3500000",
  contracts:
    "contractNo,titleAr,titleEn,contractType,value,durationDays\nCNT-2026-99,عقد صيانة سنوي,Annual Maintenance Contract,lump_sum,1200000,365",
};

function parseCsvText(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = line.split(",");
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = (vals[idx] ?? "").trim();
    });
    return row;
  });
}

export default function ImportsPage() {
  const { locale } = useApp();
  const [entityType, setEntityType] = useState<EntityType>("clients");
  const [csvText, setCsvText] = useState(SAMPLE_CSV.clients);
  const [fileName, setFileName] = useState("clients-sample.csv");
  const [previewRows, setPreviewRows] = useState<Record<string, string>[]>([]);
  const [result, setResult] = useState<{
    totalRows: number;
    successRows: number;
    errorRows: number;
    errors?: { row: number; message: string }[];
  } | null>(null);
  const [history, setHistory] = useState<
    {
      id: number;
      entityType: string;
      fileName: string;
      totalRows: number;
      successRows: number;
      errorRows: number;
      createdAt: string;
    }[]
  >([]);
  const [unauth, setUnauth] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function loadHistory() {
    const res = await fetch("/api/imports");
    if (res.status === 401) {
      setUnauth(true);
      return;
    }
    const json = await res.json();
    setHistory(json.data ?? []);
  }

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    setPreviewRows(parseCsvText(csvText));
  }, [csvText]);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  async function handleImport() {
    if (previewRows.length === 0) return;
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch("/api/imports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType, fileName, rows: previewRows }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setResult(json.data);
        loadHistory();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (unauth) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <h1 className="text-lg font-bold">
          {locale === "ar" ? "يرجى تسجيل الدخول لاستخدام مركز الاستيراد" : "Sign in to use Data Import Center"}
        </h1>
        <Link
          href="/login"
          className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
  }

  const headers = previewRows[0] ? Object.keys(previewRows[0]) : [];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <Upload className="h-6 w-6 text-primary" />
          <span>{locale === "ar" ? "مركز استيراد البيانات (CSV / Excel)" : "Data Import Center (CSV / Excel)"}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "استيراد العملاء والموردين والمشاريع والعقود من ملفات CSV مع معاينة فورية وتقرير أخطاء"
            : "Import clients, suppliers, projects, and contracts from CSV with live preview & error reporting"}
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <select
              value={entityType}
              onChange={(e) => {
                const next = e.target.value as EntityType;
                setEntityType(next);
                setCsvText(SAMPLE_CSV[next]);
                setFileName(`${next}-sample.csv`);
                setResult(null);
              }}
              className="h-10 px-3 rounded-xl border border-input bg-background text-sm font-semibold"
            >
              <option value="clients">{locale === "ar" ? "العملاء (Clients)" : "Clients"}</option>
              <option value="suppliers">{locale === "ar" ? "الموردون (Suppliers)" : "Suppliers"}</option>
              <option value="projects">{locale === "ar" ? "المشاريع (Projects)" : "Projects"}</option>
              <option value="contracts">{locale === "ar" ? "العقود (Contracts)" : "Contracts"}</option>
            </select>

            <label className="h-10 px-4 rounded-xl border border-border hover:bg-muted text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
              <FileSpreadsheet className="h-4 w-4" />
              <span>{locale === "ar" ? "رفع ملف CSV" : "Upload CSV"}</span>
              <input type="file" accept=".csv,.txt" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          <button
            onClick={handleImport}
            disabled={submitting || previewRows.length === 0}
            className="h-10 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
          >
            {submitting
              ? "..."
              : locale === "ar"
              ? `استيراد (${formatNumber(previewRows.length, locale)} صف)`
              : `Import (${previewRows.length} rows)`}
          </button>
        </div>

        <textarea
          rows={5}
          dir="ltr"
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full p-3 rounded-xl border border-input bg-background font-mono text-xs"
        />

        {result && (
          <div className="p-4 rounded-xl bg-muted/60 border border-border space-y-2 text-sm">
            <div className="flex items-center gap-4 font-semibold">
              <span className="inline-flex items-center gap-1.5 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                {locale === "ar" ? `تم استيراد: ${result.successRows}` : `Imported: ${result.successRows}`}
              </span>
              {result.errorRows > 0 && (
                <span className="inline-flex items-center gap-1.5 text-amber-600">
                  <AlertTriangle className="h-4 w-4" />
                  {locale === "ar" ? `أخطاء: ${result.errorRows}` : `Errors: ${result.errorRows}`}
                </span>
              )}
            </div>
            {result.errors && result.errors.length > 0 && (
              <ul className="text-xs text-red-600 list-disc ps-5">
                {result.errors.map((err, i) => (
                  <li key={i}>
                    {locale === "ar" ? `صف ${err.row}:` : `Row ${err.row}:`} {err.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Preview Table */}
        {previewRows.length > 0 && (
          <div className="overflow-x-auto border border-border rounded-xl">
            <table className="w-full text-xs">
              <thead className="bg-muted/60 border-b border-border">
                <tr>
                  <th className="p-2 text-start">#</th>
                  {headers.map((h) => (
                    <th key={h} className="p-2 text-start font-mono">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {previewRows.slice(0, 10).map((row, idx) => (
                  <tr key={idx}>
                    <td className="p-2 text-muted-foreground">{idx + 1}</td>
                    {headers.map((h) => (
                      <td key={h} className="p-2">
                        {row[h]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Import History */}
      {history.length > 0 && (
        <div className="rounded-2xl border border-border bg-card overflow-x-auto">
          <div className="p-4 border-b border-border font-bold text-sm">
            {locale === "ar" ? "سجل عمليات الاستيراد" : "Import History"}
          </div>
          <table className="w-full text-xs">
            <thead className="bg-muted/60 border-b border-border">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الملف" : "File"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "النوع" : "Entity"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الإجمالي" : "Total"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الناجحة" : "Success"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الأخطاء" : "Errors"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="p-3 font-mono">{h.fileName}</td>
                  <td className="p-3">{h.entityType}</td>
                  <td className="p-3">{h.totalRows}</td>
                  <td className="p-3 text-emerald-600 font-bold">{h.successRows}</td>
                  <td className="p-3 text-red-600">{h.errorRows}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
