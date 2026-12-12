import type { Account, Category, Piastres, Transaction } from '../types/finance';
import { formatPiastres } from './currency';
import { formatDateArabic, getTodayISO } from './date';
import { getTransactionKindLabelArabic, triggerBlobDownload } from './exportImport';

interface ReportData {
  title: string;
  periodLabel: string;
  totalBalance: Piastres;
  income: Piastres;
  expense: Piastres;
  net: Piastres;
  accounts: Array<{ name: string; balance: Piastres }>;
  topCategories: Array<{ name: string; amount: Piastres }>;
  transactions: Transaction[];
  accountsMap: Map<string, Account>;
  categoriesMap: Map<string, Category>;
}

/**
 * Renders a crisp Arabic RTL report page to an HTML5 Canvas (using browser HarfBuzz shaping)
 * so Arabic ligatures, numerals, and RTL direction are 100% accurate offline.
 */
function renderReportPagesToCanvases(data: ReportData): HTMLCanvasElement[] {
  const width = 1240;
  const height = 1754; // A4 @ ~150 DPI
  const canvases: HTMLCanvasElement[] = [];

  const makePage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.direction = 'rtl';
    return { canvas, ctx };
  };

  // Page 1: Summary + Accounts + Top Categories + First Transactions
  const { canvas: c1, ctx } = makePage();
  canvases.push(c1);

  // Header band
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 0, width, 150);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.font = 'bold 42px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(data.title, width - 64, 72);

  ctx.font = '24px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillStyle = '#ccfbf1';
  ctx.fillText(`الفترة: ${data.periodLabel} · تاريخ التقرير: ${formatDateArabic(getTodayISO())}`, width - 64, 118);

  // Summary cards row
  const cards = [
    { label: 'إجمالي الرصيد', value: formatPiastres(data.totalBalance), color: '#0f172a' },
    { label: 'إجمالي الدخل', value: formatPiastres(data.income), color: '#059669' },
    { label: 'إجمالي المصاريف', value: formatPiastres(data.expense), color: '#dc2626' },
    {
      label: 'الصافي',
      value: formatPiastres(data.net, { showSign: true }),
      color: data.net >= 0 ? '#0f766e' : '#dc2626',
    },
  ];

  const cardW = (width - 128 - 48) / 4;
  cards.forEach((card, i) => {
    const x = width - 64 - (i + 1) * cardW - i * 16;
    const y = 190;
    ctx.fillStyle = '#f8faf9';
    ctx.strokeStyle = '#e2e8e5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, 120, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '20px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(card.label, x + cardW - 20, y + 42);

    ctx.fillStyle = card.color;
    ctx.font = 'bold 26px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(card.value, x + cardW - 20, y + 88);
  });

  // Accounts & Top Categories two-column block
  let y = 360;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('أرصدة الحسابات', width - 64, y);
  ctx.fillText('أكتر التصنيفات صرفاً', width / 2 - 32, y);

  y += 24;
  ctx.strokeStyle = '#e2e8e5';
  ctx.beginPath();
  ctx.moveTo(64, y);
  ctx.lineTo(width - 64, y);
  ctx.stroke();

  y += 38;
  const maxRows = Math.max(Math.min(data.accounts.length, 6), Math.min(data.topCategories.length, 6), 1);
  for (let i = 0; i < maxRows; i++) {
    const rowY = y + i * 42;
    const acc = data.accounts[i];
    if (acc) {
      ctx.fillStyle = '#1e293b';
      ctx.font = '20px "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(acc.name, width - 64, rowY);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f766e';
      ctx.fillText(formatPiastres(acc.balance), width / 2 + 24, rowY);
    }

    const cat = data.topCategories[i];
    if (cat) {
      ctx.fillStyle = '#1e293b';
      ctx.font = '20px "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(cat.name, width / 2 - 32, rowY);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#dc2626';
      ctx.fillText(formatPiastres(cat.amount), 64, rowY);
    }
  }

  // Transactions Table
  y += maxRows * 42 + 44;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(`سجل العمليات (${data.transactions.length} عملية)`, width - 64, y);
  y += 22;

  const drawTableHeader = (targetCtx: CanvasRenderingContext2D, startY: number) => {
    targetCtx.fillStyle = '#eef2f0';
    targetCtx.fillRect(64, startY, width - 128, 44);
    targetCtx.fillStyle = '#334155';
    targetCtx.font = 'bold 19px "IBM Plex Sans Arabic", sans-serif';
    targetCtx.textAlign = 'right';
    targetCtx.fillText('التاريخ', width - 80, startY + 29);
    targetCtx.fillText('النوع', width - 250, startY + 29);
    targetCtx.fillText('الحساب', width - 420, startY + 29);
    targetCtx.fillText('التصنيف / التفاصيل', width - 640, startY + 29);
    targetCtx.textAlign = 'left';
    targetCtx.fillText('المبلغ', 80, startY + 29);
  };

  drawTableHeader(ctx, y);
  y += 44;

  let activeCtx = ctx;
  const txLimit = Math.min(data.transactions.length, 60);
  for (let i = 0; i < txLimit; i++) {
    if (y > height - 90) {
      const next = makePage();
      canvases.push(next.canvas);
      activeCtx = next.ctx;
      y = 70;
      drawTableHeader(activeCtx, y);
      y += 44;
    }

    const tx = data.transactions[i];
    if (i % 2 === 1) {
      activeCtx.fillStyle = '#fafcfb';
      activeCtx.fillRect(64, y, width - 128, 42);
    }

    const accName = data.accountsMap.get(tx.accountId)?.name || '—';
    const catName = tx.categoryId ? data.categoriesMap.get(tx.categoryId)?.name : '';
    const desc = [catName, tx.notes, tx.person].filter(Boolean).join(' · ') || '—';

    activeCtx.fillStyle = '#334155';
    activeCtx.font = '18px "IBM Plex Sans Arabic", sans-serif';
    activeCtx.textAlign = 'right';
    activeCtx.fillText(tx.date, width - 80, y + 28);
    activeCtx.fillText(getTransactionKindLabelArabic(tx.kind), width - 250, y + 28);
    activeCtx.fillText(accName.slice(0, 18), width - 420, y + 28);
    activeCtx.fillText(desc.slice(0, 32), width - 640, y + 28);

    activeCtx.textAlign = 'left';
    activeCtx.fillStyle =
      tx.kind === 'income' ? '#059669' : tx.kind === 'expense' ? '#dc2626' : '#0f172a';
    activeCtx.font = 'bold 18px "IBM Plex Sans Arabic", sans-serif';
    activeCtx.fillText(formatPiastres(tx.amount), 80, y + 28);

    y += 42;
  }

  return canvases;
}

