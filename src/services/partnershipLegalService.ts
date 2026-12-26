import { sharedSupabaseClient } from "../lib/supabaseClient";
import { LegalDocCategory, LegalDocDefinition } from "../data/partnershipLegalDocuments";
import {
  ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE,
  BADR_PARTNERSHIP_DEBT,
  DEFAULT_MANAGEMENT_FEE_PERCENT,
  DEFAULT_RENT_EXPENSE,
  DEFAULT_SALARY_EXPENSES,
  DEFAULT_SHARE_VALUES,
  DEFAULT_TOTAL_SHARES,
  fetchPartnershipCapitalEntries,
  fetchPartnershipFiscalYears,
  fetchPartnershipPartners,
  formatPartnershipError,
  formatYER,
  getActivePartnershipSlug,
} from "./partnershipV2Service";
import { TenantIsolationService } from "./tenantIsolationService";

/**
 * ============================================================
 * 📁 الملف: src/services/partnershipLegalService.ts
 * الوظيفة: طبقة Supabase لمكتبة وثائق الشراكة القانونية
 * العزل: كل استعلام يحتوي على .eq("tenant_slug", tenantSlug)
 * ============================================================
 */

export type LegalDocStatus = "draft" | "approved" | "archived";

export interface SavedLegalDocument {
  id?: string;
  tenant_slug: string;
  doc_key: string;
  title: string;
  category: LegalDocCategory;
  content_md: string;
  fields_data: Record<string, string>;
  status: LegalDocStatus;
  notes?: string | null;
  version: number;
  updated_at?: string;
  created_at?: string;
}

export interface SaveLegalDocPayload {
  docKey: string;
  title: string;
  category: LegalDocCategory;
  content_md: string;
  fields_data: Record<string, string>;
  status: LegalDocStatus;
  notes?: string;
}

function resolveSlug(tenantSlug?: string): string {
  return (tenantSlug || getActivePartnershipSlug() || "medo-tech")
    .trim()
    .toLowerCase();
}

export async function listDocs(tenantSlug?: string): Promise<SavedLegalDocument[]> {
  const activeSlug = resolveSlug(tenantSlug);
  const { data, error } = await sharedSupabaseClient
    .from("partnership_legal_documents")
    .select("*")
    .eq("tenant_slug", activeSlug)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر جلب مكتبة وثائق الشراكة القانونية", error)
    );
  }
  return (data || []) as SavedLegalDocument[];
}

export async function loadDoc(
  docKey: string,
  tenantSlug?: string
): Promise<SavedLegalDocument | null> {
  const activeSlug = resolveSlug(tenantSlug);
  const { data, error } = await sharedSupabaseClient
    .from("partnership_legal_documents")
    .select("*")
    .eq("tenant_slug", activeSlug)
    .eq("doc_key", docKey)
    .maybeSingle();

  if (error) {
    throw new Error(
      formatPartnershipError(`تعذر تحميل الوثيقة (${docKey})`, error)
    );
  }
  return (data as SavedLegalDocument | null) || null;
}

export async function saveDoc(
  payload: SaveLegalDocPayload,
  tenantSlug?: string
): Promise<SavedLegalDocument> {
  const activeSlug = resolveSlug(tenantSlug);

  // Read existing version to increment cleanly
  const existing = await loadDoc(payload.docKey, activeSlug);
  const nextVersion = existing ? Number(existing.version || 1) + 1 : 1;
  const nowIso = new Date().toISOString();

  const record = {
    tenant_slug: activeSlug,
    doc_key: payload.docKey,
    title: payload.title,
    category: payload.category,
    content_md: payload.content_md,
    fields_data: payload.fields_data || {},
    status: payload.status,
    notes: payload.notes ?? null,
    version: nextVersion,
    updated_at: nowIso,
  };

  const { data, error } = await sharedSupabaseClient
    .from("partnership_legal_documents")
    .upsert(record, { onConflict: "tenant_slug,doc_key" })
    .select()
    .single();

  if (!error && data) {
    return data as SavedLegalDocument;
  }

  // Fallback if composite unique constraint has a different definition
  if (existing?.id) {
    const upd = await sharedSupabaseClient
      .from("partnership_legal_documents")
      .update(record)
      .eq("tenant_slug", activeSlug)
      .eq("doc_key", payload.docKey)
      .select()
      .single();
    if (upd.error) {
      throw new Error(
        formatPartnershipError(`تعذر تحديث الوثيقة (${payload.title})`, upd.error)
      );
    }
    return upd.data as SavedLegalDocument;
  }

  const ins = await sharedSupabaseClient
    .from("partnership_legal_documents")
    .insert(record)
    .select()
    .single();
  if (ins.error) {
    throw new Error(
      formatPartnershipError(`تعذر حفظ الوثيقة (${payload.title})`, ins.error)
    );
  }
  return ins.data as SavedLegalDocument;
}

