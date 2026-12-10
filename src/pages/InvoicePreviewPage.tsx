import React from "react";
import { SapInvoiceTemplate } from "../components/documents/SapInvoiceTemplate";

export const InvoicePreviewPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#0A192F] p-4">
      <SapInvoiceTemplate
        invoiceNumber="INV-2026-001"
        invoiceDate="2026-10-13"
        dueDate="2026-11-13"
        status="PENDING"
        companyName="ميدو تك للحلول البرمجية"
        companyCR="CR-MEDO-2026"
        companyTax="300998877660003"
        companyAddress="صنعاء - اليمن"
        companyPhone="+967 773 586 047"
        clientName="شركة النور التجارية"
        clientCR="3892710"
        clientAddress="عدن - اليمن"
        items={[
          { id: 1, description: "ترخيص MeDo ERP - سنوي", quantity: 1, unitPrice: 500000, total: 500000 },
          { id: 2, description: "تدريب فريق العمل", quantity: 3, unitPrice: 50000, total: 150000 },
        ]}
        subtotal={650000}
        taxRate={0.05}
        total={682500}
        currency="ر.ي"
        notes="يُرجى السداد خلال 30 يوماً من تاريخ الإصدار."
      />
    </div>
  );
};

export default InvoicePreviewPage;
