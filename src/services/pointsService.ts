import { supabase } from "../lib/supabaseClient";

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
        .single();

      if (error) {
        return { success: false, error: `فشل تعديل الوحدة: ${error.message}` };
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
      .single();

    if (error) {
      return { success: false, error: `فشل إضافة الوحدة: ${error.message}` };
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

export const pointsService = {
  getTenantBalance,
  addPoints,
  deductPoints,
  calculatePlanPoints,
  getTenantModules,
  listSystemModules,
  saveSystemModule,
  toggleSystemModuleActive,
  fetchPlanModules,
  savePlanModules,
  listAllTenantBalances,
  listRecentPointTransactions,
};

export default pointsService;
