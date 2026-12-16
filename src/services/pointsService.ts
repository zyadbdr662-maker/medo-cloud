import { supabase } from "../lib/supabaseClient";
import { PLANS_CONFIG, normalizePlanKey } from "../config/plans";

export interface SystemModuleRecord {
  id: string;
  code: string;
  name_ar: string;
  name_en?: string | null;
  points_cost: number;
  is_active: boolean;
}

export interface PlanModuleRecord {
  id?: string;
  plan_id: string;
  module_id: string;
  included: boolean;
}

export interface TenantPointsBalanceRecord {
  tenant_slug: string;
  balance: number;
  updated_at?: string | null;
}

export interface TenantPointsTransactionRecord {
  id?: string;
  tenant_slug: string;
  amount: number;
  transaction_type: string;
  plan_id?: string | null;
  reference?: string | null;
  notes?: string | null;
  created_by?: string | null;
  created_at?: string;
}

export interface TenantModuleRecord {
  id?: string;
  tenant_slug: string;
  module_id: string;
  enabled: boolean;
  module?: SystemModuleRecord | null;
}

export interface ActivePlanWithModules {
  id: string;
  plan_type: string;
  name_ar: string;
  price_usd: number;
  points_price: number;
  discount_percent: number;
  billing_cycle: string;
  is_active: boolean;
  terms?: string | null;
  modules: SystemModuleRecord[];
}

export interface SubscriptionStatusResult {
  active: boolean;
  planId: string | null;
  planType?: string | null;
  planName?: string | null;
  endDate?: string | null;
  daysLeft?: number;
}

export interface TenantModuleWithStatus {
  module_id: string;
  code: string;
  name_ar: string;
  name_en?: string | null;
  points_cost: number;
  enabled: boolean;
}

function normalizeSlug(raw?: string | null): string {
  return String(raw || "").trim().toLowerCase();
}

function mapSystemModule(row: any): SystemModuleRecord {
  return {
    id: String(row.id),
    code: String(row.code ?? row.module_key ?? "").trim(),
    name_ar: String(row.name_ar ?? row.code ?? "").trim(),
    name_en: row.name_en ? String(row.name_en) : null,
    points_cost: Math.max(0, Number(row.points_cost ?? 0) || 0),
    is_active: row.is_active !== false,
  };
}

export async function getTenantBalance(tenantSlug: string): Promise<number> {
  const activeSlug = normalizeSlug(tenantSlug);
  if (!activeSlug) return 0;

  try {
    const { data, error } = await supabase
      .from("tenant_points_balance")
      .select("balance")
      .eq("tenant_slug", activeSlug)
      .maybeSingle();

    if (error) {
      console.warn("[pointsService] getTenantBalance error:", error.message);
      return 0;
    }

    return Math.max(0, Number(data?.balance ?? 0) || 0);
  } catch (err: any) {
    console.warn("[pointsService] getTenantBalance exception:", err?.message || err);
    return 0;
  }
}

export async function addPoints(
  tenantSlug: string,
  amount: number,
  type: string = "credit",
  reference?: string,
  notes?: string,
  createdBy: string = "مالك المنصة"
): Promise<{ success: boolean; balance: number; error?: string }> {
  const activeSlug = normalizeSlug(tenantSlug);
  const cleanAmount = Number(amount) || 0;

  if (!activeSlug) {
    return { success: false, balance: 0, error: "معرّف المنشأة (tenant_slug) مطلوب" };
  }
  if (cleanAmount <= 0) {
    return { success: false, balance: 0, error: "يجب أن يكون مبلغ النقاط أكبر من صفر" };
  }

  try {
    const { data: existingRow, error: readErr } = await supabase
      .from("tenant_points_balance")
      .select("tenant_slug, balance")
      .eq("tenant_slug", activeSlug)
      .maybeSingle();

    if (readErr) {
      return { success: false, balance: 0, error: `تعذر قراءة الرصيد الحالي: ${readErr.message}` };
    }

    const currentBalance = Math.max(0, Number(existingRow?.balance ?? 0) || 0);
    const nextBalance = Math.round((currentBalance + cleanAmount) * 100) / 100;

    if (existingRow) {
      const { error: updErr } = await supabase
        .from("tenant_points_balance")
        .update({ balance: nextBalance })
        .eq("tenant_slug", activeSlug);

      if (updErr) {
        return {
          success: false,
          balance: currentBalance,
          error: `فشل تحديث رصيد النقاط: ${updErr.message}`,
        };
      }
    } else {
      const { error: insErr } = await supabase.from("tenant_points_balance").insert([
        {
          tenant_slug: activeSlug,
          balance: nextBalance,
        },
      ]);

      if (insErr) {
        return {
          success: false,
          balance: currentBalance,
          error: `فشل إنشاء سجل رصيد النقاط: ${insErr.message}`,
        };
      }
    }

    const { error: txErr } = await supabase.from("tenant_points_transactions").insert([
      {
        tenant_slug: activeSlug,
        amount: cleanAmount,
        transaction_type: String(type || "credit").trim(),
        plan_id: null,
        reference: reference?.trim() || null,
        notes: notes?.trim() || null,
        created_by: createdBy || "مالك المنصة",
      },
    ]);

    if (txErr) {
      return {
        success: false,
        balance: nextBalance,
        error: `تم تحديث الرصيد ولكن فشل تسجيل الحركة في tenant_points_transactions: ${txErr.message}`,
      };
    }

    return { success: true, balance: nextBalance };
  } catch (err: any) {
    return {
      success: false,
      balance: 0,
      error: `خطأ غير متوقع أثناء إضافة النقاط: ${err?.message || "غير معروف"}`,
    };
  }
}

