/**
 * ZATCA (Saudi Zakat, Tax and Customs Authority) e-invoicing helpers.
 *
 * Phase 1 (Generation) requirements implemented here:
 *  - a tax invoice carries the seller's name and VAT registration number, the
 *    buyer's name and VAT number for a standard invoice, the invoice number, the
 *    issue date and time, the taxable amount, the VAT amount and the total.
 *  - the invoice carries a QR code whose payload is a base64 string of TLV tags
 *    (tag, byte length, UTF-8 value):
 *      1 seller name, 2 VAT registration number, 3 timestamp (ISO 8601, local time),
 *      4 invoice total including VAT, 5 VAT total.
 *    Source: ZATCA E-Invoicing Implementation Resolution (decision 62738) and the
 *    Security Features Implementation Standards, section 4 "QR code specifications".
 *
 * Phase 2 (Integration) adds tags 6-9 (document hash, cryptographic stamp, public
 * key, device signature). Those need a Compliance/Production CSID issued by ZATCA
 * to this taxpayer, which the platform does not have, so they are intentionally
 * not fabricated here: an unsigned tag 6-9 block would be invalid and misleading.
 */

export const VAT_RATE = 0.15;

/** A Saudi VAT registration number is 15 digits, starting and ending with 3. */
export function isValidSaudiVatNumber(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^3\d{13}3$/.test(value.trim());
}

/** Ten digits, first digit 1 or 2, for a CR (commercial registration) number. */
export function isValidSaudiCrNumber(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[12]\d{9}$/.test(value.trim());
}

function tlv(tag: number, value: string): Buffer {
  const bytes = Buffer.from(value, "utf8");
  if (bytes.length > 255) {
    throw new Error(`ZATCA QR tag ${tag} exceeds 255 bytes`);
  }
  return Buffer.concat([Buffer.from([tag, bytes.length]), bytes]);
}

export interface ZatcaQrInput {
  sellerName: string;
  vatNumber: string;
  /** Issue time in ISO 8601 without a timezone suffix, e.g. 2026-12-13T15:04:05 */
  timestamp: string;
  totalWithVat: string;
  vatTotal: string;
}

/** Builds the base64 payload printed inside the invoice QR code. */
export function buildZatcaQrPayload(input: ZatcaQrInput): string {
  const parts = [
    tlv(1, input.sellerName),
    tlv(2, input.vatNumber),
    tlv(3, input.timestamp),
    tlv(4, input.totalWithVat),
    tlv(5, input.vatTotal),
  ];
  const payload = Buffer.concat(parts).toString("base64");
  if (payload.length > 700) {
    throw new Error("ZATCA QR payload exceeds the 700 character limit");
  }
  return payload;
}

/** Local wall-clock ISO 8601 without the trailing Z, as ZATCA expects in tag 3. */
export function zatcaTimestamp(date: Date = new Date(), timeZone = "Asia/Riyadh"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}`;
}

/** Rounds to two decimals and returns a plain string, as invoice amounts are stored. */
export function money(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

export interface ZatcaInvoiceLines {
  taxableAmount: number;
  vatAmount: number;
  totalWithVat: number;
}

/** VAT is computed on the taxable amount at the standard rate and rounded once. */
export function computeZatcaTotals(taxableAmount: number): ZatcaInvoiceLines {
  const vatAmount = Math.round(taxableAmount * VAT_RATE * 100) / 100;
  return {
    taxableAmount: Math.round(taxableAmount * 100) / 100,
    vatAmount,
    totalWithVat: Math.round((taxableAmount + vatAmount) * 100) / 100,
  };
}
