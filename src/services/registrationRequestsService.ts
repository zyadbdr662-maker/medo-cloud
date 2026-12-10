import { supabase } from "../lib/supabaseClient";
import { PlanType, normalizePlanKey } from "../config/plans";
import {
  ensureHashedPassword,
  hashPassword,
  isHashedPassword,
  verifyPassword,
} from "../utils/encryption";

export interface RegistrationRequest {
  id: string;
  requestNumber: string;
  companyNameAr: string;
  companyNameEn: string;
  crNumber: string;
  taxNumber: string;
  phone: string;
  email: string;
  address: string;
  activity: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  planType?: PlanType;
  suggestedSlug?: string;
  source: "self_registration" | "admin_created" | "referral";
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason?: string;
  ipAddress: string;
  device: string;
  location: string;
  createdAt: string;
  processedAt?: string;
  processedBy?: string;
  notes?: string;
  assignedTier?: string;
  trialDays?: number;
  approvedSlug?: string;
  password?: string;
  storageSource?: "supabase" | "local";
}

export interface ActiveSessionItem {
  id: string;
  tenantName: string;
  tenantId: string;
  role: string;
  userEmail: string;
  loginTime: string;
  lastActivity: string;
  ipAddress: string;
  device: string;
  location: string;
  status: "ACTIVE" | "COMPLETED" | "LOCKED";
  source: "admin_created" | "self_registration";
}

export interface CloudRegistrationInput {
  companyName: string;
  managerName: string;
  phone: string;
  email: string;
  planType: PlanType | string;
  city?: string;
  notes?: string;
  password?: string;
}

export interface SubmitRegistrationResult {
  success: boolean;
  request: RegistrationRequest;
  cloudSaved: boolean;
  warning?: string;
}

const STORAGE_KEY_REQUESTS = "medo_erp_registration_requests_v1";
const STORAGE_KEY_SESSIONS = "medo_erp_active_sessions_v1";

export const REGISTRATION_REQUESTS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS public.registration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number text UNIQUE NOT NULL,
  company_name text NOT NULL,
  manager_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  password text,
  plan_type text NOT NULL DEFAULT 'TRIAL',
  status text NOT NULL DEFAULT 'PENDING',
  suggested_slug text,
  approved_slug text,
  city text,
  notes text,
  rejection_reason text,
  source text DEFAULT 'self_registration',
  processed_by text,
  processed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.registration_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert registration_requests" ON public.registration_requests;
CREATE POLICY "Allow public insert registration_requests"
  ON public.registration_requests FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow read registration_requests" ON public.registration_requests;
CREATE POLICY "Allow read registration_requests"
  ON public.registration_requests FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow update registration_requests" ON public.registration_requests;
