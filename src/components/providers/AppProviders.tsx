"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { dictionary, type Dictionary, type Locale } from "@/lib/i18n";
import type { RoleCode } from "@/lib/rbac";
import { ToastContainer, type ToastItem } from "@/components/ui/Toast";

type Theme = "light" | "dark";

export interface ClientUser {
  id: number;
  email: string;
  fullNameAr: string;
  fullNameEn: string;
  roleCode: RoleCode;
  department: string | null;
  permissions: string[];
  assignedProjectIds?: number[];
}

interface AppContextValue {
  locale: Locale;
  dir: "rtl" | "ltr";
  t: Dictionary;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
  theme: Theme;
  toggleTheme: () => void;
  user: ClientUser | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  showToast: (message: string, type?: "success" | "error") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ar");
  const [theme, setTheme] = useState<Theme>("light");
  const [user, setUser] = useState<ClientUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: "success" | "error" = "success") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setUser(json.user ?? null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.location.href = "/login";
  }, []);

  useEffect(() => {
    const savedLocale = localStorage.getItem("smba_locale") as Locale | null;
    if (savedLocale === "ar" || savedLocale === "en") {
      setLocaleState(savedLocale);
    }
    const savedTheme = localStorage.getItem("smba_theme") as Theme | null;
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
    }
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    localStorage.setItem("smba_locale", locale);
  }, [locale]);

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("smba_theme", theme);
  }, [theme]);

  // Native browser validation bubbles follow the browser language, not the app language.
  // Translate them to the active locale so a required field never complains in English
  // inside an Arabic form. The custom message is cleared as soon as the field is edited.
  useEffect(() => {
    const message = locale === "ar" ? "يرجى تعبئة هذا الحقل المطلوب" : "Please fill out this field";
    const onInvalid = (event: Event) => {
      const el = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
      if (!el || typeof (el as HTMLInputElement).setCustomValidity !== "function") return;
      const field = el as HTMLInputElement;
      if (field.validity.valueMissing) field.setCustomValidity(message);
    };
    const clear = (event: Event) => {
      const el = event.target as HTMLInputElement | null;
      if (el && typeof el.setCustomValidity === "function" && el.validationMessage === message) {
        el.setCustomValidity("");
      }
    };
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", clear, true);
    document.addEventListener("change", clear, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", clear, true);
      document.removeEventListener("change", clear, true);
    };
  }, [locale]);

  const setLocale = (loc: Locale) => setLocaleState(loc);
  const toggleLocale = () => setLocaleState((prev) => (prev === "ar" ? "en" : "ar"));
  const toggleTheme = () => setTheme((prev) => (prev === "light" ? "dark" : "light"));

  return (
    <AppContext.Provider
      value={{
        locale,
        dir: locale === "ar" ? "rtl" : "ltr",
        t: dictionary[locale],
        setLocale,
        toggleLocale,
        theme,
        toggleTheme,
        user,
        authLoading,
        refreshUser,
        logout,
        showToast,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProviders");
  }
  return ctx;
}