export async function deductPoints(
  tenantSlug: string,
  amount: number,
  type: string = "deduct",
  planId?: string | null,
  reference?: string,
  notes?: string,
  createdBy: string = "النظام"
): Promise<{ success: boolean; balance: number; error?: string }> {
  const activeSlug = normalizeSlug(tenantSlug);
  const cleanAmount = Number(amount) || 0;

  if (!activeSlug) {
    return { success: false, balance: 0, error: "معرّف المنشأة (tenant_slug) مطلوب" };
  }
  if (cleanAmount <= 0) {
    const current = await getTenantBalance(activeSlug);
    return { success: true, balance: current };
  }

  try {
    const { data: existingRow, error: readErr } = await supabase
      .from("tenant_points_balance")
      .select("tenant_slug, balance")
      .eq("tenant_slug", activeSlug)
      .maybeSingle();

    if (readErr) {
      return { success: false, balance: 0, error: `تعذر قراءة الرصيد الحالي: ${readErr.message}` };
    }

    const currentBalance = Math.max(0, Number(existingRow?.balance ?? 0) || 0);
    if (currentBalance < cleanAmount) {
      return {
        success: false,
        balance: currentBalance,
        error: `رصيد النقاط غير كافٍ (الرصيد الحالي: ${currentBalance}، المطلوب: ${cleanAmount})`,
      };
    }

    const nextBalance = Math.max(0, Math.round((currentBalance - cleanAmount) * 100) / 100);

    const { error: updErr } = await supabase
      .from("tenant_points_balance")
      .update({ balance: nextBalance })
      .eq("tenant_slug", activeSlug);

    if (updErr) {
      return {
        success: false,
        balance: currentBalance,
        error: `فشل خصم النقاط من الرصيد: ${updErr.message}`,
      };
    }

    const { error: txErr } = await supabase.from("tenant_points_transactions").insert([
      {
        tenant_slug: activeSlug,
        amount: -Math.abs(cleanAmount),
        transaction_type: String(type || "deduct").trim(),
        plan_id: planId ? String(planId) : null,
        reference: reference?.trim() || null,
        notes: notes?.trim() || null,
        created_by: createdBy || "النظام",
      },
    ]);

    if (txErr) {
      return {
        success: false,
        balance: nextBalance,
        error: `تم خصم الرصيد ولكن فشل تسجيل الحركة: ${txErr.message}`,
      };
    }

    return { success: true, balance: nextBalance };
  } catch (err: any) {
    return {
      success: false,
      balance: 0,
      error: `خطأ غير متوقع أثناء خصم النقاط: ${err?.message || "غير معروف"}`,
    };
  }
}

