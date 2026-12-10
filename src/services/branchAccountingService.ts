import { supabase } from "../lib/supabaseClient";
import { loadERPState, saveERPState } from "./erpStorage";
import { TenantIsolationService } from "./tenantIsolationService";
import { Branch, Invoice, JournalEntry, Voucher } from "../types/erp";

export interface TenantUserBranchRecord {
  id: string;
  tenant_slug: string;
  name: string;
  email: string;
  role: string;
  default_branch_id?: string | null;
  status?: string;
}

export interface BranchFinancialRow {
  branchId: string;
  branchName: string;
  branchCode: string;
  revenue: number;
  expenses: number;
  netProfit: number;
  invoicesCount: number;
  vouchersCount: number;
}

export interface BranchFinancialReportSummary {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  invoicesCount: number;
  vouchersCount: number;
  journalCount: number;
  rows: BranchFinancialRow[];
  cloudSynced: boolean;
}

export function resolveActiveTenantSlug(): string {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("medo_active_tenant_slug");
    if (stored && stored.trim()) return stored.trim();
  }
  return TenantIsolationService.resolveActiveTenant() || "medo-tech";
}

function getUserBranchMapKey(activeSlug: string): string {
  return `medo_user_default_branches_${activeSlug}`;
}

function readUserBranchMap(activeSlug: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(getUserBranchMapKey(activeSlug));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function setUserDefaultBranchLocal(
  userKey: string,
  branchId: string,
  activeSlug = resolveActiveTenantSlug()
): void {
  try {
    const map = readUserBranchMap(activeSlug);
    if (userKey) map[userKey] = branchId;
    localStorage.setItem(getUserBranchMapKey(activeSlug), JSON.stringify(map));

    const erpState = loadERPState(activeSlug);
    const updatedUsers = (erpState.usersList || []).map((u: any) =>
      u.id === userKey || u.email === userKey || u.username === userKey
        ? { ...u, defaultBranchId: branchId, default_branch_id: branchId }
        : u
    );

    const currentUser = erpState.currentUser as any;
    const isCurrentUser =
      currentUser &&
      (currentUser.id === userKey ||
        currentUser.email === userKey ||
        currentUser.username === userKey ||
        currentUser.name === userKey);

    saveERPState(
      {
        usersList: updatedUsers,
        ...(isCurrentUser
          ? {
              currentUser: { ...currentUser, defaultBranchId: branchId, default_branch_id: branchId },
              activeBranchId: branchId,
            }
          : {}),
      },
      activeSlug
    );
  } catch (err) {
    console.warn("Error saving local default branch:", err);
  }
}

/**
 * إرجاع الفرع الافتراضي للمستخدم النشط حالياً (من default_branch_id أو activeBranchId أو الإعدادات)
 */
export function getUserDefaultBranchId(activeSlug = resolveActiveTenantSlug()): string {
  try {
    const erpState = loadERPState(activeSlug);
    const currentUser = erpState.currentUser as any;
    const map = readUserBranchMap(activeSlug);

    const userKeys = [
      currentUser?.id,
      currentUser?.email,
      currentUser?.username,
      currentUser?.name,
    ].filter(Boolean) as string[];

    for (const k of userKeys) {
      if (map[k]) return map[k];
    }

    if (currentUser?.default_branch_id) return currentUser.default_branch_id;
    if (currentUser?.defaultBranchId) return currentUser.defaultBranchId;
    if (erpState.activeBranchId && erpState.activeBranchId !== "ALL") return erpState.activeBranchId;
    if (erpState.systemSettings?.defaultBranchId) return erpState.systemSettings.defaultBranchId;
    if (erpState.branches && erpState.branches.length > 0) return erpState.branches[0].id;
  } catch {
    // ignore
  }
  return "BR-SANAA-MAIN";
}

// ============================================================================
// 1. إدارة الفروع (branches) مع عزل المنشأة
// ============================================================================
export async function fetchBranchesFromCloud(
  activeSlug = resolveActiveTenantSlug()
): Promise<Branch[]> {
  const localBranches = loadERPState(activeSlug).branches || [];
  try {
    const { data, error } = await supabase
      .from("branches")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .order("created_at", { ascending: true });

    if (!error && Array.isArray(data) && data.length > 0) {
      const mergedMap = new Map<string, Branch>();
      localBranches.forEach((b) => mergedMap.set(b.id, b));
      data.forEach((row: any) => {
        mergedMap.set(row.id, {
          id: row.id,
          code: row.branch_code || row.code || "BR-01",
          nameAr: row.branch_name || row.name_ar || row.name || "فرع",
          nameEn: row.name_en || "",
          city: row.city || "",
          address: row.address || "",
          phone: row.phone || "",
          managerName: row.manager_name || "",
          currency: row.currency || "YER_SANAA",
          isMainBranch: Boolean(row.is_main_branch),
          status: row.is_active === false ? "INACTIVE" : "ACTIVE",
          createdAt: row.created_at || new Date().toISOString().slice(0, 10),
        });
      });
      return Array.from(mergedMap.values());
    }
  } catch (err) {
    console.warn("Supabase branches fetch fallback:", err);
  }
  return localBranches;
}

export async function upsertBranchToCloud(
  branch: Branch,
  activeSlug = resolveActiveTenantSlug()
): Promise<{ synced: boolean }> {
  try {
    const isActive = branch.status !== "INACTIVE";
    const { data: existing } = await supabase
      .from("branches")
      .select("id")
      .eq("id", branch.id)
      .eq("tenant_slug", activeSlug)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("branches")
        .update({
          branch_name: branch.nameAr,
          branch_code: branch.code,
          address: branch.address || "",
          phone: branch.phone || "",
          is_active: isActive,
          updated_at: new Date().toISOString(),
        })
        .eq("id", branch.id)
        .eq("tenant_slug", activeSlug);
      return { synced: !error };
    } else {
      const { error } = await supabase
        .from("branches")
        .insert([
          {
            id: branch.id,
            tenant_slug: activeSlug,
            branch_name: branch.nameAr,
            branch_code: branch.code,
            address: branch.address || "",
            phone: branch.phone || "",
            is_active: isActive,
          },
        ])
        .select()
        .eq("tenant_slug", activeSlug)
        .single();
      return { synced: !error };
    }
  } catch (err) {
    console.warn("Supabase branch upsert fallback:", err);
    return { synced: false };
  }
}