CREATE POLICY "Allow update registration_requests"
  ON public.registration_requests FOR UPDATE
  USING (true);`;

const STORAGE_KEY_REG_CREDS = "medo_erp_reg_creds_v1";

export function saveRegistrationPasswordCache(requestNumber: string, email: string, password: string): void {
  if (!password) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_REG_CREDS);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    if (requestNumber) map[requestNumber] = password;
    if (email) map[`email:${email.trim().toLowerCase()}`] = password;
    localStorage.setItem(STORAGE_KEY_REG_CREDS, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function getRegistrationPasswordCache(requestNumber?: string, email?: string): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_REG_CREDS);
    if (!raw) return "";
    const map: Record<string, string> = JSON.parse(raw);
    if (requestNumber && map[requestNumber]) return map[requestNumber];
    if (email && map[`email:${email.trim().toLowerCase()}`]) {
      return map[`email:${email.trim().toLowerCase()}`];
    }
  } catch {
    // ignore
  }
  return "";
}

export function buildSafeSlugFromArabic(rawInput: string): string {
  const arMap: Record<string, string> = {
    ا: "a", أ: "a", إ: "i", آ: "a", ى: "a", ة: "h", ب: "b", ت: "t", ث: "th",
    ج: "j", ح: "h", خ: "kh", د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh",
    ص: "s", ض: "d", ط: "t", ظ: "z", ع: "a", غ: "gh", ف: "f", ق: "q", ك: "k",
    ل: "l", م: "m", ن: "n", ه: "h", و: "w", ي: "y", ؤ: "o", ئ: "e", ء: "a",
  };
  const transliterated = (rawInput || "")
    .trim()
    .toLowerCase()
    .split("")
    .map((ch) => arMap[ch] ?? ch)
    .join("");
  const clean = transliterated
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return clean || `tenant-${Date.now().toString(36)}`;
}

const defaultRequests: RegistrationRequest[] = [
  {
    id: "REQ-2026-001",
    requestNumber: "REQ-2026-001",
    companyNameAr: "شركة إبراهيم كراع للتجارة والاستيراد",
    companyNameEn: "Ibrahim Kara Trading",
    crNumber: "CR-2026-88912",
    taxNumber: "300987654300003",
    phone: "+967 777 123 456",
    email: "ibrahim@ibrahim-kurah.cloud",
    address: "صنعاء - شارع حدة التجاري",
    activity: "تجارة عامة واستيراد وتصدير",
    contactName: "إبراهيم كراع",
    contactEmail: "ibrahim@ibrahim-kurah.cloud",
    contactPhone: "+967 777 123 456",
    planType: "PRO",
    suggestedSlug: "ibrahim-kara",
    source: "self_registration",
    status: "PENDING",
    ipAddress: "192.168.1.104",
    device: "Chrome / Windows 11",
    location: "صنعاء، اليمن",
    createdAt: "22/09/2026 14:30",
    storageSource: "local",
  },
  {
    id: "REQ-2026-002",
    requestNumber: "REQ-2026-002",
    companyNameAr: "مؤسسة الأمل الحديثة للمقاولات",
    companyNameEn: "Al-Amal Modern Contracting",
    crNumber: "CR-2026-44210",
    taxNumber: "300112233400003",
    phone: "+967 733 987 654",
    email: "manager@alamal-modern.cloud",
    address: "عدن - المعلا",
    activity: "مقاولات وإنشاءات واستثمار عقاري",
    contactName: "أحمد العبسي",
    contactEmail: "manager@alamal-modern.cloud",
    contactPhone: "+967 733 987 654",
    planType: "BASIC",
    suggestedSlug: "alamal-modern",
    source: "self_registration",
    status: "PENDING",
    ipAddress: "10.0.4.15",
    device: "Safari / macOS",
    location: "عدن، اليمن",
    createdAt: "22/09/2026 11:15",
    storageSource: "local",
  },
];

const defaultActiveSessions: ActiveSessionItem[] = [
  {
    id: "SESS-101",
    tenantName: "مجموعة بن زياد التجارية",
    tenantId: "binziyad",
    role: "MANAGER",
    userEmail: "manager@binziyad.cloud",
    loginTime: "06:00 ص",
    lastActivity: "منذ دقيقة",
    ipAddress: "192.168.1.55",
    device: "Chrome / Windows 11",
    location: "صنعاء، اليمن",
    status: "ACTIVE",
    source: "admin_created",
  },
  {
    id: "SESS-102",
    tenantName: "مجموعة النور الجديد للأدوية",
    tenantId: "alnoor",
    role: "MANAGER",
    userEmail: "info@alnoor-pharma.cloud",
    loginTime: "05:30 ص",
    lastActivity: "منذ 4 دقائق",
    ipAddress: "192.168.1.88",
    device: "Firefox / Android",
    location: "تعز، اليمن",
    status: "ACTIVE",
    source: "self_registration",
  },
];

const mapCloudRowToRequest = (row: any): RegistrationRequest => {
  const plan = normalizePlanKey(row.plan_type);
  return {
    id: String(row.id || row.request_number),
    requestNumber: row.request_number || String(row.id || ""),
    companyNameAr: row.company_name || row.name_ar || "منشأة جديدة",
    companyNameEn: row.suggested_slug || row.company_name || "",
    crNumber: row.cr_number || "—",
    taxNumber: row.tax_number || "—",
    phone: row.phone || "",
    email: row.email || "",
    address: row.city || row.address || "اليمن",
    activity: row.notes || "اشتراك منظومة MeDo ERP السحابية",
    contactName: row.manager_name || row.contact_name || "مدير المنشأة",
    contactEmail: row.email || "",
    contactPhone: row.phone || "",
    planType: plan,
    suggestedSlug: row.suggested_slug || buildSafeSlugFromArabic(row.company_name || ""),
    approvedSlug: row.approved_slug || undefined,
    source: (row.source || "self_registration") as RegistrationRequest["source"],
    status: (row.status || "PENDING") as RegistrationRequest["status"],
    rejectionReason: row.rejection_reason || undefined,
    ipAddress: "Cloud",
    device: "Web Portal",
    location: row.city || "اليمن",
    createdAt: row.created_at || new Date().toISOString(),
    processedAt: row.processed_at || undefined,
    processedBy: row.processed_by || undefined,
    notes: row.notes || undefined,
    assignedTier: plan,
    password: row.password || getRegistrationPasswordCache(row.request_number, row.email) || undefined,
    storageSource: "supabase",
  };
};

export async function submitRegistrationRequestToCloud(
  input: CloudRegistrationInput
): Promise<SubmitRegistrationResult> {
  const normalizedPlan = normalizePlanKey(input.planType);
  const nowIso = new Date().toISOString();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const requestNumber = `REQ-${new Date().getFullYear()}-${rand}`;
  const suggestedSlug = `${buildSafeSlugFromArabic(input.companyName)}-${rand.toString().slice(-2)}`;

  const hashedPassword = input.password ? ensureHashedPassword(input.password) : undefined;

  const localRecord: RegistrationRequest = {
    id: requestNumber,
    requestNumber,
    companyNameAr: input.companyName.trim(),
    companyNameEn: suggestedSlug,
    crNumber: "—",
    taxNumber: "—",
    phone: input.phone.trim(),
    email: input.email.trim().toLowerCase(),
    address: input.city?.trim() || "اليمن",
    activity: input.notes?.trim() || "طلب تسجيل باقة سحابية",
    contactName: input.managerName.trim(),
    contactEmail: input.email.trim().toLowerCase(),
    contactPhone: input.phone.trim(),
    planType: normalizedPlan,
    suggestedSlug,
    source: "self_registration",
    status: "PENDING",
    ipAddress: "Web",
    device: typeof navigator !== "undefined" ? navigator.platform || "Web Browser" : "Web",
    location: input.city?.trim() || "اليمن",
    createdAt: nowIso,
    notes: input.notes?.trim() || undefined,
    assignedTier: normalizedPlan,
    password: hashedPassword,
    storageSource: "local",
  };

  if (hashedPassword) {
    saveRegistrationPasswordCache(requestNumber, localRecord.email, hashedPassword);
  }

  let cloudSaved = false;
  let warning: string | undefined;

  try {
    const basePayload = {
      request_number: requestNumber,
      company_name: localRecord.companyNameAr,
      manager_name: localRecord.contactName,
      phone: localRecord.phone,
      email: localRecord.email,
      plan_type: normalizedPlan,
      status: "PENDING",
      suggested_slug: suggestedSlug,
      city: localRecord.address,
      notes: localRecord.notes || null,
      source: "self_registration",
      created_at: nowIso,
    };

    let { data, error } = await supabase
      .from("registration_requests")
      .insert([
        {
          ...basePayload,
          ...(hashedPassword ? { password: hashedPassword } : {}),
        },
      ])
      .select("*")
      .maybeSingle();

    if (error?.code === "42703") {
      const retry = await supabase
        .from("registration_requests")
        .insert([basePayload])
        .select("*")
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (!error) {
      cloudSaved = true;
      const mapped = data
        ? { ...mapCloudRowToRequest(data), password: data.password || hashedPassword || undefined }
        : { ...localRecord, storageSource: "supabase" as const };
      const existing = RegistrationRequestsService.getRequests();
      RegistrationRequestsService.saveRequests([mapped, ...existing.filter((r) => r.requestNumber !== requestNumber)]);
      return { success: true, request: mapped, cloudSaved: true };
    }

    warning = error.message;
  } catch (err: any) {
    warning = err?.message || "تعذر الاتصال السحابي المباشر";
  }

  // Fallback: حفظ في قائمة الطلبات المحلية لضمان عدم ضياع أي طلب
  const existing = RegistrationRequestsService.getRequests();
  RegistrationRequestsService.saveRequests([localRecord, ...existing]);

  return {
    success: true,
    request: localRecord,
    cloudSaved,
    warning,
  };
}

export async function fetchRegistrationRequestsFromCloud(): Promise<{
  requests: RegistrationRequest[];
  tableMissing: boolean;
}> {
  const localRequests = RegistrationRequestsService.getRequests();
  let tableMissing = false;

  try {
    const { data, error } = await supabase
      .from("registration_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205" || error.message?.includes("registration_requests")) {
        tableMissing = true;
      }
      return { requests: localRequests, tableMissing };
    }

    const cloudRequests = (data || []).map(mapCloudRowToRequest);
    const cloudNumbers = new Set(cloudRequests.map((r) => r.requestNumber));
    const merged = [
      ...cloudRequests,
      ...localRequests.filter((r) => !cloudNumbers.has(r.requestNumber)),
    ];
    return { requests: merged, tableMissing: false };
  } catch {
    return { requests: localRequests, tableMissing: false };
  }
}

export async function updateRegistrationRequestStatusInCloud(params: {
  request: RegistrationRequest;
  status: "APPROVED" | "REJECTED";
  rejectionReason?: string;
  approvedSlug?: string;
  assignedTier?: string;
  processedBy?: string;
}): Promise<{ cloudUpdated: boolean; error?: string }> {
  const { request, status, rejectionReason, approvedSlug, assignedTier, processedBy } = params;
  const nowIso = new Date().toISOString();

  // تحديث محلي متزامن دائماً
  const localList = RegistrationRequestsService.getRequests();
  const updatedLocal = localList.map((r) =>
    r.id === request.id || r.requestNumber === request.requestNumber
      ? {
          ...r,
          status,
          rejectionReason,
          approvedSlug: approvedSlug || r.approvedSlug,
          assignedTier: assignedTier || r.assignedTier,
          processedAt: nowIso,
          processedBy: processedBy || "مالك المنصة",
        }
      : r
  );
  RegistrationRequestsService.saveRequests(updatedLocal);

  try {
    const payload: Record<string, any> = {
      status,
      processed_at: nowIso,
      processed_by: processedBy || "مالك المنصة",
    };
    if (rejectionReason !== undefined) payload.rejection_reason = rejectionReason;
    if (approvedSlug !== undefined) payload.approved_slug = approvedSlug;

    const { error } = await supabase
      .from("registration_requests")
      .update(payload)
      .eq("request_number", request.requestNumber);

    if (status === "APPROVED" && approvedSlug) {
      await syncApprovedTenantUserRecord({
        tenantSlug: approvedSlug,
        email: request.email,
        name: request.contactName || request.companyNameAr,
        password: request.password || getRegistrationPasswordCache(request.requestNumber, request.email),
      });
    }

    if (error) {
      return { cloudUpdated: false, error: error.message };
    }
    return { cloudUpdated: true };
  } catch (err: any) {
    return { cloudUpdated: false, error: err?.message };
  }
}

export async function syncApprovedTenantUserRecord(params: {
  tenantSlug: string;
  email: string;
  name?: string;
  password?: string;
  defaultBranchId?: string;
}): Promise<any | null> {
  const cleanSlug = (params.tenantSlug || "").trim().toLowerCase();
  const cleanEmail = (params.email || "").trim().toLowerCase();
  const rawOrHashedPassword = (params.password || "").trim();
  const hashedPassword = rawOrHashedPassword ? ensureHashedPassword(rawOrHashedPassword) : "";
  if (!cleanSlug || !cleanEmail) return null;

  try {
    let branchId = params.defaultBranchId || "";
    if (!branchId) {
      const { data: branchRows } = await supabase
        .from("branches")
        .select("id")
        .eq("tenant_slug", cleanSlug)
        .limit(1);
      branchId = branchRows?.[0]?.id ? String(branchRows[0].id) : "branch-main";
    }

    const { data: existingUser } = await supabase
      .from("tenant_users")
      .select("*")
      .eq("tenant_slug", cleanSlug)
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (existingUser) {
      const updates: Record<string, any> = {};
      if (!existingUser.password && hashedPassword) {
        updates.password = hashedPassword;
      } else if (existingUser.password && !isHashedPassword(existingUser.password)) {
        updates.password = hashPassword(String(existingUser.password));
      }
      if (!existingUser.default_branch_id && branchId) updates.default_branch_id = branchId;

      if (Object.keys(updates).length > 0) {
        const { error: updateErr } = await supabase
          .from("tenant_users")
          .update(updates)
          .eq("tenant_slug", cleanSlug)
          .ilike("email", cleanEmail);

        if (updateErr?.code === "42703" && updates.password) {
          await supabase
            .from("tenant_users")
            .update({ password: updates.password })
            .eq("tenant_slug", cleanSlug)
            .ilike("email", cleanEmail);
        }
        return { ...existingUser, ...updates };
      }
      return existingUser;
    }

    const baseRow = {
      tenant_slug: cleanSlug,
      email: cleanEmail,
      name: params.name || "مدير المنشأة",
      role: "TENANT_ADMIN",
      status: "ACTIVE",
      points: 1,
    };

    let { data: inserted, error: insertErr } = await supabase
      .from("tenant_users")
      .insert([
        {
          ...baseRow,
          ...(hashedPassword ? { password: hashedPassword } : {}),
          default_branch_id: branchId,
        },
      ])
      .select("*")
      .maybeSingle();

    if (insertErr?.code === "42703") {
      const retryWithPassword = await supabase
        .from("tenant_users")
        .insert([{ ...baseRow, ...(hashedPassword ? { password: hashedPassword } : {}) }])
        .select("*")
        .maybeSingle();
      inserted = retryWithPassword.data;
      insertErr = retryWithPassword.error;

      if (insertErr?.code === "42703") {
        const retryBase = await supabase
          .from("tenant_users")
          .insert([baseRow])
          .select("*")
          .maybeSingle();
        inserted = retryBase.data;
      }
    }

    return inserted || { ...baseRow, password: hashedPassword || undefined, default_branch_id: branchId };
  } catch {
    return null;
  }
}

export async function resolveAndSyncTenantUserOnLogin(params: {
  email: string;
  password?: string;
  tenantSlug?: string;
}): Promise<{
  userRecord: any | null;
  resolvedPassword: string;
  resolvedSlug: string;
}> {
  const cleanEmail = (params.email || "").trim().toLowerCase();
  const preferredSlug = (params.tenantSlug || "").trim().toLowerCase();
  const cleanPassword = (params.password || "").trim();

  if (!cleanEmail) {
    return { userRecord: null, resolvedPassword: "", resolvedSlug: preferredSlug };
  }

  let userRecord: any | null = null;

  try {
    if (preferredSlug) {
      const { data: slugMatch } = await supabase
        .from("tenant_users")
        .select("*")
        .eq("tenant_slug", preferredSlug)
        .ilike("email", cleanEmail)
        .maybeSingle();
      if (slugMatch) userRecord = slugMatch;

      if (!userRecord && (preferredSlug === "medo-tech" || preferredSlug === "demo")) {
        const { data: sysAdmin } = await supabase
          .from("tenant_users")
          .select("*")
          .ilike("email", cleanEmail)
          .eq("role", "SYSTEM_ADMIN")
          .maybeSingle();
        if (sysAdmin) userRecord = sysAdmin;
      }
    } else {
      const { data: emailMatches } = await supabase
        .from("tenant_users")
        .select("*")
        .ilike("email", cleanEmail)
        .limit(1);
      if (emailMatches && emailMatches.length > 0) {
        userRecord = emailMatches[0];
      }
    }
  } catch {
    // ignore and check registration_requests fallback
  }

  let matchedReg: any | null = null;
  let regPassword = getRegistrationPasswordCache(undefined, cleanEmail);

  try {
    const { data: regRows } = await supabase
      .from("registration_requests")
      .select("*")
      .ilike("email", cleanEmail)
      .order("created_at", { ascending: false })
      .limit(5);

    if (Array.isArray(regRows) && regRows.length > 0) {
      matchedReg =
        (preferredSlug
          ? regRows.find(
              (r: any) =>
                String(r.approved_slug || r.suggested_slug || "").trim().toLowerCase() ===
                preferredSlug
            )
          : null) ||
        regRows.find((r: any) => r.status === "APPROVED") ||
        regRows[0];

      if (matchedReg?.password) {
        regPassword = String(matchedReg.password);
      } else if (matchedReg?.request_number) {
        regPassword =
          getRegistrationPasswordCache(String(matchedReg.request_number), cleanEmail) || regPassword;
      }
    }
  } catch {
    // fallback to local registration cache
  }

  if (!matchedReg) {
    const localMatch = RegistrationRequestsService.getRequests().find(
      (r) =>
        (r.email || "").trim().toLowerCase() === cleanEmail &&
        (!preferredSlug ||
          (r.approvedSlug || r.suggestedSlug || "").trim().toLowerCase() === preferredSlug)
    );
    if (localMatch) {
      matchedReg = localMatch;
      regPassword =
        localMatch.password ||
        getRegistrationPasswordCache(localMatch.requestNumber, cleanEmail) ||
        regPassword;
    }
  }

  const effectiveSlug = (
    userRecord?.tenant_slug ||
    preferredSlug ||
    matchedReg?.approved_slug ||
    matchedReg?.approvedSlug ||
    ""
  )
    .trim()
    .toLowerCase();

  // إذا وُجد المستخدم في tenant_users ولكن password فارغة (NULL) أو غير مشفرة، يتم تحديثه وتشفيره تلقائياً
  if (userRecord && !userRecord.password && (regPassword || cleanPassword)) {
    const passwordToPersist = ensureHashedPassword(regPassword || cleanPassword);
    userRecord = { ...userRecord, password: passwordToPersist };
    try {
      await supabase
        .from("tenant_users")
        .update({ password: passwordToPersist })
        .eq("tenant_slug", userRecord.tenant_slug)
        .ilike("email", cleanEmail);
    } catch {
      // ignore if password column isn't migrated yet
    }
  } else if (
    userRecord &&
    userRecord.password &&
    !isHashedPassword(userRecord.password) &&
    cleanPassword &&
    verifyPassword(cleanPassword, String(userRecord.password))
  ) {
    const upgradedHash = hashPassword(cleanPassword);
    userRecord = { ...userRecord, password: upgradedHash };
    try {
      await supabase
        .from("tenant_users")
        .update({ password: upgradedHash })
        .eq("tenant_slug", userRecord.tenant_slug)
        .ilike("email", cleanEmail);
    } catch {
      // ignore
    }
  }

  // إذا لم يوجد في tenant_users ووجد طلب تسجيل معتمد (أو منشأة مفعلة لنفس البريد)
  if (!userRecord && matchedReg && effectiveSlug) {
    const isApproved =
      matchedReg.status === "APPROVED" || Boolean(matchedReg.approved_slug || matchedReg.approvedSlug);
    const passwordMatches =
      !regPassword || !cleanPassword || verifyPassword(cleanPassword, regPassword);

    if (isApproved && passwordMatches) {
      const synced = await syncApprovedTenantUserRecord({
        tenantSlug: effectiveSlug,
        email: cleanEmail,
        name: matchedReg.manager_name || matchedReg.contactName || matchedReg.company_name || matchedReg.companyNameAr,
        password: ensureHashedPassword(regPassword || cleanPassword) || undefined,
      });
      if (synced) {
        userRecord = synced;
      }
    }
  }

  const resolvedPassword = String(userRecord?.password || regPassword || "").trim();
  return {
    userRecord,
    resolvedPassword,
    resolvedSlug: effectiveSlug,
  };
}

export const RegistrationRequestsService = {
  getRequests: (): RegistrationRequest[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEY_REQUESTS);
      if (data) return JSON.parse(data);
    } catch {}
    return defaultRequests;
  },

  saveRequests: (reqs: RegistrationRequest[]) => {
    try {
      localStorage.setItem(STORAGE_KEY_REQUESTS, JSON.stringify(reqs));
    } catch {}
  },

  addRequest: (newReq: Omit<RegistrationRequest, "id" | "requestNumber" | "createdAt" | "status">) => {
    const list = RegistrationRequestsService.getRequests();
    const idNum = list.length + 1;
    const item: RegistrationRequest = {
      ...newReq,
      id: `REQ-2026-00${idNum}`,
      requestNumber: `REQ-2026-00${idNum}`,
      createdAt: new Date().toLocaleString("ar-SA"),
      status: "PENDING",
    };
    list.unshift(item);
    RegistrationRequestsService.saveRequests(list);
    return item;
  },

  updateStatus: (id: string, status: "APPROVED" | "REJECTED", reason?: string, tier?: string, days?: number) => {
    const list = RegistrationRequestsService.getRequests();
    const updated = list.map((r) => {
      if (r.id === id) {
        return {
          ...r,
          status,
          rejectionReason: reason,
          assignedTier: tier,
          trialDays: days,
          processedAt: new Date().toLocaleString("ar-SA"),
          processedBy: "بدر (مدير النظام الأعلى)",
        };
      }
      return r;
    });
    RegistrationRequestsService.saveRequests(updated);
    return updated;
  },

  deleteRequest: (id: string) => {
    const list = RegistrationRequestsService.getRequests();
    const filtered = list.filter((r) => r.id !== id);
    RegistrationRequestsService.saveRequests(filtered);
    return filtered;
  },

  getActiveSessions: (): ActiveSessionItem[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEY_SESSIONS);
      if (data) return JSON.parse(data);
    } catch {}
    return defaultActiveSessions;
  },

  saveActiveSessions: (sessions: ActiveSessionItem[]) => {
    try {
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));
    } catch {}
  },

  terminateSession: (sessionId: string) => {
    const list = RegistrationRequestsService.getActiveSessions();
    const updated = list.filter((s) => s.id !== sessionId);
    RegistrationRequestsService.saveActiveSessions(updated);
    return updated;
  },
};