export async function deleteDoc(
  docKey: string,
  tenantSlug?: string
): Promise<void> {
  const activeSlug = resolveSlug(tenantSlug);
  const { error } = await sharedSupabaseClient
    .from("partnership_legal_documents")
    .delete()
    .eq("tenant_slug", activeSlug)
    .eq("doc_key", docKey);

  if (error) {
    throw new Error(
      formatPartnershipError(`تعذر حذف الوثيقة (${docKey})`, error)
    );
  }
}

/**
 * تعبئة تلقائية لحقول الوثيقة من بيانات الشراكة الفعلية في Supabase:
 * partnership_partners + partnership_fiscal_years + partnership_capital_entries
 */
export async function autoFillFromPartnership(
  docDef: LegalDocDefinition,
  tenantSlug?: string
): Promise<Record<string, string>> {
  const activeSlug = resolveSlug(tenantSlug);

  const [partners, fiscalYears, capitalEntries] = await Promise.all([
    fetchPartnershipPartners(activeSlug),
    fetchPartnershipFiscalYears(activeSlug),
    fetchPartnershipCapitalEntries(activeSlug),
  ]);

  const tenantDetails = TenantIsolationService.getActiveTenantDetails(activeSlug);
  const companyName = tenantDetails?.nameAr || "مجموعة بن زياد التجارية";
  const today = new Date().toISOString().slice(0, 10);

  const activePartners = partners.filter((p) => p.is_active !== false);
  const totalShares =
    activePartners.reduce((s, p) => s + Number(p.shares || 0), 0) || DEFAULT_TOTAL_SHARES;

  const latestFy = [...fiscalYears].sort((a, b) => b.fiscal_year - a.fiscal_year)[0];
  const latestYear = latestFy?.fiscal_year || 2026;
  const shareValue = Number(latestFy?.share_value ?? DEFAULT_SHARE_VALUES[latestYear] ?? 5_000_000);
  const annualSalary = Number(
    latestFy?.salary_expense ?? DEFAULT_SALARY_EXPENSES[latestYear] ?? 3_600_000
  );
  const annualRent = Number(latestFy?.rent_expense ?? DEFAULT_RENT_EXPENSE);
  const mgmtFeePercent = Number(
    latestFy?.management_fee_percent ?? DEFAULT_MANAGEMENT_FEE_PERCENT
  );
  const mgmtFeeAmount = Number(latestFy?.management_fee_amount ?? 0);
  const netProfit = Number(latestFy?.net_profit ?? 0);

  const totalCapital = capitalEntries.reduce((s, c) => s + Number(c.amount || 0), 0);
  const managerCandidate =
    activePartners.find((p) => String(p.name || "").includes("بدر"))?.name ||
    activePartners[0]?.name ||
    "بدر عايض محمد زياد";

  const partnersListText =
    activePartners.length === 0
      ? "لا يوجد شركاء مسجلون في قاعدة البيانات حالياً."
      : activePartners
          .map((p, idx) => {
            const pShares = Number(p.shares || 0);
            const pct = totalShares > 0 ? ((pShares / totalShares) * 100).toFixed(2) : "0.00";
            const pCap = capitalEntries
              .filter((c) => c.partner_name === p.name)
              .reduce((s, c) => s + Number(c.amount || 0), 0);
            return `${idx + 1}. ${p.name} — الأسهم: ${pShares} (${pct}%) — المساهمة: ${formatYER(
              pCap
            )} ر.ي`;
          })
          .join("\n");

  const valuesPool: Record<string, string> = {
    company_name: companyName,
    company_type: docDef.key.includes("taadum")
      ? "شركة تضامنية"
      : "شركة ذات مسؤولية محدودة",
    foundation_date: "2022-01-01",
    decision_date: today,
    meeting_date: today,
    notice_date: today,
    review_date: today,
    effective_date: today,
    city: "صنعاء - الجمهورية اليمنية",
    fiscal_year: String(latestYear),
    capital: String(totalCapital > 0 ? totalCapital : Math.round(totalShares * shareValue)),
    shares_count: String(totalShares),
    share_value: String(shareValue),
    manager_name: managerCandidate,
    reviewer_name: managerCandidate,
    annual_salary: String(annualSalary),
    annual_rent: String(annualRent),
    management_fee_percent: String(mgmtFeePercent),
    management_fee_amount: String(mgmtFeeAmount),
    net_profit: String(netProfit),
    total_liabilities: String(BADR_PARTNERSHIP_DEBT),
    increase_per_share: String(ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE),
    total_increase: String(Math.round(totalShares * ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE)),
    partners: partnersListText,
  };

  const result: Record<string, string> = {};
  for (const field of docDef.fields) {
    if (valuesPool[field.key] !== undefined) {
      result[field.key] = valuesPool[field.key];
    } else if (field.default !== undefined) {
      result[field.key] = field.default;
    } else {
      result[field.key] = "";
    }
  }
  return result;
}
