export type AppLocale = "ar" | "en";

export function formatHijriDate(date: Date | string, locale: AppLocale = "ar"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "-";
  try {
    return new Intl.DateTimeFormat(
      locale === "ar" ? "ar-SA-u-ca-islamic-umalqura" : "en-SA-u-ca-islamic-umalqura",
      {
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    ).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function formatGregorianDate(date: Date | string, locale: AppLocale = "ar"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SA" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDualDate(date: Date | string, locale: AppLocale = "ar") {
  return {
    hijri: formatHijriDate(date, locale),
    gregorian: formatGregorianDate(date, locale),
  };
}

export function formatNumber(val: number | string | null | undefined, locale: AppLocale = "ar"): string {
  const num = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  if (Number.isNaN(num)) return locale === "ar" ? "٠" : "0";
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA").format(num);
}

export function formatPercent(val: number | string | null | undefined, locale: AppLocale = "ar"): string {
  const num = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  if (Number.isNaN(num)) return locale === "ar" ? "٠٪" : "0%";
  const formatted = new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", {
    maximumFractionDigits: 1,
  }).format(num);
  return locale === "ar" ? `${formatted}٪` : `${formatted}%`;
}

/** Money amount without a currency suffix, always two decimals in the app's numeral system. */
export function formatAmount(val: number | string | null | undefined, locale: AppLocale = "ar"): string {
  const num = typeof val === "string" ? parseFloat(val) : (val ?? 0);
  if (Number.isNaN(num)) return locale === "ar" ? "٠٫٠٠" : "0.00";
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatSAR(amount: number | string | null | undefined, locale: AppLocale = "ar"): string {
  const num = typeof amount === "string" ? parseFloat(amount) : (amount ?? 0);
  if (Number.isNaN(num)) return locale === "ar" ? "٠٫٠٠ ر.س" : "SAR 0.00";
  const formatted = new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
  return locale === "ar" ? `${formatted} ر.س` : `SAR ${formatted}`;
}