export async function calculatePlanPoints(
  planId: string,
  discountPercentOverride?: number
): Promise<{
  basePoints: number;
  discountPercent: number;
  finalPoints: number;
  moduleIds: string[];
}> {
  const cleanPlanId = String(planId || "").trim();
  if (!cleanPlanId) {
    return { basePoints: 0, discountPercent: 0, finalPoints: 0, moduleIds: [] };
  }

  try {
    const [{ data: pmData, error: pmErr }, { data: modData, error: modErr }] = await Promise.all([
      supabase
        .from("plan_modules")
        .select("module_id, included")
        .eq("plan_id", cleanPlanId)
        .eq("included", true),
      supabase.from("system_modules").select("id, points_cost, is_active"),
    ]);

    if (pmErr || modErr) {
      console.warn("[pointsService] calculatePlanPoints query warning:", pmErr?.message || modErr?.message);
      return { basePoints: 0, discountPercent: 0, finalPoints: 0, moduleIds: [] };
    }

    const moduleCostMap = new Map<string, number>();
    (Array.isArray(modData) ? modData : []).forEach((m: any) => {
      if (m.is_active !== false) {
        moduleCostMap.set(String(m.id), Math.max(0, Number(m.points_cost ?? 0) || 0));
      }
    });

    const includedIds = (Array.isArray(pmData) ? pmData : [])
      .map((r: any) => String(r.module_id))
      .filter((id) => moduleCostMap.has(id));

    const basePoints = includedIds.reduce((sum, id) => sum + (moduleCostMap.get(id) || 0), 0);

    let discountPercent =
      typeof discountPercentOverride === "number" && Number.isFinite(discountPercentOverride)
        ? Math.min(100, Math.max(0, discountPercentOverride))
        : 0;

    if (discountPercentOverride === undefined) {
      const { data: planRows } = await supabase.from("plan_configurations").select("*");
      const matched = (Array.isArray(planRows) ? planRows : []).find(
        (p: any) =>
          String(p.id ?? "") === cleanPlanId ||
          String(p.plan_type ?? "").toUpperCase() === cleanPlanId.toUpperCase()
      );
      if (matched && matched.discount_percent !== undefined && matched.discount_percent !== null) {
        discountPercent = Math.min(100, Math.max(0, Number(matched.discount_percent) || 0));
      }
    }

    const finalPoints = Math.max(0, Math.round(basePoints * (1 - discountPercent / 100)));
    return { basePoints, discountPercent, finalPoints, moduleIds: includedIds };
  } catch (err: any) {
    console.warn("[pointsService] calculatePlanPoints exception:", err?.message || err);
    return { basePoints: 0, discountPercent: 0, finalPoints: 0, moduleIds: [] };
  }
}

export async function getTenantModules(tenantSlug: string): Promise<TenantModuleRecord[]> {
  const activeSlug = normalizeSlug(tenantSlug);
  if (!activeSlug) return [];

  try {
    const [{ data: tmData, error: tmErr }, { data: sysData }] = await Promise.all([
      supabase
        .from("tenant_modules")
        .select("*")
        .eq("tenant_slug", activeSlug),
      supabase.from("system_modules").select("*"),
    ]);

    if (tmErr) {
      console.warn("[pointsService] getTenantModules error:", tmErr.message);
      return [];
    }

    const sysMap = new Map<string, SystemModuleRecord>();
    (Array.isArray(sysData) ? sysData : []).forEach((row: any) => {
      const mapped = mapSystemModule(row);
      sysMap.set(mapped.id, mapped);
    });

    return (Array.isArray(tmData) ? tmData : []).map((row: any) => ({
      id: row.id ? String(row.id) : undefined,
      tenant_slug: String(row.tenant_slug || activeSlug),
      module_id: String(row.module_id || ""),
      enabled: row.enabled !== undefined ? Boolean(row.enabled) : Boolean(row.is_enabled),
      module: row.module_id ? sysMap.get(String(row.module_id)) || null : null,
    }));
  } catch (err: any) {
    console.warn("[pointsService] getTenantModules exception:", err?.message || err);
    return [];
  }
}

export async function listSystemModules(): Promise<{ data: SystemModuleRecord[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from("system_modules")
      .select("*")
      .order("code", { ascending: true });

    if (error) {
      return { data: [], error: error.message };
    }

    return {
      data: (Array.isArray(data) ? data : []).map(mapSystemModule),
    };
  } catch (err: any) {
    return { data: [], error: err?.message || "فشل جلب الوحدات" };
  }
}

