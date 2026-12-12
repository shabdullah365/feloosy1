import * as XLSX from 'xlsx';
import type {
  Account,
  Category,
  Gamiya,
  GroupItem,
  Piastres,
  Transaction,
  TransactionKind,
} from '../types/finance';
import {
  ACCOUNT_PURPOSE_LABELS,
  CARD_NETWORK_LABELS,
  inferVisualGroup,
  VISUAL_GROUP_META,
} from './accountVisuals';
import { parseEGPToPiastres, piastresToEGPNumber } from './currency';
import { formatDateTimeArabic, formatElapsedSince, getTodayISO } from './date';

export interface ImportedFileMetadata {
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  lastModifiedMs: number | null;
  lastModifiedFormatted: string;
  elapsedSinceModified: string;
  importedAtISO: string;
  importedAtFormatted: string;
}

export function extractFileMetadata(file: File): ImportedFileMetadata {
  const hasValidLastModified =
    typeof file.lastModified === 'number' && Number.isFinite(file.lastModified) && file.lastModified > 0;
  const importedNow = new Date();
  const ext = file.name.split('.').pop()?.toUpperCase() || '';
  const typeLabel = file.type || (ext ? `ملف ${ext}` : 'غير محدد');

  return {
    fileName: file.name,
    fileType: typeLabel,
    fileSizeBytes: file.size,
    fileSizeFormatted: formatBytesArabic(file.size),
    lastModifiedMs: hasValidLastModified ? file.lastModified : null,
    lastModifiedFormatted: hasValidLastModified
      ? formatDateTimeArabic(file.lastModified)
      : 'مش متوفر في بيانات الملف',
    elapsedSinceModified: hasValidLastModified
      ? formatElapsedSince(file.lastModified)
      : 'مش متوفر',
    importedAtISO: importedNow.toISOString(),
    importedAtFormatted: formatDateTimeArabic(importedNow.toISOString()),
  };
}

