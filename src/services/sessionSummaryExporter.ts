/**
 * ============================================================
 * 📁 الملف: src/services/sessionSummaryExporter.ts
 * الوظيفة: تصدير «ملخص جلسة العمل» بصيغ (.md / .txt / .html / .doc) + نسخ + طباعة A4 RTL
 * ملاحظة: بدون استخدام window.open أو alert/confirm/prompt أو أي APIs محظورة
 * ============================================================
 */

import { markdownToSafeHtml } from "./legalDocExporter";
import { universalPrint } from "../utils/printHelper";

const DEFAULT_BASE_NAME = "medo_session_summary";
const DEFAULT_TITLE = "ملخص جلسة العمل — 26 ديسمبر 2026";

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, "");
}

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeFileBase(name: string): string {
  return (
    String(name || DEFAULT_BASE_NAME)
      .trim()
      .replace(/[^\w\u0600-\u06FF-]+/g, "_") || DEFAULT_BASE_NAME
  );
}

function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function buildPrintableHtmlDocument(title: string, contentMd: string): string {
  const safeTitle = escapeHtml(title || DEFAULT_TITLE);
  const bodyHtml = markdownToSafeHtml(contentMd);
  const today = new Date().toISOString().slice(0, 10);

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle}</title>
<style>
  @page {
    size: A4;
    margin: 1.5cm;
  }
  * {
    box-sizing: border-box;
  }
  body {
    font-family: 'Cairo', 'Tajawal', 'Segoe UI', Tahoma, Arial, sans-serif;
    direction: rtl;
    text-align: right;
    color: #0f172a;
    background: #ffffff;
    margin: 0;
    padding: 1.5cm;
    line-height: 1.85;
    font-size: 13px;
  }
  h1 {
    font-size: 20px;
    font-weight: 800;
    color: #0A192F;
    border-bottom: 2px solid #C9A227;
    padding-bottom: 8px;
    margin: 0 0 14px 0;
  }
  h2 {
    font-size: 15px;
    font-weight: 700;
    color: #112240;
    margin: 18px 0 8px 0;
    border-right: 3px solid #C9A227;
    padding-right: 8px;
  }
  h3 {
    font-size: 13.5px;
    font-weight: 700;
    color: #1E3A8A;
    margin: 12px 0 6px 0;
  }
  p {
    margin: 6px 0;
  }
  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    background: #f1f5f9;
    padding: 1px 4px;
    border-radius: 3px;
    font-size: 12px;
    direction: ltr;
    unicode-bidi: isolate;
  }
  .doc-num-item {
    margin: 5px 0;
    padding-right: 6px;
  }
  .doc-hr {
    border: none;
    border-top: 1px solid #cbd5e1;
    margin: 14px 0;
  }
  .doc-list {
    margin: 8px 0;
    padding-right: 22px;
  }
  .doc-list li {
    margin-bottom: 4px;
  }
  .doc-table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0;
    font-size: 12px;
  }
  .doc-table th,
  .doc-table td {
    border: 1px solid #94a3b8;
    padding: 7px 10px;
    text-align: right;
  }
  .doc-table th {
    background: #0A192F;
    color: #C9A227;
    font-weight: 700;
  }
  .doc-table tr:nth-child(even) td {
    background: #f8fafc;
  }
  .doc-footer {
    margin-top: 28px;
    padding-top: 10px;
    border-top: 1px solid #cbd5e1;
    font-size: 10px;
    color: #64748b;
    text-align: center;
  }
  @media print {
    body {
      padding: 0;
    }
  }
</style>
</head>
<body>
  ${bodyHtml}
  <div class="doc-footer">وثيقة ملخص جلسة العمل — ${safeTitle} — MeDo Cloud ERP — ${today}</div>
</body>
</html>`;
}

export function exportMD(
  content: string,
  filenameBase: string = DEFAULT_BASE_NAME
): void {
  const filename = `${sanitizeFileBase(filenameBase)}_${getDateStamp()}.md`;
  const blob = new Blob(["\uFEFF" + String(content || "")], {
    type: "text/markdown;charset=utf-8",
  });
  triggerBlobDownload(filename, blob);
}

export function exportTXT(
  content: string,
  filenameBase: string = DEFAULT_BASE_NAME
): void {
  const filename = `${sanitizeFileBase(filenameBase)}_${getDateStamp()}.txt`;
  const plain = String(content || "")
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/gm, "");
  const blob = new Blob(["\uFEFF" + plain], {
    type: "text/plain;charset=utf-8",
  });
  triggerBlobDownload(filename, blob);
}

export function exportHTML(
  content: string,
  title: string = DEFAULT_TITLE,
  filenameBase: string = DEFAULT_BASE_NAME
): void {
  const filename = `${sanitizeFileBase(filenameBase)}_${getDateStamp()}.html`;
  const html = buildPrintableHtmlDocument(title, content);
  const blob = new Blob(["\uFEFF" + html], {
    type: "text/html;charset=utf-8",
  });
  triggerBlobDownload(filename, blob);
}

export function exportDOC(
  content: string,
  title: string = DEFAULT_TITLE,
  filenameBase: string = DEFAULT_BASE_NAME
): void {
  const filename = `${sanitizeFileBase(filenameBase)}_${getDateStamp()}.doc`;
  const bodyHtml = markdownToSafeHtml(content);
  const safeTitle = escapeHtml(title);
  const wordHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40" lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  @page { size: A4; margin: 1.5cm; }
  body { font-family: 'Cairo', 'Tajawal', Arial, sans-serif; direction: rtl; text-align: right; line-height: 1.8; color: #0f172a; font-size: 12pt; }
  h1 { font-size: 16pt; color: #0A192F; border-bottom: 2px solid #C9A227; padding-bottom: 6px; }
  h2 { font-size: 13pt; color: #112240; margin-top: 14pt; border-right: 3px solid #C9A227; padding-right: 6pt; }
  h3 { font-size: 11.5pt; color: #1E3A8A; }
  code { font-family: Consolas, monospace; font-size: 10pt; background: #f1f5f9; padding: 1pt 3pt; }
  table { width: 100%; border-collapse: collapse; margin: 10pt 0; font-size: 10.5pt; }
  th, td { border: 1px solid #64748b; padding: 6pt 8pt; text-align: right; }
  th { background-color: #0A192F; color: #C9A227; }
</style>
</head>
<body dir="rtl">
${bodyHtml}
</body>
</html>`;

  const blob = new Blob(["\uFEFF" + wordHtml], {
    type: "application/msword;charset=utf-8",
  });
  triggerBlobDownload(filename, blob);
}

/**
 * طباعة A4 RTL معزولة باستخدام منطقة الطباعة (`id="owner-session-summary-print-area"`).
 */
export function printSummary(_content?: string, _title?: string): void {
  universalPrint("owner-session-summary-print-area");
}

export async function copyToClipboard(content: string): Promise<boolean> {
  const text = String(content || "");
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "true");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(ta);
  }
  return ok;
}