export async function saveSystemModule(input: {
  id?: string;
  code: string;
  name_ar: string;
  name_en?: string | null;
  points_cost: number;
  is_active: boolean;
}): Promise<{ success: boolean; data?: SystemModuleRecord; error?: string }> {
  const cleanCode = String(input.code || "").trim().toUpperCase();
  const cleanNameAr = String(input.name_ar || "").trim();
  const cleanNameEn = input.name_en ? String(input.name_en).trim() : null;
  const cleanPointsCost = Math.max(0, Number(input.points_cost) || 0);

  if (!cleanCode) {
    return { success: false, error: "كود الوحدة مطلوب" };
  }
  if (!cleanNameAr) {
    return { success: false, error: "الاسم العربي للوحدة مطلوب" };
  }

  try {
    // التحقق من تفرد code
    const { data: dupRows, error: dupErr } = await supabase
      .from("system_modules")
      .select("id, code")
      .eq("code", cleanCode);

    if (dupErr) {
      return { success: false, error: `تعذر التحقق من تفرد الكود: ${dupErr.message}` };
    }

    const hasDuplicate = (Array.isArray(dupRows) ? dupRows : []).some(
      (r: any) => String(r.id) !== String(input.id || "")
    );
    if (hasDuplicate) {
      return { success: false, error: `الكود "${cleanCode}" مستخدم مسبقاً لوحدة أخرى` };
    }

    if (input.id) {
      const { data, error } = await supabase
        .from("system_modules")
        .update({
          code: cleanCode,
          name_ar: cleanNameAr,
          name_en: cleanNameEn,
          points_cost: cleanPointsCost,
          is_active: Boolean(input.is_active),
        })
        .eq("id", input.id)
        .select("*")
        .maybeSingle();

      if (error || !data) {
        return { success: false, error: `فشل تعديل الوحدة: ${error?.message || "لم يتم العثور على السجل"}` };
      }
      return { success: true, data: mapSystemModule(data) };
    }

    const { data, error } = await supabase
      .from("system_modules")
      .insert([
        {
          code: cleanCode,
          name_ar: cleanNameAr,
          name_en: cleanNameEn,
          points_cost: cleanPointsCost,
          is_active: Boolean(input.is_active),
        },
      ])
      .select("*")
      .maybeSingle();

    if (error || !data) {
      return { success: false, error: `فشل إضافة الوحدة: ${error?.message || "تعذر الحفظ"}` };
    }
    return { success: true, data: mapSystemModule(data) };
  } catch (err: any) {
    return { success: false, error: `خطأ غير متوقع: ${err?.message || "غير معروف"}` };
  }
}

export async function toggleSystemModuleActive(
  id: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from("system_modules")
      .update({ is_active: Boolean(isActive) })
      .eq("id", id);

    if (error) {
      return { success: false, error: `فشل تحديث حالة الوحدة: ${error.message}` };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "خطأ غير متوقع" };
  }
}

export async function fetchPlanModules(
  planId?: string
): Promise<{ data: PlanModuleRecord[]; error?: string }> {
  try {
    let query = supabase.from("plan_modules").select("*");
    if (planId) {
      query = query.eq("plan_id", String(planId));
    }
    const { data, error } = await query;
    if (error) {
      return { data: [], error: error.message };
    }
    return {
      data: (Array.isArray(data) ? data : []).map((r: any) => ({
        id: r.id ? String(r.id) : undefined,
        plan_id: String(r.plan_id),
        module_id: String(r.module_id),
        included: r.included !== false,
      })),
    };
  } catch (err: any) {
    return { data: [], error: err?.message || "فشل جلب وحدات الباقة" };
  }
}

export async function savePlanModules(
  planId: string,
  includedModuleIds: string[],
  allModuleIds: string[]
): Promise<{ success: boolean; error?: string }> {
  const cleanPlanId = String(planId || "").trim();
  if (!cleanPlanId) {
    return { success: false, error: "معرّف الباقة (plan_id) غير صالح" };
  }

  try {
    const { error: delErr } = await supabase
      .from("plan_modules")
      .delete()
      .eq("plan_id", cleanPlanId);

    if (delErr) {
      return { success: false, error: `فشل تحديث ربط الوحدات: ${delErr.message}` };
    }

    const includedSet = new Set(includedModuleIds.map((id) => String(id)));
    const targetIds = Array.from(new Set(allModuleIds.map((id) => String(id))));

    if (targetIds.length === 0) {
      return { success: true };
    }

    const payload = targetIds.map((modId) => ({
      plan_id: cleanPlanId,
      module_id: modId,
      included: includedSet.has(modId),
    }));

    const { error: insErr } = await supabase.from("plan_modules").insert(payload);
    if (insErr) {
      return { success: false, error: `فشل حفظ وحدات الباقة في plan_modules: ${insErr.message}` };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "خطأ غير متوقع أثناء حفظ وحدات الباقة" };
  }
}