export async function deleteBranchFromCloud(
  branchId: string,
  activeSlug = resolveActiveTenantSlug()
): Promise<{ synced: boolean }> {
  try {
    const { error } = await supabase
      .from("branches")
      .delete()
      .eq("id", branchId)
      .eq("tenant_slug", activeSlug);
    return { synced: !error };
  } catch {
    return { synced: false };
  }
}

// ============================================================================
// 2. ربط المستخدمين بالفروع الافتراضية (tenant_users.default_branch_id)
// ============================================================================
export async function fetchTenantUsersWithBranch(
  activeSlug = resolveActiveTenantSlug()
): Promise<TenantUserBranchRecord[]> {
  const map = readUserBranchMap(activeSlug);
  const erpState = loadERPState(activeSlug);
  const localUsers: TenantUserBranchRecord[] = (erpState.usersList || []).map((u: any) => ({
    id: u.id,
    tenant_slug: activeSlug,
    name: u.name || u.username || "مستخدم",
    email: u.email || `${u.username || u.id}@${activeSlug}.local`,
    role: u.role || "ACCOUNTANT",
    default_branch_id: map[u.id] || map[u.email] || u.default_branch_id || u.defaultBranchId || erpState.activeBranchId || "BR-SANAA-MAIN",
    status: u.status || "ACTIVE",
  }));

  try {
    const cachedRaw = localStorage.getItem(`medo_cached_tenant_users_${activeSlug}`);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed)) {
        parsed.forEach((cu: any) => {
          if (!localUsers.some((lu) => lu.id === cu.id || (cu.email && lu.email === cu.email))) {
            localUsers.push({
              id: cu.id,
              tenant_slug: activeSlug,
              name: cu.name || cu.email || "مستخدم",
              email: cu.email || "",
              role: cu.role || "ACCOUNTANT",
              default_branch_id: map[cu.id] || map[cu.email] || cu.default_branch_id || "BR-SANAA-MAIN",
              status: cu.status || "ACTIVE",
            });
          }
        });
      }
    }
  } catch {
    // ignore
  }

  try {
    const { data, error } = await supabase
      .from("tenant_users")
      .select("*")
      .eq("tenant_slug", activeSlug);

    if (!error && Array.isArray(data) && data.length > 0) {
      const mergedMap = new Map<string, TenantUserBranchRecord>();
      localUsers.forEach((u) => mergedMap.set(u.id, u));
      data.forEach((row: any) => {
        const resolvedBranch =
          row.default_branch_id ||
          map[row.id] ||
          map[row.email] ||
          erpState.activeBranchId ||
          "BR-SANAA-MAIN";
        mergedMap.set(row.id, {
          id: row.id,
          tenant_slug: row.tenant_slug || activeSlug,
          name: row.name || row.full_name || row.email || "مستخدم",
          email: row.email || "",
          role: row.role || "ACCOUNTANT",
          default_branch_id: resolvedBranch,
          status: row.status || "ACTIVE",
        });
      });
      return Array.from(mergedMap.values());
    }
  } catch (err) {
    console.warn("Supabase tenant_users fetch fallback:", err);
  }

  return localUsers;
}

