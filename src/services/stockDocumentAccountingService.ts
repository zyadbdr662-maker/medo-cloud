import { journalService } from "./journalService";
import { getUserDefaultBranchId } from "./branchAccountingService";
import { CurrencyCode, JournalEntry, JournalLine } from "../types/erp";

export type StockIssueCategory = "EXPENSE" | "DAMAGED" | "SAMPLE";

export interface StockDocumentAccountingLineItem {
  itemId: string;
  itemCode: string;
  itemNameAr: string;
  quantity: number;
  unitCost: number;
}

export interface IssueJournalParams {
  tenantSlug: string;
  docNumber: string;
  date: string;
  warehouseName: string;
  issueType: StockIssueCategory;
  totalAmount: number;
  notes?: string;
  currency?: CurrencyCode;
  branchId?: string;
}

export interface TransferJournalParams {
  tenantSlug: string;
  docNumber: string;
  date: string;
  fromWarehouse: string;
  toWarehouse: string;
  totalAmount: number;
  notes?: string;
  currency?: CurrencyCode;
  branchId?: string;
}

export interface AdjustmentJournalParams {
  tenantSlug: string;
  docNumber: string;
  date: string;
  warehouseName: string;
  adjustmentType: "SURPLUS" | "DEFICIT";
  totalAmount: number;
  notes?: string;
  currency?: CurrencyCode;
  branchId?: string;
}

export interface StockAccountingResult {
  success: boolean;
  journalEntryId?: string;
  entryNumber?: string;
  erpJournalEntry?: JournalEntry;
  error?: string;
}

function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function buildErpJournalEntry(params: {
  id: string;
  entryNumber: string;
  date: string;
  description: string;
  reference: string;
  currency: CurrencyCode;
  branchId: string;
  debitAccount: { code: string; nameAr: string };
  creditAccount: { code: string; nameAr: string };
  amount: number;
  debitMemo: string;
  creditMemo: string;
}): JournalEntry {
  const lineDebit: JournalLine = {
    id: `jl-d-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    accountId: params.debitAccount.code,
    accountCode: params.debitAccount.code,
    accountNameAr: params.debitAccount.nameAr,
    accountName: params.debitAccount.nameAr,
    debit: params.amount,
    credit: 0,
    postingKey: "40",
    currency: params.currency,
    exchangeRate: 1,
    branchId: params.branchId,
    memo: params.debitMemo,
    description: params.debitMemo,
  };

  const lineCredit: JournalLine = {
    id: `jl-c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    accountId: params.creditAccount.code,
    accountCode: params.creditAccount.code,
    accountNameAr: params.creditAccount.nameAr,
    accountName: params.creditAccount.nameAr,
    debit: 0,
    credit: params.amount,
    postingKey: "50",
    currency: params.currency,
    exchangeRate: 1,
    branchId: params.branchId,
    memo: params.creditMemo,
    description: params.creditMemo,
  };

  return {
    id: params.id,
    entryNumber: params.entryNumber,
    date: params.date,
    period: params.date.slice(0, 7),
    type: "ADJUSTMENT",
    reference: params.reference,
    description: params.description,
    status: "POSTED",
    currency: params.currency,
    branchId: params.branchId,
    totalDebit: params.amount,
    totalCredit: params.amount,
    isBalanced: true,
    lines: [lineDebit, lineCredit],
    createdBy: "النظام المخزني الآلي",
    createdAt: new Date().toISOString(),
  };
}

function getIssueDebitAccount(issueType: StockIssueCategory): { code: string; nameAr: string; label: string } {
  switch (issueType) {
    case "DAMAGED":
      return {
        code: "5315",
        nameAr: "خسائر التالف والهالك المخزني",
        label: "صرف تالف وهالك",
      };
    case "SAMPLE":
      return {
        code: "5220",
        nameAr: "مصروف عينات وهدايا ترويجية",
        label: "صرف عينة",
      };
    case "EXPENSE":
    default:
      return {
        code: "5110",
        nameAr: "تكلفة البضاعة والمواد المنصرفة / مصروف تشغيلي",
        label: "صرف مصروف تشغيلي",
      };
  }
}