export async function listAllTenantBalances(): Promise<{
  data: TenantPointsBalanceRecord[];
  error?: string;
}> {
  try {
    const { data, error } = await supabase
      .from("tenant_points_balance")
      .select("*")
      .order("tenant_slug", { ascending: true });

    if (error) {
      return { data: [], error: error.message };
    }

    return {
      data: (Array.isArray(data) ? data : []).map((r: any) => ({
        tenant_slug: String(r.tenant_slug),
        balance: Math.max(0, Number(r.balance ?? 0) || 0),
        updated_at: r.updated_at || null,
      })),
    };
  } catch (err: any) {
    return { data: [], error: err?.message || "فشل جلب أرصدة المنشآت" };
  }
}

export async function listRecentPointTransactions(
  limit: number = 50,
  tenantSlug?: string
): Promise<{ data: TenantPointsTransactionRecord[]; error?: string }> {
  try {
    let query = supabase
      .from("tenant_points_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(Math.max(1, Math.min(200, limit)));

    const cleanSlug = normalizeSlug(tenantSlug);
    if (cleanSlug) {
      query = query.eq("tenant_slug", cleanSlug);
    }

    const { data, error } = await query;
    if (error) {
      return { data: [], error: error.message };
    }

    return {
      data: (Array.isArray(data) ? data : []).map((r: any) => ({
        id: r.id ? String(r.id) : undefined,
        tenant_slug: String(r.tenant_slug || ""),
        amount: Number(r.amount ?? 0) || 0,
        transaction_type: String(r.transaction_type || ""),
        plan_id: r.plan_id ? String(r.plan_id) : null,
        reference: r.reference ? String(r.reference) : null,
        notes: r.notes ? String(r.notes) : null,
        created_by: r.created_by ? String(r.created_by) : null,
        created_at: r.created_at ? String(r.created_at) : undefined,
      })),
    };
  } catch (err: any) {
    return { data: [], error: err?.message || "فشل جلب سجل حركات النقاط" };
  }
}

export async function getActivePlans(): Promise<ActivePlanWithModules[]> {
  try {
    const [plansRes, pmRes, sysRes] = await Promise.all([
      supabase.from("plan_configurations").select("*"),
      supabase.from("plan_modules").select("plan_id, module_id, included").eq("included", true),
      supabase.from("system_modules").select("*"),
    ]);

    if (plansRes.error) {
      console.warn("[pointsService] getActivePlans error:", plansRes.error.message);
      return [];
    }

    const sysMap = new Map<string, SystemModuleRecord>();
    (Array.isArray(sysRes.data) ? sysRes.data : []).forEach((row: any) => {
      const mapped = mapSystemModule(row);
      if (mapped.is_active) {
        sysMap.set(mapped.id, mapped);
      }
    });

    const pmRows = Array.isArray(pmRes.data) ? pmRes.data : [];

    return (Array.isArray(plansRes.data) ? plansRes.data : [])
      .filter((row: any) => row.is_active !== false)
      .map((row: any) => {
        const planIdStr = String(row.id ?? row.plan_type ?? "");
        const planTypeStr = String(row.plan_type ?? row.id ?? "").toUpperCase();
        const fallbackMeta = PLANS_CONFIG[normalizePlanKey(planTypeStr)];

        const includedMods = pmRows
          .filter(
            (pm: any) =>
              String(pm.plan_id) === planIdStr ||
              String(pm.plan_id).toUpperCase() === planTypeStr
          )
          .map((pm: any) => sysMap.get(String(pm.module_id)))
          .filter((m): m is SystemModuleRecord => Boolean(m));

        const discountPct = Math.min(100, Math.max(0, Number(row.discount_percent ?? 0) || 0));
        const rawPointsPrice = Number(row.points_price);
        const computedFromMods = Math.max(
          0,
          Math.round(
            includedMods.reduce((s, m) => s + (m.points_cost || 0), 0) * (1 - discountPct / 100)
          )
        );
        const finalPointsPrice =
          Number.isFinite(rawPointsPrice) && rawPointsPrice >= 0 ? rawPointsPrice : computedFromMods;

        return {
          id: planIdStr,
          plan_type: planTypeStr,
          name_ar: String(row.name_ar || row.name || fallbackMeta?.nameAr || planTypeStr),
          price_usd: Number(row.price ?? fallbackMeta?.priceMonthlyUSD ?? 0) || 0,
          points_price: finalPointsPrice,
          discount_percent: discountPct,
          billing_cycle: String(row.billing_cycle || "MONTHLY").toUpperCase(),
          is_active: row.is_active !== false,
          terms: typeof row.terms === "string" ? row.terms : fallbackMeta?.terms || null,
          modules: includedMods,
        };
      });
  } catch (err: any) {
    console.warn("[pointsService] getActivePlans exception:", err?.message || err);
    return [];
  }
}

export async function subscribeToPlan(params: {
  tenantSlug: string;
  planId: string;
  userId?: string;
}): Promise<{
  success: boolean;
  planId: string;
  planType: string;
  endDate: string;
  daysLeft: number;
  newBalance: number;
  pointsUsed: number;
}> {
  const activeSlug = normalizeSlug(params.tenantSlug);
  const cleanPlanId = String(params.planId || "").trim();
  const actor = String(params.userId || "النظام").trim();

  if (!activeSlug) {
    throw new Error("معرّف المنشأة (tenant_slug) مطلوب");
  }
  if (!cleanPlanId) {
    throw new Error("معرّف الباقة مطلوب");
  }

  // 1. قراءة points_price للباقة من plan_configurations
  let planRow: any = null;
  const byIdRes = await supabase
    .from("plan_configurations")
    .select("*")
    .eq("id", cleanPlanId)
    .maybeSingle();

  if (!byIdRes.error && byIdRes.data) {
    planRow = byIdRes.data;
  } else {
    const byTypeRes = await supabase
      .from("plan_configurations")
      .select("*")
      .eq("plan_type", cleanPlanId.toUpperCase())
      .maybeSingle();
    if (!byTypeRes.error && byTypeRes.data) {
      planRow = byTypeRes.data;
    }
  }

  if (!planRow) {
    throw new Error("تعذر العثور على الباقة المطلوبة في plan_configurations");
  }

  const resolvedPlanId = String(planRow.id ?? cleanPlanId);
  const resolvedPlanType = String(planRow.plan_type ?? resolvedPlanId).toUpperCase();
  const billingCycle = String(planRow.billing_cycle || "MONTHLY").toUpperCase();
  const pointsPrice = Math.max(0, Number(planRow.points_price ?? 0) || 0);

  // 2 & 3. التحقق من كفاية الرصيد عبر getTenantBalance
  const currentBalance = await getTenantBalance(activeSlug);
  if (currentBalance < pointsPrice) {
    throw new Error("رصيد النقاط غير كافٍ");
  }

  // 4 & 8. تنفيذ الخصم وتسجيل حركة الاشتراك في tenant_points_transactions
  let nextBalance = currentBalance;
  if (pointsPrice > 0) {
    const deductRes = await deductPoints(
      activeSlug,
      pointsPrice,
      "subscription",
      resolvedPlanId,
      "Subscription",
      `اشتراك بالنقاط في باقة ${planRow.name_ar || resolvedPlanType}`,
      actor
    );
    if (!deductRes.success) {
      throw new Error(deductRes.error || "رصيد النقاط غير كافٍ");
    }
    nextBalance = deductRes.balance;
  } else {
    await supabase.from("tenant_points_transactions").insert([
      {
        tenant_slug: activeSlug,
        amount: 0,
        transaction_type: "subscription",
        plan_id: resolvedPlanId,
        reference: "Subscription",
        notes: `تفعيل باقة مجانية بالنقاط: ${planRow.name_ar || resolvedPlanType}`,
        created_by: actor,
      },
    ]);
  }

  // 6. تعطيل الاشتراكات السابقة النشطة لهذه المنشأة
  const { error: expireErr } = await supabase
    .from("subscriptions")
    .update({ status: "expired" })
    .eq("tenant_slug", activeSlug)
    .in("status", ["active", "ACTIVE", "TRIAL"]);

  if (expireErr) {
    console.warn("[pointsService] expire previous subscriptions warning:", expireErr.message);
  }

  // 5. إنشاء سجل اشتراك جديد في subscriptions
  const startDate = new Date();
  const durationDays =
    billingCycle === "YEARLY" ? 365 : billingCycle === "QUARTERLY" ? 90 : 30;
  const endDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);
  const startIso = startDate.toISOString();
  const endIso = endDate.toISOString();

  let subInsertErr: any = null;
  const fullPayload = {
    tenant_slug: activeSlug,
    plan_id: resolvedPlanId,
    plan_type: resolvedPlanType,
    points_used: pointsPrice,
    start_date: startIso,
    end_date: endIso,
    expires_at: endIso,
    trial_ends_at: endIso,
    status: "active",
    created_by: actor,
  };

  const firstIns = await supabase.from("subscriptions").insert([fullPayload]);
  subInsertErr = firstIns.error;

  if (subInsertErr && subInsertErr.code === "42703") {
    const corePayload = {
      tenant_slug: activeSlug,
      plan_id: resolvedPlanId,
      points_used: pointsPrice,
      start_date: startIso,
      end_date: endIso,
      expires_at: endIso,
      status: "active",
      created_by: actor,
    };
    const retryIns = await supabase.from("subscriptions").insert([corePayload]);
    subInsertErr = retryIns.error;
  }

  if (subInsertErr) {
    throw new Error(`فشل إنشاء سجل الاشتراك في subscriptions: ${subInsertErr.message}`);
  }

  // 7. تعطيل/حذف tenant_modules القديمة ثم تفعيل وحدات plan_modules المشمولة
  const { error: delModsErr } = await supabase
    .from("tenant_modules")
    .delete()
    .eq("tenant_slug", activeSlug);

  if (delModsErr) {
    await supabase
      .from("tenant_modules")
      .update({ enabled: false })
      .eq("tenant_slug", activeSlug);
  }

  const { data: includedPm, error: pmErr } = await supabase
    .from("plan_modules")
    .select("module_id, included")
    .eq("included", true)
    .in("plan_id", Array.from(new Set([resolvedPlanId, resolvedPlanType])));

  if (pmErr) {
    throw new Error(`تم الاشتراك لكن تعذر قراءة وحدات الباقة: ${pmErr.message}`);
  }

  const uniqueModuleIds = Array.from(
    new Set((Array.isArray(includedPm) ? includedPm : []).map((r: any) => String(r.module_id)).filter(Boolean))
  );

  if (uniqueModuleIds.length > 0) {
    const upsertRows = uniqueModuleIds.map((modId) => ({
      tenant_slug: activeSlug,
      module_id: modId,
      enabled: true,
    }));

    const { error: upsertErr } = await supabase
      .from("tenant_modules")
      .upsert(upsertRows, { onConflict: "tenant_slug,module_id" });

    if (upsertErr) {
      const { error: insertModsErr } = await supabase.from("tenant_modules").insert(upsertRows);
      if (insertModsErr) {
        throw new Error(`تم الاشتراك لكن تعذر تفعيل الوحدات في tenant_modules: ${insertModsErr.message}`);
      }
    }
  }

  // مزامنة الحالة محلياً لإخفاء تنبيه الانتهاء فوراً
  if (typeof window !== "undefined") {
    const statusPayload: SubscriptionStatusResult = {
      active: true,
      planId: resolvedPlanId,
      planType: resolvedPlanType,
      planName: String(planRow.name_ar || resolvedPlanType),
      endDate: endIso,
      daysLeft: durationDays,
    };
    try {
      localStorage.setItem("medo_subscription_status", JSON.stringify(statusPayload));
      localStorage.setItem("medo_plan_type", normalizePlanKey(resolvedPlanType));
      localStorage.setItem("medo_trial_ends_at", endIso);
      window.dispatchEvent(new CustomEvent("medo:subscription_updated", { detail: statusPayload }));
      window.dispatchEvent(new CustomEvent("medo:points_updated", { detail: { tenantSlug: activeSlug, currentPoints: nextBalance } }));
    } catch {}
  }

  return {
    success: true,
    planId: resolvedPlanId,
    planType: resolvedPlanType,
    endDate: endIso,
    daysLeft: durationDays,
    newBalance: nextBalance,
    pointsUsed: pointsPrice,
  };
}

