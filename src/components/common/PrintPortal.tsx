import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface PrintPortalProps {
  children: React.ReactNode;
  title?: string;
  isOpen?: boolean;
}

export const PrintPortal: React.FC<PrintPortalProps> = ({
  children,
  title,
  isOpen = true,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!mounted || !isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div id="printable-invoice" className="print-portal-container" dir="rtl">
      <style>
        {`
          /* إخفاء المكون على الشاشة العادية */
          @media screen {
            .print-portal-container { display: none !important; }
          }
          /* تنسيقات الطباعة المعزولة المتوافقة مع الهاتف وسطح المكتب */
          @media print {
            @page { size: auto; margin: 10mm; }
            html, body {
              background: #ffffff !important;
              background-color: #ffffff !important;
              color: #000000 !important;
              height: auto !important;
              min-height: 0 !important;
              overflow: visible !important;
              visibility: visible !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            body > #root {
              display: none !important;
            }
            .print-portal-container,
            #printable-invoice {
              display: block !important;
              position: static !important;
              visibility: visible !important;
              width: 100% !important;
              max-width: 100% !important;
              height: auto !important;
              margin: 0 !important;
              padding: 10px !important;
              background: #ffffff !important;
              background-color: #ffffff !important;
              color: #000000 !important;
              font-family: 'Cairo', 'Tajawal', 'Tahoma', sans-serif !important;
            }
            .print-portal-container *,
            #printable-invoice * {
              visibility: visible !important;
              color: #000000 !important;
              background: transparent !important;
              border-color: #000000 !important;
              text-shadow: none !important;
              box-shadow: none !important;
            }
            .print-hide,
            .print\\:hidden {
              display: none !important;
            }
          }
        `}
      </style>
      <div className="print-content w-full">
        {title && (
          <h1 className="text-center font-bold text-2xl mb-4 border-b-2 border-black pb-2">
            {title}
          </h1>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
};

export interface PrintableInvoiceItem {
  name: string;
  quantity: number | string;
  unitPrice?: number | string;
  totalPrice: number | string;
}

export interface PrintableInvoiceTemplateProps {
  companyName: string;
  documentTitle?: string;
  invoiceNumber: string;
  partyLabel?: string;
  partyName?: string;
  paymentMethod?: string;
  date?: string;
  taxNumber?: string | null;
  phone?: string | null;
  items: PrintableInvoiceItem[];
  discount?: number | string;
  totalAmount: number | string;
  notes?: string | null;
}

export const PrintableInvoiceTemplate: React.FC<PrintableInvoiceTemplateProps> = ({
  companyName,
  documentTitle = "فاتورة ضريبية / مبيعات",
  invoiceNumber,
  partyLabel = "العميل / الطرف",
  partyName,
  paymentMethod,
  date,
  taxNumber,
  phone,
  items,
  discount,
  totalAmount,
  notes,
}) => {
  return (
    <div className="max-w-2xl mx-auto bg-white text-black p-4 space-y-4" dir="rtl">
      <div className="text-center border-b-2 border-black pb-3 space-y-1">
        <h2 className="text-xl font-bold">{companyName}</h2>
        {taxNumber && <p className="text-xs">الرقم الضريبي: {taxNumber}</p>}
        {phone && <p className="text-xs">الهاتف: {phone}</p>}
        <p className="text-sm font-bold pt-1">
          {documentTitle} — رقم: {invoiceNumber}
        </p>
      </div>

      <div className="text-xs space-y-1 border-b border-black pb-2">
        {partyName && (
          <div className="flex justify-between">
            <span>{partyLabel}:</span>
            <span className="font-semibold">{partyName}</span>
          </div>
        )}
        {paymentMethod && (
          <div className="flex justify-between">
            <span>طريقة الدفع:</span>
            <span>{paymentMethod}</span>
          </div>
        )}
        {date && (
          <div className="flex justify-between">
            <span>التاريخ:</span>
            <span className="font-mono">{date}</span>
          </div>
        )}
      </div>

      <table className="w-full text-right text-xs border-collapse">
        <thead>
          <tr className="border-b-2 border-black">
            <th className="py-1.5">الصنف / البيان</th>
            <th className="py-1.5 text-center">الكمية</th>
            <th className="py-1.5 text-center">السعر</th>
            <th className="py-1.5 text-left">الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={`${item.name}-${idx}`} className="border-b border-black/30">
              <td className="py-1.5">{item.name}</td>
              <td className="py-1.5 text-center font-mono">{item.quantity}</td>
              <td className="py-1.5 text-center font-mono">
                {item.unitPrice !== undefined ? item.unitPrice : "-"}
              </td>
              <td className="py-1.5 text-left font-mono font-semibold">{item.totalPrice}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border-t-2 border-black pt-2 space-y-1 text-xs">
        {discount !== undefined && (
          <div className="flex justify-between">
            <span>الخصم:</span>
            <span className="font-mono">{discount}</span>
          </div>
        )}
        <div className="flex justify-between text-base font-bold pt-1 border-t border-black">
          <span>الإجمالي النهائي:</span>
          <span className="font-mono">{totalAmount}</span>
        </div>
        {notes && (
          <div className="pt-2 text-xs border-t border-dashed border-black">
            <span className="font-semibold">ملاحظات: </span>
            <span>{notes}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export function triggerPortalPrint(
  setIsPrintMode: (active: boolean) => void,
  delayMs: number = 500
): void {
  setIsPrintMode(true);
  if (typeof window === "undefined") return;

  let finished = false;
  const cleanup = () => {
    if (finished) return;
    finished = true;
    window.removeEventListener("afterprint", cleanup);
    setIsPrintMode(false);
  };

  window.addEventListener("afterprint", cleanup);
  setTimeout(() => {
    try {
      window.print();
    } finally {
      // Fallback cleanup for mobile WebViews where afterprint may not fire
      setTimeout(cleanup, 4000);
    }
  }, delayMs);
}

export default PrintPortal;
