/**
 * ============================================================
 * 📁 الملف: src/services/legalDocExporter.ts
 * الوظيفة: تصدير وثائق الشراكة بصيغ (.md / .txt / .html / .doc) + طباعة A4 RTL
 * ملاحظة: بدون استخدام window.open أو أي APIs محظورة
 * ============================================================
 */

import { universalPrint } from "../utils/printHelper";

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, "");
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInlineMarkdown(escapedLine: string): string {
  return escapedLine
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
}

/**
 * تحويل آمن ومبسط من Markdown إلى HTML للعرض والتصدير والطباعة (مع escape كامل ضد XSS).
 */
export function markdownToSafeHtml(markdown: string): string {
  const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let inList = false;
  let inTable = false;

  const closeList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };
  const closeTable = () => {
    if (inTable) {
      html.push("</tbody></table>");
      inTable = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      closeList();
      closeTable();
      continue;
    }

    if (trimmed === "---" || trimmed === "***") {
      closeList();
      closeTable();
      html.push('<hr class="doc-hr" />');
      continue;
    }

    // Markdown Table detection
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      closeList();
      const cells = trimmed
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());

      const isSeparator = cells.every((c) => /^:?-{2,}:?$/.test(c));
      if (isSeparator) continue;

      if (!inTable) {
        inTable = true;
        html.push('<table class="doc-table"><thead><tr>');
        cells.forEach((c) => {
          html.push(`<th>${formatInlineMarkdown(escapeHtml(c))}</th>`);
        });
        html.push("</tr></thead><tbody>");
      } else {
        html.push("<tr>");
        cells.forEach((c) => {
          html.push(`<td>${formatInlineMarkdown(escapeHtml(c))}</td>`);
        });
        html.push("</tr>");
      }
      continue;
    }

    closeTable();

    if (trimmed.startsWith("### ")) {
      closeList();
      html.push(`<h3>${formatInlineMarkdown(escapeHtml(trimmed.slice(4)))}</h3>`);
    } else if (trimmed.startsWith("## ")) {
      closeList();
      html.push(`<h2>${formatInlineMarkdown(escapeHtml(trimmed.slice(3)))}</h2>`);
    } else if (trimmed.startsWith("# ")) {
      closeList();
      html.push(`<h1>${formatInlineMarkdown(escapeHtml(trimmed.slice(2)))}</h1>`);
    } else if (/^[-*]\s+/.test(trimmed)) {
      if (!inList) {
        inList = true;
        html.push('<ul class="doc-list">');
      }
      html.push(
        `<li>${formatInlineMarkdown(escapeHtml(trimmed.replace(/^[-*]\s+/, "")))}</li>`
      );
    } else if (/^\d+\.\s+/.test(trimmed)) {
      closeList();
      html.push(`<p class="doc-num-item">${formatInlineMarkdown(escapeHtml(trimmed))}</p>`);
    } else {
      closeList();
      html.push(`<p>${formatInlineMarkdown(escapeHtml(trimmed))}</p>`);
    }
  }

  closeList();
  closeTable();
  return html.join("\n");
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

function sanitizeFileBase(name: string): string {
  return String(name || "document")
    .trim()
    .replace(/[^\w\u0600-\u06FF-]+/g, "_");
}

function buildPrintableHtmlDocument(title: string, contentMd: string): string {
  const safeTitle = escapeHtml(title);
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
  <div class="doc-footer">وثيقة صادرة عن مكتبة وثائق الشراكة — ${safeTitle} — ${today}</div>
</body>
</html>`;
}

export function exportMD(docKey: string, content: string): void {
  const filename = `${sanitizeFileBase(docKey)}_${getDateStamp()}.md`;
  const blob = new Blob(["\uFEFF" + String(content || "")], {
    type: "text/markdown;charset=utf-8",
  });
  triggerBlobDownload(filename, blob);
}

export function exportTXT(docKey: string, content: string): void {
  const filename = `${sanitizeFileBase(docKey)}_${getDateStamp()}.txt`;
  const plain = String(content || "")
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/gm, "");
  const blob = new Blob(["\uFEFF" + plain], {
    type: "text/plain;charset=utf-8",
  });
  triggerBlobDownload(filename, blob);
}

export function exportHTML(docKey: string, content: string, title?: string): void {
  const filename = `${sanitizeFileBase(docKey)}_${getDateStamp()}.html`;
  const html = buildPrintableHtmlDocument(title || docKey, content);
  const blob = new Blob(["\uFEFF" + html], {
    type: "text/html;charset=utf-8",
  });
  triggerBlobDownload(filename, blob);
}

export function exportDOCX(docKey: string, content: string, title?: string): void {
  const filename = `${sanitizeFileBase(docKey)}_${getDateStamp()}.doc`;
  const bodyHtml = markdownToSafeHtml(content);
  const safeTitle = escapeHtml(title || docKey);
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
  h2 { font-size: 13pt; color: #112240; margin-top: 14pt; }
  h3 { font-size: 11.5pt; color: #1E3A8A; }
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
 * طباعة A4 RTL معزولة باستخدام LegalDocPrintView (`id="legal-doc-print-area"`).
 */
export function printDoc(_content?: string, _title?: string): void {
  universalPrint("legal-doc-print-area");
}