export async function checkSubscriptionStatus(
  tenantSlug: string
): Promise<SubscriptionStatusResult> {
  const activeSlug = normalizeSlug(tenantSlug);
  if (!activeSlug) {
    return { active: false, planId: null, endDate: null, daysLeft: 0 };
  }

  try {
    const { data, error } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      if (error) {
        console.warn("[pointsService] checkSubscriptionStatus query warning:", error.message);
      }
      return { active: false, planId: null, endDate: null, daysLeft: 0 };
    }

    const rawStatus = String(data.status || "").trim().toLowerCase();
    const rawEndDate =
      (typeof data.end_date === "string" ? data.end_date.trim() : data.end_date) ||
      (typeof data.expires_at === "string" ? data.expires_at.trim() : data.expires_at) ||
      (typeof data.trial_ends_at === "string" ? data.trial_ends_at.trim() : data.trial_ends_at) ||
      null;
    const endMs = rawEndDate ? new Date(rawEndDate).getTime() : 0;
    const hasValidDate = Boolean(rawEndDate) && Number.isFinite(endMs);
    const isNotExpired = !hasValidDate || endMs > Date.now();
    const isActive = rawStatus === "active" && isNotExpired;

    if (!isActive) {
      try {
        await supabase
          .from("tenant_modules")
          .update({ enabled: false })
          .eq("tenant_slug", activeSlug);

        if (rawStatus === "active" && hasValidDate && endMs <= Date.now() && data.id) {
          await supabase
            .from("subscriptions")
            .update({ status: "expired" })
            .eq("id", data.id)
            .eq("tenant_slug", activeSlug);
        }
      } catch {
        // non-blocking cleanup
      }

      return {
        active: false,
        planId: null,
        planType: data.plan_type || null,
        endDate: rawEndDate,
        daysLeft: 0,
      };
    }

    const daysLeft = hasValidDate
      ? Math.max(0, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)))
      : 30;

    return {
      active: true,
      planId: String(data.plan_id || data.plan_type || ""),
      planType: data.plan_type ? String(data.plan_type) : null,
      endDate: rawEndDate,
      daysLeft,
    };
  } catch (err: any) {
    console.warn("[pointsService] checkSubscriptionStatus exception:", err?.message || err);
    return { active: false, planId: null, endDate: null, daysLeft: 0 };
  }
}

