// @ts-ignore
import html2pdf from "html2pdf.js";

export interface StatementTransaction {
  id?: string;
  date?: string;
  createdAt?: string;
  description?: string;
  memo?: string;
  notes?: string;
  reference?: string;
  referenceNumber?: string;
  debit?: number;
  credit?: number;
  balance?: number;
  type?: string;
}

export interface StatementCompanyInfo {
  nameAr?: string;
  nameEn?: string;
  companyName?: string;
  phone?: string;
  address?: string;
  taxNumber?: string;
  commercialReg?: string;
  logo?: string;
  currencySymbol?: string;
}

/**
 * Format numeric value to Arabic locale money format
 */
function formatNumber(num: number): string {
  return (num || 0).toLocaleString("ar-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Generates an accounting-grade PDF file of a customer statement using html2pdf.js
 *
 * @param customerName Customer full name
 * @param transactions Array of ledger transactions
 * @param finalBalance Current closing balance
 * @param companyInfo Company / Organization metadata
 * @returns Promise<File> PDF file ready for Web Share API or download
 */
export async function generateCustomerStatementPdf(
  customerName: string,
  transactions: any[] = [],
  finalBalance: number = 0,
  companyInfo: StatementCompanyInfo = {}
): Promise<File> {
  const compName =
    companyInfo.nameAr ||
    companyInfo.companyName ||
    "ميدو تك للحلول البرمجية والمحاسبية";
  const compPhone = companyInfo.phone || "+967 773 586 047";
  const compAddress = companyInfo.address || "المركز الرئيسي - صنعاء";
  const compTax = companyInfo.taxNumber || "300123456700003";
  const compCr = companyInfo.commercialReg || "1010789456";
  const currency = companyInfo.currencySymbol || "ر.ي";

  const issueDate = new Date().toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const issueTime = new Date().toLocaleTimeString("ar-EG", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Calculate totals from transactions if available
  let calculatedDebit = 0;
  let calculatedCredit = 0;
  let runningBal = 0;

  const rowsWithBalance = transactions.map((t, index) => {
    const debit = Number(t.debit || 0);
    const credit = Number(t.credit || 0);
    calculatedDebit += debit;
    calculatedCredit += credit;
    runningBal += debit - credit;

    const rowBal = t.balance !== undefined ? Number(t.balance) : runningBal;
    const dateStr = t.date || t.createdAt || "-";
    const desc =
      t.description ||
      t.memo ||
      t.notes ||
      t.type ||
      t.reference ||
      t.referenceNumber ||
      "حركة مالية";

    return {
      index: index + 1,
      date: dateStr,
      description: desc,
      debit,
      credit,
      balance: rowBal,
    };
  });

  const finalBalValue =
    finalBalance !== undefined ? finalBalance : runningBal;
  const balanceState =
    finalBalValue > 0
      ? "رصيد مدين (مستحق لنا)"
      : finalBalValue < 0
      ? "رصيد دائن (مستحق للعميل)"
      : "الحساب متزن";
  const balanceColor =
    finalBalValue > 0 ? "#dc2626" : finalBalValue < 0 ? "#059669" : "#2563eb";

  // Build clean HTML document for rendering
  const container = document.createElement("div");
  container.id = `statement-pdf-${Date.now()}`;
  container.style.position = "fixed";
  container.style.top = "-9999px";
  container.style.left = "-9999px";
  container.style.width = "800px";
  container.style.padding = "32px 36px";
  container.style.backgroundColor = "#ffffff";
  container.style.color = "#0f172a";
  container.style.direction = "rtl";
  container.style.fontFamily = "'Cairo', 'Segoe UI', Tahoma, sans-serif";
  container.style.fontSize = "12px";
  container.style.lineHeight = "1.5";
  container.style.boxSizing = "border-box";

  container.innerHTML = `
    <div style="border-bottom: 2px solid #0284c7; padding-bottom: 16px; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <h1 style="margin: 0 0 6px 0; font-size: 22px; font-weight: 800; color: #0f172a;">${compName}</h1>
          <div style="font-size: 11px; color: #475569; line-height: 1.6;">
            <div>${compAddress} | هاتف: ${compPhone}</div>
            <div>الرقم الضريبي: <b>${compTax}</b> | السجل التجاري: <b>${compCr}</b></div>
          </div>
        </div>
        <div style="text-align: left; direction: ltr;">
          <div style="background: #0284c7; color: #ffffff; padding: 6px 14px; border-radius: 6px; font-weight: 700; font-size: 14px; display: inline-block;">
            كشف حساب عميل
          </div>
          <div style="font-size: 10px; color: #64748b; margin-top: 6px; direction: rtl; text-align: left;">
            تاريخ الإصدار: ${issueDate} (${issueTime})
          </div>
        </div>
      </div>
    </div>

    <!-- Customer & Summary Card -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px;">
        <div>
          <span style="font-size: 11px; color: #64748b;">اسم العميل المكرم:</span>
          <div style="font-size: 16px; font-weight: 700; color: #0f172a; margin-top: 2px;">${customerName || "عميل عام"}</div>
        </div>
        <div style="text-align: left;">
          <span style="font-size: 11px; color: #64748b;">الحالة المحاسبية:</span>
          <div style="font-size: 13px; font-weight: 700; color: ${balanceColor}; margin-top: 2px;">
            ${balanceState}
          </div>
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; gap: 12px;">
        <div style="flex: 1; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; text-align: center;">
          <div style="font-size: 11px; color: #64748b;">إجمالي الحركات المدينة</div>
          <div style="font-size: 14px; font-weight: 700; color: #dc2626; margin-top: 4px;">${formatNumber(calculatedDebit)} ${currency}</div>
        </div>
        <div style="flex: 1; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; text-align: center;">
          <div style="font-size: 11px; color: #64748b;">إجمالي الحركات الدائنة</div>
          <div style="font-size: 14px; font-weight: 700; color: #059669; margin-top: 4px;">${formatNumber(calculatedCredit)} ${currency}</div>
        </div>
        <div style="flex: 1.2; background: #ffffff; border: 2px solid ${balanceColor}; border-radius: 6px; padding: 10px; text-align: center;">
          <div style="font-size: 11px; color: #64748b;">الرصيد الختامي المستحق</div>
          <div style="font-size: 16px; font-weight: 800; color: ${balanceColor}; margin-top: 4px;">
            ${formatNumber(Math.abs(finalBalValue))} ${currency}
          </div>
        </div>
      </div>
    </div>

    <!-- Table of Transactions -->
    <div style="margin-bottom: 24px;">
      <table style="width: 100%; border-collapse: collapse; font-size: 11px; text-align: right;">
        <thead>
          <tr style="background-color: #0f172a; color: #ffffff;">
            <th style="padding: 8px 10px; border: 1px solid #0f172a; width: 40px; text-align: center;">#</th>
            <th style="padding: 8px 10px; border: 1px solid #0f172a; width: 85px;">التاريخ</th>
            <th style="padding: 8px 10px; border: 1px solid #0f172a;">البيان والتفاصيل</th>
            <th style="padding: 8px 10px; border: 1px solid #0f172a; width: 90px; text-align: center;">مدين (+)</th>
            <th style="padding: 8px 10px; border: 1px solid #0f172a; width: 90px; text-align: center;">دائن (-)</th>
            <th style="padding: 8px 10px; border: 1px solid #0f172a; width: 95px; text-align: center;">الرصيد</th>
          </tr>
        </thead>
        <tbody>
          ${
            rowsWithBalance.length === 0
              ? `<tr><td colspan="6" style="padding: 24px; text-align: center; color: #64748b; border: 1px solid #e2e8f0; background: #fafafa;">لا توجد حركات مسجلة للعميل خلال هذه الفترة</td></tr>`
              : rowsWithBalance
                  .map(
                    (row, idx) => `
            <tr style="background-color: ${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};">
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: center; color: #64748b;">${row.index}</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; font-weight: 600;">${row.date}</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; color: #1e293b;">${row.description}</td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: center; color: ${row.debit > 0 ? "#dc2626" : "#94a3b8"}; font-weight: 600;">
                ${row.debit > 0 ? formatNumber(row.debit) : "-"}
              </td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: center; color: ${row.credit > 0 ? "#059669" : "#94a3b8"}; font-weight: 600;">
                ${row.credit > 0 ? formatNumber(row.credit) : "-"}
              </td>
              <td style="padding: 7px 8px; border: 1px solid #cbd5e1; text-align: center; font-weight: 700; color: #0f172a;">
                ${formatNumber(row.balance)}
              </td>
            </tr>`
                  )
                  .join("")
          }
        </tbody>
        <tfoot>
          <tr style="background-color: #f1f5f9; font-weight: 700; border-top: 2px solid #0f172a;">
            <td colspan="3" style="padding: 9px 10px; border: 1px solid #cbd5e1; text-align: right;">المجموع الإجمالي والرصيد الختامي</td>
            <td style="padding: 9px 10px; border: 1px solid #cbd5e1; text-align: center; color: #dc2626;">${formatNumber(calculatedDebit)}</td>
            <td style="padding: 9px 10px; border: 1px solid #cbd5e1; text-align: center; color: #059669;">${formatNumber(calculatedCredit)}</td>
            <td style="padding: 9px 10px; border: 1px solid #cbd5e1; text-align: center; color: ${balanceColor}; font-size: 12px;">
              ${formatNumber(finalBalValue)} ${currency}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- Notes & Legal Terms -->
    <div style="background: #fafafa; border: 1px dashed #cbd5e1; border-radius: 6px; padding: 10px 14px; margin-bottom: 24px; font-size: 10px; color: #64748b; line-height: 1.6;">
      <div>• يعتبر هذا الكشف إشعاراً رسمياً بالرصيد القائم والمستحق حتى تاريخه.</div>
      <div>• يُرجى من العميل الكريم مراجعة تفاصيل الكشف ومطابقتها، وإبلاغنا بأي ملاحظات خلال سبعة (7) أيام عمل من تاريخ الاستلام، وإلا يُعد الرصيد مصادقاً عليه.</div>
      <div>• للدفع أو التسوية: يُرجى إيداع المبلغ بحسابات الشركة المعتمدة أو عبر مسؤول التحصيل وإرسال إشعار السداد.</div>
    </div>

    <!-- Signature & Stamp Section -->
    <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 30px; padding: 0 20px;">
      <div style="text-align: center; width: 180px;">
        <div style="font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 45px;">توقيع المحاسب المسؤول</div>
        <div style="border-top: 1px dotted #94a3b8; padding-top: 6px; font-size: 10px; color: #64748b;">إدارة الحسابات العامة</div>
      </div>

      <div style="text-align: center; width: 140px;">
        <div style="border: 2px dashed #0284c7; border-radius: 50%; width: 75px; height: 75px; margin: 0 auto 6px auto; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; color: #0284c7; line-height: 1.2;">
          الختم الرسمي<br />المعتمد
        </div>
      </div>

      <div style="text-align: center; width: 180px;">
        <div style="font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 45px;">اعتماد الإدارة المالية</div>
        <div style="border-top: 1px dotted #94a3b8; padding-top: 6px; font-size: 10px; color: #64748b;">المدير المالي</div>
      </div>
    </div>

    <div style="border-top: 1px solid #e2e8f0; margin-top: 24px; padding-top: 8px; text-align: center; font-size: 9px; color: #94a3b8;">
      تم إصدار هذا المستند آلياً عبر نظام MeDo ERP المتكامل لإدارة الموارد والمحاسبة السحابية
    </div>
  `;

  document.body.appendChild(container);

  try {
    const sanitizedName = (customerName || "عميل")
      .trim()
      .replace(/[/\\?%*:|"<>]/g, "-");
    const fileName = `كشف_حساب_${sanitizedName}_${Date.now()}.pdf`;

    const opt = {
      margin: [6, 6, 6, 6],
      filename: fileName,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
      },
      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      },
    };

    const worker = (html2pdf as any)().set(opt).from(container);

    let pdfBlob: Blob;
    if (typeof worker.output === "function") {
      pdfBlob = await worker.output("blob");
    } else if (typeof worker.outputPdf === "function") {
      pdfBlob = await worker.outputPdf("blob");
    } else {
      const pdf = await worker.toPdf().get("pdf");
      pdfBlob = pdf.output("blob");
    }

    return new File([pdfBlob], fileName, { type: "application/pdf" });
  } finally {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}