export async function updateUserDefaultBranch(
  user: { id: string; email?: string },
  defaultBranchId: string,
  activeSlug = resolveActiveTenantSlug()
): Promise<{ synced: boolean }> {
  setUserDefaultBranchLocal(user.id, defaultBranchId, activeSlug);
  if (user.email) {
    setUserDefaultBranchLocal(user.email, defaultBranchId, activeSlug);
  }

  try {
    const { error } = await supabase
      .from("tenant_users")
      .update({ default_branch_id: defaultBranchId })
      .eq("id", user.id)
      .eq("tenant_slug", activeSlug);

    return { synced: !error };
  } catch (err) {
    console.warn("Supabase updateUserDefaultBranch fallback:", err);
    return { synced: false };
  }
}

// ============================================================================
// 3. تقارير محاسبة الفروع والتقارير الموحدة
// ============================================================================
export async function fetchBranchFinancialReport(params: {
  activeSlug?: string;
  selectedBranch: string; // "ALL" | branch.id
  branches?: Branch[];
  localInvoices?: Invoice[];
  localVouchers?: Voucher[];
  localJournalEntries?: JournalEntry[];
}): Promise<BranchFinancialReportSummary> {
  const activeSlug = params.activeSlug || resolveActiveTenantSlug();
  const erpState = loadERPState(activeSlug);
  const branches = params.branches && params.branches.length > 0 ? params.branches : erpState.branches || [];
  const defaultBranchId = getUserDefaultBranchId(activeSlug);

  let cloudInvoices: any[] = [];
  let cloudVouchers: any[] = [];
  let cloudJournals: any[] = [];
  let cloudExpenses: any[] = [];
  let cloudRevenues: any[] = [];
  let cloudSynced = false;

  try {
    let invQ = supabase.from("invoices").select("*").eq("tenant_slug", activeSlug);
    let vchQ = supabase.from("vouchers").select("*").eq("tenant_slug", activeSlug);
    let jrnQ = supabase.from("journal_entries").select("*").eq("tenant_slug", activeSlug);
    let expQ = supabase.from("expenses").select("*").eq("tenant_slug", activeSlug);
    let revQ = supabase.from("revenues").select("*").eq("tenant_slug", activeSlug);

    if (params.selectedBranch && params.selectedBranch !== "ALL") {
      invQ = invQ.eq("branch_id", params.selectedBranch);
      vchQ = vchQ.eq("branch_id", params.selectedBranch);
      jrnQ = jrnQ.eq("branch_id", params.selectedBranch);
      expQ = expQ.eq("branch_id", params.selectedBranch);
      revQ = revQ.eq("branch_id", params.selectedBranch);
    }

    const [invRes, vchRes, jrnRes, expRes, revRes] = await Promise.all([
      invQ,
      vchQ,
      jrnQ,
      expQ,
      revQ,
    ]);

    if (!invRes.error && Array.isArray(invRes.data)) {
      cloudInvoices = invRes.data;
      cloudSynced = true;
    }
    if (!vchRes.error && Array.isArray(vchRes.data)) {
      cloudVouchers = vchRes.data;
      cloudSynced = true;
    }
    if (!jrnRes.error && Array.isArray(jrnRes.data)) {
      cloudJournals = jrnRes.data;
    }
    if (!expRes.error && Array.isArray(expRes.data)) {
      cloudExpenses = expRes.data;
    }
    if (!revRes.error && Array.isArray(revRes.data)) {
      cloudRevenues = revRes.data;
    }
  } catch (err) {
    console.warn("Supabase branch financial report fallback:", err);
  }

  // تجميع السجلات المحلية + السحابية بدون تكرار لتفادي أي فجوة في الحسابات
  const localInvoices = params.localInvoices || erpState.invoices || [];
  const localVouchers = params.localVouchers || erpState.vouchers || [];
  const localJournals = params.localJournalEntries || erpState.journalEntries || [];

  const rowsMap = new Map<string, BranchFinancialRow>();
  const ensureRow = (branchId: string): BranchFinancialRow => {
    const existing = rowsMap.get(branchId);
    if (existing) return existing;
    const br = branches.find((b) => b.id === branchId);
    const created: BranchFinancialRow = {
      branchId,
      branchName: br?.nameAr || (branchId === defaultBranchId ? "الفرع الرئيسي" : branchId),
      branchCode: br?.code || branchId.slice(0, 8),
      revenue: 0,
      expenses: 0,
      netProfit: 0,
      invoicesCount: 0,
      vouchersCount: 0,
    };
    rowsMap.set(branchId, created);
    return created;
  };

  if (params.selectedBranch === "ALL") {
    branches.forEach((b) => ensureRow(b.id));
  } else {
    ensureRow(params.selectedBranch);
  }

  // تتبع أرقام المستندات المدمجة لمنع التكرار بين السحابة والمحلي
  const seenInvoiceNumbers = new Set<string>();
  const applyInvoice = (brId: string, invNum: string, invType: string, amount: number) => {
    if (params.selectedBranch !== "ALL" && brId !== params.selectedBranch) return;
    if (invNum && seenInvoiceNumbers.has(invNum)) return;
    if (invNum) seenInvoiceNumbers.add(invNum);
    const row = ensureRow(brId);
    row.invoicesCount += 1;
    const upperType = String(invType || "SALES").toUpperCase();
    if (upperType === "SALES") row.revenue += amount;
    else if (upperType === "SALES_RETURN") row.revenue -= amount;
    else if (upperType === "PURCHASE") row.expenses += amount;
    else if (upperType === "PURCHASE_RETURN") row.expenses -= amount;
  };

  cloudInvoices.forEach((ci) => {
    applyInvoice(
      ci.branch_id || defaultBranchId,
      ci.invoice_number || ci.id,
      ci.type || ci.invoice_type || "SALES",
      Number(ci.total_amount || 0)
    );
  });

  localInvoices.forEach((li) => {
    applyInvoice(
      (li as any).branchId || (li as any).branch_id || defaultBranchId,
      li.invoiceNumber || li.id,
      li.type,
      Number(li.totalAmount || 0)
    );
  });

  const seenVoucherNumbers = new Set<string>();
  const applyVoucher = (brId: string, vNum: string, vType: string, amount: number, notes: string) => {
    if (params.selectedBranch !== "ALL" && brId !== params.selectedBranch) return;
    if (vNum && seenVoucherNumbers.has(vNum)) return;
    if (vNum) seenVoucherNumbers.add(vNum);
    const row = ensureRow(brId);
    row.vouchersCount += 1;
    const upperType = String(vType || "").toUpperCase();
    // نحسب سندات المصروفات والإيرادات المباشرة (غير المربوطة بفاتورة)
    if (upperType === "PAYMENT" && !notes.includes("مورد")) {
      row.expenses += amount;
    } else if (upperType === "RECEIPT" && notes.includes("[إيراد")) {
      row.revenue += amount;
    }
  };

  cloudVouchers.forEach((cv) => {
    applyVoucher(
      cv.branch_id || defaultBranchId,
      cv.voucher_number || cv.id,
      cv.voucher_type || cv.type || "",
      Number(cv.amount || 0),
      cv.description || cv.notes || ""
    );
  });

  localVouchers.forEach((lv) => {
    applyVoucher(
      (lv as any).branchId || (lv as any).branch_id || defaultBranchId,
      lv.voucherNumber || lv.id,
      lv.type,
      Number(lv.amount || 0),
      lv.notes || ""
    );
  });

  cloudExpenses.forEach((ce) => {
    const brId = ce.branch_id || defaultBranchId;
    if (params.selectedBranch !== "ALL" && brId !== params.selectedBranch) return;
    const row = ensureRow(brId);
    row.expenses += Number(ce.amount || ce.total_amount || 0);
  });

  cloudRevenues.forEach((cr) => {
    const brId = cr.branch_id || defaultBranchId;
    if (params.selectedBranch !== "ALL" && brId !== params.selectedBranch) return;
    const row = ensureRow(brId);
    row.revenue += Number(cr.amount || cr.total_amount || 0);
  });

  const rows = Array.from(rowsMap.values()).map((r) => ({
    ...r,
    netProfit: r.revenue - r.expenses,
  }));

  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0);
  const totalExpenses = rows.reduce((s, r) => s + r.expenses, 0);
  const invoicesCount = rows.reduce((s, r) => s + r.invoicesCount, 0);
  const vouchersCount = rows.reduce((s, r) => s + r.vouchersCount, 0);
  const journalCount =
    cloudJournals.length > 0
      ? cloudJournals.length
      : localJournals.filter((j) =>
          params.selectedBranch === "ALL"
            ? true
            : ((j as any).branchId || (j as any).branch_id || defaultBranchId) === params.selectedBranch
        ).length;

  return {
    totalRevenue,
    totalExpenses,
    netProfit: totalRevenue - totalExpenses,
    invoicesCount,
    vouchersCount,
    journalCount,
    rows,
    cloudSynced,
  };
}