export async function getTenantModulesWithStatus(
  tenantSlug: string
): Promise<TenantModuleWithStatus[]> {
  const activeSlug = normalizeSlug(tenantSlug);
  if (!activeSlug) return [];

  try {
    const [sysRes, tmRes] = await Promise.all([
      supabase.from("system_modules").select("*").order("code", { ascending: true }),
      supabase.from("tenant_modules").select("*").eq("tenant_slug", activeSlug),
    ]);

    if (sysRes.error) {
      console.warn("[pointsService] getTenantModulesWithStatus sys error:", sysRes.error.message);
      return [];
    }

    const enabledMap = new Map<string, boolean>();
    (Array.isArray(tmRes.data) ? tmRes.data : []).forEach((r: any) => {
      const modId = String(r.module_id || "");
      if (modId) {
        enabledMap.set(
          modId,
          r.enabled !== undefined ? Boolean(r.enabled) : Boolean(r.is_enabled)
        );
      }
    });

    return (Array.isArray(sysRes.data) ? sysRes.data : [])
      .map(mapSystemModule)
      .filter((m) => m.is_active)
      .map((m) => ({
        module_id: m.id,
        code: m.code,
        name_ar: m.name_ar,
        name_en: m.name_en,
        points_cost: m.points_cost,
        enabled: Boolean(enabledMap.get(m.id)),
      }));
  } catch (err: any) {
    console.warn("[pointsService] getTenantModulesWithStatus exception:", err?.message || err);
    return [];
  }
}

