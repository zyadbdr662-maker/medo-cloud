import React from "react";

interface InvoiceItem {
  id: number;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface SapInvoiceTemplateProps {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  status?: "PAID" | "PENDING" | "OVERDUE";
  companyName: string;
  companyCR?: string;
  companyTax?: string;
  companyAddress?: string;
  companyPhone?: string;
  clientName: string;
  clientCR?: string;
  clientTax?: string;
  clientAddress?: string;
  items: InvoiceItem[];
  subtotal: number;
  taxRate?: number;
  taxAmount?: number;
  total: number;
  currency?: string;
  notes?: string;
  logoUrl?: string;
}

const statusMap: Record<string, { label: string; color: string; bg: string; border: string }> = {
  PAID: { label: "مدفوع", color: "#10B981", bg: "#D1FAE5", border: "#10B981" },
  PENDING: { label: "معلق", color: "#F59E0B", bg: "#FEF3C7", border: "#F59E0B" },
  OVERDUE: { label: "متأخر", color: "#E11D48", bg: "#FFE4E6", border: "#E11D48" },
};

export const SapInvoiceTemplate: React.FC<SapInvoiceTemplateProps> = ({
  invoiceNumber,
  invoiceDate,
  dueDate,
  status = "PENDING",
  companyName,
  companyCR,
  companyTax,
  companyAddress,
  companyPhone,
  clientName,
  clientCR,
  clientTax,
  clientAddress,
  items,
  subtotal,
  taxRate = 0.05,
  taxAmount,
  total,
  currency = "ر.ي",
  notes,
  logoUrl,
}) => {
  const statusInfo = statusMap[status] || statusMap.PENDING;
  const calculatedTax = taxAmount ?? subtotal * taxRate;
  const calculatedTotal = total || subtotal + calculatedTax;

  // استرجاع اسم الشركة الحقيقي من localStorage تحت المفتاح medo_active_tenant_name لضمان عدم ظهور الـ slug
  const storedTenantName = typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_name") : null;
  const isSlug = (name?: string) => !name || name.startsWith("tenant-") || name.startsWith("demo-") || name.includes("_") || name.length < 2;
  const displayCompanyName = (!isSlug(companyName) ? companyName : (storedTenantName && !isSlug(storedTenantName) ? storedTenantName : null)) || companyName || "ميدو تك للحلول البرمجية";

  console.log("[SapInvoiceTemplate] Seller Company Name rendered:", displayCompanyName);

  return (
    <div id="printable-invoice" dir="rtl" className="sap-document max-w-4xl mx-auto my-8 print:my-0 print:bg-white print:text-black print:p-0">
      {/* Header */}
      <div className="sap-document-header flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-6">
        <div className="flex items-center gap-4">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className="max-h-16 max-w-[150px] object-contain" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-[#0A6ED1] flex items-center justify-center text-white font-black text-xl">
              MeDo
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold text-[#0A6ED1]">{displayCompanyName}</h1>
            <p className="text-xs text-slate-500 mt-0.5">MeDo Tech Cloud Solutions</p>
          </div>
        </div>
        <div className="text-left">
          <div className="text-2xl font-black text-[#0A6ED1]">فاتورة ضريبية</div>
          <div className="text-xs text-slate-500 mt-0.5">Tax Invoice</div>
          <div className="text-xs font-mono mt-1">#{invoiceNumber}</div>
        </div>
      </div>

      {/* Status Badge */}
      <div className="flex justify-end mb-6">
        <span
          className="px-4 py-2 rounded-full text-sm font-bold border-2"
          style={{
            color: statusInfo.color,
            backgroundColor: statusInfo.bg,
            borderColor: statusInfo.border,
          }}
        >
          ● {statusInfo.label}
        </span>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Seller */}
        <div className="bg-[#F5F6F7] rounded-xl p-5">
          <h3 className="text-xs font-bold text-[#0A6ED1] mb-3 uppercase tracking-wide">
            البائع / Seller
          </h3>
          <p className="font-bold text-slate-800">{displayCompanyName}</p>
          {companyCR && <p className="text-xs text-slate-600 mt-1">السجل التجاري: {companyCR}</p>}
          {companyTax && <p className="text-xs text-slate-600">الرقم الضريبي: {companyTax}</p>}
          {companyAddress && <p className="text-xs text-slate-600 mt-1">{companyAddress}</p>}
          {companyPhone && <p className="text-xs font-mono text-slate-600">{companyPhone}</p>}
        </div>

        {/* Buyer */}
        <div className="bg-[#F5F6F7] rounded-xl p-5">
          <h3 className="text-xs font-bold text-[#0A6ED1] mb-3 uppercase tracking-wide">
            العميل / Client
          </h3>
          <p className="font-bold text-slate-800">{clientName}</p>
          {clientCR && <p className="text-xs text-slate-600 mt-1">السجل التجاري: {clientCR}</p>}
          {clientTax && <p className="text-xs text-slate-600">الرقم الضريبي: {clientTax}</p>}
          {clientAddress && <p className="text-xs text-slate-600 mt-1">{clientAddress}</p>}
        </div>
      </div>

      {/* Dates */}
      <div className="grid grid-cols-3 gap-4 mb-6 text-center">
        <div className="bg-[#E0F2FE] rounded-xl p-3">
          <div className="text-[10px] text-slate-500 font-bold uppercase">تاريخ الإصدار</div>
          <div className="text-sm font-bold text-[#0A6ED1] font-mono mt-1">{invoiceDate}</div>
        </div>
        <div className="bg-[#FEF3C7] rounded-xl p-3">
          <div className="text-[10px] text-slate-500 font-bold uppercase">تاريخ الاستحقاق</div>
          <div className="text-sm font-bold text-[#B45309] font-mono mt-1">{dueDate || "-"}</div>
        </div>
        <div className="bg-[#D1FAE5] rounded-xl p-3">
          <div className="text-[10px] text-slate-500 font-bold uppercase">العملة</div>
          <div className="text-sm font-bold text-[#047857] font-mono mt-1">{currency}</div>
        </div>
      </div>

      {/* Items Table */}
      <table className="sap-document-table">
        <thead>
          <tr>
            <th style={{ width: "50px", textAlign: "center" }}>#</th>
            <th>الوصف / Description</th>
            <th style={{ width: "80px", textAlign: "center" }}>الكمية</th>
            <th style={{ width: "120px", textAlign: "left" }}>السعر</th>
            <th style={{ width: "120px", textAlign: "left" }}>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.id}>
              <td style={{ textAlign: "center", fontFamily: "monospace" }}>{idx + 1}</td>
              <td>{item.description}</td>
              <td style={{ textAlign: "center", fontFamily: "monospace" }}>{item.quantity}</td>
              <td style={{ textAlign: "left", fontFamily: "monospace" }}>{item.unitPrice.toLocaleString()}</td>
              <td style={{ textAlign: "left", fontFamily: "monospace", fontWeight: "bold" }}>{item.total.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="flex justify-end mt-6">
        <div className="w-full md:w-96">
          <div className="flex justify-between py-2 border-b border-slate-200">
            <span className="text-sm text-slate-600">المجموع الفرعي / Subtotal</span>
            <span className="text-sm font-bold text-slate-800 font-mono">
              {subtotal.toLocaleString()} {currency}
            </span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-200">
            <span className="text-sm text-slate-600">
              الضريبة ({(taxRate * 100).toFixed(0)}%) / VAT
            </span>
            <span className="text-sm font-bold text-slate-800 font-mono">
              {calculatedTax.toLocaleString()} {currency}
            </span>
          </div>
          <div className="flex justify-between py-3 mt-2 bg-[#0A6ED1] rounded-xl px-4">
            <span className="text-sm font-bold text-white">الإجمالي / Total</span>
            <span className="text-lg font-black text-white font-mono">
              {calculatedTotal.toLocaleString()} {currency}
            </span>
          </div>
        </div>
      </div>

      {/* Notes */}
      {notes && (
        <div className="mt-6 bg-[#FEF3C7] border-r-4 border-[#F59E0B] rounded-lg p-4">
          <div className="text-xs font-bold text-[#B45309] mb-1">📝 ملاحظات / Notes:</div>
          <p className="text-xs text-slate-700">{notes}</p>
        </div>
      )}

      {/* Footer */}
      <div className="sap-document-footer">
        <p className="font-bold text-slate-700">
          © 2026 MeDo ERP — ميدو تك ومجموعة بن زياد التجارية المحدودة
        </p>
        <p className="mt-1 font-mono text-[10px]">
          Generated by MeDo ERP v6.0 • support@medo-erp.com • +967 773 586 047
        </p>
      </div>
    </div>
  );
};

export default SapInvoiceTemplate;