function formatBytesArabic(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`;
}

export function getTransactionKindLabelArabic(kind: TransactionKind): string {
  switch (kind) {
    case 'expense':
      return 'مصروف';
    case 'income':
      return 'دخل';
    case 'transfer':
      return 'تحويل بين حساباتك';
    case 'savings_contribution':
      return 'تحويل للادخار';
    case 'savings_withdrawal':
      return 'سحب من الادخار';
    case 'debt_lend':
      return 'فلوس سلفتها';
    case 'debt_collect':
      return 'تحصيل فلوس ليك';
    case 'debt_borrow':
      return 'فلوس استلفتها';
    case 'debt_repay':
      return 'سداد فلوس عليك';
    case 'gamiya_installment':
      return 'قسط جمعية';
    case 'gamiya_payout':
      return 'قبض جمعية';
    case 'sadaqah':
      return 'صدقة / تبرع';
    case 'reconciliation_adjustment':
      return 'تسوية رصيد';
  }
}

export function buildTransactionsExportRows(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  groups: GroupItem[]
) {
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const grpMap = new Map(groups.map((g) => [g.id, g.name]));

  return transactions.map((tx) => ({
    'التاريخ': tx.date,
    'الوقت': tx.time || '',
    'النوع': getTransactionKindLabelArabic(tx.kind),
    'المبلغ (ج.م)': piastresToEGPNumber(tx.amount),
    'الحساب': accMap.get(tx.accountId) || '',
    'إلى حساب': tx.toAccountId ? accMap.get(tx.toAccountId) || '' : '',
    'التصنيف': tx.categoryId ? catMap.get(tx.categoryId) || '' : '',
    'المجموعة': tx.groupId ? grpMap.get(tx.groupId) || '' : '',
    'الشخص / المستفيد': tx.person || '',
    'ملاحظات': tx.notes || '',
  }));
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  groups: GroupItem[],
  filename = `mizan-transactions-${getTodayISO()}.csv`
): void {
  const rows = buildTransactionsExportRows(transactions, accounts, categories, groups);
  const headers = [
    'التاريخ',
    'الوقت',
    'النوع',
    'المبلغ (ج.م)',
    'الحساب',
    'إلى حساب',
    'التصنيف',
    'المجموعة',
    'الشخص / المستفيد',
    'ملاحظات',
  ];

  const escapeCell = (val: unknown) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCell(row[h as keyof typeof row])).join(','));
  }

  // UTF-8 with BOM (\uFEFF) ensures Excel opens Arabic text flawlessly
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
}

export function exportTransactionsToXLSX(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  groups: GroupItem[],
  filename = `feloosy-transactions-${getTodayISO()}.xlsx`,
  gamiyat?: Gamiya[],
  accountBalances?: Record<string, Piastres>
): void {
  const rows = buildTransactionsExportRows(transactions, accounts, categories, groups);
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, 'المعاملات');

  if (accounts.length > 0) {
    const accRows = accounts.map((a) => {
      const grp = inferVisualGroup(a);
      const grpTitle = VISUAL_GROUP_META.find((m) => m.id === grp)?.title || grp;
      return {
        'الاسم': a.name,
        'القسم': grpTitle,
        'الهدف المالي': a.purpose ? ACCOUNT_PURPOSE_LABELS[a.purpose] : 'استخدام يومي / مصاريف',
        'الجهة المُصدِرة': a.issuerName || '',
        'نوع الكارت': a.cardNetwork ? CARD_NETWORK_LABELS[a.cardNetwork] : '',
        'آخر 4 أرقام': a.last4Digits || '',
        'رصيد البداية (ج.م)': piastresToEGPNumber(a.openingBalance),
        'الرصيد الحالي (ج.م)': piastresToEGPNumber(accountBalances?.[a.id] ?? a.openingBalance),
      };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(accRows), 'الحسابات والكروت');
  }

  if (gamiyat && gamiyat.length > 0) {
    const gamRows = gamiyat.map((g) => {
      const paidCount = g.installments.filter((i) => i.paid).length;
      return {
        'اسم الجمعية': g.name,
        'الحالة': g.status === 'completed' ? 'مكتملة' : 'نشطة',
        'قيمة القسط (ج.م)': piastresToEGPNumber(g.installmentAmount),
        'عدد الأفراد': g.totalMembers,
        'مبلغ القبض (ج.م)': piastresToEGPNumber(g.payoutAmount),
        'الدور': g.payoutTurn,
        'ميعاد القبض المتوقع': g.expectedPayoutDate,
        'الأقساط المدفوعة': `${paidCount} / ${g.totalMembers}`,
        'تم استلام القبض': g.payoutReceived ? 'نعم' : 'لا',
        'تاريخ القبض الفعلي': g.payoutReceivedDate || '',
        'ملاحظات': g.notes || '',
      };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(gamRows), 'الجمعيات');
  }

  XLSX.writeFile(wb, filename);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Record<string, string>[];
}

export async function parseImportFile(file: File): Promise<ParsedSpreadsheet> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'csv' || file.type.includes('csv') || file.type === 'text/plain') {
    const buffer = await file.arrayBuffer();
    // Try UTF-8 first; if replacement characters appear, fallback to Windows-1256 (common Arabic CSV)
    let text = new TextDecoder('utf-8').decode(buffer);
    if (text.includes('\uFFFD')) {
      try {
        text = new TextDecoder('windows-1256').decode(buffer);
      } catch {
        // Keep utf-8 fallback
      }
    }
    const wb = XLSX.read(text, { type: 'string', raw: false });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    return sheetToRows(firstSheet);
  } else {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    return sheetToRows(firstSheet);
  }
}

function sheetToRows(sheet: XLSX.WorkSheet | undefined): ParsedSpreadsheet {
  if (!sheet) return { headers: [], rows: [] };
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (matrix.length === 0) return { headers: [], rows: [] };

  const rawHeaders = (matrix[0] || []).map((h, idx) => {
    const clean = String(h ?? '').trim();
    return clean || `عمود_${idx + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const rawRow = matrix[i] || [];
    const obj: Record<string, string> = {};
    let hasValue = false;
    for (let c = 0; c < rawHeaders.length; c++) {
      const cell = rawRow[c];
      let val = '';
      if (cell instanceof Date && !isNaN(cell.getTime())) {
        const y = cell.getFullYear();
        const m = String(cell.getMonth() + 1).padStart(2, '0');
        const d = String(cell.getDate()).padStart(2, '0');
        val = `${y}-${m}-${d}`;
      } else {
        val = String(cell ?? '').trim();
      }
      if (val !== '') hasValue = true;
      obj[rawHeaders[c]] = val;
    }
    if (hasValue) rows.push(obj);
  }

  return { headers: rawHeaders, rows };
}

export interface ColumnMapping {
  date: string;
  amount: string;
  kind: string;
  account: string;
  category: string;
  group: string;
  person: string;
  notes: string;
}

export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const find = (patterns: RegExp[]) =>
    headers.find((h) => patterns.some((p) => p.test(h.toLowerCase()))) || '';

  return {
    date: find([/تاريخ/, /date/, /يوم/]),
    amount: find([/مبلغ/, /قيمة/, /amount/, /value/, /sum/]),
    kind: find([/نوع/, /type/, /kind/, /حركة/]),
    account: find([/حساب/, /محفظة/, /account/, /wallet/]),
    category: find([/تصنيف/, /فئة/, /category/]),
    group: find([/مجموعة/, /group/]),
    person: find([/شخص/, /مستفيد/, /person/, /payee/]),
    notes: find([/ملاحظ/, /وصف/, /بيان/, /note/, /desc/]),
  };
}