export async function requestPointsRecharge(params: {
  tenantSlug: string;
  notes?: string;
  userId?: string;
}): Promise<{ success: boolean; error?: string }> {
  const activeSlug = normalizeSlug(params.tenantSlug);
  if (!activeSlug) {
    return { success: false, error: "معرّف المنشأة غير صالح" };
  }

  try {
    const { error } = await supabase.rpc("insert_points_transaction", {
      p_payload: {
        tenant_slug: activeSlug,
        amount: 0,
        transaction_type: "purchase_request",
        plan_id: null,
        reference: "PointsRechargeRequest",
        notes: params.notes?.trim() || "طلب شحن نقاط من بوابة المنشأة",
        created_by: params.userId || "مدير المنشأة",
      },
    });

    if (error) {
      throw new Error(error.message);
    }
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: `تعذر تسجيل طلب الشحن: ${err?.message || "خطأ غير متوقع أثناء إرسال طلب الشحن"}`,
    };
  }
}

export const pointsService = {
  getTenantBalance,
  addPoints,
  deductPoints,
  calculatePlanPoints,
  getTenantModules,
  getActivePlans,
  subscribeToPlan,
  checkSubscriptionStatus,
  getTenantModulesWithStatus,
  requestPointsRecharge,
  listSystemModules,
  saveSystemModule,
  toggleSystemModuleActive,
  fetchPlanModules,
  savePlanModules,
  listAllTenantBalances,
  listRecentPointTransactions,
};

export default pointsService;
