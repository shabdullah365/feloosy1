import type { AppLanguage, Piastres } from '../types/finance';

/**
 * Parses an EGP decimal string or number into exact integer piastres without floating-point drift.
 * Example: "125.5" -> 12550, "19.99" -> 1999, "1,250.05" -> 125005
 */
export function parseEGPToPiastres(input: string | number): Piastres {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return 0;
    return parseEGPToPiastres(input.toFixed(2));
  }
  const normalized = normalizeArabicDigits(String(input))
    .replace(/,/g, '')
    .replace(/٬/g, '')
    .replace(/٫/g, '.')
    .replace(/[^\d.-]/g, '')
    .trim();

  if (!normalized || normalized === '-' || normalized === '.') return 0;

  const isNegative = normalized.startsWith('-');
  const unsigned = isNegative ? normalized.slice(1) : normalized;
  const parts = unsigned.split('.');
  const wholePart = parts[0] ? parseInt(parts[0], 10) : 0;
  const fracRaw = (parts[1] || '').replace(/\D/g, '');
  const fracPadded = (fracRaw + '00').slice(0, 2);
  let piastres = (Number.isFinite(wholePart) ? wholePart : 0) * 100 + parseInt(fracPadded, 10);

  // Round half-up if a 3rd decimal digit exists (e.g. from imported spreadsheets)
  if (fracRaw.length > 2 && parseInt(fracRaw[2], 10) >= 5) {
    piastres += 1;
  }

  return isNegative ? -piastres : piastres;
}

export function normalizeArabicDigits(str: string): string {
  const arabicNums = '٠١٢٣٤٥٦٧٨٩';
  const easternNums = '۰۱۲۳۴۵۶۷۸۹';
  return str.replace(/[٠-٩۰-۹]/g, (ch) => {
    const idx1 = arabicNums.indexOf(ch);
    if (idx1 !== -1) return String(idx1);
    const idx2 = easternNums.indexOf(ch);
    if (idx2 !== -1) return String(idx2);
    return ch;
  });
}

export function piastresToEGPNumber(piastres: Piastres): number {
  return Math.trunc(piastres) / 100;
}

export function piastresToEditableString(piastres: Piastres): string {
  const abs = Math.abs(Math.trunc(piastres));
  const whole = Math.floor(abs / 100);
  const rem = abs % 100;
  const sign = piastres < 0 ? '-' : '';
  if (rem === 0) return `${sign}${whole}`;
  return `${sign}${whole}.${String(rem).padStart(2, '0')}`;
}

export function piastresToInputValue(piastres: Piastres): string {
  return piastresToEditableString(piastres);
}

export const MASKED_AMOUNT_TEXT = '•••••';

export function formatPiastres(
  piastres: Piastres,
  options?: { showSign?: boolean; compact?: boolean; includeCurrency?: boolean; lang?: AppLanguage }
): string {
  const safe = Math.trunc(Number.isFinite(piastres) ? piastres : 0);
  const isNeg = safe < 0;
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const rem = abs % 100;
  const includeCurrency = options?.includeCurrency ?? true;
  const isEn = options?.lang === 'en';

  let formattedWhole: string;
  if (options?.compact && whole >= 1_000_000) {
    const m = Math.round(whole / 100_000) / 10;
    formattedWhole = `${m.toLocaleString('en-US')}${isEn ? 'M' : ' م'}`;
  } else if (options?.compact && whole >= 10_000) {
    const k = Math.round(whole / 100) / 10;
    formattedWhole = `${k.toLocaleString('en-US')}${isEn ? 'K' : ' ألف'}`;
  } else {
    formattedWhole = whole.toLocaleString('en-US');
  }

  const decimalStr = rem > 0 && !options?.compact ? `.${String(rem).padStart(2, '0')}` : '';
  const sign = isNeg ? '-' : options?.showSign && safe > 0 ? '+' : '';
  const currency = includeCurrency ? (isEn ? ' EGP' : ' ج.م') : '';
  return `${sign}${formattedWhole}${decimalStr}${currency}`;
}

export function formatDisplayPiastres(
  piastres: Piastres,
  masked: boolean,
  options?: { showSign?: boolean; compact?: boolean; includeCurrency?: boolean; lang?: AppLanguage }
): string {
  if (masked) {
    const includeCurrency = options?.includeCurrency ?? true;
    const isEn = options?.lang === 'en';
    return includeCurrency ? `${MASKED_AMOUNT_TEXT}${isEn ? ' EGP' : ' ج.م'}` : MASKED_AMOUNT_TEXT;
  }
  return formatPiastres(piastres, options);
}

export function safePercent(numerator: Piastres, denominator: Piastres): number {
  if (denominator <= 0) return 0;
  return Math.round((Math.trunc(numerator) * 100) / Math.trunc(denominator));
}
