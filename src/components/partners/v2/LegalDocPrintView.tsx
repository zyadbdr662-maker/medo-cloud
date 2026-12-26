import React from "react";

interface LegalDocPrintViewProps {
  title: string;
  category?: string;
  contentMd: string;
  companyName?: string;
  version?: number;
  statusLabel?: string;
  legalRef?: string;
}

/**
 * عارض Markdown آمن بـ React JSX (بدون dangerouslySetInnerHTML) لطباعة A4 والمعاينة.
 */
function renderInlineTokens(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={i} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={i} className="px-1 py-0.5 rounded bg-slate-200 text-slate-900 font-mono text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export const SafeMarkdownPreview: React.FC<{
  content: string;
  theme?: "dark" | "print";
}> = ({ content, theme = "dark" }) => {
  const isPrint = theme === "print";
  const lines = String(content || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed === "---" || trimmed === "***") {
      blocks.push(
        <hr
          key={`hr-${i}`}
          className={isPrint ? "my-3 border-slate-300" : "my-3 border-[#1E3A8A]/60"}
        />
      );
      i += 1;
      continue;
    }

    // Markdown Table
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const tableLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim().startsWith("|") &&
        lines[i].trim().endsWith("|")
      ) {
        tableLines.push(lines[i].trim());
        i += 1;
      }

      const parsedRows = tableLines
        .map((tl) =>
          tl
            .slice(1, -1)
            .split("|")
            .map((cell) => cell.trim())
        )
        .filter((cells) => !cells.every((c) => /^:?-{2,}:?$/.test(c)));

      if (parsedRows.length > 0) {
        const [headRow, ...bodyRows] = parsedRows;
        blocks.push(
          <div key={`tbl-${i}`} className="overflow-x-auto my-3">
            <table
              className={`w-full border-collapse text-xs ${
                isPrint ? "border border-slate-400 text-slate-900" : "border border-[#1E3A8A] text-slate-100"
              }`}
            >
              <thead>
                <tr className={isPrint ? "bg-[#0A192F] text-[#C9A227]" : "bg-[#0A192F] text-[#C9A227]"}>
                  {headRow.map((cell, cIdx) => (
                    <th
                      key={cIdx}
                      className={`px-3 py-2 text-right font-bold ${
                        isPrint ? "border border-slate-400" : "border border-[#1E3A8A]"
                      }`}
                    >
                      {renderInlineTokens(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((rowCells, rIdx) => (
                  <tr
                    key={rIdx}
                    className={
                      isPrint
                        ? rIdx % 2 === 1
                          ? "bg-slate-50"
                          : "bg-white"
                        : rIdx % 2 === 1
                        ? "bg-[#112240]/60"
                        : "bg-transparent"
                    }
                  >
                    {rowCells.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-3 py-2 text-right ${
                          isPrint ? "border border-slate-300" : "border border-[#1E3A8A]/60"
                        }`}
                      >
                        {renderInlineTokens(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // Bullet List
    if (/^[-*]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc list-inside space-y-1 my-2 pr-2">
          {listItems.map((item, idx) => (
            <li key={idx} className={isPrint ? "text-slate-900" : "text-slate-200"}>
              {renderInlineTokens(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className={`text-sm font-bold mt-3 mb-1 ${
            isPrint ? "text-slate-800" : "text-sky-300"
          }`}
        >
          {renderInlineTokens(trimmed.slice(4))}
        </h3>
      );
    } else if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className={`text-base font-extrabold mt-4 mb-2 pr-2 border-r-[3px] border-[#C9A227] ${
            isPrint ? "text-[#0A192F]" : "text-[#C9A227]"
          }`}
        >
          {renderInlineTokens(trimmed.slice(3))}
        </h2>
      );
    } else if (trimmed.startsWith("# ")) {
      blocks.push(
        <h1
          key={`h1-${i}`}
          className={`text-lg md:text-xl font-black pb-2 mb-3 border-b-2 border-[#C9A227] ${
            isPrint ? "text-[#0A192F]" : "text-white"
          }`}
        >
          {renderInlineTokens(trimmed.slice(2))}
        </h1>
      );
    } else {
      blocks.push(
        <p
          key={`p-${i}`}
          className={`my-1.5 leading-7 ${isPrint ? "text-slate-900" : "text-slate-200"}`}
        >
          {renderInlineTokens(trimmed)}
        </p>
      );
    }

    i += 1;
  }

  return <div className="space-y-0.5 text-xs md:text-sm leading-7">{blocks}</div>;
};

export const LegalDocPrintView: React.FC<LegalDocPrintViewProps> = ({
  title,
  category,
  contentMd,
  companyName = "مجموعة بن زياد التجارية",
  version = 1,
  statusLabel = "مسودة",
  legalRef,
}) => {
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div
      id="legal-doc-print-area"
      className="hidden print:block bg-white text-slate-900 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 1.5cm;
          }
          body * {
            visibility: hidden;
          }
          #legal-doc-print-area,
          #legal-doc-print-area * {
            visibility: visible;
          }
          #legal-doc-print-area {
            position: absolute;
            inset: 0;
            width: 100%;
            background: #ffffff !important;
            color: #0f172a !important;
            direction: rtl;
            text-align: right;
            font-family: 'Cairo', 'Tajawal', Arial, sans-serif;
          }
        }
      `}</style>

      {/* Official Header */}
      <div className="flex items-start justify-between border-b-2 border-[#0A192F] pb-3 mb-4">
        <div>
          <div className="text-lg font-black text-[#0A192F]">{companyName}</div>
          <div className="text-xs text-slate-600 mt-0.5">
            مكتبة وثائق الشراكة القانونية {category ? `· ${category}` : ""}
          </div>
          {legalRef && (
            <div className="text-[11px] text-slate-500 mt-0.5">المرجع: {legalRef}</div>
          )}
        </div>
        <div className="text-left text-[11px] text-slate-600 space-y-0.5">
          <div>العنوان: {title}</div>
          <div>التاريخ: {today}</div>
          <div>
            الإصدار: v{version} · الحالة: {statusLabel}
          </div>
        </div>
      </div>

      {/* Document Body */}
      <SafeMarkdownPreview content={contentMd} theme="print" />

      {/* Footer */}
      <div className="mt-8 pt-3 border-t border-slate-300 text-center text-[10px] text-slate-500">
        {companyName} — {title} — وثيقة رسمية صادرة بتاريخ {today} (الإصدار v{version})
      </div>
    </div>
  );
};