export function exportReportAsPNG(
  data: ReportData,
  filename = `feloosy-report-${getTodayISO()}.png`
): void {
  const pages = renderReportPagesToCanvases(data);
  pages[0].toBlob((blob) => {
    if (blob) triggerBlobDownload(blob, filename);
  }, 'image/png');
}

/**
 * Generates a valid multi-page binary PDF embedding the crisp high-DPI Arabic canvas pages as JPEG streams.
 * Guarantees 100% offline execution with perfect Arabic RTL text shaping.
 */
export function exportReportAsPDF(
  data: ReportData,
  filename = `feloosy-report-${getTodayISO()}.pdf`
): void {
  const pages = renderReportPagesToCanvases(data);
  const jpegDataList = pages.map((canvas) => {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const b64 = dataUrl.split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, width: canvas.width, height: canvas.height };
  });

  const pdfBytes = buildMultiPageJpegPDF(jpegDataList);
  const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
  triggerBlobDownload(blob, filename);
}

function buildMultiPageJpegPDF(
  images: Array<{ bytes: Uint8Array; width: number; height: number }>
): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr('%PDF-1.4\n');

  const pageIds = images.map((_, i) => 3 + i * 3);

  // Obj 1: Catalog
  offsets.push(bytePos);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets.push(bytePos);
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${images.length} >>\nendobj\n`
  );

  // A4 dimensions in PDF points (595.28 x 841.89)
  const ptW = 595.28;
  const ptH = 841.89;

  images.forEach((img, i) => {
    const pageId = 3 + i * 3;
    const contentId = pageId + 1;
    const imgId = pageId + 2;

    // Page Obj
    offsets.push(bytePos);
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    // Content stream Obj
    const contentStream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im${i} Do\nQ\n`;
    offsets.push(bytePos);
    pushStr(
      `${contentId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
    );

    // Image XObject
    offsets.push(bytePos);
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`
    );
    pushBytes(img.bytes);
    pushStr('\nendstream\nendobj\n');
  });

  // Cross-reference table
  const xrefPos = bytePos;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const result = new Uint8Array(bytePos);
  let cursor = 0;
  for (const c of chunks) {
    result.set(c, cursor);
    cursor += c.length;
  }
  return result;
}
