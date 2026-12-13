import type { ZodError, ZodIssue } from "zod";

/**
 * Every user-facing rejection in this app has to be Arabic and has to name the
 * field that caused it. Zod speaks English by default, so every route that
 * validates a body routes its failure through here with a field-label map.
 */

function isArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export function arabicIssueMessage(issue: ZodIssue, label: string): string {
  switch (issue.code) {
    case "invalid_type":
      return issue.received === "undefined"
        ? `حقل «${label}» مطلوب`
        : `قيمة حقل «${label}» غير صحيحة`;
    case "too_small": {
      if (issue.type === "string") {
        return issue.minimum === 1
          ? `حقل «${label}» مطلوب`
          : `حقل «${label}» يجب ألا يقل عن ${issue.minimum} حرفاً`;
      }
      return `قيمة حقل «${label}» يجب ألا تقل عن ${issue.minimum}`;
    }
    case "too_big": {
      if (issue.type === "string") {
        return `حقل «${label}» يجب ألا يزيد عن ${issue.maximum} حرفاً`;
      }
      return `قيمة حقل «${label}» يجب ألا تزيد عن ${issue.maximum}`;
    }
    case "invalid_enum_value":
      return `قيمة حقل «${label}» غير معتمدة`;
    case "invalid_string":
      return `صيغة حقل «${label}» غير صحيحة`;
    case "invalid_union":
      return `قيمة حقل «${label}» غير صحيحة`;
    default:
      return isArabic(issue.message) ? issue.message : `قيمة حقل «${label}» غير صحيحة`;
  }
}

/**
 * Turns a Zod failure into one Arabic sentence plus a per-field map, so a form
 * can show the reason next to the input as well as above the button.
 */
export function arabicZodError(
  error: ZodError,
  labels: Record<string, string>,
  fallback = "تعذر حفظ البيانات، يرجى مراجعة الحقول"
): { error: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {};
  const messages: string[] = [];

  for (const issue of error.issues) {
    const key = issue.path.map((p) => String(p)).join(".") || "_";
    if (fields[key]) continue;
    const first = String(issue.path[0] ?? "");
    const label = labels[first] ?? labels[key] ?? "الحقل";
    const message = isArabic(issue.message) ? issue.message : arabicIssueMessage(issue, label);
    fields[key] = message;
    messages.push(message);
  }

  return { error: messages.length > 0 ? messages.join(" · ") : fallback, fields };
}

/** True when a text field is empty after trimming, used for required-field checks. */
export function isBlank(value: unknown): boolean {
  return typeof value !== "string" || value.trim().length === 0;
}