export interface ValidatedImportRow {
  rowIndex: number;
  valid: boolean;
  isDuplicate: boolean;
  errors: string[];
  warnings: string[];
  parsed?: {
    date: string;
    amount: Piastres;
    kind: 'expense' | 'income';
    accountId: string;
    accountName: string;
    categoryId?: string;
    groupId?: string;
    person?: string;
    notes?: string;
  };
}

function normalizeImportDate(raw: string): string | null {
  if (!raw) return null;
  const s = raw.trim();
  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymd) {
    const [, y, m, d] = ymd;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return null;
}

export function validateImportRows(
  rows: Record<string, string>[],
  mapping: ColumnMapping,
  existingTransactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  groups: GroupItem[],
  fallbackAccountId: string
): ValidatedImportRow[] {
  const accByName = new Map(accounts.map((a) => [a.name.trim().toLowerCase(), a]));
  const catByName = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c]));
  const grpByName = new Map(groups.map((g) => [g.name.trim().toLowerCase(), g]));

  // Build duplicate fingerprint set
  const existingKeys = new Set(
    existingTransactions.map(
      (t) => `${t.date}|${t.amount}|${t.kind}|${(t.notes || '').trim().toLowerCase()}`
    )
  );
  const seenInFile = new Set<string>();

  return rows.map((row, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    const rawDate = mapping.date ? row[mapping.date] || '' : '';
    const date = normalizeImportDate(rawDate);
    if (!date) {
      errors.push('التاريخ ناقص أو مش مظبوط (لازم تاريخ العملية نفسه جوه الملف).');
    }

    const rawAmount = mapping.amount ? row[mapping.amount] || '' : '';
    const parsedPiastres = parseEGPToPiastres(rawAmount);
    if (!rawAmount || parsedPiastres === 0) {
      errors.push('المبلغ مش مظبوط أو بيساوي صفر.');
    }

    const rawKind = (mapping.kind ? row[mapping.kind] || '' : '').toLowerCase();
    let kind: 'expense' | 'income' = parsedPiastres < 0 ? 'expense' : 'expense';
    if (/(دخل|إيراد|income|credit|deposit|\+)/.test(rawKind)) {
      kind = 'income';
    } else if (/(مصروف|صرف|expense|debit|withdraw|-)/.test(rawKind)) {
      kind = 'expense';
    } else if (parsedPiastres > 0 && !rawKind) {
      warnings.push('النوع مش متحدد، فاتحسب مصروف تلقائي.');
    }

    const absAmount = Math.abs(parsedPiastres);

    const rawAccount = (mapping.account ? row[mapping.account] || '' : '').trim();
    const matchedAcc = rawAccount ? accByName.get(rawAccount.toLowerCase()) : undefined;
    const accountId = matchedAcc?.id || fallbackAccountId;
    const accountName = matchedAcc?.name || accounts.find((a) => a.id === fallbackAccountId)?.name || 'الحساب الافتراضي';
    if (rawAccount && !matchedAcc) {
      warnings.push(`حساب "${rawAccount}" مش موجود، هيتسجل على "${accountName}".`);
    }

    const rawCat = (mapping.category ? row[mapping.category] || '' : '').trim();
    const matchedCat = rawCat ? catByName.get(rawCat.toLowerCase()) : undefined;

    const rawGrp = (mapping.group ? row[mapping.group] || '' : '').trim();
    const matchedGrp = rawGrp ? grpByName.get(rawGrp.toLowerCase()) : undefined;

    const person = mapping.person ? row[mapping.person]?.trim() : undefined;
    const notes = mapping.notes ? row[mapping.notes]?.trim() : undefined;

    const fingerprint = `${date || ''}|${absAmount}|${kind}|${(notes || '').toLowerCase()}`;
    const isDuplicate = Boolean(date && absAmount > 0 && (existingKeys.has(fingerprint) || seenInFile.has(fingerprint)));
    if (date && absAmount > 0) seenInFile.add(fingerprint);
    if (isDuplicate) {
      warnings.push('عملية مكررة غالباً (نفس التاريخ والمبلغ والنوع والملاحظات).');
    }

    if (errors.length > 0 || !date) {
      return {
        rowIndex: idx + 1,
        valid: false,
        isDuplicate,
        errors,
        warnings,
      };
    }

    return {
      rowIndex: idx + 1,
      valid: true,
      isDuplicate,
      errors,
      warnings,
      parsed: {
        date,
        amount: absAmount,
        kind,
        accountId,
        accountName,
        categoryId: matchedCat?.id,
        groupId: matchedGrp?.id,
        person,
        notes,
      },
    };
  });
}