export async function createJournalEntryForIssue(
  params: IssueJournalParams
): Promise<StockAccountingResult> {
  const amount = roundMoney(params.totalAmount);
  if (amount <= 0) {
    return { success: false, error: "قيمة القيد يجب أن تكون أكبر من صفر" };
  }

  const tenantSlug = (params.tenantSlug || "medo-tech").trim().toLowerCase();
  const currency: CurrencyCode = params.currency || "YER_SANAA";
  const branchId = params.branchId || getUserDefaultBranchId(tenantSlug);
  const debitAcc = getIssueDebitAccount(params.issueType);
  const creditAcc = {
    code: "1210",
    nameAr: `المخزون السلعي (${params.warehouseName || "المستودع الرئيسي"})`,
  };

  const entryNumber = `JE-ISS-${params.docNumber}`;
  const description = `إذن صرف مخزني (${debitAcc.label}) رقم ${params.docNumber}${
    params.notes ? ` - ${params.notes}` : ""
  }`;

  const supabaseLines = [
    {
      account_code: debitAcc.code,
      account_name: debitAcc.nameAr,
      debit: amount,
      credit: 0,
      description,
    },
    {
      account_code: creditAcc.code,
      account_name: creditAcc.nameAr,
      debit: 0,
      credit: amount,
      description,
    },
  ];

  // التحقق الصارم من توازن القيد (مدين = دائن)
  const totalDebit = roundMoney(supabaseLines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(supabaseLines.reduce((s, l) => s + l.credit, 0));
  if (totalDebit !== totalCredit) {
    return { success: false, error: "فشل التحقق: القيد المحاسبي غير متوازن" };
  }

  const res = await journalService.createJournalEntry(
    {
      tenant_slug: tenantSlug,
      branch_id: branchId,
      entry_number: entryNumber,
      date: params.date,
      description,
      total_debit: totalDebit,
      total_credit: totalCredit,
      status: "posted",
      reference: params.docNumber,
      currency,
    },
    supabaseLines
  );

  const journalEntryId = res.data?.entry?.id || `je-iss-${Date.now()}`;
  const erpJournalEntry = buildErpJournalEntry({
    id: journalEntryId,
    entryNumber,
    date: params.date,
    description,
    reference: params.docNumber,
    currency,
    branchId,
    debitAccount: debitAcc,
    creditAccount: creditAcc,
    amount,
    debitMemo: description,
    creditMemo: `خصم من ${creditAcc.nameAr}`,
  });

  if (res.error) {
    return {
      success: false,
      journalEntryId,
      entryNumber,
      erpJournalEntry,
      error: res.error?.message || "تعذر حفظ القيد في قاعدة البيانات السحابية",
    };
  }

  return {
    success: true,
    journalEntryId,
    entryNumber,
    erpJournalEntry,
  };
}

export async function createJournalEntryForTransfer(
  params: TransferJournalParams
): Promise<StockAccountingResult> {
  const amount = roundMoney(params.totalAmount);
  if (amount <= 0) {
    return { success: false, error: "قيمة التحويل يجب أن تكون أكبر من صفر" };
  }

  const tenantSlug = (params.tenantSlug || "medo-tech").trim().toLowerCase();
  const currency: CurrencyCode = params.currency || "YER_SANAA";
  const branchId = params.branchId || getUserDefaultBranchId(tenantSlug);
  const debitAcc = {
    code: "1212",
    nameAr: `مخزون مستلم (${params.toWarehouse})`,
  };
  const creditAcc = {
    code: "1211",
    nameAr: `مخزون مرسل (${params.fromWarehouse})`,
  };

  const entryNumber = `JE-TRF-${params.docNumber}`;
  const description = `إذن تحويل مخزني رقم ${params.docNumber} من (${params.fromWarehouse}) إلى (${params.toWarehouse})${
    params.notes ? ` - ${params.notes}` : ""
  }`;

  const supabaseLines = [
    {
      account_code: debitAcc.code,
      account_name: debitAcc.nameAr,
      debit: amount,
      credit: 0,
      description,
    },
    {
      account_code: creditAcc.code,
      account_name: creditAcc.nameAr,
      debit: 0,
      credit: amount,
      description,
    },
  ];

  const totalDebit = roundMoney(supabaseLines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(supabaseLines.reduce((s, l) => s + l.credit, 0));
  if (totalDebit !== totalCredit) {
    return { success: false, error: "فشل التحقق: قيد التحويل غير متوازن" };
  }

  const res = await journalService.createJournalEntry(
    {
      tenant_slug: tenantSlug,
      branch_id: branchId,
      entry_number: entryNumber,
      date: params.date,
      description,
      total_debit: totalDebit,
      total_credit: totalCredit,
      status: "posted",
      reference: params.docNumber,
      currency,
    },
    supabaseLines
  );

  const journalEntryId = res.data?.entry?.id || `je-trf-${Date.now()}`;
  const erpJournalEntry = buildErpJournalEntry({
    id: journalEntryId,
    entryNumber,
    date: params.date,
    description,
    reference: params.docNumber,
    currency,
    branchId,
    debitAccount: debitAcc,
    creditAccount: creditAcc,
    amount,
    debitMemo: `استلام بضاعة في ${params.toWarehouse}`,
    creditMemo: `إرسال بضاعة من ${params.fromWarehouse}`,
  });

  if (res.error) {
    return {
      success: false,
      journalEntryId,
      entryNumber,
      erpJournalEntry,
      error: res.error?.message || "تعذر حفظ قيد التحويل في قاعدة البيانات",
    };
  }

  return {
    success: true,
    journalEntryId,
    entryNumber,
    erpJournalEntry,
  };
}

export async function createJournalEntryForAdjustment(
  params: AdjustmentJournalParams
): Promise<StockAccountingResult> {
  const amount = roundMoney(Math.abs(params.totalAmount));
  if (amount <= 0) {
    return { success: false, error: "قيمة التسوية يجب أن تكون أكبر من صفر" };
  }

  const tenantSlug = (params.tenantSlug || "medo-tech").trim().toLowerCase();
  const currency: CurrencyCode = params.currency || "YER_SANAA";
  const branchId = params.branchId || getUserDefaultBranchId(tenantSlug);
  const isSurplus = params.adjustmentType === "SURPLUS";

  const debitAcc = isSurplus
    ? {
        code: "1210",
        nameAr: `المخزون السلعي (${params.warehouseName || "المستودع الرئيسي"})`,
      }
    : {
        code: "5310",
        nameAr: "خسائر وعجز جرد المخزون",
      };

  const creditAcc = isSurplus
    ? {
        code: "4210",
        nameAr: "إيرادات فروقات الجرد والزيادة",
      }
    : {
        code: "1210",
        nameAr: `المخزون السلعي (${params.warehouseName || "المستودع الرئيسي"})`,
      };

  const entryNumber = `JE-ADJ-${params.docNumber}${isSurplus ? "-S" : "-D"}`;
  const description = `تسوية جرد مخزني (${isSurplus ? "فائض جرد" : "عجز جرد"}) رقم ${params.docNumber}${
    params.notes ? ` - ${params.notes}` : ""
  }`;

  const supabaseLines = [
    {
      account_code: debitAcc.code,
      account_name: debitAcc.nameAr,
      debit: amount,
      credit: 0,
      description,
    },
    {
      account_code: creditAcc.code,
      account_name: creditAcc.nameAr,
      debit: 0,
      credit: amount,
      description,
    },
  ];

  const totalDebit = roundMoney(supabaseLines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(supabaseLines.reduce((s, l) => s + l.credit, 0));
  if (totalDebit !== totalCredit) {
    return { success: false, error: "فشل التحقق: قيد التسوية غير متوازن" };
  }

  const res = await journalService.createJournalEntry(
    {
      tenant_slug: tenantSlug,
      branch_id: branchId,
      entry_number: entryNumber,
      date: params.date,
      description,
      total_debit: totalDebit,
      total_credit: totalCredit,
      status: "posted",
      reference: params.docNumber,
      currency,
    },
    supabaseLines
  );

  const journalEntryId = res.data?.entry?.id || `je-adj-${Date.now()}`;
  const erpJournalEntry = buildErpJournalEntry({
    id: journalEntryId,
    entryNumber,
    date: params.date,
    description,
    reference: params.docNumber,
    currency,
    branchId,
    debitAccount: debitAcc,
    creditAccount: creditAcc,
    amount,
    debitMemo: description,
    creditMemo: description,
  });

  if (res.error) {
    return {
      success: false,
      journalEntryId,
      entryNumber,
      erpJournalEntry,
      error: res.error?.message || "تعذر حفظ قيد التسوية في قاعدة البيانات",
    };
  }

  return {
    success: true,
    journalEntryId,
    entryNumber,
    erpJournalEntry,
  };
}

export const stockDocumentAccountingService = {
  createJournalEntryForIssue,
  createJournalEntryForTransfer,
  createJournalEntryForAdjustment,
};

export default stockDocumentAccountingService;
