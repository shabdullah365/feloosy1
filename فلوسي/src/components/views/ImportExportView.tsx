import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  Info,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { classifyTransactionForCashflow, computeCashflowTotals } from '../../db/ledger';
import { useFinanceStore } from '../../hooks/useFinanceStore';
import { formatDateArabic, getNowTimeHHMM } from '../../utils/date';
import {
  autoDetectColumnMapping,
  type ColumnMapping,
  exportTransactionsToCSV,
  exportTransactionsToXLSX,
  extractFileMetadata,
  type ImportedFileMetadata,
  parseImportFile,
  type ParsedSpreadsheet,
  validateImportRows,
} from '../../utils/exportImport';
import { exportReportAsPDF, exportReportAsPNG } from '../../utils/pdfAndPng';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const ImportExportView: React.FC = () => {
  const {
    snapshot,
    accountBalances,
    totalAccountsBalance,
    importTransactionsBatch,
    pushToast,
    fmt,
  } = useFinanceStore();

  // Export customization filters
  const [exportFromDate, setExportFromDate] = useState('');
  const [exportToDate, setExportToDate] = useState('');
  const [exportAccountId, setExportAccountId] = useState('');
  const [exportCategoryId, setExportCategoryId] = useState('');
  const [exportGroupId, setExportGroupId] = useState('');

  // Import state
  const [fileMeta, setFileMeta] = useState<ImportedFileMetadata | null>(null);
  const [parsedSheet, setParsedSheet] = useState<ParsedSpreadsheet | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({
    date: '',
    amount: '',
    kind: '',
    account: '',
    category: '',
    group: '',
    person: '',
    notes: '',
  });
  const [fallbackAccountId, setFallbackAccountId] = useState(snapshot.accounts[0]?.id || '');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [confirmImportOpen, setConfirmImportOpen] = useState(false);

  const accountsMap = useMemo(
    () => new Map(snapshot.accounts.map((a) => [a.id, a])),
    [snapshot.accounts]
  );
  const categoriesMap = useMemo(
    () => new Map(snapshot.categories.map((c) => [c.id, c])),
    [snapshot.categories]
  );

  const filteredExportTx = useMemo(() => {
    return snapshot.transactions.filter((tx) => {
      if (exportFromDate && tx.date < exportFromDate) return false;
      if (exportToDate && tx.date > exportToDate) return false;
      if (exportAccountId && tx.accountId !== exportAccountId && tx.toAccountId !== exportAccountId) return false;
      if (exportCategoryId && tx.categoryId !== exportCategoryId) return false;
      if (exportGroupId && tx.groupId !== exportGroupId) return false;
      return true;
    });
  }, [
    snapshot.transactions,
    exportFromDate,
    exportToDate,
    exportAccountId,
    exportCategoryId,
    exportGroupId,
  ]);

  const hasExportFilters = Boolean(
    exportFromDate || exportToDate || exportAccountId || exportCategoryId || exportGroupId
  );

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const meta = extractFileMetadata(file);
      const sheet = await parseImportFile(file);
      if (sheet.headers.length === 0 || sheet.rows.length === 0) {
        pushToast('error', 'الملف فاضي أو مفيهوش بيانات تنفع تتقرأ.');
        return;
      }
      setFileMeta(meta);
      setParsedSheet(sheet);
      setMapping(autoDetectColumnMapping(sheet.headers));
      if (!fallbackAccountId && snapshot.accounts[0]) {
        setFallbackAccountId(snapshot.accounts[0].id);
      }
      pushToast('info', `اتقرا ${sheet.rows.length} صف للمعاينة والتظبيط قبل الحفظ.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'مقدرناش نقرأ الملف ده.');
    }
  };

  const validatedRows = useMemo(() => {
    if (!parsedSheet) return [];
    return validateImportRows(
      parsedSheet.rows,
      mapping,
      snapshot.transactions,
      snapshot.accounts,
      snapshot.categories,
      snapshot.groups,
      fallbackAccountId || snapshot.accounts[0]?.id || ''
    );
  }, [parsedSheet, mapping, snapshot, fallbackAccountId]);

  const stats = useMemo(() => {
    const valid = validatedRows.filter((r) => r.valid);
    const invalid = validatedRows.filter((r) => !r.valid);
    const duplicates = valid.filter((r) => r.isDuplicate);
    const toImport = skipDuplicates ? valid.filter((r) => !r.isDuplicate) : valid;
    return { valid, invalid, duplicates, toImport };
  }, [validatedRows, skipDuplicates]);

  const handleConfirmImport = async () => {
    if (stats.toImport.length === 0) {
      pushToast('error', 'مفيش صفوف سليمة جاهزة للاستيراد.');
      setConfirmImportOpen(false);
      return;
    }

    const items = stats.toImport.map((r) => ({
      kind: r.parsed!.kind,
      amount: r.parsed!.amount,
      accountId: r.parsed!.accountId,
      categoryId: r.parsed!.categoryId,
      groupId: r.parsed!.groupId,
      date: r.parsed!.date,
      time: getNowTimeHHMM(),
      person: r.parsed!.person,
      notes: r.parsed!.notes,
    }));

    const warningMsg =
      stats.invalid.length > 0 || stats.duplicates.length > 0
        ? `استوردنا ${items.length} عملية من ملف "${fileMeta?.fileName}". استبعدنا ${stats.invalid.length} صف فيه أخطاء و${skipDuplicates ? stats.duplicates.length : 0} صف متكرر.`
        : undefined;

    await importTransactionsBatch(items, warningMsg);
    setConfirmImportOpen(false);
    setFileMeta(null);
    setParsedSheet(null);
  };

  const buildReport = () => {
    const cf = computeCashflowTotals(filteredExportTx);
    const catTotals = new Map<string, number>();
    for (const tx of filteredExportTx) {
      if (classifyTransactionForCashflow(tx) !== 'expense') continue;
      const k = categoriesMap.get(tx.categoryId || '')?.name || 'من غير تصنيف';
      catTotals.set(k, (catTotals.get(k) || 0) + tx.amount);
    }
    const periodLabel =
      exportFromDate || exportToDate
        ? `${exportFromDate ? formatDateArabic(exportFromDate) : 'البداية'} — ${exportToDate ? formatDateArabic(exportToDate) : 'النهارده'}`
        : hasExportFilters
          ? 'عمليات مفلترة'
          : 'كل العمليات المتسجلة';

    return {
      title: 'تقرير فلوسي المالي',
      periodLabel,
      totalBalance: totalAccountsBalance,
      income: cf.income,
      expense: cf.expense,
      net: cf.net,
      accounts: snapshot.accounts.map((a) => ({
        name: a.name,
        balance: accountBalances[a.id] ?? a.openingBalance,
      })),
      topCategories: Array.from(catTotals.entries())
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount),
      transactions: filteredExportTx,
      accountsMap,
      categoriesMap,
    };
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Export Section */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-primary">تصدير البيانات والتقارير</h2>
            <p className="text-xs text-muted mt-0.5">
              اختار الفلاتر لو عايز تصدّر فترة أو حساب معين؛ ملفات CSV بتطلع بترميز عربي مظبوط لبرنامج Excel.
            </p>
          </div>
          {hasExportFilters && (
            <button
              type="button"
              onClick={() => {
                setExportFromDate('');
                setExportToDate('');
                setExportAccountId('');
                setExportCategoryId('');
                setExportGroupId('');
              }}
              className="text-xs text-accent hover:underline flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>رجّع الكل</span>
            </button>
          )}
        </div>

        {/* Export Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[10px] text-muted mb-1">من تاريخ</label>
            <input
              type="date"
              value={exportFromDate}
              onChange={(e) => setExportFromDate(e.target.value)}
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            />
          </div>
          <div>
            <label className="block text-[10px] text-muted mb-1">لحد تاريخ</label>
            <input
              type="date"
              value={exportToDate}
              onChange={(e) => setExportToDate(e.target.value)}
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            />
          </div>
          <div>
            <label className="block text-[10px] text-muted mb-1">الحساب</label>
            <select
              value={exportAccountId}
              onChange={(e) => setExportAccountId(e.target.value)}
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            >
              <option value="">كل الحسابات</option>
              {snapshot.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-muted mb-1">التصنيف</label>
            <select
              value={exportCategoryId}
              onChange={(e) => setExportCategoryId(e.target.value)}
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            >
              <option value="">كل التصنيفات</option>
              {snapshot.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-muted mb-1">المجموعة</label>
            <select
              value={exportGroupId}
              onChange={(e) => setExportGroupId(e.target.value)}
              className="w-full min-h-[38px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
            >
              <option value="">كل المجموعات</option>
              {snapshot.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-xs font-medium text-secondary tabular-nums">
          عدد العمليات الجاهزة للتصدير حسب اختيارك: <strong className="text-primary">{filteredExportTx.length}</strong> عملية
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              exportTransactionsToCSV(
                filteredExportTx,
                snapshot.accounts,
                snapshot.categories,
                snapshot.groups
              );
              pushToast('success', 'اتنزل ملف CSV بنجاح.');
            }}
            className="min-h-[56px] p-3 rounded-xl border border-hairline hover:bg-subtle flex flex-col items-center justify-center gap-1.5 text-xs font-semibold text-primary"
          >
            <Download className="w-5 h-5 text-accent" />
            <span>تصدير CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              exportTransactionsToXLSX(
                filteredExportTx,
                snapshot.accounts,
                snapshot.categories,
                snapshot.groups,
                undefined,
                snapshot.gamiyat,
                accountBalances
              );
              pushToast('success', 'اتنزل ملف XLSX شامل المعاملات والكروت والجمعيات.');
            }}
            className="min-h-[56px] p-3 rounded-xl border border-hairline hover:bg-subtle flex flex-col items-center justify-center gap-1.5 text-xs font-semibold text-primary"
          >
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <span>تصدير XLSX</span>
          </button>

          <button
            type="button"
            onClick={() => {
              exportReportAsPDF(buildReport());
              pushToast('success', 'اتنزل التقرير بصيغة PDF.');
            }}
            className="min-h-[56px] p-3 rounded-xl border border-hairline hover:bg-subtle flex flex-col items-center justify-center gap-1.5 text-xs font-semibold text-primary"
          >
            <FileText className="w-5 h-5 text-rose-600" />
            <span>تقرير PDF</span>
          </button>

          <button
            type="button"
            onClick={() => {
              exportReportAsPNG(buildReport());
              pushToast('success', 'اتنزل التقرير كصورة PNG.');
            }}
            className="min-h-[56px] p-3 rounded-xl border border-hairline hover:bg-subtle flex flex-col items-center justify-center gap-1.5 text-xs font-semibold text-primary"
          >
            <FileImage className="w-5 h-5 text-sky-600" />
            <span>صورة PNG</span>
          </button>
        </div>
      </section>

      {/* Import Section */}
      <section className="rounded-2xl bg-surface border border-hairline p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-primary">استيراد عمليات من ملف (CSV / XLSX)</h2>
            <p className="text-xs text-muted mt-0.5">
              اختار الملف عشان تراجع بياناته وتظبط الأعمدة وتكشف التكرار قبل ما تحفظ.
            </p>
          </div>
          <label className="min-h-[44px] px-4 rounded-xl bg-accent text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap">
            <Upload className="w-4 h-4" />
            <span>اختار ملف CSV أو XLSX</span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileSelect}
              className="sr-only"
            />
          </label>
        </div>

        {snapshot.accounts.length === 0 && (
          <p className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/30 p-3 rounded-xl">
            تنبيه: لازم تعمل حساب واحد على الأقل قبل الاستيراد عشان نربط العمليات المستوردة بيه.
          </p>
        )}

        {/* File Metadata Display */}
        {fileMeta && (
          <div className="rounded-2xl bg-subtle border border-hairline p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-primary">
              <Info className="w-4 h-4 text-accent" />
              <span>بيانات الملف اللي اختارته</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-muted block">اسم الملف</span>
                <span className="font-semibold text-primary break-all">{fileMeta.fileName}</span>
              </div>
              <div>
                <span className="text-muted block">نوع الملف</span>
                <span className="font-semibold text-primary">{fileMeta.fileType}</span>
              </div>
              <div>
                <span className="text-muted block">حجم الملف</span>
                <span className="font-semibold text-primary tabular-nums">{fileMeta.fileSizeFormatted}</span>
              </div>
              <div>
                <span className="text-muted block">تاريخ ووقت آخر تعديل للملف</span>
                <span className="font-semibold text-primary">{fileMeta.lastModifiedFormatted}</span>
              </div>
              <div>
                <span className="text-muted block">عدّى قد إيه من آخر تعديل</span>
                <span className="font-semibold text-primary">{fileMeta.elapsedSinceModified}</span>
              </div>
              <div>
                <span className="text-muted block">تاريخ ووقت الاستيراد للتطبيق</span>
                <span className="font-semibold text-primary">{fileMeta.importedAtFormatted}</span>
              </div>
            </div>

            <div className="rounded-xl bg-surface border border-hairline p-3 text-xs text-secondary leading-relaxed space-y-1">
              <p className="font-bold text-primary">خد بالك من الفرق بين التواريخ التلاتة:</p>
              <p>1. <strong>تاريخ آخر تعديل للملف:</strong> يخص الملف على موبايلك أو جهازك ومالوش دعوة بتواريخ الصرف.</p>
              <p>2. <strong>تاريخ ووقت الاستيراد:</strong> اللحظة اللي فتحت فيها الملف في «فلوسي» دلوقتي.</p>
              <p>3. <strong>تواريخ العمليات المالية:</strong> بتتقري من عمود «التاريخ» جوه الجدول نفسه.</p>
            </div>
          </div>
        )}

        {/* Column Mapping & Preview */}
        {parsedSheet && fileMeta && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-primary">تطابق الأعمدة (Column Mapping)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {([
                { key: 'date', label: 'التاريخ (مطلوب)' },
                { key: 'amount', label: 'المبلغ (مطلوب)' },
                { key: 'kind', label: 'النوع (دخل/مصروف)' },
                { key: 'account', label: 'الحساب' },
                { key: 'category', label: 'التصنيف' },
                { key: 'group', label: 'المجموعة' },
                { key: 'person', label: 'الشخص / المكان' },
                { key: 'notes', label: 'الملاحظات' },
              ] as const).map((field) => (
                <div key={field.key}>
                  <label className="block text-[11px] font-medium text-muted mb-1">{field.label}</label>
                  <select
                    value={mapping[field.key]}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-2.5 rounded-xl bg-subtle border border-hairline text-xs text-primary"
                  >
                    <option value="">— من غير ربط —</option>
                    {parsedSheet.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1.5">
                  الحساب الافتراضي (لو اسم الحساب مش مكتوب في الملف)
                </label>
                <select
                  value={fallbackAccountId}
                  onChange={(e) => setFallbackAccountId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-subtle border border-hairline text-sm text-primary"
                >
                  {snapshot.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-secondary min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span>استبعد العمليات المكررة لوحدك ({stats.duplicates.length} احتمال تكرار)</span>
              </label>
            </div>

            {/* Validation Summary */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
                <p className="text-xs text-emerald-700 dark:text-emerald-300">جاهزة للحفظ</p>
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {stats.toImport.length}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3">
                <p className="text-xs text-amber-700 dark:text-amber-300">مكررة محتملة</p>
                <p className="text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                  {stats.duplicates.length}
                </p>
              </div>
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 p-3">
                <p className="text-xs text-rose-700 dark:text-rose-300">فيها أخطاء</p>
                <p className="text-lg font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                  {stats.invalid.length}
                </p>
              </div>
            </div>

            {/* Row-by-row Preview Table */}
            <div className="border border-hairline rounded-xl overflow-x-auto max-h-72">
              <table className="w-full text-xs text-right">
                <thead className="bg-subtle text-muted sticky top-0">
                  <tr>
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">الحالة</th>
                    <th className="p-2.5">تاريخ العملية</th>
                    <th className="p-2.5">المبلغ</th>
                    <th className="p-2.5">الحساب</th>
                    <th className="p-2.5">ملاحظات / مشاكل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {validatedRows.slice(0, 50).map((row) => (
                    <tr key={row.rowIndex}>
                      <td className="p-2.5 tabular-nums text-muted">{row.rowIndex}</td>
                      <td className="p-2.5">
                        {!row.valid ? (
                          <span className="text-rose-600 font-semibold flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>غلط</span>
                          </span>
                        ) : row.isDuplicate ? (
                          <span className="text-amber-600 font-semibold">مكرر</span>
                        ) : (
                          <span className="text-emerald-600 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>سليم</span>
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 tabular-nums">
                        {row.parsed ? formatDateArabic(row.parsed.date) : '—'}
                      </td>
                      <td className="p-2.5 tabular-nums font-semibold">
                        {row.parsed ? fmt(row.parsed.amount) : '—'}
                      </td>
                      <td className="p-2.5">{row.parsed?.accountName || '—'}</td>
                      <td className="p-2.5 text-muted">
                        {[...row.errors, ...row.warnings, row.parsed?.notes].filter(Boolean).join(' · ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              disabled={stats.toImport.length === 0 || snapshot.accounts.length === 0}
              onClick={() => setConfirmImportOpen(true)}
              className="w-full min-h-[48px] rounded-xl bg-accent text-white text-sm font-semibold disabled:opacity-40"
            >
              أكّد واستورد {stats.toImport.length} عملية
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmImportOpen}
        title="تأكيد استيراد العمليات"
        message={`هيتم إضافة ${stats.toImport.length} عملية جديدة لدفترك المحلي وتحديث أرصدة الحسابات. نكمل؟`}
        confirmLabel="أيوه، استورد دلوقتي"
        onConfirm={() => void handleConfirmImport()}
        onCancel={() => setConfirmImportOpen(false)}
      />
    </div>
  );
};
