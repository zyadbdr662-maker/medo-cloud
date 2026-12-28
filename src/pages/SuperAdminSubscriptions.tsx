import React, { Suspense, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Building2,
  ShieldCheck,
  CreditCard,
  Receipt,
  PlusCircle,
  Trash2,
  Printer,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
  RefreshCw,
  FileText,
  Users,
  DollarSign,
  Calendar,
  ExternalLink,
  Activity,
  Layers,
  Award,
  Clock,
  Sliders,
  Database,
  Globe,
  MessageCircle,
  Save,
  ChevronRight,
  ChevronLeft,
  Lock,
  Server,
  Cloud,
  HardDrive,
  User,
  CheckCheck,
  Sparkles,
  Download,
  Upload,
  TrendingUp,
  Wallet,
  Plus,
  Power,
  BarChart3,
  Package,
  Eye,
  XCircle,
  ChevronDown,
  Store,
  Edit3,
  Network,
  Coins,
  KeyRound,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { SystemBackupPanel } from "../components/modules/SystemBackupPanel";
import { MarketingAdminView } from "../components/MarketingAdminView";
import { UnifiedUsersRolesView } from "../components/UnifiedUsersRolesView";
import {
  StorePublishRequestRecord,
  approveStorePublishRequest,
  fetchPendingStorePublishRequests,
  rejectStorePublishRequest,
} from "../services/storefrontService";
import { StorePublishRequestsView } from "../components/owner/StorePublishRequestsView";
import { ModulesPointsTab } from "../components/owner/ModulesPointsTab";
import { TenantPointsBalanceTab } from "../components/owner/TenantPointsBalanceTab";
import { PasswordManagementView } from "../components/owner/PasswordManagementView";
import { ModuleAppsManager } from "../components/owner/ModuleAppsManager";
import { OwnerAppDistributionTab } from "../components/OwnerAppDistributionTab";
import { OwnerGuideTab } from "../components/OwnerGuideTab";
import { OwnerSessionSummaryView } from "../components/OwnerSessionSummaryView";
import { useActiveBranch } from "../hooks/useActiveBranch";
import {
  listSystemModules,
  fetchPlanModules,
  savePlanModules,
  type SystemModuleRecord,
  type PlanModuleRecord,
} from "../services/pointsService";
import { ModuleErrorBoundary } from "../components/common/ModuleErrorBoundary";
import { WindowModal } from "../components/ui/WindowModal";
import { AdminThemeSwitcher } from "../components/admin/AdminThemeSwitcher";
import { applyAdminTheme, getStoredAdminTheme } from "../config/adminTheme";
import {
  logAdminAuditEvent,
  maskAccessToken,
  signOutAdmin,
} from "../services/adminAuthService";

const ProjectMapViewer = React.lazy(() => import("../components/ProjectMapViewer"));
import {
  ROLE_WEIGHTS,
  RoleKey,
  canAddUser,
  calculateUsedPoints,
} from "../config/roleWeights";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { universalPrint } from "../utils/printHelper";
import {
  PLANS_CONFIG,
  ERP_MODULES_CATALOG,
  PlanType as CorePlanType,
  PlanDynamicOverride,
  TenantModuleOverrides,
  getEffectivePlanConfig,
  getPlanOverridesFromStorage,
  savePlanOverridesToStorage,
  getTenantOverridesFromStorage,
  saveTenantOverridesToStorage,
  normalizePlanKey,
} from "../config/plans";
import {
  RegistrationRequest,
  fetchRegistrationRequestsFromCloud,
  updateRegistrationRequestStatusInCloud,
  getRegistrationPasswordCache,
  REGISTRATION_REQUESTS_TABLE_SQL,
} from "../services/registrationRequestsService";
import {
  generateSecureToken,
  TENANT_ACCESS_TOKEN_SQL,
  SHARED_LINKS_TABLE_SQL,
} from "../utils/secureToken";
import { ensureHashedPassword, isHashedPassword } from "../utils/encryption";
import {
  CLOUD_PROVIDER_META,
  CloudDbProvider,
  EXTERNAL_DB_CONNECTIONS_TABLE_SQL,
  ExternalDbConnection,
  ExternalDbTestResult,
  buildPostgresConnectionString,
  fetchExternalDbConnections,
  saveExternalDbConnection,
  testExternalDbConnection,
} from "../services/externalCloudDbService";
import {
  PERSONAL_VAULT_SLUG,
  VaultAccessLink,
  buildFilesVaultUrl,
  createVaultAccessLink,
  deleteVaultAccessLink,
  isPersonalVaultSlug,
  listVaultAccessLinks,
  toggleVaultAccessLink,
  updateVaultAccessLinkPin,
} from "../services/filesVaultService";

// ========================================================
// 1. الواجهات والأنواع المشتركة (Interfaces & Types)
// ========================================================
export type PlanType = "SHOP" | "TRIAL" | "BASIC" | "STARTER" | "PRO" | "ENTERPRISE" | "pro_trader_suite";
export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELLED";
export interface SubscriptionItem {
  id: string | number;
  tenant_slug: string;
  plan_type: PlanType;
  status: SubscriptionStatus;
  trial_ends_at: string;
  max_points: number;
  access_token?: string | null;
  is_active?: boolean;
}

export interface PrivatePharmacyTenant {
  tenant_slug: string;
  pharmacy_name: string;
  phone?: string | null;
  address?: string | null;
  tax_number?: string | null;
  created_at: string;
  is_active: boolean;
  plan_type: PlanType;
  subscription_status?: SubscriptionStatus;
}

export interface PharmacyTenantStats {
  tenant_slug: string;
  pharmacy_name: string;
  sales_count: number;
  medicines_count: number;
  customers_count: number;
  staff_count: number;
  total_sales_amount: number;
}

export interface TenantUser {
  id: string | number;
  tenant_slug: string;
  name: string;
  email: string;
  role: RoleKey;
  points: number;
  status: "ACTIVE" | "INACTIVE";
  created_at: string;
}

export interface PaymentRecord {
  id: string | number;
  invoice_number: string;
  tenant_slug: string;
  amount: number;
  currency: string;
  plan_type: PlanType;
  billing_cycle: "MONTHLY" | "YEARLY";
  status: "PAID" | "PENDING" | "CANCELLED" | "REFUNDED" | "REJECTED";
  created_at: string;
  valid_until: string;
  transfer_number?: string;
  transfer_reference?: string;
  receipt_url?: string;
  rejection_reason?: string;
  notes?: string;
}

export interface ExpenseRecord {
  id: string | number;
  expense_type: string;
  description: string;
  amount: number;
  currency: string;
  expense_date: string;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  details: string | null;
  performed_by: string;
  created_at: string;
}

export interface SystemModuleItem {
  id: string;
  module_key: string;
  name_ar: string;
  name_en: string | null;
  description: string | null;
  icon: string | null;
  is_active: boolean;
  default_for_plans: string[];
  sort_order: number;
}

export interface TenantModuleItem {
  id: string;
  tenant_slug: string;
  module_key: string;
  is_enabled: boolean;
  enabled_at: string;
}

export interface StorageProviderItem {
  id: string;
  provider_key: string;
  name_ar: string;
  name_en: string | null;
  provider_type: string;
  icon: string | null;
  is_enabled: boolean;
  is_primary: boolean;
  status: "connected" | "disconnected" | "error";
  last_checked_at: string | null;
  sort_order: number;
}

// ========================================================
// 2. الثوابت وإعدادات الباقات (Constants)
// ========================================================
export const PLAN_CONFIG_MAP: Record<
  PlanType,
  { nameAr: string; maxPoints: number; monthly: number; yearly: number; badgeColor: string }
> = {
  SHOP: {
    nameAr: "باقة المحل (Shop)",
    maxPoints: 1000,
    monthly: 5,
    yearly: 50,
    badgeColor: "bg-teal-500/20 text-teal-300 border-teal-500/30",
  },
  TRIAL: {
    nameAr: "تجريبية مجانية (Trial)",
    maxPoints: 5,
    monthly: 0,
    yearly: 0,
    badgeColor: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  },
  BASIC: {
    nameAr: "الباقة الأساسية (Basic)",
    maxPoints: 10,
    monthly: 25,
    yearly: 250,
    badgeColor: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  },
  STARTER: {
    nameAr: "التأسيسية (Starter)",
    maxPoints: 5000,
    monthly: 29,
    yearly: 290,
    badgeColor: "bg-slate-500/20 text-slate-300 border-slate-500/30",
  },
  PRO: {
    nameAr: "الاحترافية (Pro)",
    maxPoints: 25000,
    monthly: 79,
    yearly: 790,
    badgeColor: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  },
  ENTERPRISE: {
    nameAr: "المؤسسية الشاملة (Enterprise)",
    maxPoints: 100000,
    monthly: 199,
    yearly: 1990,
    badgeColor: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  },
  pro_trader_suite: {
    nameAr: "نظام التاجر المحترف (pro_trader_suite)",
    maxPoints: 10000,
    monthly: 100,
    yearly: 1000,
    badgeColor: "bg-[#C9A227]/20 text-[#C9A227] border-[#C9A227]/50",
  },
};

// ========================================================
// 3. دالة تسجيل التدقيق المركزية (logAudit) - Supabase فقط
// ========================================================
export const logAudit = async (
  action: string,
  details: string,
  performedBy: string = "مالك المنصة"
): Promise<{ success: boolean; error?: string }> => {
  try {
    const { error } = await supabase.from("admin_audit_logs").insert([
      {
        action,
        details,
        performed_by: performedBy,
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("Supabase logAudit error:", error.message);
      return { success: false, error: error.message };
    }
    // تسجيل متزامن في سجل التدقيق الأمني الجديد (admin_audit_log)
    void logAdminAuditEvent(action, details, { performed_by: performedBy });
    return { success: true };
  } catch (err: any) {
    console.error("logAudit exception:", err);
    return { success: false, error: err.message || "فشل الاتصال بقاعدة البيانات" };
  }
};

// ========================================================
// 4. المكون الفرعي: سجل التدقيق (AdminAuditLogTab)
// ========================================================
export const AdminAuditLogTab: React.FC<{
  onToast: (type: "success" | "error", message: string) => void;
}> = ({ onToast }) => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [actionCategory, setActionCategory] = useState<string>("ALL");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const PAGE_SIZE = 20;

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("admin_audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) {
        if (error.code === "42P01") {
          console.warn("admin_audit_logs table not found (42P01), graceful fallback.");
        } else {
          console.warn(`فشل جلب سجلات التدقيق: ${error.message}`);
        }
        setLogs([]);
      } else {
        setLogs(data || []);
      }
    } catch (err: any) {
      console.warn("خطأ اتصال بسجل التدقيق:", err);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const getActionMeta = (action: string) => {
    switch (action) {
      case "create_tenant":
        return { label: "إنشاء منشأة", icon: PlusCircle, color: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30" };
      case "renew_subscription":
        return { label: "تجديد اشتراك", icon: RefreshCw, color: "text-blue-400 bg-blue-500/15 border-blue-500/30" };
      case "create_user":
        return { label: "إضافة موظف", icon: User, color: "text-blue-400 bg-blue-500/15 border-blue-500/30" };
      case "delete_user":
        return { label: "حذف موظف", icon: Trash2, color: "text-red-400 bg-red-500/15 border-red-500/30" };
      case "record_payment":
        return { label: "تسجيل دفعة", icon: CreditCard, color: "text-amber-400 bg-amber-500/15 border-amber-500/30" };
      case "issue_invoice":
        return { label: "إصدار فاتورة", icon: FileText, color: "text-teal-400 bg-teal-500/15 border-teal-500/30" };
      case "copy_tenant_link":
        return { label: "نسخ رابط المنشأة", icon: Copy, color: "text-indigo-400 bg-indigo-500/15 border-indigo-500/30" };
      case "update_security":
        return { label: "تعديل أمان", icon: Sliders, color: "text-purple-400 bg-purple-500/15 border-purple-500/30" };
      case "toggle_module":
        return { label: "تعديل وحدة", icon: Layers, color: "text-pink-400 bg-pink-500/15 border-pink-500/30" };
      case "toggle_storage_provider":
      case "set_primary_storage":
        return { label: "التخزين السحابي", icon: Database, color: "text-cyan-400 bg-cyan-500/15 border-cyan-500/30" };
      default:
        return { label: action, icon: Activity, color: "text-slate-300 bg-slate-800 border-slate-700" };
    }
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      const matchSearch =
        (item.details || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.performed_by || "").toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchSearch) return false;

      if (actionCategory === "CREATE") return item.action.includes("create");
      if (actionCategory === "DELETE") return item.action.includes("delete");
      if (actionCategory === "PAYMENT") return item.action === "record_payment" || item.action === "issue_invoice";
      if (actionCategory === "SECURITY") return item.action === "update_security";
      if (actionCategory === "STORAGE") return item.action.includes("storage");
      return true;
    });
  }, [logs, searchQuery, actionCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredLogs.slice(start, start + PAGE_SIZE);
  }, [filteredLogs, currentPage]);

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* شريط التحكم العلوي */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 shadow-lg flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="بحث في تفاصيل الحركات والمنفّذ..."
            className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#C9A227] transition"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 text-xs">
          {[
            { id: "ALL", label: "كافة الحركات" },
            { id: "CREATE", label: "الإنشاء والإضافة" },
            { id: "DELETE", label: "الحذف" },
            { id: "PAYMENT", label: "الدفع والفوترة" },
            { id: "SECURITY", label: "الأمان" },
            { id: "STORAGE", label: "التخزين" },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setActionCategory(cat.id);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition cursor-pointer ${
                actionCategory === cat.id
                  ? "bg-[#C9A227] text-slate-950 shadow-md"
                  : "bg-[#071324] text-slate-300 hover:text-white border border-[#1E3A5F]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <span className="text-xs text-slate-400 font-mono">
            إجمالي: <strong className="text-white">{filteredLogs.length}</strong> حركة
          </span>
          <button
            onClick={fetchAuditLogs}
            disabled={loading}
            className="p-2.5 bg-[#071324] hover:bg-[#1A365D] border border-[#1E3A5F] rounded-xl text-slate-300 hover:text-white transition cursor-pointer"
            title="تحديث البيانات من Supabase"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#C9A227]" : ""}`} />
          </button>
        </div>
      </div>

      {/* جدول الحركات */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl shadow-2xl">
        <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
          <table className="min-w-[900px] w-full text-right text-xs">
            <thead>
              <tr className="bg-[#071324] text-slate-400 border-b border-[#1E3A5F] uppercase tracking-wider text-[11px]">
                <th className="py-4 px-5 font-bold w-12 text-center">الأيقونة</th>
                <th className="py-4 px-5 font-bold w-44">نوع الحركة</th>
                <th className="py-4 px-5 font-bold">التفاصيل والبيانات الإدارية</th>
                <th className="py-4 px-5 font-bold w-36">المنفّذ</th>
                <th className="py-4 px-5 font-bold w-44">التاريخ والوقت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-slate-400">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-5 h-5 animate-spin text-[#C9A227]" />
                      <span>جاري جلب سجلات التدقيق من Supabase...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-slate-800/80 text-slate-400 mx-auto flex items-center justify-center border border-slate-700">
                        <Clock className="w-7 h-7 text-slate-400" />
                      </div>
                      <h4 className="text-base font-bold text-white">لا توجد حركات مسجلة</h4>
                      <p className="text-xs text-slate-400">
                        {searchQuery
                          ? "لم نجد أي نتيجة تطابق معايير البحث."
                          : "سيتم تسجيل أي حركة إدارية جديدة في Supabase وعرضها هنا مباشرة."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((item) => {
                  const meta = getActionMeta(item.action);
                  const Icon = meta.icon;

                  return (
                    <tr key={item.id} className="hover:bg-[#162D50] transition">
                      <td className="py-3.5 px-5 text-center">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center border mx-auto ${meta.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold border ${meta.color}`}>
                          {meta.label}
                        </span>
                        <div className="font-mono text-[10px] text-slate-500 mt-0.5">{item.action}</div>
                      </td>
                      <td className="py-3.5 px-5 text-slate-200 font-medium leading-relaxed">
                        {item.details || "—"}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#071324] border border-[#1E3A5F] text-slate-300 font-bold text-[11px]">
                          <User className="w-3 h-3 text-[#C9A227]" />
                          <span>{item.performed_by || "مالك المنصة"}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                        {new Date(item.created_at).toLocaleString("ar-YE", {
                          dateStyle: "short",
                          timeStyle: "medium",
                        })}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* الترقيم */}
        {filteredLogs.length > PAGE_SIZE && (
          <div className="p-3.5 bg-[#071324] border-t border-[#1E3A5F] flex items-center justify-between text-xs">
            <span className="text-slate-400">
              الصفحة <strong className="text-white">{currentPage}</strong> من <strong className="text-white">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 bg-[#112240] hover:bg-[#1A365D] disabled:opacity-40 disabled:cursor-not-allowed border border-[#1E3A5F] rounded-xl text-slate-300 transition flex items-center gap-1 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السابق</span>
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 bg-[#112240] hover:bg-[#1A365D] disabled:opacity-40 disabled:cursor-not-allowed border border-[#1E3A5F] rounded-xl text-slate-300 transition flex items-center gap-1 cursor-pointer"
              >
                <span>التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ========================================================
// 5. المكون الفرعي: الإعدادات الأمنية (SecuritySettingsTab)
// ========================================================
export const SecuritySettingsTab: React.FC<{
  onToast: (type: "success" | "error", message: string) => void;
}> = ({ onToast }) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const [sessionTimeout, setSessionTimeout] = useState<string>("30");
  const [forcePasswordChange, setForcePasswordChange] = useState<boolean>(false);
  const [passwordChangeDays, setPasswordChangeDays] = useState<string>("60");
  const [whatsappNumber, setWhatsappNumber] = useState<string>("967770000000");
  const [whatsappWelcome, setWhatsappWelcome] = useState<string>("مرحباً بكم في مركز دعم MeDo ERP السحابي");
  const [whatsappHours, setWhatsappHours] = useState<string>("8:00 ص - 10:00 م (السبت - الخميس)");

  const [currentIp, setCurrentIp] = useState<string>("جاري الجلب...");
  const [lastLoginTime] = useState<string>(() => {
    return new Date().toLocaleString("ar-YE", { dateStyle: "full", timeStyle: "medium" });
  });

  useEffect(() => {
    fetch("https://api.ipify.org?format=json")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.ip) setCurrentIp(data.ip);
      })
      .catch(() => setCurrentIp("تعذر تحديد IP الخارجي"));
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from("admin_settings").select("key, value");

      if (error) {
        if (error.code === "42P01") {
          console.warn("admin_settings table not found (42P01), using default fallback settings.");
        } else {
          console.warn(`فشل تحميل الإعدادات من Supabase: ${error.message}`);
        }
      } else if (data) {
        const map = new Map(data.map((item) => [item.key, item.value]));

        if (map.has("session_timeout_minutes")) {
          setSessionTimeout(map.get("session_timeout_minutes") || "30");
        }
        if (map.has("password_force_change_days")) {
          const val = map.get("password_force_change_days") || "0";
          if (val === "0") {
            setForcePasswordChange(false);
          } else {
            setForcePasswordChange(true);
            setPasswordChangeDays(val);
          }
        }
        if (map.has("whatsapp_support_number")) {
          setWhatsappNumber(map.get("whatsapp_support_number") || "");
        }
        if (map.has("whatsapp_welcome_message")) {
          setWhatsappWelcome(map.get("whatsapp_welcome_message") || "");
        }
        if (map.has("whatsapp_support_hours")) {
          setWhatsappHours(map.get("whatsapp_support_hours") || "");
        }
      }
    } catch (err: any) {
      onToast("error", `خطأ أثناء الاتصال بالإعدادات: ${err.message || "تعذر التحميل"}`);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const now = new Date().toISOString();
    const rowsToUpsert = [
      { key: "session_timeout_minutes", value: String(sessionTimeout), updated_at: now },
      {
        key: "password_force_change_days",
        value: forcePasswordChange ? String(passwordChangeDays) : "0",
        updated_at: now,
      },
      { key: "whatsapp_support_number", value: String(whatsappNumber).trim(), updated_at: now },
      { key: "whatsapp_welcome_message", value: String(whatsappWelcome).trim(), updated_at: now },
      { key: "whatsapp_support_hours", value: String(whatsappHours).trim(), updated_at: now },
    ];

    try {
      const { error } = await supabase.from("admin_settings").upsert(rowsToUpsert, {
        onConflict: "key",
      });

      if (error) {
        onToast("error", `تعذر حفظ الإعدادات في Supabase: ${error.message}`);
      } else {
        onToast("success", "تم حفظ وتحديث الإعدادات الأمنية في Supabase بنجاح");
        await logAudit(
          "update_security",
          `تحديث الإعدادات الأمنية: مهلة الجلسة ${sessionTimeout}د، دورية كلمة المرور: ${forcePasswordChange ? passwordChangeDays + " يوم" : "معطل"}`
        );
      }
    } catch (err: any) {
      onToast("error", `حدث استثناء أثناء الحفظ: ${err.message || "فشلت العملية"}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveSettings} className="space-y-6 text-right font-sans" dir="rtl">
      {/* بطاقة الاتصال والـ IP */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">معلومات الاتصال والتحقق الأمني الحالي</h3>
              <p className="text-xs text-slate-400">جلسة مالك المنصة المعتمدة</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadSettings}
            disabled={loading}
            className="p-2 bg-[#071324] hover:bg-[#1A365D] border border-[#1E3A5F] rounded-xl text-slate-300 transition"
            title="إعادة تحميل من Supabase"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#C9A227]" : ""}`} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="bg-[#071324] border border-[#1E3A5F] rounded-xl p-3.5 flex items-center justify-between">
            <span className="text-slate-400 font-bold">عنوان الـ IP الحالي للمتصفح:</span>
            <span className="font-mono font-black text-[#C9A227]">{currentIp}</span>
          </div>

          <div className="bg-[#071324] border border-[#1E3A5F] rounded-xl p-3.5 flex items-center justify-between">
            <span className="text-slate-400 font-bold">توقيت تسجيل الدخول الحالي:</span>
            <span className="font-mono text-emerald-400 font-bold">{lastLoginTime}</span>
          </div>
        </div>
      </div>

      {/* مدة الجلسة وكلمة المرور */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex items-center gap-2 border-b border-[#1E3A5F] pb-3">
          <Lock className="w-5 h-5 text-[#C9A227]" />
          <h3 className="text-sm font-black text-white">سياسات الجلسات وأمان كلمات المرور</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div>
            <label className="font-bold text-slate-200 block mb-1.5">
              مهلة إغلاق الجلسة التلقائي (Session Timeout):
            </label>
            <select
              value={sessionTimeout}
              onChange={(e) => setSessionTimeout(e.target.value)}
              className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227]"
            >
              <option value="15">15 دقيقة (أمان عالي جداً)</option>
              <option value="30">30 دقيقة (الوضع الافتراضي الموصى به)</option>
              <option value="60">ساعة واحدة (60 دقيقة)</option>
              <option value="120">ساعتان (120 دقيقة)</option>
              <option value="240">4 ساعات (240 دقيقة)</option>
            </select>
            <p className="text-[11px] text-slate-400 mt-1">
              إغلاق آلي للشاشة عند انعدام النشاط لحماية البيانات المحاسبية.
            </p>
          </div>

          <div>
            <label className="font-bold text-slate-200 block mb-1.5">
              سياسة دورية تغيير كلمات المرور:
            </label>
            <div className="flex items-center gap-3 bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={forcePasswordChange}
                  onChange={(e) => setForcePasswordChange(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#0057D2]"></div>
              </label>
              <span className="font-bold text-slate-200">
                {forcePasswordChange ? "مُفعّل (إلزامي)" : "معطّل"}
              </span>

              {forcePasswordChange && (
                <select
                  value={passwordChangeDays}
                  onChange={(e) => setPasswordChangeDays(e.target.value)}
                  className="mr-auto bg-[#112240] border border-[#1E3A5F] rounded-lg px-2.5 py-1 text-white font-mono text-xs focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="30">كل 30 يوماً</option>
                  <option value="60">كل 60 يوماً</option>
                  <option value="90">كل 90 يوماً</option>
                </select>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              إلزام مسؤولي المنشآت بتحديث كلمات مرورهم دورياً.
            </p>
          </div>
        </div>
      </div>

      {/* إعدادات دعم واتساب */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex items-center gap-2 border-b border-[#1E3A5F] pb-3">
          <MessageCircle className="w-5 h-5 text-emerald-400" />
          <h3 className="text-sm font-black text-white">إعدادات الدعم الفني عبر واتساب (WhatsApp Support)</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-bold text-slate-200 block mb-1">رقم واتساب المعتمد للدعم:</label>
            <input
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="مثال: 967770000000"
              className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div>
            <label className="font-bold text-slate-200 block mb-1">أوقات وساعات تقديم الدعم:</label>
            <input
              type="text"
              value={whatsappHours}
              onChange={(e) => setWhatsappHours(e.target.value)}
              placeholder="مثال: 8:00 ص - 10:00 م (السبت - الخميس)"
              className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div className="md:col-span-2">
            <label className="font-bold text-slate-200 block mb-1">رسالة الترحيب والبدء التلقائية:</label>
            <textarea
              rows={2}
              value={whatsappWelcome}
              onChange={(e) => setWhatsappWelcome(e.target.value)}
              className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227] leading-relaxed"
              required
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 px-6 py-3 bg-[#0057D2] hover:bg-blue-600 text-white font-black rounded-xl shadow-lg shadow-blue-900/30 transition cursor-pointer text-xs disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "جاري الحفظ في Supabase..." : "حفظ الإعدادات الأمنية"}</span>
        </button>
      </div>
    </form>
  );
};

// ========================================================
// 6. المكون الفرعي: وحدات النظام للمنشآت (SystemModulesTab)
// ========================================================
export const SystemModulesTab: React.FC<{
  tenants: SubscriptionItem[];
  onToast: (type: "success" | "error", message: string) => void;
}> = ({ tenants, onToast }) => {
  const [selectedTenantSlug, setSelectedTenantSlug] = useState<string>("");
  const [modules, setModules] = useState<SystemModuleItem[]>([]);
  const [tenantModules, setTenantModules] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);

  // تعيين أول منشأة افتراضية
  useEffect(() => {
    if (tenants.length > 0 && !selectedTenantSlug) {
      setSelectedTenantSlug(tenants[0].tenant_slug);
    }
  }, [tenants, selectedTenantSlug]);

  // جلب كتالوج الوحدات من جدول system_modules
  const fetchSystemModules = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("system_modules")
        .select("*")
        .order("sort_order", { ascending: true });

      if (error) {
        if (error.code === "42P01") {
          console.warn("system_modules table not found (42P01), graceful fallback.");
        } else {
          console.warn(`فشل جلب وحدات النظام: ${error.message}`);
        }
      } else {
        setModules(data || []);
      }
    } catch (err: any) {
      console.warn("خطأ اتصال بوحدات النظام:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSystemModules();
  }, [fetchSystemModules]);

  // جلب تفعيل الوحدات للمنشأة المختارة من tenant_modules
  const fetchTenantModules = useCallback(async (slug: string) => {
    if (!slug) return;
    try {
      const { data, error } = await supabase
        .from("tenant_modules")
        .select("module_key, is_enabled")
        .eq("tenant_slug", slug);

      if (error) {
        if (error.code === "42P01") {
          console.warn(`tenant_modules table not found (42P01) for tenant (${slug})`);
        } else {
          console.warn(`تعذر قراءة وحدات المنشأة (${slug}): ${error.message}`);
        }
      } else {
        const stateMap: Record<string, boolean> = {};
        (data || []).forEach((item) => {
          stateMap[item.module_key] = item.is_enabled;
        });
        setTenantModules(stateMap);
      }
    } catch (err: any) {
      console.warn(`خطأ أثناء جلب إعدادات الوحدات:`, err);
    }
  }, []);

  useEffect(() => {
    if (selectedTenantSlug) {
      fetchTenantModules(selectedTenantSlug);
    }
  }, [selectedTenantSlug, fetchTenantModules]);

  // تفعيل / تعطيل وحدة لمنشأة محددة مع التحديث في Supabase وسجل التدقيق
  const handleToggleModule = async (moduleKey: string, currentVal: boolean) => {
    if (!selectedTenantSlug) {
      onToast("error", "يرجى تحديد المنشأة أولاً");
      return;
    }

    setUpdatingKey(moduleKey);
    const newVal = !currentVal;

    try {
      const { error } = await supabase.from("tenant_modules").upsert(
        [
          {
            tenant_slug: selectedTenantSlug,
            module_key: moduleKey,
            is_enabled: newVal,
            enabled_at: new Date().toISOString(),
          },
        ],
        { onConflict: "tenant_slug,module_key" }
      );

      if (error) {
        onToast("error", `فشل تحديث حالة الوحدة في Supabase: ${error.message}`);
      } else {
        setTenantModules((prev) => ({ ...prev, [moduleKey]: newVal }));
        onToast("success", `تم ${newVal ? "تفعيل" : "تعطيل"} الوحدة (${moduleKey}) لمنشأة (${selectedTenantSlug})`);
        await logAudit(
          "toggle_module",
          `${newVal ? "تفعيل" : "تعطيل"} الوحدة (${moduleKey}) للمنشأة (${selectedTenantSlug})`
        );
      }
    } catch (err: any) {
      onToast("error", `خطأ استثناء: ${err.message}`);
    } finally {
      setUpdatingKey(null);
    }
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* شريط اختيار المنشأة */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white">إدارة وحدات النظام للمنشآت</h3>
            <p className="text-xs text-slate-400">تخصيص وتفعيل الوحدات المحاسبية والمخزنية لكل مستأجر على حدة</p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-bold text-slate-300 whitespace-nowrap">المنشأة المستهدفة:</span>
          <select
            value={selectedTenantSlug}
            onChange={(e) => setSelectedTenantSlug(e.target.value)}
            className="bg-[#071324] border border-[#1E3A5F] text-[#C9A227] font-bold rounded-xl px-4 py-2 text-xs focus:outline-none focus:border-[#C9A227] w-full sm:w-60"
          >
            {tenants.map((t) => (
              <option key={t.tenant_slug} value={t.tenant_slug}>
                {t.tenant_slug} ({t.plan_type})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* شبكة بطاقات الوحدات (Modules Grid) */}
      {loading ? (
        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-12 text-center text-slate-400 flex items-center justify-center gap-2">
          <RefreshCw className="w-5 h-5 animate-spin text-[#C9A227]" />
          <span>جاري قراءة وحدات النظام من Supabase...</span>
        </div>
      ) : modules.length === 0 ? (
        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-12 text-center text-slate-400">
          لا توجد وحدات نظام مسجلة في جدول system_modules.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {modules.map((mod) => {
            const isEnabled = tenantModules[mod.module_key] !== undefined ? tenantModules[mod.module_key] : true;
            const isUpdating = updatingKey === mod.module_key;

            return (
              <div
                key={mod.id}
                className={`bg-[#112240] border rounded-2xl p-5 shadow-lg flex flex-col justify-between transition-all duration-300 ${
                  isEnabled ? "border-[#1E3A5F] hover:border-blue-500/50" : "border-slate-800/80 opacity-70"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-2xl font-mono">
                      {mod.icon === "BookOpen"
                        ? "📖"
                        : mod.icon === "ShoppingBag"
                        ? "🛍️"
                        : mod.icon === "Truck"
                        ? "🚚"
                        : mod.icon === "Package"
                        ? "📦"
                        : mod.icon === "CreditCard"
                        ? "💳"
                        : mod.icon === "Users"
                        ? "👥"
                        : mod.icon === "ArrowLeftRight"
                        ? "🔄"
                        : mod.icon === "FileSpreadsheet"
                        ? "📊"
                        : "🧩"}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                        isEnabled
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                          : "bg-slate-800 text-slate-400 border-slate-700"
                      }`}
                    >
                      {isEnabled ? "مُفعّل للمنشأة" : "معطّل"}
                    </span>
                  </div>

                  <h4 className="text-sm font-black text-white mb-1">{mod.name_ar}</h4>
                  <p className="text-[10px] text-slate-400 font-mono mb-2">{mod.name_en || mod.module_key}</p>
                  <p className="text-xs text-slate-300 leading-relaxed mb-4 line-clamp-2">
                    {mod.description || "وحدة متخصصة ضمن معايير SAP المتكاملة."}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#1E3A5F]/70 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400">حالة التفعيل:</span>
                  <button
                    onClick={() => handleToggleModule(mod.module_key, isEnabled)}
                    disabled={isUpdating}
                    className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors cursor-pointer ${
                      isEnabled ? "bg-[#0057D2]" : "bg-slate-700"
                    } ${isUpdating ? "opacity-50" : ""}`}
                  >
                    <span
                      className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform ${
                        isEnabled ? "-translate-x-6" : "-translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ========================================================
// 6B. المكون الفرعي: إدارة الباقات والوحدات والشروط (PlanPoliciesTab)
// ========================================================
const PLAN_ORDER = ['TRIAL', 'SHOP', 'BASIC', 'PRO', 'pro_trader_suite', 'ENTERPRISE', 'CUSTOM'] as const;
const CORE_PLAN_KEYS: Set<string> = new Set<string>(['TRIAL', 'SHOP', 'BASIC', 'PRO', 'ENTERPRISE']);

export const PlanPoliciesTab: React.FC<{
  onToast: (type: "success" | "error", message: string) => void;
}> = ({ onToast }) => {
  const [selectedPlan, setSelectedPlan] = useState<CorePlanType>("SHOP");
  const [overridesMap, setOverridesMap] = useState<Record<string, PlanDynamicOverride>>(() =>
    getPlanOverridesFromStorage()
  );
  const [selectedModules, setSelectedModules] = useState<string[]>(() =>
    getEffectivePlanConfig("SHOP").allowedModules
  );
  const [termsText, setTermsText] = useState<string>(() =>
    getEffectivePlanConfig("SHOP").terms
  );
  const [planDbRows, setPlanDbRows] = useState<Record<string, any>>({});
  const [systemModules, setSystemModules] = useState<SystemModuleRecord[]>([]);
  const [planModulesRows, setPlanModulesRows] = useState<PlanModuleRecord[]>([]);
  const [includedSystemModuleIds, setIncludedSystemModuleIds] = useState<string[]>([]);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [billingCycle, setBillingCycle] = useState<string>("MONTHLY");
  const [planError, setPlanError] = useState<string | null>(null);
  const [loadingRemote, setLoadingRemote] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [targetTenantSlug, setTargetTenantSlug] = useState<string>(() =>
    (TenantIsolationService.getActiveTenant() || "").trim().toLowerCase()
  );
  const [subscribingPlanKey, setSubscribingPlanKey] = useState<string | null>(null);

  const PRO_TRADER_MODULE_KEYS = [
    "sales",
    "purchases",
    "inventory",
    "accounting",
    "treasury",
    "hr",
    "assets",
    "cost_centers",
    "reports",
    "partners",
    "collaboration",
    "pro_trader",
  ];

  const handleSubscribeExtraPlan = async (planKey: string, dbRow: any) => {
    const activeSlug = (
      targetTenantSlug ||
      TenantIsolationService.getActiveTenant() ||
      ""
    )
      .trim()
      .toLowerCase();

    if (!activeSlug) {
      onToast("error", "يرجى إدخال أو تحديد معرّف المنشأة (tenant_slug) أولاً");
      return;
    }

    const planType = String(dbRow?.plan_type || planKey).trim().toLowerCase();
    const pointsPrice = Math.max(0, Number(dbRow?.points_price) || 0);
    setSubscribingPlanKey(planKey);

    try {
      // 1) شحن النقاط تلقائياً عبر RPC recharge_tenant_points إذا لزم
      if (pointsPrice > 0) {
        const { data: balRow } = await supabase
          .from("tenant_points_balance")
          .select("balance")
          .eq("tenant_slug", activeSlug)
          .maybeSingle();
        const currentBalance = Number(balRow?.balance) || 0;
        if (currentBalance < pointsPrice) {
          const shortfall = pointsPrice - currentBalance;
          const { error: rpcErr } = await supabase.rpc("recharge_tenant_points", {
            p_tenant_slug: activeSlug,
            p_amount: shortfall,
            p_reference: `SUB-${planType.toUpperCase()}`,
            p_notes: `شحن تلقائي لاشتراك باقة ${planType}`,
            p_created_by:
              (typeof window !== "undefined"
                ? localStorage.getItem("medo_user_email")
                : "") || "owner",
          });
          if (rpcErr) {
            throw new Error(`تعذر شحن النقاط عبر RPC: ${rpcErr.message}`);
          }
        }
      }

      // 2) إنشاء/تحديث الاشتراك في جدول subscriptions لمدة 30 يوماً
      const startDate = new Date();
      const endDate = new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);
      const { error: subErr } = await supabase.from("subscriptions").upsert(
        {
          tenant_slug: activeSlug,
          plan_type: planType,
          status: "active",
          start_date: startDate.toISOString(),
          end_date: endDate.toISOString(),
          billing_cycle: "monthly",
        },
        { onConflict: "tenant_slug" }
      );
      if (subErr) {
        throw new Error(`تعذر تحديث الاشتراك: ${subErr.message}`);
      }

      // 3) تفعيل الوحدات الـ 11 + وحدة pro_trader في tenant_modules
      const allowedFromDb = Array.isArray(dbRow?.allowed_modules)
        ? dbRow.allowed_modules.map((m: any) => String(m).trim().toLowerCase()).filter(Boolean)
        : [];
      const moduleKeys = Array.from(
        new Set([...PRO_TRADER_MODULE_KEYS, ...allowedFromDb])
      );
      const nowIso = startDate.toISOString();
      const modRows = moduleKeys.map((moduleKey) => ({
        tenant_slug: activeSlug,
        module_key: moduleKey,
        is_enabled: true,
        enabled_at: nowIso,
      }));
      const { error: modErr } = await supabase
        .from("tenant_modules")
        .upsert(modRows, { onConflict: "tenant_slug,module_key" });
      if (modErr) {
        throw new Error(`تم الاشتراك لكن تعذر تفعيل الوحدات: ${modErr.message}`);
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("medo:plan_updated"));
      }
      onToast(
        "success",
        `✅ تم تفعيل باقة (${planType}) والوحدات الـ 11 للمنشأة (${activeSlug}) لمدة 30 يوماً`
      );
    } catch (err: any) {
      onToast("error", err?.message || "حدث خطأ غير متوقع أثناء الاشتراك");
    } finally {
      setSubscribingPlanKey(null);
    }
  };

  const loadPlanConfigurations = useCallback(async () => {
    setLoadingRemote(true);
    setPlanError(null);
    try {
      const [planRes, sysRes, pmRes] = await Promise.all([
        supabase.from("plan_configurations").select("*"),
        listSystemModules(),
        fetchPlanModules(),
      ]);

      if (planRes.error) {
        if (planRes.error.code !== "42P01") {
          setPlanError(`تعذر جلب إعدادات الباقات: ${planRes.error.message}`);
        }
      } else if (Array.isArray(planRes.data)) {
        const nextMap: Record<string, PlanDynamicOverride> = { ...getPlanOverridesFromStorage() };
        const rowsByPlan: Record<string, any> = {};
        planRes.data.forEach((row: any) => {
          const rawKey = String(row.plan_type || row.id || "").trim();
          const key = rawKey.toUpperCase();
          if (key) {
            rowsByPlan[key] = row;
            nextMap[key] = {
              plan_type: key,
              allowed_modules: Array.isArray(row.allowed_modules) ? row.allowed_modules : undefined,
              terms: typeof row.terms === "string" ? row.terms : undefined,
              updated_at: row.updated_at,
            };
          }
        });
        setPlanDbRows(rowsByPlan);
        setOverridesMap(nextMap);
        savePlanOverridesToStorage(nextMap);
      }

      if (sysRes.error) {
        setPlanError((prev) => prev || `تعذر جلب system_modules: ${sysRes.error}`);
      }
      setSystemModules(sysRes.data || []);

      if (pmRes.error) {
        setPlanError((prev) => prev || `تعذر جلب plan_modules: ${pmRes.error}`);
      }
      setPlanModulesRows(pmRes.data || []);
    } catch (err: any) {
      setPlanError(err?.message || "خطأ غير متوقع أثناء تحميل الباقات");
    } finally {
      setLoadingRemote(false);
    }
  }, []);

  useEffect(() => {
    void loadPlanConfigurations();
  }, [loadPlanConfigurations]);

  useEffect(() => {
    const cfg = getEffectivePlanConfig(selectedPlan, overridesMap);
    setSelectedModules(cfg.allowedModules);
    setTermsText(cfg.terms);

    const dbRow = planDbRows[selectedPlan];
    const planKeyAsText = String(dbRow?.id || selectedPlan);
    const matchedPm = planModulesRows.filter(
      (pm) =>
        pm.included &&
        (pm.plan_id === planKeyAsText || pm.plan_id.toUpperCase() === selectedPlan)
    );
    setIncludedSystemModuleIds(matchedPm.map((pm) => pm.module_id));
    setDiscountPercent(
      dbRow?.discount_percent !== undefined && dbRow?.discount_percent !== null
        ? Math.min(100, Math.max(0, Number(dbRow.discount_percent) || 0))
        : 0
    );
    setBillingCycle(String(dbRow?.billing_cycle || "MONTHLY"));
  }, [selectedPlan, overridesMap, planDbRows, planModulesRows]);

  const activeSystemModules = useMemo(
    () => systemModules.filter((m) => m.is_active),
    [systemModules]
  );

  const baseModulesPointsTotal = useMemo(() => {
    const selectedSet = new Set(includedSystemModuleIds);
    return systemModules
      .filter((m) => selectedSet.has(m.id))
      .reduce((sum, m) => sum + (Number(m.points_cost) || 0), 0);
  }, [systemModules, includedSystemModuleIds]);

  const computedPointsPrice = useMemo(() => {
    const disc = Math.min(100, Math.max(0, Number(discountPercent) || 0));
    return Math.max(0, Math.round(baseModulesPointsTotal * (1 - disc / 100)));
  }, [baseModulesPointsTotal, discountPercent]);

  const toggleSystemModuleForPlan = (moduleId: string) => {
    setIncludedSystemModuleIds((prev) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId]
    );
  };

  const moduleSections = useMemo(() => {
    const map = new Map<string, typeof ERP_MODULES_CATALOG>();
    ERP_MODULES_CATALOG.forEach((item) => {
      const list = map.get(item.section) || [];
      list.push(item);
      map.set(item.section, list);
    });
    return Array.from(map.entries());
  }, []);

  const toggleModule = (moduleId: string) => {
    if (moduleId === "DASHBOARD") return;
    setSelectedModules((prev) =>
      prev.includes(moduleId) ? prev.filter((m) => m !== moduleId) : [...prev, moduleId]
    );
  };

  const handleSelectAllModules = () => {
    setSelectedModules(ERP_MODULES_CATALOG.map((m) => m.id));
  };

  const handleResetPlanDefaults = () => {
    const defaults = PLANS_CONFIG[selectedPlan];
    setSelectedModules(defaults.allowedTabs);
    setTermsText(defaults.terms);
  };

  const handleSavePlanPolicy = async () => {
    setSaving(true);
    setPlanError(null);
    const sanitizedModules = Array.from(new Set(["DASHBOARD", ...selectedModules]));
    const updatedAt = new Date().toISOString();
    const cleanDiscount = Math.min(100, Math.max(0, Number(discountPercent) || 0));

    const nextOverrides: Record<string, PlanDynamicOverride> = {
      ...overridesMap,
      [selectedPlan]: {
        plan_type: selectedPlan,
        allowed_modules: sanitizedModules,
        terms: termsText.trim() || PLANS_CONFIG[selectedPlan].terms,
        updated_at: updatedAt,
      },
    };

    setOverridesMap(nextOverrides);
    savePlanOverridesToStorage(nextOverrides);
    window.dispatchEvent(
      new CustomEvent("medo:plan_configs_updated", {
        detail: { overrides: nextOverrides, planType: selectedPlan },
      })
    );

    try {
      const { data: savedPlanRow, error } = await supabase
        .from("plan_configurations")
        .upsert(
          [
            {
              plan_type: selectedPlan,
              allowed_modules: sanitizedModules,
              terms: termsText.trim() || PLANS_CONFIG[selectedPlan].terms,
              points_price: computedPointsPrice,
              discount_percent: cleanDiscount,
              billing_cycle: billingCycle || "MONTHLY",
              updated_at: updatedAt,
            },
          ],
          { onConflict: "plan_type" }
        )
        .select("*")
        .maybeSingle();

      if (error) {
        const msg =
          error.code === "42P01"
            ? "تم حفظ التعديلات محلياً، يرجى التحقق من جدول plan_configurations في Supabase."
            : `تعذر الحفظ في plan_configurations: ${error.message}`;
        setPlanError(msg);
        onToast("error", msg);
        return;
      }

      const planIdAsText = String(savedPlanRow?.id || planDbRows[selectedPlan]?.id || selectedPlan);
      const pmSaveRes = await savePlanModules(
        planIdAsText,
        includedSystemModuleIds,
        systemModules.map((m) => m.id)
      );

      if (!pmSaveRes.success) {
        const errMsg = pmSaveRes.error || "تعذر حفظ وحدات الباقة في plan_modules";
        setPlanError(errMsg);
        onToast("error", errMsg);
        return;
      }

      await loadPlanConfigurations();
      await logAudit(
        "update_plan_policy",
        `تحديث باقة (${PLANS_CONFIG[selectedPlan].nameAr}) - سعر النقاط: ${computedPointsPrice} (خصم ${cleanDiscount}% - ${billingCycle}) - (${includedSystemModuleIds.length}) وحدة نقاط`
      );
      onToast(
        "success",
        `تم حفظ إعدادات وسعر "${PLANS_CONFIG[selectedPlan].nameAr}" (${computedPointsPrice.toLocaleString()} نقطة) بنجاح`
      );
    } catch (err: any) {
      const errMsg = `خطأ أثناء الحفظ: ${err?.message || "غير معروف"}`;
      setPlanError(errMsg);
      onToast("error", errMsg);
    } finally {
      setSaving(false);
    }
  };

  const currentPlanMeta = PLANS_CONFIG[selectedPlan];

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* ترويسة إدارة الباقات والشروط */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-[#C9A227] flex items-center justify-center border border-amber-500/30 shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">إدارة الباقات والوحدات والتسعير بالنقاط</h3>
            <p className="text-xs text-slate-400">
              ربط وحدات system_modules في plan_modules وحساب points_price تلقائياً مع نسبة الخصم ودورة الفوترة
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {loadingRemote && (
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C9A227]" />
              جاري المزامنة...
            </span>
          )}
          <button
            type="button"
            onClick={handleResetPlanDefaults}
            className="px-3 py-2 rounded-xl bg-[#071324] hover:bg-[#1A365D] border border-[#1E3A5F] text-slate-300 text-xs font-bold transition cursor-pointer"
          >
            استعادة الافتراضي
          </button>
          <button
            type="button"
            onClick={handleSavePlanPolicy}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C9A227] to-amber-500 hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg transition cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "جاري الحفظ..." : "حفظ إعدادات الباقة"}</span>
          </button>
        </div>
      </div>

      {planError && (
        <div className="bg-rose-950/70 border border-rose-500/40 text-rose-200 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{planError}</span>
        </div>
      )}

      {/* شريط اختيار الباقة (يعرض السعر بالدولار وبجانبه السعر بالنقاط) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {PLAN_ORDER.map((tierKey) => {
          const upperKey = tierKey.toUpperCase();
          const isCore = CORE_PLAN_KEYS.has(upperKey);
          const meta = isCore ? PLANS_CONFIG[upperKey as CorePlanType] : undefined;
          const isSelected = isCore && selectedPlan === upperKey;
          const dbRow =
            planDbRows[tierKey] ||
            planDbRows[upperKey] ||
            planDbRows[tierKey.toLowerCase()];
          const count = isCore
            ? getEffectivePlanConfig(upperKey as CorePlanType, overridesMap).allowedModules.length
            : planModulesRows.filter(
                (pm) =>
                  pm.included &&
                  (pm.plan_id === String(dbRow?.id || dbRow?.plan_type || tierKey) ||
                    pm.plan_id.toUpperCase() === upperKey)
              ).length;
          const tierUsdPrice =
            dbRow?.price !== undefined && dbRow?.price !== null
              ? Number(dbRow.price)
              : meta?.priceMonthlyUSD ?? 0;
          const tierPointsPrice = isSelected
            ? computedPointsPrice
            : Number(dbRow?.points_price ?? 0) || 0;
          const displayName =
            dbRow?.name_ar ||
            meta?.nameAr ||
            (tierKey === "pro_trader_suite"
              ? "نظام التاجر المحترف"
              : tierKey === "CUSTOM"
              ? "باقة مخصصة"
              : tierKey);
          const badgeClass =
            meta?.badgeColor ||
            "bg-[#0A192F] border-[#C9A227]/40 text-[#C9A227]";

          return (
            <button
              key={tierKey}
              type="button"
              onClick={() => {
                if (isCore) {
                  setSelectedPlan(upperKey as CorePlanType);
                } else {
                  const targetEl = document.getElementById("extra-plans-section");
                  if (targetEl) {
                    targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }
              }}
              className={`p-4 rounded-2xl border text-right transition-all cursor-pointer ${
                isSelected
                  ? "bg-[#162D50] border-[#C9A227] ring-2 ring-[#C9A227]/30 shadow-lg"
                  : tierKey === "pro_trader_suite"
                  ? "bg-[#112240] border-[#C9A227]/50 hover:border-[#C9A227]"
                  : "bg-[#112240] border-[#1E3A5F] hover:border-blue-500/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-black text-white">{displayName}</span>
              </div>
              <div className="flex items-center flex-wrap gap-1.5 mb-2">
                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono ${badgeClass}`}>
                  ${tierUsdPrice}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full border bg-[#0A192F] border-[#C9A227]/40 text-[#C9A227] font-mono font-bold">
                  {tierPointsPrice.toLocaleString()} نقطة
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                الوحدات المفعّلة: <strong className="text-[#C9A227] font-mono">{count}</strong>
              </div>
            </button>
          );
        })}
      </div>

      {/* باقات إضافية من جدول plan_configurations (مثل pro_trader_suite) */}
      {(() => {
        const extraPlans = Object.entries(planDbRows).filter(
          ([key]) => !CORE_PLAN_KEYS.has(key.toUpperCase())
        );
        return (
          <div id="extra-plans-section" className="space-y-3" dir="rtl">
            {extraPlans.length === 0 ? (
              !loadingRemote && (
                <div className="p-4 rounded-2xl border border-[#C9A227]/30 bg-[#112240]/70 text-xs text-slate-300 text-right">
                  لم يتم جلب باقات إضافية من جدول <code className="font-mono text-[#C9A227]">plan_configurations</code> بعد (مثل <code className="font-mono text-[#C9A227]">pro_trader_suite</code>). تأكد من صلاحيات القراءة (RLS) على الجدول ثم أعد التحديث.
                </div>
              )
            ) : (
            <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#C9A227]">
                باقات مخصصة إضافية عامة (من قاعدة البيانات — متاحة لأي منشأة)
              </p>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-slate-300 whitespace-nowrap">
                  المنشأة المستهدفة:
                </label>
                <input
                  type="text"
                  value={targetTenantSlug}
                  onChange={(e) => setTargetTenantSlug(e.target.value.trim().toLowerCase())}
                  placeholder="أدخل tenant_slug"
                  dir="ltr"
                  className="bg-[#0A192F] border border-[#C9A227]/40 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227] w-48"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {extraPlans.map(([planKey, dbRow]) => {
                const planIdStr = String(dbRow?.id || dbRow?.plan_type || planKey);
                const linkedCount = planModulesRows.filter(
                  (pm) =>
                    pm.included &&
                    (pm.plan_id === planIdStr ||
                      pm.plan_id.toUpperCase() === planKey.toUpperCase())
                ).length;
                const displayName =
                  dbRow?.name_ar ||
                  (planKey.toUpperCase().includes("PRO_TRADER")
                    ? "نظام التاجر المحترف"
                    : dbRow?.plan_type || planKey);
                const isSubscribing = subscribingPlanKey === planKey;
                return (
                  <div
                    key={planKey}
                    className="p-4 rounded-2xl border border-[#C9A227]/40 bg-[#112240] text-right shadow-md flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-black text-white">
                          {displayName}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400" dir="ltr">
                          {dbRow?.plan_type || planKey.toLowerCase()}
                        </span>
                      </div>
                      <div className="flex items-center flex-wrap gap-1.5 mb-2">
                        <span className="text-[10px] px-2 py-0.5 rounded-full border bg-[#0A192F] border-[#C9A227]/40 text-[#C9A227] font-mono font-bold">
                          {(Number(dbRow?.points_price) || 0).toLocaleString()} نقطة
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full border bg-[#0A192F] border-[#1E3A5F] text-slate-300 font-mono">
                          {String(dbRow?.billing_cycle || "monthly")}
                        </span>
                        {Number(dbRow?.discount_percent) > 0 && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full border bg-emerald-950/60 border-emerald-500/40 text-emerald-300 font-mono">
                            خصم {Number(dbRow.discount_percent)}%
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        الوحدات المربوطة في plan_modules:{" "}
                        <strong className="text-[#C9A227] font-mono">{linkedCount}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isSubscribing}
                      onClick={() => void handleSubscribeExtraPlan(planKey, dbRow)}
                      className="w-full py-2 px-3 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isSubscribing ? "جاري التفعيل..." : "الترقية"}
                    </button>
                  </div>
                );
              })}
            </div>
            </>
            )}
          </div>
        );
      })()}

      {/* تسعير الباقة بالنقاط (plan_modules + discount_percent + billing_cycle) */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1E3A5F] pb-4">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#C9A227]" />
              <span>تسعير باقة ({currentPlanMeta.nameAr}) بالنقاط ووحدات system_modules</span>
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              المعادلة: points_price = مجموع points_cost للوحدات المشمولة × (1 - discount_percent / 100)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-300 font-mono">
              دولار: <strong className="text-white">${currentPlanMeta.priceMonthlyUSD}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-300 font-mono">
              مجموع الوحدات: <strong className="text-emerald-400">{baseModulesPointsTotal.toLocaleString()}</strong>
            </span>
            <span className="px-3.5 py-1.5 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/50 text-[#C9A227] font-black font-mono">
              points_price: {computedPointsPrice.toLocaleString()} نقطة
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3.5">
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              نسبة الخصم % (discount_percent)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="1"
              value={discountPercent}
              onChange={(e) =>
                setDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
              }
              className="w-full bg-[#112240] border border-[#1E3A5F] focus:border-[#C9A227] rounded-lg px-3 py-2 text-sm font-black font-mono text-[#C9A227] focus:outline-none"
            />
          </div>

          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3.5">
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              دورة الفوترة (billing_cycle)
            </label>
            <select
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value)}
              className="w-full bg-[#112240] border border-[#1E3A5F] focus:border-[#C9A227] rounded-lg px-3 py-2 text-xs font-bold text-white focus:outline-none"
            >
              <option value="MONTHLY">شهري (MONTHLY)</option>
              <option value="QUARTERLY">ربع سنوي (QUARTERLY)</option>
              <option value="YEARLY">سنوي (YEARLY)</option>
            </select>
          </div>

          <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-xl p-3.5 flex flex-col justify-center">
            <div className="text-xs text-slate-400">السعر النهائي المحسوب بالنقاط</div>
            <div className="text-lg font-black font-mono text-[#C9A227] mt-1">
              {computedPointsPrice.toLocaleString()} نقطة
              <span className="text-xs text-slate-400 font-normal mr-2">
                / ${planDbRows[selectedPlan]?.price ?? currentPlanMeta.priceMonthlyUSD}
              </span>
            </div>
          </div>
        </div>

        {/* Checkboxes لوحدات system_modules -> plan_modules */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">
              اختر وحدات system_modules المشمولة في هذه الباقة ({includedSystemModuleIds.length} / {activeSystemModules.length}):
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIncludedSystemModuleIds(activeSystemModules.map((m) => m.id))}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold cursor-pointer"
              >
                تحديد الكل
              </button>
              <button
                type="button"
                onClick={() => setIncludedSystemModuleIds([])}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-bold cursor-pointer"
              >
                إلغاء الكل
              </button>
            </div>
          </div>

          {activeSystemModules.length === 0 ? (
            <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 text-xs text-slate-400 text-center">
              لا توجد وحدات نشطة في system_modules بعد. يمكنك إضافتها من تبويب "الوحدات والنقاط".
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {activeSystemModules.map((mod) => {
                const checked = includedSystemModuleIds.includes(mod.id);
                return (
                  <label
                    key={mod.id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer transition ${
                      checked
                        ? "bg-[#0A192F] border-[#C9A227]/60 text-white"
                        : "bg-[#071324]/70 border-[#1E3A5F]/60 text-slate-400 hover:border-[#1E3A5F]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSystemModuleForPlan(mod.id)}
                        className="w-4 h-4 accent-[#C9A227] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{mod.name_ar}</div>
                        <div className="text-[10px] font-mono text-slate-400">{mod.module_key}</div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#112240] border border-[#C9A227]/30 text-[#C9A227] text-[11px] font-mono font-bold shrink-0">
                      {mod.points_cost} ن
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* محرر السياسات والشروط */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#C9A227]" />
              <span>الشروط والأحكام وسياسات باقة ({currentPlanMeta.nameAr})</span>
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              تظهر هذه الشروط تلقائياً للمشتركين في صفحة الباقات وعند طلب الترقية
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            الحد الأقصى: {currentPlanMeta.maxUsers} مستخدمين • {currentPlanMeta.maxBranches} فروع
          </span>
        </div>

        <textarea
          value={termsText}
          onChange={(e) => setTermsText(e.target.value)}
          rows={4}
          placeholder="اكتب هنا الشروط والأحكام وسياسات الاستخدام الخاصة بهذه الباقة..."
          className="w-full bg-[#071324] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl p-3.5 text-xs sm:text-sm text-white leading-relaxed focus:outline-none"
        />
      </div>

      {/* قائمة اختيار الوحدات (Checkboxes) */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E3A5F] pb-3">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              <span>الوحدات المرتبطة بباقة ({currentPlanMeta.nameAr})</span>
            </h4>
            <p className="text-[11px] text-slate-400">
              تم تحديد ({selectedModules.length}) من أصل ({ERP_MODULES_CATALOG.length}) وحدة متاحة في النظام
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSelectAllModules}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition cursor-pointer"
            >
              تحديد الكل
            </button>
            <button
              type="button"
              onClick={() => setSelectedModules(["DASHBOARD"])}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold transition cursor-pointer"
            >
              إلغاء التحديد (عدا الرئيسية)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {moduleSections.map(([sectionName, items]) => (
            <div
              key={sectionName}
              className="bg-[#071324]/80 border border-[#1E3A5F]/80 rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-[#1E3A5F]/60 pb-2">
                <span className="text-xs font-black text-[#C9A227]">{sectionName}</span>
                <span className="text-[10px] font-mono text-slate-400">
                  {items.filter((i) => selectedModules.includes(i.id)).length}/{items.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {items.map((mod) => {
                  const checked = selectedModules.includes(mod.id);
                  const isDashboard = mod.id === "DASHBOARD";
                  return (
                    <label
                      key={mod.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition cursor-pointer min-h-[44px] ${
                        checked
                          ? "bg-[#112240] border-emerald-500/40 text-white"
                          : "bg-[#0A192F]/50 border-transparent text-slate-400 hover:border-[#1E3A5F]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isDashboard}
                          onChange={() => toggleModule(mod.id)}
                          className="w-4 h-4 rounded accent-[#C9A227] cursor-pointer shrink-0"
                        />
                        <span className="text-xs font-bold truncate">{mod.labelAr}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">{mod.id}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ========================================================
// 7. المكون الفرعي: التخزين والنسخ الاحتياطي (StorageBackupTab)
// ========================================================
export const StorageBackupTab: React.FC<{
  onToast: (type: "success" | "error", message: string) => void;
}> = () => {
  return <SystemBackupPanel />;
};

// ========================================================
// 7B. المكون الفرعي: الربط السحابي الخارجي (Huawei / Alibaba / Tencent)
// ========================================================
const CLOUD_PROVIDER_LIST: CloudDbProvider[] = ["HUAWEI", "ALI", "TENCENT"];

export const ExternalCloudDbTab: React.FC<{
  subscriptions: SubscriptionItem[];
  onToast: (type: "success" | "error", message: string) => void;
}> = ({ subscriptions, onToast }) => {
  const [targetTenantSlug, setTargetTenantSlug] = useState<string>("GLOBAL");
  const [loading, setLoading] = useState<boolean>(true);
  const [tableMissing, setTableMissing] = useState<boolean>(false);
  const [showTableSql, setShowTableSql] = useState<boolean>(false);
  const [sqlCopied, setSqlCopied] = useState<boolean>(false);
  const [savingProvider, setSavingProvider] = useState<CloudDbProvider | null>(null);
  const [testingProvider, setTestingProvider] = useState<CloudDbProvider | null>(null);
  const [testResults, setTestResults] = useState<Partial<Record<CloudDbProvider, ExternalDbTestResult>>>({});

  const buildEmptyForms = (slug: string): Record<CloudDbProvider, ExternalDbConnection> => ({
    HUAWEI: {
      tenant_slug: slug,
      cloud_provider: "HUAWEI",
      host: "",
      port: 5432,
      database_name: "",
      username: "",
      password: "",
      is_active: false,
    },
    ALI: {
      tenant_slug: slug,
      cloud_provider: "ALI",
      host: "",
      port: 5432,
      database_name: "",
      username: "",
      password: "",
      is_active: false,
    },
    TENCENT: {
      tenant_slug: slug,
      cloud_provider: "TENCENT",
      host: "",
      port: 5432,
      database_name: "",
      username: "",
      password: "",
      is_active: false,
    },
  });

  const [forms, setForms] = useState<Record<CloudDbProvider, ExternalDbConnection>>(() =>
    buildEmptyForms("GLOBAL")
  );

  const loadConnections = useCallback(async (slug: string) => {
    setLoading(true);
    setTestResults({});
    const res = await fetchExternalDbConnections(slug);
    setTableMissing(res.tableMissing);

    const nextForms = buildEmptyForms(slug);
    for (const row of res.connections) {
      if (row.cloud_provider && nextForms[row.cloud_provider]) {
        nextForms[row.cloud_provider] = {
          ...nextForms[row.cloud_provider],
          ...row,
          port: Number(row.port) || 5432,
        };
      }
    }
    setForms(nextForms);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadConnections(targetTenantSlug);
  }, [targetTenantSlug, loadConnections]);

  const updateField = <K extends keyof ExternalDbConnection>(
    provider: CloudDbProvider,
    field: K,
    value: ExternalDbConnection[K]
  ) => {
    setForms((prev) => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        [field]: value,
      },
    }));
  };

  const handleSaveProvider = async (provider: CloudDbProvider) => {
    const item = forms[provider];
    if (!item.host.trim() || !item.database_name.trim() || !item.username.trim()) {
      onToast("error", "يرجى إدخال عنوان الخادم واسم قاعدة البيانات واسم المستخدم قبل الحفظ.");
      return;
    }

    setSavingProvider(provider);
    try {
      const res = await saveExternalDbConnection({
        ...item,
        tenant_slug: targetTenantSlug,
        cloud_provider: provider,
      });

      if (res.tableMissing) {
        setTableMissing(true);
        setShowTableSql(true);
        onToast("error", "جدول external_db_connections غير موجود بعد في Supabase. قم بتشغيل كود SQL الموضح أدناه.");
        return;
      }

      if (res.error || !res.data) {
        onToast("error", res.error || "تعذر حفظ إعدادات الاتصال الخارجي.");
        return;
      }

      setForms((prev) => ({
        ...prev,
        [provider]: res.data!,
      }));

      await logAudit(
        "external_cloud_db_saved",
        `حفظ إعدادات الربط السحابي (${provider}) للمنشأة (${targetTenantSlug}) - الخادم: ${item.host}`
      );
      onToast("success", `تم حفظ إعدادات ${CLOUD_PROVIDER_META[provider].nameAr} بنجاح.`);
    } finally {
      setSavingProvider(null);
    }
  };

  const handleTestProvider = async (provider: CloudDbProvider) => {
    const item = forms[provider];
    if (!item.host.trim() || !item.database_name.trim() || !item.username.trim()) {
      onToast("error", "يرجى تعبئة Host و Database Name و Username أولاً لاختبار الاتصال.");
      return;
    }

    setTestingProvider(provider);
    try {
      const result = await testExternalDbConnection({
        cloud_provider: provider,
        host: item.host,
        port: Number(item.port) || 5432,
        database_name: item.database_name,
        username: item.username,
        password: item.password,
      });

      setTestResults((prev) => ({ ...prev, [provider]: result }));

      if (result.success) {
        onToast(
          "success",
          `✅ نجح الاتصال بـ ${CLOUD_PROVIDER_META[provider].badge} (${result.latencyMs ?? 0}ms)`
        );
      } else {
        onToast("error", result.error || "فشل اختبار الاتصال بقاعدة البيانات الخارجية.");
      }
    } finally {
      setTestingProvider(null);
    }
  };

  const handleCopyTableSql = () => {
    navigator.clipboard.writeText(EXTERNAL_DB_CONNECTIONS_TABLE_SQL);
    setSqlCopied(true);
    setTimeout(() => setSqlCopied(false), 2500);
    onToast("success", "تم نسخ كود SQL لجدول external_db_connections بنجاح.");
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
              <Cloud className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">
                الربط السحابي وقواعد البيانات الخارجية (PostgreSQL RDS)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                إعداد سلاسل الاتصال لـ Huawei Cloud و Alibaba Cloud و Tencent Cloud للمزامنة والنسخ الاحتياطي (SQL Dump)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={targetTenantSlug}
              onChange={(e) => setTargetTenantSlug(e.target.value)}
              className="bg-[#071324] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#C9A227]"
            >
              <option value="GLOBAL">إعداد عام للمنصة (GLOBAL)</option>
              {subscriptions.map((sub) => (
                <option key={sub.tenant_slug} value={sub.tenant_slug}>
                  منشأة: {sub.tenant_slug}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowTableSql((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#071324] hover:bg-[#1A365D] border border-[#1E3A5F] text-xs font-bold text-amber-300 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>{showTableSql ? "إخفاء كود SQL" : "كود SQL للجدول"}</span>
            </button>

            <button
              type="button"
              onClick={() => void loadConnections(targetTenantSlug)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#071324] hover:bg-[#1A365D] border border-[#1E3A5F] text-xs font-bold text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {(tableMissing || showTableSql) && (
          <div className="bg-[#071324] border border-amber-500/40 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-amber-300 font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {tableMissing
                    ? "تنبيه: جدول external_db_connections غير منشأ في Supabase بعد. شغّل الكود التالي في SQL Editor:"
                    : "كود SQL لإنشاء جدول external_db_connections وتفعيل أمان الصفوف (RLS):"}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyTableSql}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{sqlCopied ? "تم النسخ" : "نسخ كود SQL"}</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="text-[11px] font-mono text-emerald-300 bg-slate-950/90 border border-[#1E3A5F] rounded-xl p-3 overflow-x-auto max-h-60"
            >
              {EXTERNAL_DB_CONNECTIONS_TABLE_SQL}
            </pre>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {CLOUD_PROVIDER_LIST.map((providerKey) => {
          const meta = CLOUD_PROVIDER_META[providerKey];
          const form = forms[providerKey];
          const testRes = testResults[providerKey];
          const isSaving = savingProvider === providerKey;
          const isTesting = testingProvider === providerKey;

          return (
            <div
              key={providerKey}
              className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg flex flex-col justify-between space-y-4"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-[#1E3A5F] pb-3">
                  <div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.accentClass}`}
                    >
                      <Server className="w-3 h-3" />
                      {meta.badge}
                    </span>
                    <h3 className="text-sm font-black text-white mt-2">{meta.nameAr}</h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => updateField(providerKey, "is_active", !form.is_active)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                      form.is_active
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                        : "bg-slate-800/70 text-slate-400 border-slate-700"
                    }`}
                  >
                    {form.is_active ? "مفعّل ✓" : "معطّل"}
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-300 font-bold block mb-1">عنوان الخادم (Host / Endpoint)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.host}
                      onChange={(e) => updateField(providerKey, "host", e.target.value)}
                      placeholder={meta.hostPlaceholder}
                      className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">المنفذ (Port)</label>
                      <input
                        type="number"
                        dir="ltr"
                        value={form.port}
                        onChange={(e) => updateField(providerKey, "port", Number(e.target.value) || 5432)}
                        className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-slate-300 font-bold block mb-1">اسم قاعدة البيانات</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={form.database_name}
                        onChange={(e) => updateField(providerKey, "database_name", e.target.value)}
                        placeholder="medo_erp_backup"
                        className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-300 font-bold block mb-1">اسم المستخدم (Username)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.username}
                      onChange={(e) => updateField(providerKey, "username", e.target.value)}
                      placeholder="postgres"
                      className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-300 font-bold block mb-1">كلمة المرور (Password)</label>
                    <input
                      type="password"
                      dir="ltr"
                      value={form.password}
                      onChange={(e) => updateField(providerKey, "password", e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>

                  <div className="bg-[#071324] border border-[#1E3A5F]/80 rounded-xl p-2.5">
                    <span className="text-[10px] text-slate-400 block mb-1">معاينة سلسلة الاتصال (Connection String):</span>
                    <code dir="ltr" className="text-[10px] text-cyan-300 font-mono break-all block">
                      {buildPostgresConnectionString(form, true)}
                    </code>
                  </div>
                </div>

                {testRes && (
                  <div
                    className={`rounded-xl border p-3 text-xs ${
                      testRes.success
                        ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-200"
                        : "bg-red-500/10 border-red-500/40 text-red-200"
                    }`}
                  >
                    {testRes.success ? (
                      <div className="space-y-1">
                        <p className="font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>متصل بنجاح ({testRes.latencyMs ?? 0}ms)</span>
                        </p>
                        <p className="text-[11px] font-mono text-emerald-300/90" dir="ltr">
                          {testRes.serverVersion} | DB: {testRes.databaseName}
                        </p>
                      </div>
                    ) : (
                      <p className="font-bold flex items-start gap-1.5">
                        <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <span>{testRes.error}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#1E3A5F]">
                <button
                  type="button"
                  onClick={() => void handleTestProvider(providerKey)}
                  disabled={isTesting || isSaving}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-200 text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Activity className={`w-3.5 h-3.5 ${isTesting ? "animate-spin" : ""}`} />
                  <span>{isTesting ? "جاري الفحص..." : "اختبار الاتصال"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveProvider(providerKey)}
                  disabled={isSaving || isTesting}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#C9A227] hover:bg-amber-400 text-slate-950 text-xs font-black disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? "جاري الحفظ..." : "حفظ الإعدادات"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ========================================================
// 8. المكون الفرعي الجديد: الخزينة والمالية (PlatformFinanceTab)
// ========================================================
export const PlatformFinanceTab: React.FC<{
  payments: PaymentRecord[];
  onToast: (type: "success" | "error", message: string) => void;
}> = ({ payments, onToast }) => {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  
  // States for new expense
  const [expenseType, setExpenseType] = useState<string>("SERVER");
  const [expenseDesc, setExpenseDesc] = useState<string>("");
  const [expenseAmount, setExpenseAmount] = useState<number | "">("");
  const [expenseCurrency, setExpenseCurrency] = useState<string>("USD");
  const [expenseDate, setExpenseDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [isSaving, setIsSaving] = useState(false);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("platform_expenses")
        .select("*")
        .order("expense_date", { ascending: false });

      if (error) {
        console.warn(`فشل جلب المصروفات: ${error.message}`);
      } else {
        setExpenses(data || []);
      }
    } catch (err) {
      console.warn("خطأ اتصال بالمصروفات:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  useEffect(() => {
    if (typeof document === "undefined" || !isExpenseModalOpen) return;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      if (!document.querySelector('[aria-modal="true"]')) {
        document.body.style.overflow = "";
        document.body.style.touchAction = "";
        document.documentElement.style.overflow = "";
      }
    };
  }, [isExpenseModalOpen]);

  // Calculations
  const totalRevenue = useMemo(() => {
    return payments
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }, [payments]);

  const totalExpenses = useMemo(() => {
    return expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  }, [expenses]);

  const netProfit = totalRevenue - totalExpenses;

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseAmount || expenseAmount <= 0) {
      onToast("error", "يرجى إدخال مبلغ صحيح للمصروف");
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase.from("platform_expenses").insert([
        {
          expense_type: expenseType,
          description: expenseDesc || "مصروف تشغيلي",
          amount: Number(expenseAmount),
          currency: expenseCurrency,
          expense_date: expenseDate,
        }
      ]);

      if (error) {
        onToast("error", `فشل حفظ المصروف: ${error.message}`);
      } else {
        onToast("success", "تم تسجيل المصروف بنجاح");
        await logAudit("record_expense", `تسجيل مصروف: ${expenseDesc} بمبلغ ${expenseAmount} ${expenseCurrency}`);
        setIsExpenseModalOpen(false);
        setExpenseAmount("");
        setExpenseDesc("");
        await fetchExpenses();
      }
    } catch (err: any) {
      onToast("error", `خطأ: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const getExpenseLabel = (type: string) => {
    switch (type) {
      case "SERVER": return "سيرفرات واستضافة";
      case "MARKETING": return "تسويق وإعلانات";
      case "SALARY": return "رواتب ومكافآت";
      case "SOFTWARE": return "برمجيات واشتراكات";
      case "OTHER": return "مصروفات أخرى";
      default: return type;
    }
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400 font-bold mb-1">إجمالي الإيرادات (من الاشتراكات)</p>
            <DollarSign className="w-5 h-5 text-emerald-400" />
          </div>
          <h3 className="text-3xl font-black text-emerald-400 font-mono mt-2">
            ${totalRevenue.toLocaleString()}
          </h3>
        </div>

        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400 font-bold mb-1">إجمالي المصروفات التشغيلية</p>
            <TrendingUp className="w-5 h-5 text-rose-400" />
          </div>
          <h3 className="text-3xl font-black text-rose-400 font-mono mt-2">
            ${totalExpenses.toLocaleString()}
          </h3>
        </div>

        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400 font-bold mb-1">صافي الربح (Net Profit)</p>
            <Wallet className="w-5 h-5 text-[#C9A227]" />
          </div>
          <h3 className={`text-3xl font-black font-mono mt-2 ${netProfit >= 0 ? 'text-[#C9A227]' : 'text-red-500'}`}>
            ${netProfit.toLocaleString()}
          </h3>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between bg-[#112240] p-4 rounded-2xl border border-[#1E3A5F]">
        <div>
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#C9A227]" />
            سجل المصروفات التشغيلية للمنصة
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">تكاليف السيرفرات، التسويق، الرواتب، والبرمجيات</p>
        </div>
        <button
          onClick={() => setIsExpenseModalOpen(true)}
          className="px-5 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white font-bold rounded-xl text-xs flex items-center gap-2 transition border border-[#C9A227]/30 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#C9A227]" />
          إضافة مصروف جديد
        </button>
      </div>

      {/* Expenses Table */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl shadow-xl">
        <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
          <table className="min-w-[900px] w-full text-right text-xs">
            <thead>
              <tr className="bg-[#071324] text-slate-400 border-b border-[#1E3A5F] uppercase tracking-wider text-[11px]">
                <th className="py-4 px-6 font-bold">نوع المصروف</th>
                <th className="py-4 px-6 font-bold">الوصف</th>
                <th className="py-4 px-6 font-bold text-center">المبلغ</th>
                <th className="py-4 px-6 font-bold">التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin text-[#C9A227] mx-auto mb-2" />
                    جاري تحميل المصروفات...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400 font-bold">
                    لا توجد مصروفات مسجلة حالياً. اضغط "إضافة مصروف جديد" للبدء.
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#162D50] transition">
                    <td className="py-4 px-6">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold border border-slate-700">
                        {getExpenseLabel(exp.expense_type)}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-white">{exp.description}</td>
                    <td className="py-4 px-6 text-center font-mono font-bold text-rose-400">
                      -${Number(exp.amount).toFixed(2)} {exp.currency}
                    </td>
                    <td className="py-4 px-6 font-mono text-slate-400">
                      {new Date(exp.expense_date).toLocaleDateString("ar-YE")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Expense Modal */}
      {isExpenseModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3 mb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-rose-400" />
                تسجيل مصروف تشغيلي جديد
              </h3>
              <button type="button" onClick={() => setIsExpenseModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1">نوع المصروف</label>
                <select
                  value={expenseType}
                  onChange={(e) => setExpenseType(e.target.value)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-rose-500"
                >
                  <option value="SERVER">سيرفرات واستضافة سحابية</option>
                  <option value="MARKETING">تسويق وإعلانات</option>
                  <option value="SALARY">رواتب ومكافآت</option>
                  <option value="SOFTWARE">برمجيات واشتراكات</option>
                  <option value="OTHER">مصروفات أخرى</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">وصف المصروف</label>
                <input
                  type="text"
                  placeholder="مثال: فاتورة DigitalOcean لشهر نوفمبر..."
                  value={expenseDesc}
                  onChange={(e) => setExpenseDesc(e.target.value)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">المبلغ</label>
                  <input
                    type="number"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(Number(e.target.value))}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-rose-400 font-mono font-bold focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">العملة</label>
                  <select
                    value={expenseCurrency}
                    onChange={(e) => setExpenseCurrency(e.target.value)}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-rose-500"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="SAR">SAR (ر.س)</option>
                    <option value="YER_SANAA">YER (ر.ي)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">تاريخ المصروف</label>
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 text-white font-black rounded-xl shadow-lg transition"
                >
                  {isSaving ? "جاري الحفظ..." : "حفظ المصروف"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ========================================================
// 8B. المكون الفرعي: دليل روابط النظام السريعة (QuickLinksTab)
// ========================================================
interface SystemRouteEntry {
  id: string;
  title: string;
  description: string;
  path: string;
  category: "MARKETING" | "ERP" | "ADMIN" | "LEGAL";
}

export const QuickLinksTab: React.FC<{
  tenants: SubscriptionItem[];
  onToast: (type: "success" | "error", message: string) => void;
  onGenerateToken?: (tenantSlug: string) => Promise<string | null>;
}> = ({ tenants, onToast, onGenerateToken }) => {
  const PRODUCTION_ORIGIN = "https://medo-erp-cloud.vercel.app";
  const currentOrigin =
    typeof window !== "undefined" ? window.location.origin : PRODUCTION_ORIGIN;

  const [baseMode, setBaseMode] = useState<"current" | "production">("current");
  const [selectedSlug, setSelectedSlug] = useState<string>(
    tenants[0]?.tenant_slug || "pharmacy-test"
  );
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | "MARKETING" | "ERP" | "ADMIN" | "LEGAL"
  >("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showSecuritySql, setShowSecuritySql] = useState<boolean>(false);
  const [generatingToken, setGeneratingToken] = useState<boolean>(false);

  // إدارة روابط دفتر حفظ الملفات المعزول والشخصي (MeDo Files Vault)
  const [vaultLinks, setVaultLinks] = useState<VaultAccessLink[]>([]);
  const [loadingVaultLinks, setLoadingVaultLinks] = useState<boolean>(false);
  const [vaultScopeSlug, setVaultScopeSlug] = useState<string>(PERSONAL_VAULT_SLUG);
  const [vaultLabel, setVaultLabel] = useState<string>("الدفتر الشخصي للمدير العام");
  const [vaultPin, setVaultPin] = useState<string>("");
  const [vaultExpiresDays, setVaultExpiresDays] = useState<string>("0");
  const [creatingVaultLink, setCreatingVaultLink] = useState<boolean>(false);
  const [confirmDeleteVaultId, setConfirmDeleteVaultId] = useState<string | null>(null);
  const [editingPinLink, setEditingPinLink] = useState<VaultAccessLink | null>(null);
  const [editingPinValue, setEditingPinValue] = useState<string>("");
  const [savingEditingPin, setSavingEditingPin] = useState<boolean>(false);

  const loadVaultLinks = useCallback(async () => {
    setLoadingVaultLinks(true);
    try {
      const list = await listVaultAccessLinks("ALL");
      setVaultLinks(list);
    } catch {
      // ignore if tables are not yet created
    } finally {
      setLoadingVaultLinks(false);
    }
  }, []);

  useEffect(() => {
    loadVaultLinks();
  }, [loadVaultLinks]);

  useEffect(() => {
    if (tenants.length > 0 && selectedSlug === "pharmacy-test") {
      setSelectedSlug(tenants[0].tenant_slug);
    }
  }, [tenants, selectedSlug]);

  const activeOrigin = baseMode === "current" ? currentOrigin : PRODUCTION_ORIGIN;
  const cleanSlug = (selectedSlug || "pharmacy-test").trim().toLowerCase();
  const selectedTenantObj = useMemo(
    () => tenants.find((t) => t.tenant_slug === cleanSlug) || null,
    [tenants, cleanSlug]
  );
  const selectedToken = selectedTenantObj?.access_token || "";

  const routesList: SystemRouteEntry[] = useMemo(
    () => [
      {
        id: "home",
        title: "الموقع التسويقي (الصفحة الرئيسية)",
        description: "الواجهة التسويقية الرئيسية لعرض الميزات والباقات والإحصائيات.",
        path: "/",
        category: "MARKETING",
      },
      {
        id: "pricing",
        title: "صفحة الباقات والأسعار",
        description: "مقارنة الباقات الخمسة الديناميكية (المحل، التجريبية، الأساسية، الاحترافية، المؤسسية).",
        path: "/pricing",
        category: "MARKETING",
      },
      {
        id: "signup",
        title: "صفحة طلب التسجيل والاشتراك",
        description: "نموذج تسجيل المنشآت الجديدة وربطه بلوحة المالك.",
        path: "/signup",
        category: "MARKETING",
      },
      {
        id: "signup-pro",
        title: "طلب تسجيل مباشر (الباقة الاحترافية)",
        description: "نموذج التسجيل مع تحديد الباقة الاحترافية تلقائياً.",
        path: "/signup?plan=PRO",
        category: "MARKETING",
      },
      {
        id: "about",
        title: "من نحن",
        description: "صفحة التعريف بالشركة والرؤية التقنية ومعايير الجودة.",
        path: "/about",
        category: "MARKETING",
      },
      {
        id: "blog",
        title: "المدونة المعرفية",
        description: "مقالات وشروحات المحاسبة السحابية ومعايير IFRS.",
        path: "/blog",
        category: "MARKETING",
      },
      {
        id: "contact",
        title: "اتصل بنا والدعم",
        description: "نموذج التواصل المباشر وبيانات الدعم الفني.",
        path: "/contact",
        category: "MARKETING",
      },
      ...(selectedToken
        ? [
            {
              id: "secure-token-gate",
              title: `الرابط المشفر الآمن للمنشأة (${cleanSlug})`,
              description: "بوابة الدخول المشفرة غير القابلة للتخمين — تخفي معرّف المنشأة وتدخل مباشرة لـ /erp.",
              path: `/gate?token=${selectedToken}`,
              category: "ERP" as const,
            },
            {
              id: "secure-token-root",
              title: `الرابط المشفر المختصر (${cleanSlug})`,
              description: "رابط دخول مشفر عبر الجذر يوجّه تلقائياً لبوابة التحقق الآمنة.",
              path: `/?token=${selectedToken}`,
              category: "ERP" as const,
            },
          ]
        : []),
      {
        id: "erp-tenant",
        title: `رابط النظام للمنشأة (${cleanSlug})`,
        description: "الرابط المباشر المخصص لدخول المنشأة المحددة أعلاه.",
        path: `/erp?tenant=${cleanSlug}`,
        category: "ERP",
      },
      {
        id: "root-tenant",
        title: `رابط الدخول المختصر (${cleanSlug})`,
        description: "دخول المنشأة مباشرة عبر الجذر مع عزل كامل للبيانات.",
        path: `/?tenant=${cleanSlug}`,
        category: "ERP",
      },
      {
        id: "erp-manager",
        title: `دخول مدير المنشأة (${cleanSlug})`,
        description: "دخول مباشر للمنشأة بصلاحية المدير العام (MANAGER).",
        path: `/erp?tenant=${cleanSlug}&role=MANAGER`,
        category: "ERP",
      },
      {
        id: "app",
        title: "النظام المحاسبي العام (MeDo ERP)",
        description: "الدخول إلى تطبيق ERP الرئيسي واختيار المنشأة.",
        path: "/app",
        category: "ERP",
      },
      {
        id: "erp",
        title: "بوابة النظام المحاسبي (/erp)",
        description: "المسار الأساسي لتشغيل نظام المحاسبة والمخازن والفروع.",
        path: "/erp",
        category: "ERP",
      },
      {
        id: "tenant-login",
        title: "بوابة دخول المنشآت (/tenant)",
        description: "شاشة تسجيل الدخول المخصصة لموظفي ومدراء المنشآت.",
        path: "/tenant",
        category: "ERP",
      },
      {
        id: "admin",
        title: "بوابة مالك المنصة (Control Center)",
        description: "لوحة تحكم المالك لإدارة الاشتراكات وطلبات التسجيل والإعدادات.",
        path: "/admin",
        category: "ADMIN",
      },
      {
        id: "privacy",
        title: "سياسة الخصوصية",
        description: "سياسة حماية البيانات والسرية السحابية.",
        path: "/privacy",
        category: "LEGAL",
      },
      {
        id: "security",
        title: "الأمان والتشفير",
        description: "تفاصيل التشفير المصرفي AES-256 وعزل المستأجرين.",
        path: "/security",
        category: "LEGAL",
      },
      {
        id: "terms",
        title: "الشروط والأحكام",
        description: "اتفاقية استخدام منصة MeDo ERP.",
        path: "/terms",
        category: "LEGAL",
      },
      {
        id: "sla",
        title: "اتفاقية مستوى الخدمة (SLA)",
        description: "التزامات التوافر السحابي والدعم الفني.",
        path: "/sla",
        category: "LEGAL",
      },
      {
        id: "disclaimer",
        title: "إخلاء المسؤولية وفوارق الصرف",
        description: "الإيضاح القانوني الخاص بأسعار الصرف والتقارير.",
        path: "/disclaimer",
        category: "LEGAL",
      },
    ],
    [cleanSlug, selectedToken]
  );

  const filteredRoutes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return routesList.filter((item) => {
      const matchCat = categoryFilter === "ALL" || item.category === categoryFilter;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [routesList, categoryFilter, searchTerm]);

  const handleCopy = async (id: string, fullUrl: string, title: string) => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(id);
      onToast("success", `تم نسخ رابط "${title}": ${fullUrl}`);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onToast("error", "تعذر النسخ التلقائي إلى الحافظة");
    }
  };

  const handleCopyAllMarkdown = async () => {
    const md = [
      `# دليل روابط منظومة MeDo ERP (${activeOrigin})`,
      "",
      ...routesList.map((r) => `- **${r.title}**: ${activeOrigin}${r.path}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(md);
      onToast("success", "تم نسخ قائمة جميع الروابط بصيغة Markdown إلى الحافظة");
    } catch {
      onToast("error", "تعذر نسخ القائمة");
    }
  };

  const getCategoryMeta = (cat: SystemRouteEntry["category"]) => {
    switch (cat) {
      case "MARKETING":
        return { label: "الموقع التسويقي", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
      case "ERP":
        return { label: "النظام والدخول", cls: "bg-blue-500/15 text-blue-300 border-blue-500/30" };
      case "ADMIN":
        return { label: "بوابة المالك", cls: "bg-purple-500/15 text-purple-300 border-purple-500/30" };
      case "LEGAL":
        return { label: "الوثائق القانونية", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
    }
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* الترويسة والتحكم بالنطاق ومعرّف المنشأة */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                دليل روابط النظام السريعة (Quick Links)
              </h2>
              <p className="text-xs text-slate-400">
                جميع مسارات الموقع التسويقي وبوابات المنشآت ولوحة المالك جاهزة للنسخ والفتح المباشر
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-[#071324] border border-[#1E3A5F] rounded-xl p-1 text-xs">
              <button
                type="button"
                onClick={() => setBaseMode("current")}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  baseMode === "current" ? "bg-[#0057D2] text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                النطاق الحالي
              </button>
              <button
                type="button"
                onClick={() => setBaseMode("production")}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  baseMode === "production" ? "bg-[#0057D2] text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                نطاق الإنتاج الرسمي
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyAllMarkdown}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>نسخ جميع الروابط</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSecuritySql((prev) => !prev)}
              className="px-4 py-2 rounded-xl bg-[#071324] hover:bg-slate-800 border border-[#1E3A5F] text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{showSecuritySql ? "إخفاء أوامر SQL الأمنية" : "أكواد SQL للرموز المشفرة"}</span>
            </button>
          </div>
        </div>

        {/* بطاقة حالة الرمز المشفر للمنشأة المختارة */}
        <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="text-xs">
              <span className="font-bold text-white">حالة الرابط المشفر للمنشأة ({cleanSlug}): </span>
              {selectedToken ? (
                <span className="text-emerald-300 font-mono" dir="ltr">
                  {activeOrigin}/gate?token={selectedToken.slice(0, 10)}...
                </span>
              ) : (
                <span className="text-amber-300">لا يوجد رمز مشفر بعد — اضغط توليد لتأمين الرابط</span>
              )}
            </div>
          </div>

          {onGenerateToken && selectedTenantObj && (
            <button
              type="button"
              disabled={generatingToken}
              onClick={async () => {
                setGeneratingToken(true);
                await onGenerateToken(selectedTenantObj.tenant_slug);
                setGeneratingToken(false);
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generatingToken ? "animate-spin" : ""}`} />
              <span>{selectedToken ? "تجديد الرمز المشفر" : "توليد رمز دخول مشفر"}</span>
            </button>
          )}
        </div>

        {showSecuritySql && (
          <div className="bg-[#071324] border border-amber-500/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-300">
                أوامر Supabase SQL المطلوبة (تشفير الدخول + روابط المستندات المؤقتة)
              </span>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    "security-sql",
                    `${TENANT_ACCESS_TOKEN_SQL}\n\n${SHARED_LINKS_TABLE_SQL}`,
                    "أوامر SQL الأمنية"
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ أوامر SQL</span>
              </button>
            </div>
            <pre
              className="text-[11px] font-mono text-emerald-300 bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 overflow-x-auto max-h-56"
              dir="ltr"
            >{`${TENANT_ACCESS_TOKEN_SQL}\n\n${SHARED_LINKS_TABLE_SQL}`}</pre>
          </div>
        )}

        {/* تخصيص رابط المنشأة والبحث */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#1E3A5F]">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              اختيار منشأة مسجلة لتوليد روابطها:
            </label>
            <select
              value={tenants.some((t) => t.tenant_slug === selectedSlug) ? selectedSlug : "__custom__"}
              onChange={(e) => {
                if (e.target.value !== "__custom__") {
                  setSelectedSlug(e.target.value);
                }
              }}
              className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-amber-300 font-bold focus:outline-none focus:border-[#C9A227]"
            >
              {tenants.map((t) => (
                <option key={t.tenant_slug} value={t.tenant_slug}>
                  {t.tenant_slug} ({t.plan_type})
                </option>
              ))}
              <option value="__custom__">معرّف مخصص (كتابة يدوية)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              معرّف المنشأة (Slug) في الرابط:
            </label>
            <input
              type="text"
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              placeholder="pharmacy-test"
              dir="ltr"
              className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              بحث في الروابط:
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث باسم الصفحة أو المسار..."
                className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>
        </div>

        {/* فلاتر التصنيف */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: "ALL", label: `الكل (${routesList.length})` },
            { id: "MARKETING", label: "الموقع التسويقي" },
            { id: "ERP", label: "روابط النظام والمنشآت" },
            { id: "ADMIN", label: "بوابة المالك" },
            { id: "LEGAL", label: "الوثائق القانونية" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                categoryFilter === cat.id
                  ? "bg-[#C9A227] text-slate-950"
                  : "bg-[#071324] text-slate-300 border border-[#1E3A5F] hover:text-white"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* جدول / بطاقات الروابط */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl shadow-2xl">
        <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
          <table className="min-w-[900px] w-full text-right text-xs">
            <thead>
              <tr className="bg-[#071324] text-slate-400 border-b border-[#1E3A5F] text-[11px]">
                <th className="py-4 px-5 font-bold">اسم الصفحة</th>
                <th className="py-4 px-5 font-bold">التصنيف</th>
                <th className="py-4 px-5 font-bold">الرابط الكامل</th>
                <th className="py-4 px-5 font-bold text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {filteredRoutes.map((route) => {
                const fullUrl = `${activeOrigin}${route.path}`;
                const meta = getCategoryMeta(route.category);
                const isCopied = copiedId === route.id;

                return (
                  <tr key={route.id} className="hover:bg-[#162D50] transition-colors">
                    <td className="py-4 px-5">
                      <div className="font-black text-white text-sm">{route.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{route.description}</div>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold border ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <div
                        className="font-mono text-[11px] text-blue-300 bg-[#071324] border border-[#1E3A5F] rounded-lg px-3 py-1.5 max-w-md truncate"
                        dir="ltr"
                        title={fullUrl}
                      >
                        {fullUrl}
                      </div>
                    </td>
                    <td className="py-4 px-5 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(route.id, fullUrl, route.title)}
                          className={`px-3 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition cursor-pointer ${
                            isCopied
                              ? "bg-emerald-600 text-white"
                              : "bg-[#071324] hover:bg-slate-800 border border-[#1E3A5F] text-slate-200"
                          }`}
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
                          <span>{isCopied ? "تم النسخ" : "نسخ"}</span>
                        </button>

                        <a
                          href={fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-[#0057D2] hover:bg-blue-600 text-white font-bold text-xs inline-flex items-center gap-1.5 transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>فتح</span>
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* قسم توليد وإدارة روابط دفتر حفظ الملفات المعزول (MeDo Files Vault) */}
      <div className="bg-[#112240] border border-[#C9A227]/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">
                روابط دفتر حفظ الملفات المعزول (MeDo Files Vault)
              </h3>
              <p className="text-xs text-slate-400">
                إنشاء روابط مستقلة ومشفرة للمدير العام (GLOBAL) أو لأي منشأة مع حماية اختيارية برمز PIN
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadVaultLinks}
            disabled={loadingVaultLinks}
            className="px-3.5 py-2 rounded-xl bg-[#071324] hover:bg-slate-800 border border-[#1E3A5F] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingVaultLinks ? "animate-spin text-[#C9A227]" : ""}`} />
            <span>تحديث الروابط</span>
          </button>
        </div>

        {/* نموذج إنشاء رابط جديد */}
        <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              النطاق (الدفتر العام / منشأة):
            </label>
            <select
              value={vaultScopeSlug}
              onChange={(e) => {
                const val = e.target.value;
                setVaultScopeSlug(val);
                setVaultLabel(
                  val === PERSONAL_VAULT_SLUG
                    ? "الدفتر الشخصي للمدير العام"
                    : val === "global"
                    ? "دفتر ملفات المنصة العام"
                    : `دفتر ملفات (${val})`
                );
              }}
              className="w-full bg-[#112240] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-[#C9A227] font-bold focus:outline-none focus:border-[#C9A227]"
            >
              <option value={PERSONAL_VAULT_SLUG}>
                PERSONAL_VAULT — الدفتر الشخصي للمالك (محمي بـ PIN)
              </option>
              <option value="global">GLOBAL — الدفتر العام للمنصة</option>
              {tenants.map((t) => (
                <option key={t.tenant_slug} value={t.tenant_slug}>
                  {t.tenant_slug} ({t.plan_type})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              تسمية الرابط:
            </label>
            <input
              type="text"
              value={vaultLabel}
              onChange={(e) => setVaultLabel(e.target.value)}
              placeholder="مثال: أرشيف العقود السري"
              className="w-full bg-[#112240] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-amber-300 mb-1">
              {isPersonalVaultSlug(vaultScopeSlug)
                ? "رمز الحماية PIN (إلزامي للدفتر الشخصي):"
                : "رمز PIN (اختياري):"}
            </label>
            <input
              type="password"
              inputMode="numeric"
              value={vaultPin}
              onChange={(e) => setVaultPin(e.target.value)}
              placeholder={
                isPersonalVaultSlug(vaultScopeSlug)
                  ? "أدخل 4 أرقام على الأقل (إلزامي)"
                  : "اتركه فارغاً بدون PIN"
              }
              className={`w-full bg-[#112240] border rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227] ${
                isPersonalVaultSlug(vaultScopeSlug) ? "border-[#C9A227]/60" : "border-[#1E3A5F]"
              }`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              صلاحية الرابط:
            </label>
            <select
              value={vaultExpiresDays}
              onChange={(e) => setVaultExpiresDays(e.target.value)}
              className="w-full bg-[#112240] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]"
            >
              <option value="0">دائم (بدون انتهاء)</option>
              <option value="7">7 أيام</option>
              <option value="30">30 يوماً</option>
              <option value="90">90 يوماً</option>
              <option value="365">سنة كاملة</option>
            </select>
          </div>

          <button
            type="button"
            disabled={creatingVaultLink}
            onClick={async () => {
              if (isPersonalVaultSlug(vaultScopeSlug) && vaultPin.trim().length < 4) {
                onToast("error", "يرجى إدخال رمز PIN من 4 خانات على الأقل لحماية الدفتر الشخصي.");
                return;
              }
              setCreatingVaultLink(true);
              try {
                const daysNum = Number(vaultExpiresDays) || 0;
                const { link } = await createVaultAccessLink({
                  tenantSlug: vaultScopeSlug,
                  label: vaultLabel,
                  pinCode: vaultPin || undefined,
                  expiresInDays: daysNum > 0 ? daysNum : null,
                });
                const fullVaultUrl = buildFilesVaultUrl(link.access_token, activeOrigin);
                setVaultLinks((prev) => [link, ...prev]);
                setVaultPin("");
                await handleCopy(`vault-${link.id}`, fullVaultUrl, link.label);
              } catch (err: any) {
                onToast("error", err?.message || "تعذر إنشاء رابط دفتر الملفات.");
              } finally {
                setCreatingVaultLink(false);
              }
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-slate-950 font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{creatingVaultLink ? "جارٍ التوليد..." : "توليد ونسخ الرابط"}</span>
          </button>
        </div>

        {/* قائمة الروابط المعزولة المنشأة */}
        {vaultLinks.length === 0 ? (
          <div className="bg-[#071324] border border-dashed border-[#1E3A5F] rounded-2xl p-6 text-center text-xs text-slate-400">
            لا توجد روابط دفتر ملفات منشأة بعد. اضغط «توليد ونسخ الرابط» لإنشاء أول رابط معزول.
          </div>
        ) : (
          <div className="space-y-2.5">
            {vaultLinks.map((vLink) => {
              const fullVaultUrl = buildFilesVaultUrl(vLink.access_token, activeOrigin);
              const isVaultCopied = copiedId === `vault-${vLink.id}`;
              const isExpired =
                Boolean(vLink.expires_at) &&
                new Date(vLink.expires_at as string).getTime() < Date.now();

              return (
                <div
                  key={vLink.id}
                  className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white">{vLink.label}</span>
                      <span className="px-2 py-0.5 rounded bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] text-[10px] font-bold">
                        {isPersonalVaultSlug(vLink.tenant_slug)
                          ? "PERSONAL_VAULT"
                          : vLink.tenant_slug === "global"
                          ? "GLOBAL"
                          : vLink.tenant_slug}
                      </span>
                      {vLink.pin_code_hash && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          محمي بـ PIN
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          !vLink.is_active || isExpired
                            ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                            : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                        }`}
                      >
                        {isExpired ? "منتهي الصلاحية" : vLink.is_active ? "نشط" : "معطّل"}
                      </span>
                    </div>
                    <div
                      className="font-mono text-[11px] text-blue-300 truncate max-w-2xl"
                      dir="ltr"
                      title={fullVaultUrl}
                    >
                      {fullVaultUrl}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(`vault-${vLink.id}`, fullVaultUrl, vLink.label)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition ${
                        isVaultCopied
                          ? "bg-emerald-600 text-white"
                          : "bg-[#112240] hover:bg-slate-800 border border-[#1E3A5F] text-slate-200"
                      }`}
                    >
                      {isVaultCopied ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#C9A227]" />
                      )}
                      <span>{isVaultCopied ? "تم النسخ" : "نسخ"}</span>
                    </button>

                    <a
                      href={fullVaultUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-[#0057D2] hover:bg-blue-600 text-white font-bold text-xs inline-flex items-center gap-1.5 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح الدفتر</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingPinLink(vLink);
                        setEditingPinValue("");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#112240] hover:bg-slate-800 border border-[#C9A227]/40 text-[#C9A227] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{vLink.pin_code_hash ? "تغيير PIN" : "تعيين PIN"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await toggleVaultAccessLink(vLink.id, !vLink.is_active);
                          setVaultLinks((prev) =>
                            prev.map((item) =>
                              item.id === vLink.id ? { ...item, is_active: !item.is_active } : item
                            )
                          );
                          onToast(
                            "success",
                            !vLink.is_active ? "تم تفعيل الرابط بنجاح." : "تم تعطيل الرابط."
                          );
                        } catch (err: any) {
                          onToast("error", err?.message || "تعذر تحديث حالة الرابط.");
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#112240] hover:bg-slate-800 border border-[#1E3A5F] text-amber-300 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{vLink.is_active ? "تعطيل" : "تفعيل"}</span>
                    </button>

                    {confirmDeleteVaultId === vLink.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteVaultAccessLink(vLink.id);
                            setVaultLinks((prev) => prev.filter((item) => item.id !== vLink.id));
                            setConfirmDeleteVaultId(null);
                            onToast("success", "تم حذف الرابط نهائياً.");
                          } catch (err: any) {
                            onToast("error", err?.message || "تعذر حذف الرابط.");
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer"
                      >
                        تأكيد الحذف
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteVaultId(vLink.id)}
                        title="حذف الرابط"
                        className="p-2 rounded-xl bg-[#112240] hover:bg-rose-500/20 border border-[#1E3A5F] text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* نافذة تعيين / تغيير رمز PIN من لوحة المالك */}
        {editingPinLink && (
          <div className="bg-[#071324] border border-[#C9A227]/60 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#C9A227]">
                تحديث رمز PIN للرابط: {editingPinLink.label}
              </div>
              <p className="text-[11px] text-slate-400">أدخل 4 خانات على الأقل لحماية الدفتر</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="password"
                inputMode="numeric"
                value={editingPinValue}
                onChange={(e) => setEditingPinValue(e.target.value)}
                placeholder="رمز PIN الجديد"
                className="bg-[#112240] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="button"
                disabled={savingEditingPin}
                onClick={async () => {
                  if (editingPinValue.trim().length < 4) {
                    onToast("error", "رمز PIN يجب أن لا يقل عن 4 خانات.");
                    return;
                  }
                  setSavingEditingPin(true);
                  try {
                    const updated = await updateVaultAccessLinkPin({
                      linkId: editingPinLink.id,
                      newPin: editingPinValue,
                      bypassCurrentPinCheck: true,
                    });
                    setVaultLinks((prev) =>
                      prev.map((item) => (item.id === updated.id ? updated : item))
                    );
                    setEditingPinLink(null);
                    setEditingPinValue("");
                    onToast("success", "تم تحديث رمز الحماية (PIN) بنجاح.");
                  } catch (err: any) {
                    onToast("error", err?.message || "تعذر تحديث رمز PIN.");
                  } finally {
                    setSavingEditingPin(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-slate-950 font-black text-xs cursor-pointer disabled:opacity-60"
              >
                {savingEditingPin ? "جارٍ الحفظ..." : "حفظ PIN"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingPinLink(null);
                  setEditingPinValue("");
                }}
                className="px-3 py-2 rounded-xl bg-[#112240] text-slate-300 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface AdminStoreItem {
  tenant_slug: string;
  company_name: string;
  activity_desc: string;
  address?: string;
  whatsapp_number?: string;
  is_store_active: boolean;
  updated_at?: string;
}

// ========================================================
// 9. المكون الرئيسي الشامل (SuperAdminSubscriptions)
// ========================================================
export const SuperAdminSubscriptions: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { activeSlug, activeBranchId } = useActiveBranch();
  const inFlightRef = useRef<Record<string, boolean>>({});
  const unlockPageScroll = useCallback(() => {
    if (typeof document === "undefined") return;
    if (!document.querySelector('[aria-modal="true"]')) {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      document.documentElement.style.overflow = "";
    }
  }, []);
  // التبويبات المعتمدة (مع إضافة المنشآت الخاصة وطلبات التسجيل وإدارة المتاجر ودليل الروابط وخريطة النظام وتطبيقات الوحدات)
  const [activeMainTab, setActiveMainTab] = useState<
    "overview" | "registrations" | "private_tenants" | "stores" | "store_publish_requests" | "app_distribution" | "owner_guide" | "session_summary" | "users_roles" | "billing" | "finance" | "modules" | "module-apps" | "modules_points" | "points_balance" | "passwords" | "plan_policies" | "quick_links" | "audit" | "security" | "storage" | "cloud_sync" | "project_map" | "marketing"
  >(() => {
    const tab = (searchParams.get("tab") || "").trim().toLowerCase();
    if (tab === "project-map" || tab === "project_map") return "project_map";
    if (tab === "marketing") return "marketing";
    if (tab === "module-apps" || tab === "module_apps") return "module-apps";
    if (tab === "app-distribution" || tab === "app_distribution") return "app_distribution";
    if (tab === "store_publish_requests" || tab === "store-publish-requests") return "store_publish_requests";
    if (tab === "owner-guide" || tab === "owner_guide") return "owner_guide";
    if (tab === "session-summary" || tab === "session_summary") return "session_summary";
    if (tab === "users" || tab === "users_roles" || tab === "users-roles") return "users_roles";
    if (tab === "branches") return "overview";
    return "overview";
  });

  useEffect(() => {
    applyAdminTheme(getStoredAdminTheme());
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const rootEl = document.getElementById("root");
    htmlEl.style.setProperty("overflow-y", "auto", "important");
    htmlEl.style.setProperty("overflow-x", "hidden", "important");
    htmlEl.style.setProperty("height", "auto", "important");
    htmlEl.style.setProperty("touch-action", "pan-y", "important");
    htmlEl.style.setProperty("-webkit-overflow-scrolling", "touch", "important");
    bodyEl.style.setProperty("overflow-y", "visible", "important");
    bodyEl.style.setProperty("height", "auto", "important");
    bodyEl.style.setProperty("touch-action", "pan-y", "important");
    bodyEl.style.setProperty("-webkit-overflow-scrolling", "touch", "important");
    if (rootEl) {
      rootEl.style.setProperty("overflow", "visible", "important");
      rootEl.style.setProperty("height", "auto", "important");
      rootEl.style.setProperty("touch-action", "pan-y", "important");
    }
    return () => {
      htmlEl.style.removeProperty("overflow-y");
      htmlEl.style.removeProperty("overflow-x");
      htmlEl.style.removeProperty("height");
      htmlEl.style.removeProperty("touch-action");
      htmlEl.style.removeProperty("-webkit-overflow-scrolling");
      bodyEl.style.removeProperty("overflow-y");
      bodyEl.style.removeProperty("height");
      bodyEl.style.removeProperty("touch-action");
      bodyEl.style.removeProperty("-webkit-overflow-scrolling");
      if (rootEl) {
        rootEl.style.removeProperty("overflow");
        rootEl.style.removeProperty("height");
        rootEl.style.removeProperty("touch-action");
      }
    };
  }, []);

  useEffect(() => {
    const tab = (searchParams.get("tab") || "").trim().toLowerCase();
    if (tab === "project-map" || tab === "project_map") {
      setActiveMainTab("project_map");
    } else if (tab === "marketing") {
      setActiveMainTab("marketing");
    } else if (tab === "module-apps" || tab === "module_apps") {
      setActiveMainTab("module-apps");
    } else if (tab === "app-distribution" || tab === "app_distribution") {
      setActiveMainTab("app_distribution");
    } else if (tab === "store_publish_requests" || tab === "store-publish-requests") {
      setActiveMainTab("store_publish_requests");
    } else if (tab === "owner-guide" || tab === "owner_guide") {
      setActiveMainTab("owner_guide");
    } else if (tab === "session-summary" || tab === "session_summary") {
      setActiveMainTab("session_summary");
    } else if (tab === "users" || tab === "users_roles" || tab === "users-roles") {
      setActiveMainTab("users_roles");
    } else if (tab === "branches") {
      setActiveMainTab("overview");
    }
  }, [searchParams]);

  useEffect(() => {
    unlockPageScroll();
  }, [activeMainTab, unlockPageScroll]);

  const [isAdminMobileMenuOpen, setIsAdminMobileMenuOpen] = useState<boolean>(false);

  // إدارة المتاجر الإلكترونية (store_settings) + طلبات نشر المتاجر (store_publish_requests)
  const [storesSubTab, setStoresSubTab] = useState<"LIST" | "PUBLISH_REQUESTS">("LIST");
  const [storesList, setStoresList] = useState<AdminStoreItem[]>([]);
  const [loadingStores, setLoadingStores] = useState<boolean>(false);
  const [storesSearch, setStoresSearch] = useState<string>("");
  const [editingStore, setEditingStore] = useState<AdminStoreItem | null>(null);
  const [storeFormName, setStoreFormName] = useState<string>("");
  const [storeFormDesc, setStoreFormDesc] = useState<string>("");
  const [storeFormActive, setStoreFormActive] = useState<boolean>(true);
  const [savingStore, setSavingStore] = useState<boolean>(false);
  const [publishRequests, setPublishRequests] = useState<StorePublishRequestRecord[]>([]);
  const [loadingPublishRequests, setLoadingPublishRequests] = useState<boolean>(false);
  const [processingPublishReqId, setProcessingPublishReqId] = useState<string | null>(null);
  const [rejectPublishModalReq, setRejectPublishModalReq] = useState<StorePublishRequestRecord | null>(null);
  const [rejectPublishReason, setRejectPublishReason] = useState<string>("");

  // طلبات التسجيل الواردة من الموقع التسويقي
  const [registrationRequests, setRegistrationRequests] = useState<RegistrationRequest[]>([]);
  const [loadingRegistrations, setLoadingRegistrations] = useState<boolean>(false);
  const [regTableMissing, setRegTableMissing] = useState<boolean>(false);
  const [regStatusFilter, setRegStatusFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("ALL");
  const [regSearch, setRegSearch] = useState<string>("");
  const [showRegSql, setShowRegSql] = useState<boolean>(false);
  const [approveModalReq, setApproveModalReq] = useState<RegistrationRequest | null>(null);
  const [approveSlugInput, setApproveSlugInput] = useState<string>("");
  const [approvePlanInput, setApprovePlanInput] = useState<PlanType>("TRIAL");
  const [approveDaysInput, setApproveDaysInput] = useState<number>(30);
  const [approvePasswordInput, setApprovePasswordInput] = useState<string>("");
  const [processingRegId, setProcessingRegId] = useState<string | null>(null);
  const [rejectModalReq, setRejectModalReq] = useState<RegistrationRequest | null>(null);
  const [rejectRegReason, setRejectRegReason] = useState<string>("");

  // طلبات التسجيل والاشتراك الجديدة من /marketing/signup (store_publish_requests)
  interface StoreSignupRequestEnriched {
    id: string | number;
    tenant_slug: string;
    tenant_name: string | null;
    entity_type: string | null;
    plan_type: string | null;
    amount_usd: number | null;
    status: string;
    request_date: string | null;
    created_at: string | null;
    reviewed_date: string | null;
    rejection_reason: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    tenant_is_active: boolean | null;
    subscription_status: string | null;
    plan_name_ar: string | null;
    plan_price_usd: number | null;
  }
  const [storeSignupRequests, setStoreSignupRequests] = useState<StoreSignupRequestEnriched[]>([]);
  const [loadingStoreSignups, setLoadingStoreSignups] = useState<boolean>(false);
  const [storeSignupBusyId, setStoreSignupBusyId] = useState<string | number | null>(null);
  const [storeRejectTarget, setStoreRejectTarget] = useState<StoreSignupRequestEnriched | null>(null);
  const [storeRejectReason, setStoreRejectReason] = useState<string>("");

  // بيانات المنشآت والاشتراكات
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedPaymentDetails, setSelectedPaymentDetails] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [planFilter, setPlanFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [togglingTenantSlug, setTogglingTenantSlug] = useState<string | null>(null);

  // مودال تسجيل منشأة جديدة
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [newNameAr, setNewNameAr] = useState<string>("");
  const [newSlug, setNewSlug] = useState<string>("");
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState<boolean>(false);
  const [newPhone, setNewPhone] = useState<string>("");
  const [newAddress, setNewAddress] = useState<string>("");
  const [newTaxNumber, setNewTaxNumber] = useState<string>("");
  const [newAdminEmail, setNewAdminEmail] = useState<string>("");
  const [newPlan, setNewPlan] = useState<PlanType>("TRIAL");
  const [newStatus, setNewStatus] = useState<SubscriptionStatus>("TRIAL");
  const [newDays, setNewDays] = useState<number>(14);
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // تحويل الاسم العربي تلقائياً إلى معرف رابط إنجليزي آمن (Transliteration + Slugify)
  const buildSafeTenantSlug = (rawInput: string): string => {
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
  };

  // مودال إدارة منشأة ومستخدميها
  const [manageModalOpen, setManageModalOpen] = useState<boolean>(false);
  const [activeTenant, setActiveTenant] = useState<SubscriptionItem | null>(null);
  const [tenantUsers, setTenantUsers] = useState<TenantUser[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [isAddingUser, setIsAddingUser] = useState<boolean>(false);
  const [newUserName, setNewUserName] = useState<string>("");
  const [newUserEmail, setNewUserEmail] = useState<string>("");
  const [newUserRole, setNewUserRole] = useState<RoleKey>("CASHIER");

  // بيانات الفواتير والمدفوعات
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentSearch, setPaymentSearch] = useState<string>("");
  const [paymentPlanFilter, setPaymentPlanFilter] = useState<string>("ALL");

  // مودال تسجيل دفعة جديدة
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [payTenant, setPayTenant] = useState<string>("");
  const [payPlan, setPayPlan] = useState<PlanType>("PRO");
  const [payCycle, setPayCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [payAmount, setPayAmount] = useState<number>(59);
  const [payCurrency] = useState<string>("USD");
  const [payValidUntil, setPayValidUntil] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split("T")[0];
  });
  const [isRecordingPayment, setIsRecordingPayment] = useState<boolean>(false);
  const [payTransferNumber, setPayTransferNumber] = useState<string>("");
  const [payReceiptUrl, setPayReceiptUrl] = useState<string>("");
  const [payStatus, setPayStatus] = useState<"PAID" | "PENDING">("PAID");

  // مودال طباعة الفاتورة
  const [invoiceToPrint, setInvoiceToPrint] = useState<PaymentRecord | null>(null);

  // بيانات وإدارة المنشآت الخاصة (المنشآت المسجلة في pharmacy_settings)
  const [privatePharmacies, setPrivatePharmacies] = useState<PrivatePharmacyTenant[]>([]);
  const [loadingPrivatePharmacies, setLoadingPrivatePharmacies] = useState<boolean>(false);
  const [togglingPharmacySlug, setTogglingPharmacySlug] = useState<string | null>(null);
  const [pharmacyStatsModal, setPharmacyStatsModal] = useState<PharmacyTenantStats | null>(null);
  const [loadingPharmacyStats, setLoadingPharmacyStats] = useState<boolean>(false);
  const [pharmacyPlanModal, setPharmacyPlanModal] = useState<PrivatePharmacyTenant | null>(null);
  const [selectedPharmacyPlan, setSelectedPharmacyPlan] = useState<PlanType>("PRO");
  const [savingPharmacyPlan, setSavingPharmacyPlan] = useState<boolean>(false);
  const [updatingPharmacyPlanSlug, setUpdatingPharmacyPlanSlug] = useState<string | null>(null);

  // مودال وثائق ومدفوعات المنشأة (عرض الوثائق + اعتماد/رفض الدفع)
  const [pharmacyDocsModal, setPharmacyDocsModal] = useState<PrivatePharmacyTenant | null>(null);
  const [pharmacyDocsList, setPharmacyDocsList] = useState<PaymentRecord[]>([]);
  const [loadingPharmacyDocs, setLoadingPharmacyDocs] = useState<boolean>(false);
  const [approvingPaymentId, setApprovingPaymentId] = useState<string | number | null>(null);
  const [rejectingPaymentId, setRejectingPaymentId] = useState<string | number | null>(null);
  const [rejectReasonText, setRejectReasonText] = useState<string>("");

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // مودال تخصيص وحدات المنشأة الفردية (tenants.module_overrides)
  const [customizingTenant, setCustomizingTenant] = useState<{
    tenant_slug: string;
    name: string;
    plan_type: string;
  } | null>(null);
  const [tenantOverrideModules, setTenantOverrideModules] = useState<string[]>([]);
  const [tenantOverrideSearch, setTenantOverrideSearch] = useState<string>("");
  const [loadingTenantOverrides, setLoadingTenantOverrides] = useState<boolean>(false);
  const [savingTenantOverrides, setSavingTenantOverrides] = useState<boolean>(false);

  const handleOpenCustomizeTenantModal = useCallback(
    async (tenantSlug: string, name: string, planType: string) => {
      const cleanSlug = (tenantSlug || "").trim().toLowerCase();
      setCustomizingTenant({ tenant_slug: cleanSlug, name: name || cleanSlug, plan_type: planType || "TRIAL" });
      setTenantOverrideSearch("");
      setLoadingTenantOverrides(true);

      const planOverrides = getPlanOverridesFromStorage();
      let resolvedOverrides: TenantModuleOverrides | null = getTenantOverridesFromStorage(cleanSlug);

      try {
        const { data, error } = await supabase
          .from("tenants")
          .select("module_overrides")
          .eq("tenant_slug", cleanSlug)
          .maybeSingle();

        if (!error && data && (data as any).module_overrides && typeof (data as any).module_overrides === "object") {
          const raw = (data as any).module_overrides;
          resolvedOverrides = {
            ADD: Array.isArray(raw.ADD) ? raw.ADD : [],
            REMOVE: Array.isArray(raw.REMOVE) ? raw.REMOVE : [],
          };
          saveTenantOverridesToStorage(cleanSlug, resolvedOverrides);
        }
      } catch {
        // fallback to localStorage
      } finally {
        const effective = getEffectivePlanConfig(planType || "TRIAL", planOverrides, resolvedOverrides);
        setTenantOverrideModules(effective.allowedModules);
        setLoadingTenantOverrides(false);
      }
    },
    []
  );

  const handleToggleTenantOverrideModule = (moduleId: string) => {
    if (moduleId === "DASHBOARD") return;
    setTenantOverrideModules((prev) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId]
    );
  };

  const handleResetTenantOverridesToPlan = () => {
    if (!customizingTenant) return;
    const baseCfg = getEffectivePlanConfig(customizingTenant.plan_type, getPlanOverridesFromStorage());
    setTenantOverrideModules(baseCfg.allowedModules);
  };

  const handleSaveTenantOverrides = async () => {
    if (!customizingTenant) return;
    setSavingTenantOverrides(true);
    const cleanSlug = customizingTenant.tenant_slug;
    const baseCfg = getEffectivePlanConfig(customizingTenant.plan_type, getPlanOverridesFromStorage());
    const baseSet = new Set(baseCfg.allowedModules);
    const selectedSet = new Set(["DASHBOARD", ...tenantOverrideModules]);

    const addList = ERP_MODULES_CATALOG.map((m) => m.id).filter(
      (id) => id !== "DASHBOARD" && selectedSet.has(id) && !baseSet.has(id)
    );
    const removeList = ERP_MODULES_CATALOG.map((m) => m.id).filter(
      (id) => id !== "DASHBOARD" && baseSet.has(id) && !selectedSet.has(id)
    );

    const nextOverrides: TenantModuleOverrides = {
      ADD: addList,
      REMOVE: removeList,
    };

    saveTenantOverridesToStorage(cleanSlug, nextOverrides);
    window.dispatchEvent(
      new CustomEvent("medo:tenant_overrides_updated", {
        detail: { tenantSlug: cleanSlug, overrides: nextOverrides },
      })
    );

    try {
      const { error } = await supabase
        .from("tenants")
        .update({ module_overrides: nextOverrides })
        .eq("tenant_slug", cleanSlug);

      if (error) {
        if (error.code === "42703") {
          showToast(
            "error",
            "تم حفظ التخصيص محلياً؛ يرجى تشغيل كود SQL لإضافة عمود module_overrides في جدول tenants."
          );
        } else {
          showToast("error", `تعذر حفظ التخصيص في Supabase: ${error.message}`);
        }
      } else {
        await logAudit(
          "update_tenant_overrides",
          `تخصيص وحدات المنشأة (${cleanSlug}): إضافة (${addList.length})، استبعاد (${removeList.length})`
        );
        showToast("success", `تم حفظ تخصيص باقة "${customizingTenant.name}" بنجاح`);
        setCustomizingTenant(null);
      }
    } catch (err: any) {
      showToast("error", `خطأ أثناء حفظ التخصيص: ${err?.message || "غير معروف"}`);
    } finally {
      setSavingTenantOverrides(false);
    }
  };

  // 1. جلب الاشتراكات والفواتير من Supabase مباشرة
  const fetchData = useCallback(async () => {
    if (inFlightRef.current.fetchData) return;
    inFlightRef.current.fetchData = true;
    setLoading(true);
    try {
      // الاشتراكات + رموز الدخول المشفرة من جدول tenants
      const { data: subsData, error: subsError } = await supabase
        .from("subscriptions")
        .select("*")
        .order("tenant_slug", { ascending: true });

      const tenantTokenMap = new Map<string, string>();
      const tenantActiveMap = new Map<string, boolean>();
      try {
        let { data: tenantRows, error: tenantTokenErr } = await supabase
          .from("tenants")
          .select("tenant_slug, access_token, is_active");
        if (tenantTokenErr?.code === "42703") {
          const retryRows = await supabase
            .from("tenants")
            .select("tenant_slug, access_token");
          tenantRows = retryRows.data as any;
          tenantTokenErr = retryRows.error;
        }
        if (!tenantTokenErr && tenantRows) {
          (tenantRows as any[]).forEach((tr) => {
            if (tr?.tenant_slug) {
              const slug = String(tr.tenant_slug);
              if (tr?.access_token) {
                tenantTokenMap.set(slug, String(tr.access_token));
              }
              if (typeof tr?.is_active === "boolean") {
                tenantActiveMap.set(slug, tr.is_active);
              }
            }
          });
        }
      } catch {
        // ignore if access_token or is_active column is not migrated yet
      }

      try {
        const { data: stateRows } = await supabase
          .from("tenant_states")
          .select("tenant_slug, state_data");
        if (Array.isArray(stateRows)) {
          stateRows.forEach((sr: any) => {
            const slugKey = sr?.tenant_slug ? String(sr.tenant_slug) : "";
            const stateToken = sr?.state_data?.systemSettings?.access_token;
            if (slugKey && stateToken && !tenantTokenMap.has(slugKey)) {
              tenantTokenMap.set(slugKey, String(stateToken));
            }
          });
        }
      } catch {
        // ignore
      }

      if (subsError) {
        if (subsError.code === "42P01") {
          console.warn("subscriptions table not found (42P01), graceful fallback.");
        } else {
          showToast("error", `فشل قراءة الاشتراكات: ${subsError.message}`);
        }
        setSubscriptions([]);
      } else {
        setSubscriptions(
          (subsData || []).map((row) => ({
            ...row,
            plan_type: row.plan_type || "TRIAL",
            status: row.status || "TRIAL",
            trial_ends_at: row.trial_ends_at || row.expires_at || new Date().toISOString(),
            max_points: row.max_points || 5,
            access_token: row.access_token || tenantTokenMap.get(row.tenant_slug) || null,
            is_active: tenantActiveMap.has(row.tenant_slug)
              ? tenantActiveMap.get(row.tenant_slug)!
              : row.status !== "CANCELLED",
          }))
        );
      }

      // الفواتير
      const { data: paysData, error: paysError } = await supabase
        .from("payments")
        .select("*")
        .order("created_at", { ascending: false });

      if (paysError) {
        if (paysError.code === "42P01") {
          console.warn("payments table not found (42P01), graceful fallback.");
        } else {
          showToast("error", `فشل قراءة الفواتير: ${paysError.message}`);
        }
        setPayments([]);
      } else {
        setPayments(paysData || []);
      }
    } catch (err: any) {
      console.warn("استثناء أثناء تحميل البيانات:", err);
    } finally {
      inFlightRef.current.fetchData = false;
      setLoading(false);
      unlockPageScroll();
    }
  }, [showToast, unlockPageScroll]);

  // الخطوة 1: جلب المنشآت المسجلة من pharmacy_settings وربط باقتها الحالية
  const fetchPrivatePharmacies = useCallback(async () => {
    if (inFlightRef.current.fetchPrivatePharmacies) return;
    inFlightRef.current.fetchPrivatePharmacies = true;
    setLoadingPrivatePharmacies(true);
    try {
      let { data: settingsRows, error: settingsErr } = await supabase
        .from("pharmacy_settings")
        .select("*")
        .order("updated_at", { ascending: false });

      if (settingsErr && settingsErr.code === "42703") {
        const retry = await supabase.from("pharmacy_settings").select("*");
        settingsRows = retry.data;
        settingsErr = retry.error;
      }

      const { data: subRows } = await supabase
        .from("subscriptions")
        .select("tenant_slug, plan_type, status");

      if (settingsErr) {
        if (settingsErr.code !== "42P01") {
          showToast("error", `فشل جلب المنشآت المسجلة: ${settingsErr.message}`);
        }
        setPrivatePharmacies([]);
        return;
      }

      const subMap = new Map<string, { plan_type: PlanType; status: SubscriptionStatus }>();
      (subRows || []).forEach((s: any) => {
        if (s?.tenant_slug) {
          subMap.set(s.tenant_slug, {
            plan_type: (s.plan_type || "TRIAL") as PlanType,
            status: (s.status || "TRIAL") as SubscriptionStatus,
          });
        }
      });

      const mapped: PrivatePharmacyTenant[] = (settingsRows || []).map((row: any) => {
        const matchedSub = subMap.get(row.tenant_slug);
        return {
          tenant_slug: row.tenant_slug,
          pharmacy_name: row.pharmacy_name || row.tenant_slug,
          phone: row.phone || null,
          address: row.address || null,
          tax_number: row.tax_number || null,
          created_at: row.created_at || row.updated_at || new Date().toISOString(),
          is_active: row.is_active !== false,
          plan_type: matchedSub?.plan_type || "TRIAL",
          subscription_status: matchedSub?.status || "TRIAL",
        };
      });

      setPrivatePharmacies(mapped);
    } catch (err: any) {
      console.warn("Exception fetching private pharmacies:", err);
    } finally {
      inFlightRef.current.fetchPrivatePharmacies = false;
      setLoadingPrivatePharmacies(false);
      unlockPageScroll();
    }
  }, [showToast, unlockPageScroll]);

  // الخطوة 3: إيقاف / تفعيل المنشأة في جدول pharmacy_settings دون المساس بهيكل subscriptions أو tenant_states
  const handleTogglePharmacyStatus = async (pharmacy: PrivatePharmacyTenant) => {
    const nextActive = !pharmacy.is_active;
    const actionLabel = nextActive ? "تفعيل" : "إيقاف";
    if (!window.confirm(`هل أنت متأكد من ${actionLabel} المنشأة "${pharmacy.pharmacy_name}" (${pharmacy.tenant_slug})؟`)) {
      return;
    }

    setTogglingPharmacySlug(pharmacy.tenant_slug);
    try {
      const { error } = await supabase
        .from("pharmacy_settings")
        .update({
          is_active: nextActive,
          updated_at: new Date().toISOString(),
        })
        .eq("tenant_slug", pharmacy.tenant_slug);

      if (error) {
        if (error.code === "42703") {
          showToast(
            "error",
            "عمود is_active غير موجود في جدول pharmacy_settings بعد. نفّذ كود SQL المرفق في Supabase."
          );
        } else {
          showToast("error", `تعذر تحديث حالة المنشأة: ${error.message}`);
        }
        return;
      }

      // مزامنة المرجع الأساسي في جدول tenants بشكل غير معطّل
      try {
        await supabase
          .from("tenants")
          .update({ is_active: nextActive })
          .eq("tenant_slug", pharmacy.tenant_slug);
      } catch {
        // non-blocking
      }

      setPrivatePharmacies((prev) =>
        prev.map((item) =>
          item.tenant_slug === pharmacy.tenant_slug
            ? { ...item, is_active: nextActive }
            : item
        )
      );
      setSubscriptions((prev) =>
        prev.map((t) =>
          t.tenant_slug === pharmacy.tenant_slug ? { ...t, is_active: nextActive } : t
        )
      );

      await Promise.all([fetchData(), fetchPrivatePharmacies()]);

      await logAudit(
        nextActive ? "activate_pharmacy" : "suspend_pharmacy",
        `${actionLabel} المنشأة (${pharmacy.pharmacy_name}) - المعرّف (${pharmacy.tenant_slug})`
      );
      showToast("success", `تم ${actionLabel} المنشأة "${pharmacy.pharmacy_name}" بنجاح`);
    } catch (err: any) {
      showToast("error", `خطأ غير متوقع: ${err.message}`);
    } finally {
      setTogglingPharmacySlug(null);
    }
  };

  // إيقاف / تفعيل المنشأة في تبويب إدارة المنشآت العام (جدول tenants مع upsert fallback)
  const handleToggleTenantStatus = async (tenantSlug: string, currentStatus: boolean) => {
    const actionLabel = currentStatus ? "إيقاف" : "تفعيل";
    if (!window.confirm(`هل أنت متأكد من ${actionLabel} هذه المنشأة (${tenantSlug})؟`)) return;
    setTogglingTenantSlug(tenantSlug);
    const nextStatus = !currentStatus;
    try {
      const { data: updatedRows, error } = await supabase
        .from("tenants")
        .update({ is_active: nextStatus })
        .eq("tenant_slug", tenantSlug)
        .select("tenant_slug");

      if (error) {
        if (error.code === "42703") {
          showToast("error", "عمود is_active غير موجود في جدول tenants بعد. يرجى إضافته في Supabase.");
        } else {
          showToast("error", `تعذر تحديث حالة المنشأة: ${error.message}`);
        }
        return;
      }

      if (!updatedRows || updatedRows.length === 0) {
        const matchedSub = subscriptions.find((t) => t.tenant_slug === tenantSlug);
        const { error: upsertError } = await supabase
          .from("tenants")
          .upsert(
            {
              tenant_slug: tenantSlug,
              name_ar: (matchedSub as any)?.name_ar || tenantSlug,
              is_active: nextStatus,
            },
            { onConflict: "tenant_slug" }
          );

        if (upsertError) {
          showToast("error", `تعذر حفظ حالة المنشأة: ${upsertError.message}`);
          return;
        }
      }

      // مزامنة احتياطية مع جدول pharmacy_settings إن وُجد سجل للمنشأة
      try {
        await supabase
          .from("pharmacy_settings")
          .update({
            is_active: nextStatus,
            updated_at: new Date().toISOString(),
          })
          .eq("tenant_slug", tenantSlug);
      } catch {
        // non-blocking
      }

      setSubscriptions((prev) =>
        prev.map((t) => (t.tenant_slug === tenantSlug ? { ...t, is_active: nextStatus } : t))
      );
      setPrivatePharmacies((prev) =>
        prev.map((item) =>
          item.tenant_slug === tenantSlug ? { ...item, is_active: nextStatus } : item
        )
      );

      await Promise.all([fetchData(), fetchPrivatePharmacies()]);

      await logAudit(
        nextStatus ? "activate_tenant" : "suspend_tenant",
        `${actionLabel} المنشأة (${tenantSlug})`
      );
      showToast("success", `تم ${actionLabel} المنشأة "${tenantSlug}" بنجاح`);
    } catch (err: any) {
      showToast("error", `خطأ غير متوقع: ${err?.message || "تعذر تحديث الحالة"}`);
    } finally {
      setTogglingTenantSlug(null);
    }
  };

  // تحديث باقة المنشأة (تحديث صفوف بدون أي تعديل على هيكل الجداول)
  const handleUpdatePharmacyPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pharmacyPlanModal) return;

    setSavingPharmacyPlan(true);
    const slug = pharmacyPlanModal.tenant_slug;
    const maxPoints = PLAN_CONFIG_MAP[selectedPharmacyPlan]?.maxPoints || 5;
    const nextStatus: SubscriptionStatus = selectedPharmacyPlan === "TRIAL" ? "TRIAL" : "ACTIVE";

    try {
      const { data: existingSub } = await supabase
        .from("subscriptions")
        .select("id")
        .eq("tenant_slug", slug)
        .maybeSingle();

      if (existingSub) {
        const { error } = await supabase
          .from("subscriptions")
          .update({
            plan_type: selectedPharmacyPlan,
            max_points: maxPoints,
            status: nextStatus,
          })
          .eq("tenant_slug", slug);

        if (error) {
          showToast("error", `تعذر تحديث الباقة: ${error.message}`);
          return;
        }
      } else {
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() + (selectedPharmacyPlan === "TRIAL" ? 14 : 365));
        const { error } = await supabase.from("subscriptions").insert([
          {
            tenant_slug: slug,
            plan_type: selectedPharmacyPlan,
            status: nextStatus,
            trial_ends_at: targetDate.toISOString(),
            max_points: maxPoints,
          },
        ]);

        if (error) {
          showToast("error", `تعذر إنشاء سجل الباقة: ${error.message}`);
          return;
        }
      }

      await logAudit(
        "update_pharmacy_plan",
        `تحديث باقة المنشأة (${pharmacyPlanModal.pharmacy_name} - ${slug}) إلى (${selectedPharmacyPlan})`
      );
      showToast("success", `تم تحديث باقة "${pharmacyPlanModal.pharmacy_name}" بنجاح`);
      setPharmacyPlanModal(null);
      await Promise.all([fetchData(), fetchPrivatePharmacies()]);
    } catch (err: any) {
      showToast("error", `خطأ أثناء تحديث الباقة: ${err.message}`);
    } finally {
      setSavingPharmacyPlan(false);
    }
  };

  // تغيير باقة المنشأة مباشرة من القائمة المنسدلة داخل الجدول (بدون تعديل هيكل الجداول)
  const handleQuickChangePharmacyPlan = async (pharmacy: PrivatePharmacyTenant, nextPlan: PlanType) => {
    if (nextPlan === pharmacy.plan_type) return;
    const slug = pharmacy.tenant_slug;
    const maxPoints = PLAN_CONFIG_MAP[nextPlan]?.maxPoints || 5;
    const nextStatus: SubscriptionStatus = nextPlan === "TRIAL" ? "TRIAL" : "ACTIVE";

    setUpdatingPharmacyPlanSlug(slug);
    try {
      const { data: existingSub } = await supabase
        .from("subscriptions")
        .select("id")
        .eq("tenant_slug", slug)
        .maybeSingle();

      if (existingSub) {
        const { error } = await supabase
          .from("subscriptions")
          .update({
            plan_type: nextPlan,
            max_points: maxPoints,
            status: nextStatus,
          })
          .eq("tenant_slug", slug);

        if (error) {
          showToast("error", `تعذر تغيير الباقة: ${error.message}`);
          return;
        }
      } else {
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() + (nextPlan === "TRIAL" ? 14 : 365));
        const { error } = await supabase.from("subscriptions").insert([
          {
            tenant_slug: slug,
            plan_type: nextPlan,
            status: nextStatus,
            trial_ends_at: targetDate.toISOString(),
            max_points: maxPoints,
          },
        ]);

        if (error) {
          showToast("error", `تعذر حفظ الباقة الجديدة: ${error.message}`);
          return;
        }
      }

      setPrivatePharmacies((prev) =>
        prev.map((item) =>
          item.tenant_slug === slug
            ? { ...item, plan_type: nextPlan, subscription_status: nextStatus }
            : item
        )
      );
      await logAudit(
        "quick_change_pharmacy_plan",
        `تغيير سريع لباقة المنشأة (${pharmacy.pharmacy_name} - ${slug}) إلى (${nextPlan})`
      );
      showToast("success", `تم تغيير باقة "${pharmacy.pharmacy_name}" إلى ${PLAN_CONFIG_MAP[nextPlan]?.nameAr || nextPlan}`);
      await fetchData();
    } catch (err: any) {
      showToast("error", `خطأ أثناء تغيير الباقة: ${err.message}`);
    } finally {
      setUpdatingPharmacyPlanSlug(null);
    }
  };

  // عرض إحصائيات المنشأة المعزولة عبر tenant_slug
  const handleViewPharmacyStats = async (pharmacy: PrivatePharmacyTenant) => {
    setLoadingPharmacyStats(true);
    setPharmacyStatsModal({
      tenant_slug: pharmacy.tenant_slug,
      pharmacy_name: pharmacy.pharmacy_name,
      sales_count: 0,
      medicines_count: 0,
      customers_count: 0,
      staff_count: 0,
      total_sales_amount: 0,
    });

    try {
      const slug = pharmacy.tenant_slug;
      const [salesRes, medsRes, custRes, staffRes] = await Promise.all([
        supabase
          .from("pharmacy_sales")
          .select("id, net_total, total_amount", { count: "exact" })
          .eq("tenant_slug", slug),
        supabase
          .from("pharmacy_medicines")
          .select("id", { count: "exact", head: true })
          .eq("tenant_slug", slug),
        supabase
          .from("pharmacy_customers")
          .select("id", { count: "exact", head: true })
          .eq("tenant_slug", slug),
        supabase
          .from("tenant_users")
          .select("id", { count: "exact", head: true })
          .eq("tenant_slug", slug),
      ]);

      const totalAmount = (salesRes.data || []).reduce(
        (sum: number, row: any) => sum + Number(row.net_total ?? row.total_amount ?? 0),
        0
      );

      setPharmacyStatsModal({
        tenant_slug: slug,
        pharmacy_name: pharmacy.pharmacy_name,
        sales_count: salesRes.count ?? (salesRes.data?.length || 0),
        medicines_count: medsRes.count ?? 0,
        customers_count: custRes.count ?? 0,
        staff_count: staffRes.count ?? 0,
        total_sales_amount: totalAmount,
      });
    } catch (err: any) {
      showToast("error", `تعذر تحميل إحصائيات المنشأة: ${err.message}`);
    } finally {
      setLoadingPharmacyStats(false);
    }
  };

  // فتح مودال تسجيل دفعة لمنشأة محددة (معزولة عبر tenant_slug)
  const handleOpenPharmacyPaymentModal = (pharmacy: PrivatePharmacyTenant) => {
    const initialPlan: PlanType = pharmacy.plan_type === "TRIAL" ? "SHOP" : pharmacy.plan_type || "SHOP";
    const defaultPrice = PLAN_CONFIG_MAP[initialPlan]?.monthly ?? 5;
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 30);

    setPayTenant(pharmacy.tenant_slug);
    setPayPlan(initialPlan);
    setPayCycle("MONTHLY");
    setPayAmount(defaultPrice);
    setPayValidUntil(nextDate.toISOString().split("T")[0]);
    setPayTransferNumber("");
    setPayReceiptUrl("");
    setPayStatus("PAID");
    setIsPaymentModalOpen(true);
  };

  // جلب وعرض وثائق وسندات الدفع الخاصة بالمنشأة عبر tenant_slug
  const handleOpenPharmacyDocuments = async (pharmacy: PrivatePharmacyTenant) => {
    setPharmacyDocsModal(pharmacy);
    setLoadingPharmacyDocs(true);
    setRejectingPaymentId(null);
    setRejectReasonText("");

    try {
      const { data, error } = await supabase
        .from("payments")
        .select("*")
        .eq("tenant_slug", pharmacy.tenant_slug)
        .order("created_at", { ascending: false });

      if (error) {
        showToast("error", `تعذر جلب وثائق الدفع للمنشأة: ${error.message}`);
        setPharmacyDocsList(payments.filter((p) => p.tenant_slug === pharmacy.tenant_slug));
      } else {
        setPharmacyDocsList((data || []) as PaymentRecord[]);
      }
    } catch (err: any) {
      showToast("error", `خطأ أثناء تحميل الوثائق: ${err.message}`);
    } finally {
      setLoadingPharmacyDocs(false);
    }
  };

  // اعتماد دفعة المنشأة وتفعيل اشتراكها (بدون أي window.location.reload)
  const handleApprovePharmacyPayment = async (
    payment: PaymentRecord,
    pharmacy?: PrivatePharmacyTenant | null
  ) => {
    const slug = payment.tenant_slug;
    const planType = (payment.plan_type || pharmacy?.plan_type || "SHOP") as PlanType;
    const billingCycle = payment.billing_cycle || "MONTHLY";

    if (
      !window.confirm(
        `هل أنت متأكد من اعتماد الدفعة رقم (${payment.invoice_number}) وتفعيل اشتراك "${pharmacy?.pharmacy_name || slug}"؟`
      )
    ) {
      return;
    }

    setApprovingPaymentId(payment.id);
    try {
      const daysToAdd = billingCycle === "YEARLY" ? 365 : 30;
      const newExpiryDate = new Date(Date.now() + daysToAdd * 24 * 60 * 60 * 1000).toISOString();
      const maxPoints = PLAN_CONFIG_MAP[planType]?.maxPoints || 1000;

      // 1. تحديث حالة الدفعة في payments (معزول بـ id و tenant_slug)
      const { error: payError } = await supabase
        .from("payments")
        .update({
          status: "PAID",
          valid_until: newExpiryDate,
        })
        .eq("id", payment.id)
        .eq("tenant_slug", slug);

      if (payError) throw new Error(`فشل تحديث حالة الدفعة: ${payError.message}`);

      // 2. إنشاء أو تحديث صف الاشتراك في subscriptions لنفس tenant_slug
      const { data: existingSub, error: checkSubErr } = await supabase
        .from("subscriptions")
        .select("id")
        .eq("tenant_slug", slug)
        .maybeSingle();

      if (checkSubErr && checkSubErr.code !== "PGRST116") {
        throw new Error(`فشل التحقق من سجل الاشتراك: ${checkSubErr.message}`);
      }

      if (existingSub) {
        const { error: subUpdateErr } = await supabase
          .from("subscriptions")
          .update({
            plan_type: planType,
            status: "ACTIVE",
            trial_ends_at: newExpiryDate,
            max_points: maxPoints,
          })
          .eq("tenant_slug", slug);

        if (subUpdateErr) throw new Error(`فشل تحديث الاشتراك: ${subUpdateErr.message}`);
      } else {
        const { error: subInsertErr } = await supabase.from("subscriptions").insert([
          {
            tenant_slug: slug,
            plan_type: planType,
            status: "ACTIVE",
            trial_ends_at: newExpiryDate,
            max_points: maxPoints,
          },
        ]);

        if (subInsertErr) throw new Error(`فشل إنشاء سجل الاشتراك: ${subInsertErr.message}`);
      }

      // 3. تفعيل المنشأة في pharmacy_settings (مع تجاهل آمن إن لم يكن عمود is_active مضافاً بعد)
      const { error: settingsErr } = await supabase
        .from("pharmacy_settings")
        .update({
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq("tenant_slug", slug);

      if (settingsErr && settingsErr.code !== "42703") {
        console.warn("Could not update pharmacy_settings.is_active:", settingsErr.message);
      }

      await logAudit(
        "approve_pharmacy_payment",
        `اعتماد دفعة المنشأة (${pharmacy?.pharmacy_name || slug}) - فاتورة (${payment.invoice_number}) وتفعيل باقة (${planType})`
      );

      showToast("success", `تم اعتماد الدفع وتفعيل اشتراك "${pharmacy?.pharmacy_name || slug}" بنجاح`);

      setPharmacyDocsList((prev) =>
        prev.map((item) =>
          item.id === payment.id ? { ...item, status: "PAID", valid_until: newExpiryDate } : item
        )
      );

      await Promise.all([fetchData(), fetchPrivatePharmacies()]);
    } catch (err: any) {
      showToast("error", err.message || "حدث خطأ أثناء اعتماد الدفعة");
    } finally {
      setApprovingPaymentId(null);
    }
  };

  // رفض طلب دفع للمنشأة بسبب محدد (بدون window.alert / window.prompt)
  const handleRejectPharmacyPayment = async (payment: PaymentRecord) => {
    const reason = rejectReasonText.trim();
    if (!reason) {
      showToast("error", "يرجى كتابة سبب رفض الدفع أولاً.");
      return;
    }

    setApprovingPaymentId(payment.id);
    try {
      const { error } = await supabase
        .from("payments")
        .update({
          status: "REJECTED",
          rejection_reason: reason,
        })
        .eq("id", payment.id)
        .eq("tenant_slug", payment.tenant_slug);

      if (error) {
        if (error.code === "42703") {
          const fallback = await supabase
            .from("payments")
            .update({ status: "REJECTED" })
            .eq("id", payment.id)
            .eq("tenant_slug", payment.tenant_slug);
          if (fallback.error) throw fallback.error;
        } else {
          throw error;
        }
      }

      await logAudit(
        "reject_pharmacy_payment",
        `رفض طلب دفع المنشأة (${payment.tenant_slug}) - فاتورة (${payment.invoice_number}) السبب: ${reason}`
      );
      showToast("success", "تم رفض طلب الدفع وتحديث السجل.");
      setRejectingPaymentId(null);
      setRejectReasonText("");
      setPharmacyDocsList((prev) =>
        prev.map((item) =>
          item.id === payment.id ? { ...item, status: "REJECTED", rejection_reason: reason } : item
        )
      );
      await fetchData();
    } catch (err: any) {
      showToast("error", `تعذر رفض الطلب: ${err.message}`);
    } finally {
      setApprovingPaymentId(null);
    }
  };

  const fetchStoreSignupRequests = useCallback(async () => {
    if (inFlightRef.current.fetchStoreSignupRequests) return;
    inFlightRef.current.fetchStoreSignupRequests = true;
    setLoadingStoreSignups(true);
    try {
      const [reqRes, tenantsRes, subsRes, plansRes] = await Promise.all([
        supabase
          .from("store_publish_requests")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("tenants")
          .select("tenant_slug, name_ar, name_en, email, phone, address, is_active"),
        supabase
          .from("subscriptions")
          .select("tenant_slug, plan_type, status")
          .order("start_date", { ascending: false }),
        supabase
          .from("plan_configurations")
          .select("plan_type, name_ar, price_usd, price"),
      ]);

      if (reqRes.error) {
        if (reqRes.error.code !== "42P01") {
          showToast("error", `تعذر جلب طلبات التسجيل الجديدة (store_publish_requests): ${reqRes.error.message}`);
        }
        setStoreSignupRequests([]);
        return;
      }

      const tenantMap = new Map<string, any>();
      (tenantsRes.data || []).forEach((t: any) => {
        const key = String(t?.tenant_slug || "").trim().toLowerCase();
        if (key) tenantMap.set(key, t);
      });

      const subMap = new Map<string, any>();
      (subsRes.data || []).forEach((s: any) => {
        const key = String(s?.tenant_slug || "").trim().toLowerCase();
        if (key && !subMap.has(key)) subMap.set(key, s);
      });

      const planMap = new Map<string, any>();
      (plansRes.data || []).forEach((p: any) => {
        const key = String(p?.plan_type || "").trim().toLowerCase();
        if (key) planMap.set(key, p);
      });

      const enriched: StoreSignupRequestEnriched[] = (reqRes.data || []).map((row: any) => {
        const slugKey = String(row?.tenant_slug || "").trim().toLowerCase();
        const t = tenantMap.get(slugKey);
        const s = subMap.get(slugKey);
        const resolvedPlan = String(row?.plan_type || s?.plan_type || "").trim();
        const p = resolvedPlan ? planMap.get(resolvedPlan.toLowerCase()) : undefined;
        const planPrice =
          p && (p.price_usd != null || p.price != null) ? Number(p.price_usd ?? p.price) : null;
        return {
          id: row.id,
          tenant_slug: String(row.tenant_slug || ""),
          tenant_name: row.tenant_name || t?.name_ar || t?.name_en || row.tenant_slug || null,
          entity_type: row.entity_type || null,
          plan_type: resolvedPlan || null,
          amount_usd: row.amount_usd != null ? Number(row.amount_usd) : planPrice,
          status: String(row.status || "pending"),
          request_date: row.request_date || null,
          created_at: row.created_at || null,
          reviewed_date: row.reviewed_date || null,
          rejection_reason: row.rejection_reason || null,
          email: t?.email || null,
          phone: t?.phone || null,
          address: t?.address || null,
          tenant_is_active: typeof t?.is_active === "boolean" ? t.is_active : null,
          subscription_status: s?.status || null,
          plan_name_ar: p?.name_ar || null,
          plan_price_usd: planPrice,
        };
      });

      enriched.sort((a, b) => {
        const ta = new Date(a.request_date || a.created_at || 0).getTime();
        const tb = new Date(b.request_date || b.created_at || 0).getTime();
        return tb - ta;
      });

      setStoreSignupRequests(enriched);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تحميل طلبات التسجيل الجديدة");
    } finally {
      inFlightRef.current.fetchStoreSignupRequests = false;
      setLoadingStoreSignups(false);
      unlockPageScroll();
    }
  }, [showToast, unlockPageScroll]);

  const handleApproveStoreSignupRequest = async (req: StoreSignupRequestEnriched) => {
    if (storeSignupBusyId !== null) return;
    setStoreSignupBusyId(req.id);
    try {
      const nowIso = new Date().toISOString();
      const expiresIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const createUuid = (): string =>
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : generateSecureToken(32);

      // 1) تحديث حالة الطلب في store_publish_requests
      const { error: reqErr } = await supabase
        .from("store_publish_requests")
        .update({
          status: "approved",
          reviewed_date: nowIso,
        })
        .eq("id", req.id);

      if (reqErr) {
        throw new Error(`تعذر تحديث حالة الطلب: ${reqErr.message}`);
      }

      // 2) تفعيل الاشتراك لمدة 30 يوماً (أو إدراجه إذا لم يوجد)
      const { data: updatedSubs, error: subErr } = await supabase
        .from("subscriptions")
        .update({
          status: "active",
          expires_at: expiresIso,
        })
        .eq("tenant_slug", req.tenant_slug)
        .in("status", ["trial", "pending", "TRIAL", "PENDING"])
        .select("id, plan_type, status");

      if (subErr) {
        throw new Error(`تم اعتماد الطلب لكن تعذر تحديث الاشتراك: ${subErr.message}`);
      }

      const defaultPlanByEntity: Record<string, string> = {
        pharmacy: "pharmacy_SHOP",
        pro_trader: "pro_trader_suite",
        qat_farmer: "qat_farming_suite",
        civil_defense: "civil_defense_suite",
        tenant: "SHOP",
      };
      const resolvedPlanType =
        updatedSubs?.[0]?.plan_type ||
        req.plan_type ||
        defaultPlanByEntity[(req.entity_type || "tenant").toLowerCase()] ||
        "SHOP";

      if (!updatedSubs || updatedSubs.length === 0) {
        const { data: existingSub, error: existingSubErr } = await supabase
          .from("subscriptions")
          .select("id")
          .eq("tenant_slug", req.tenant_slug)
          .limit(1)
          .maybeSingle();

        if (existingSubErr) {
          throw new Error(`تعذر التحقق من سجل الاشتراك: ${existingSubErr.message}`);
        }

        if (existingSub?.id) {
          const { error: actErr } = await supabase
            .from("subscriptions")
            .update({
              plan_type: resolvedPlanType,
              status: "active",
              expires_at: expiresIso,
            })
            .eq("id", existingSub.id);
          if (actErr) throw new Error(`تعذر تفعيل الاشتراك: ${actErr.message}`);
        } else {
          const { error: insSubErr } = await supabase
            .from("subscriptions")
            .insert({
              tenant_slug: req.tenant_slug,
              plan_type: resolvedPlanType,
              plan_id: resolvedPlanType,
              status: "active",
              start_date: nowIso,
              expires_at: expiresIso,
              billing_cycle: "monthly",
            });
          if (insSubErr) throw new Error(`تعذر إنشاء الاشتراك النشط: ${insSubErr.message}`);
        }
      }

      // 3) تفعيل المنشأة في جدول tenants وضمان وجود access_token
      const { data: tenantRow, error: tenantReadErr } = await supabase
        .from("tenants")
        .select("access_token")
        .eq("tenant_slug", req.tenant_slug)
        .maybeSingle();

      if (tenantReadErr) {
        throw new Error(`تعذر قراءة بيانات المنشأة: ${tenantReadErr.message}`);
      }

      const resolvedToken =
        String((tenantRow as any)?.access_token || "").trim() || createUuid();

      const { error: tenantUpdateErr } = await supabase
        .from("tenants")
        .update({
          is_active: true,
          access_token: resolvedToken,
          updated_at: nowIso,
        })
        .eq("tenant_slug", req.tenant_slug);

      if (tenantUpdateErr) {
        throw new Error(`تعذر تفعيل المنشأة في tenants: ${tenantUpdateErr.message}`);
      }

      // 4) إدراج وحدات الباقة الناقصة في tenant_modules بشكل Idempotent
      const { data: existingMods, error: modsReadErr } = await supabase
        .from("tenant_modules")
        .select("module_key")
        .eq("tenant_slug", req.tenant_slug);

      if (modsReadErr) {
        throw new Error(`تعذر التحقق من وحدات المنشأة: ${modsReadErr.message}`);
      }

      const existingKeys = new Set(
        (existingMods || []).map((m: any) => String(m?.module_key || "").trim()).filter(Boolean)
      );

      const { data: planCfgRow, error: planCfgErr } = await supabase
        .from("plan_configurations")
        .select("allowed_modules")
        .eq("plan_type", resolvedPlanType)
        .maybeSingle();

      if (planCfgErr) {
        throw new Error(`تعذر قراءة وحدات الباقة: ${planCfgErr.message}`);
      }

      let modulesList: string[] = [];
      const rawAllowed = (planCfgRow as any)?.allowed_modules;
      if (Array.isArray(rawAllowed)) {
        modulesList = rawAllowed.map((m) => String(m || "").trim()).filter(Boolean);
      } else if (typeof rawAllowed === "string" && rawAllowed.trim()) {
        try {
          const parsed = JSON.parse(rawAllowed);
          if (Array.isArray(parsed)) {
            modulesList = parsed.map((m) => String(m || "").trim()).filter(Boolean);
          }
        } catch {
          modulesList = rawAllowed.split(",").map((m) => m.trim()).filter(Boolean);
        }
      }

      const missingModules = Array.from(new Set(modulesList)).filter(
        (k) => !existingKeys.has(k)
      );

      if (missingModules.length > 0) {
        const rowsToInsert = missingModules.map((module_key) => ({
          id: createUuid(),
          tenant_slug: req.tenant_slug,
          module_key,
          is_enabled: true,
        }));
        const { error: modInsertErr } = await supabase
          .from("tenant_modules")
          .insert(rowsToInsert);
        if (modInsertErr) {
          throw new Error(`تعذر إدراج وحدات المنشأة: ${modInsertErr.message}`);
        }
      }

      await logAudit(
        "approve_store_signup",
        `اعتماد وتفعيل طلب التسجيل (${req.tenant_name || req.tenant_slug} / ${req.tenant_slug}) بالباقة (${resolvedPlanType})`
      );

      showToast(
        "success",
        `✅ تم اعتماد وتفعيل "${req.tenant_name || req.tenant_slug}" لمدة 30 يوماً بنجاح`
      );
      await Promise.all([fetchStoreSignupRequests(), fetchData(), fetchPublishRequests()]);
    } catch (err: any) {
      showToast("error", err?.message || "فشل اعتماد طلب التسجيل");
    } finally {
      setStoreSignupBusyId(null);
    }
  };

  const handleConfirmRejectStoreSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeRejectTarget || storeSignupBusyId !== null) return;
    if (!storeRejectReason.trim()) {
      showToast("error", "يرجى إدخال سبب الرفض");
      return;
    }

    setStoreSignupBusyId(storeRejectTarget.id);
    try {
      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from("store_publish_requests")
        .update({
          status: "rejected",
          rejection_reason: storeRejectReason.trim(),
          reviewed_date: nowIso,
        })
        .eq("id", storeRejectTarget.id);

      if (error) {
        throw new Error(`تعذر رفض الطلب: ${error.message}`);
      }

      await logAudit(
        "reject_store_signup",
        `رفض طلب التسجيل (${storeRejectTarget.tenant_name || storeRejectTarget.tenant_slug}) - السبب: ${storeRejectReason.trim()}`
      );

      showToast("success", `تم رفض طلب "${storeRejectTarget.tenant_name || storeRejectTarget.tenant_slug}"`);
      setStoreRejectTarget(null);
      setStoreRejectReason("");
      await Promise.all([fetchStoreSignupRequests(), fetchPublishRequests()]);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر رفض الطلب");
    } finally {
      setStoreSignupBusyId(null);
    }
  };

  const fetchRegistrationRequests = useCallback(async () => {
    if (inFlightRef.current.fetchRegistrationRequests) return;
    inFlightRef.current.fetchRegistrationRequests = true;
    setLoadingRegistrations(true);
    try {
      const { requests, tableMissing } = await fetchRegistrationRequestsFromCloud();
      setRegistrationRequests(requests);
      setRegTableMissing(tableMissing);
    } catch (err: any) {
      console.warn("fetchRegistrationRequests error:", err);
    } finally {
      inFlightRef.current.fetchRegistrationRequests = false;
      setLoadingRegistrations(false);
      unlockPageScroll();
    }
  }, [unlockPageScroll]);

  const openApproveRegistrationModal = (req: RegistrationRequest) => {
    const planKey = normalizePlanKey(req.planType || "TRIAL");
    setApproveModalReq(req);
    setApproveSlugInput(req.suggestedSlug || buildSafeTenantSlug(req.companyNameAr));
    setApprovePlanInput(planKey);
    setApproveDaysInput(planKey === "TRIAL" ? 14 : 365);
    const existingReqPassword =
      req.password || getRegistrationPasswordCache(req.requestNumber, req.email) || "";
    setApprovePasswordInput(isHashedPassword(existingReqPassword) ? "" : existingReqPassword);
  };

  const handleConfirmApproveRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveModalReq) return;

    let cleanSlug = buildSafeTenantSlug(approveSlugInput || approveModalReq.companyNameAr);
    if (subscriptions.some((s) => s.tenant_slug === cleanSlug)) {
      cleanSlug = `${cleanSlug}-${Date.now().toString(36).slice(-3)}`;
    }

    const isProTrader = String(approvePlanInput).trim().toLowerCase() === "pro_trader_suite";
    const chosenPlan: PlanType = isProTrader ? "pro_trader_suite" : normalizePlanKey(approvePlanInput);
    const chosenDays = Math.max(1, Number(approveDaysInput) || (chosenPlan === "TRIAL" ? 14 : 30));
    const endsAtIso = new Date(Date.now() + chosenDays * 24 * 60 * 60 * 1000).toISOString();
    const nowIso = new Date().toISOString();
    const subStatus: SubscriptionStatus = chosenPlan === "TRIAL" ? "TRIAL" : "ACTIVE";
    const maxPoints =
      chosenPlan === "pro_trader_suite"
        ? PLAN_CONFIG_MAP.pro_trader_suite.maxPoints
        : PLANS_CONFIG[chosenPlan as CorePlanType]?.maxPoints || 10;
    const accessToken =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : generateSecureToken(32);
    const cleanEmail = (approveModalReq.email || "").trim().toLowerCase();
    const rawOrHashedPassword = (
      approvePasswordInput ||
      approveModalReq.password ||
      getRegistrationPasswordCache(approveModalReq.requestNumber, cleanEmail) ||
      ""
    ).trim();
    const finalPassword = rawOrHashedPassword ? ensureHashedPassword(rawOrHashedPassword) : "";

    setProcessingRegId(approveModalReq.id);
    try {
      // 1. إنشاء المنشأة في جدول tenants بالبيانات الموحدة + الرمز المشفر (UUID)
      let { error: tenantErr } = await supabase
        .from("tenants")
        .upsert(
          {
            tenant_slug: cleanSlug,
            name_ar: approveModalReq.companyNameAr,
            name_en: approveModalReq.companyNameEn || cleanSlug,
            phone: approveModalReq.phone,
            email: cleanEmail,
            address: approveModalReq.address || "اليمن",
            access_token: accessToken,
            updated_at: nowIso,
          },
          { onConflict: "tenant_slug" }
        )
        .select("tenant_slug");

      if (tenantErr?.code === "42703") {
        const retryTenant = await supabase
          .from("tenants")
          .upsert(
            {
              tenant_slug: cleanSlug,
              name_ar: approveModalReq.companyNameAr,
              name_en: approveModalReq.companyNameEn || cleanSlug,
              phone: approveModalReq.phone,
              email: cleanEmail,
              address: approveModalReq.address || "اليمن",
              updated_at: nowIso,
            },
            { onConflict: "tenant_slug" }
          )
          .select("tenant_slug");
        tenantErr = retryTenant.error;
      }

      if (tenantErr) {
        throw new Error(`تعذر تسجيل المنشأة في جدول tenants: ${tenantErr.message}`);
      }

      // 2. إنشاء الفرع الرئيسي الافتراضي للمنشأة في جدول branches
      let defaultBranchId = "branch-main";
      try {
        const { data: existingBranches } = await supabase
          .from("branches")
          .select("id")
          .eq("tenant_slug", cleanSlug)
          .limit(1);

        if (existingBranches && existingBranches.length > 0 && existingBranches[0]?.id) {
          defaultBranchId = String(existingBranches[0].id);
        } else {
          const generatedBranchUuid =
            typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
              ? crypto.randomUUID()
              : `br-${Date.now()}`;
          const { data: insertedBranch, error: branchErr } = await supabase
            .from("branches")
            .insert([
              {
                id: generatedBranchUuid,
                tenant_slug: cleanSlug,
                branch_name: "الفرع الرئيسي",
                branch_code: "BR-01",
                address: approveModalReq.address || "اليمن",
                phone: approveModalReq.phone || "",
                is_active: true,
              },
            ])
            .select("id")
            .maybeSingle();

          if (!branchErr && insertedBranch?.id) {
            defaultBranchId = String(insertedBranch.id);
          } else {
            defaultBranchId = generatedBranchUuid;
          }
        }
      } catch {
        // Non-blocking fallback
      }

      // 3. تهيئة إعدادات المنشأة في tenant_states مع نسخ access_token والفرع الافتراضي
      const initialSettings = {
        companyNameAr: approveModalReq.companyNameAr,
        companyNameEn: approveModalReq.companyNameEn || cleanSlug,
        phone: approveModalReq.phone,
        email: cleanEmail,
        address: approveModalReq.address || "اليمن",
        access_token: accessToken,
        defaultBranchId,
        updatedAt: nowIso,
      };
      await supabase
        .from("tenant_states")
        .upsert(
          {
            tenant_slug: cleanSlug,
            state_data: {
              systemSettings: initialSettings,
              activeBranchId: defaultBranchId,
            },
            updated_at: nowIso,
          },
          { onConflict: "tenant_slug" }
        )
        .select("tenant_slug");

      // 4. إنشاء الاشتراك في جدول subscriptions مع حفظ access_token
      let { error: subErr } = await supabase.from("subscriptions").insert([
        {
          tenant_slug: cleanSlug,
          plan_type: chosenPlan,
          status: subStatus,
          trial_ends_at: endsAtIso,
          max_points: maxPoints,
          access_token: accessToken,
        },
      ]);

      if (subErr?.code === "42703") {
        const retrySub = await supabase.from("subscriptions").insert([
          {
            tenant_slug: cleanSlug,
            plan_type: chosenPlan,
            status: subStatus,
            trial_ends_at: endsAtIso,
            max_points: maxPoints,
          },
        ]);
        subErr = retrySub.error;
      }

      if (subErr) {
        throw new Error(`تعذر إنشاء الاشتراك في جدول subscriptions: ${subErr.message}`);
      }

      // 5. إضافة مدير المنشأة في جدول tenant_users مع كلمة المرور والفرع الافتراضي
      const baseUserRow = {
        tenant_slug: cleanSlug,
        email: cleanEmail,
        name: approveModalReq.contactName || `مدير ${approveModalReq.companyNameAr}`,
        role: "TENANT_ADMIN",
        status: "ACTIVE",
        points: 1,
      };
      const fullUserPayload = {
        ...baseUserRow,
        ...(finalPassword ? { password: finalPassword } : {}),
        default_branch_id: defaultBranchId,
      };

      let { error: userInsertErr } = await supabase.from("tenant_users").insert([fullUserPayload]);
      if (userInsertErr?.code === "42703") {
        const retryWithPassword = await supabase
          .from("tenant_users")
          .insert([{ ...baseUserRow, ...(finalPassword ? { password: finalPassword } : {}) }]);
        userInsertErr = retryWithPassword.error;

        if (userInsertErr?.code === "42703") {
          const retryBase = await supabase.from("tenant_users").insert([baseUserRow]);
          userInsertErr = retryBase.error;
        }
      }

      if (userInsertErr) {
        console.warn("tenant_users insert warning:", userInsertErr.message);
      }

      try {
        localStorage.setItem(
          `medo_cached_tenant_users_${cleanSlug}`,
          JSON.stringify([
            {
              id: `usr-${Date.now()}`,
              ...baseUserRow,
              default_branch_id: defaultBranchId,
              created_at: nowIso,
            },
          ])
        );
      } catch {
        // ignore storage errors
      }

      // 6. تحديث حالة طلب التسجيل إلى APPROVED
      await updateRegistrationRequestStatusInCloud({
        request: approveModalReq,
        status: "APPROVED",
        approvedSlug: cleanSlug,
        assignedTier: chosenPlan,
        processedBy: "مالك المنصة",
      });

      await logAudit(
        "approve_registration",
        `اعتماد طلب تسجيل (${approveModalReq.requestNumber}) وإنشاء المنشأة (${approveModalReq.companyNameAr} / ${cleanSlug}) بالباقة (${chosenPlan})`
      );

      showToast(
        "success",
        `تم اعتماد "${approveModalReq.companyNameAr}" وإنشاء حساب المدير والرابط المشفر بالمعرّف: ${cleanSlug}`
      );
      setApproveModalReq(null);
      setApprovePasswordInput("");
      await Promise.all([fetchData(), fetchRegistrationRequests()]);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر اعتماد طلب التسجيل");
    } finally {
      setProcessingRegId(null);
    }
  };

  const handleConfirmRejectRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalReq) return;
    if (!rejectRegReason.trim()) {
      showToast("error", "يرجى إدخال سبب رفض الطلب");
      return;
    }

    setProcessingRegId(rejectModalReq.id);
    try {
      await updateRegistrationRequestStatusInCloud({
        request: rejectModalReq,
        status: "REJECTED",
        rejectionReason: rejectRegReason.trim(),
        processedBy: "مالك المنصة",
      });
      await logAudit(
        "reject_registration",
        `رفض طلب التسجيل (${rejectModalReq.requestNumber}) للمنشأة (${rejectModalReq.companyNameAr}) - السبب: ${rejectRegReason.trim()}`
      );
      showToast("success", `تم رفض طلب التسجيل (${rejectModalReq.requestNumber})`);
      setRejectModalReq(null);
      setRejectRegReason("");
      await fetchRegistrationRequests();
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تحديث حالة الطلب");
    } finally {
      setProcessingRegId(null);
    }
  };

  const fetchStores = useCallback(async () => {
    if (inFlightRef.current.fetchStores) return;
    inFlightRef.current.fetchStores = true;
    setLoadingStores(true);
    try {
      const { data, error } = await supabase
        .from("store_settings")
        .select("*")
        .order("company_name", { ascending: true });

      if (error) {
        throw new Error(error.message || "تعذر جلب قائمة المتاجر من قاعدة البيانات");
      }

      const mapped: AdminStoreItem[] = (Array.isArray(data) ? data : []).map((row: any) => ({
        tenant_slug: String(row.tenant_slug || ""),
        company_name: String(row.company_name || row.tenant_slug || "متجر بدون اسم"),
        activity_desc: String(row.activity_desc || ""),
        address: row.address ? String(row.address) : "",
        whatsapp_number: row.whatsapp_number ? String(row.whatsapp_number) : "",
        is_store_active: row.is_store_active !== false,
        updated_at: row.updated_at ? String(row.updated_at) : undefined,
      }));
      setStoresList(mapped);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تحميل بيانات المتاجر");
    } finally {
      inFlightRef.current.fetchStores = false;
      setLoadingStores(false);
      unlockPageScroll();
    }
  }, [showToast, unlockPageScroll]);

  const handleOpenEditStoreModal = (store: AdminStoreItem) => {
    setEditingStore(store);
    setStoreFormName(store.company_name);
    setStoreFormDesc(store.activity_desc);
    setStoreFormActive(store.is_store_active);
  };

  const handleUpdateStore = async (
    tenantSlug: string,
    updates: { company_name: string; activity_desc: string; is_store_active: boolean }
  ) => {
    const cleanName = updates.company_name.trim();
    if (!cleanName) {
      showToast("error", "يرجى إدخال اسم المنشأة / المتجر");
      return;
    }

    setSavingStore(true);
    try {
      const { data, error } = await supabase
        .from("store_settings")
        .update({
          company_name: cleanName,
          activity_desc: updates.activity_desc.trim(),
          is_store_active: Boolean(updates.is_store_active),
          updated_at: new Date().toISOString(),
        })
        .eq("tenant_slug", tenantSlug)
        .select()
        .single();

      if (error) {
        throw new Error(error.message || "تعذر تحديث بيانات المتجر");
      }

      setStoresList((prev) =>
        prev.map((item) =>
          item.tenant_slug === tenantSlug
            ? {
                ...item,
                company_name: String(data?.company_name ?? cleanName),
                activity_desc: String(data?.activity_desc ?? updates.activity_desc.trim()),
                is_store_active:
                  data?.is_store_active !== undefined
                    ? Boolean(data.is_store_active)
                    : Boolean(updates.is_store_active),
                updated_at: data?.updated_at || new Date().toISOString(),
              }
            : item
        )
      );
      setEditingStore(null);
      showToast("success", `تم تحديث إعدادات متجر "${cleanName}" بنجاح`);
    } catch (err: any) {
      showToast("error", err?.message || "فشل تحديث بيانات المتجر");
    } finally {
      setSavingStore(false);
    }
  };

  const fetchPublishRequests = useCallback(async () => {
    if (inFlightRef.current.fetchPublishRequests) return;
    inFlightRef.current.fetchPublishRequests = true;
    setLoadingPublishRequests(true);
    try {
      const pending = await fetchPendingStorePublishRequests();
      if (Array.isArray(pending) && pending.length > 0) {
        setPublishRequests(pending);
        return;
      }
      const { data, error } = await supabase
        .from("store_publish_requests")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (error) {
        setPublishRequests([]);
        showToast("error", `تعذر جلب طلبات نشر المتاجر: ${error.message}`);
      } else {
        setPublishRequests(Array.isArray(data) ? (data as StorePublishRequestRecord[]) : []);
      }
    } catch (err: any) {
      setPublishRequests([]);
      showToast("error", err?.message || "حدث خطأ أثناء جلب طلبات نشر المتاجر");
    } finally {
      inFlightRef.current.fetchPublishRequests = false;
      setLoadingPublishRequests(false);
      unlockPageScroll();
    }
  }, [showToast, unlockPageScroll]);

  const handleApprovePublishRequest = async (req: StorePublishRequestRecord) => {
    setProcessingPublishReqId(req.id);
    try {
      await approveStorePublishRequest(req.id, req.tenant_slug);
      setPublishRequests((prev) => prev.filter((item) => item.id !== req.id));
      await logAudit(
        "approve_store_publish",
        `اعتماد طلب نشر المتجر للمنشأة (${req.tenant_slug})`
      );
      showToast(
        "success",
        `تم اعتماد نشر متجر "${req.company_name || req.store_name || req.tenant_slug}" بنجاح!`
      );
      await fetchStores();
    } catch (err: any) {
      showToast("error", err?.message || "تعذر اعتماد طلب نشر المتجر");
    } finally {
      setProcessingPublishReqId(null);
    }
  };

  const handleConfirmRejectPublishRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectPublishModalReq) return;
    if (!rejectPublishReason.trim()) {
      showToast("error", "يرجى إدخال سبب رفض طلب النشر");
      return;
    }
    setProcessingPublishReqId(rejectPublishModalReq.id);
    try {
      await rejectStorePublishRequest(
        rejectPublishModalReq.id,
        rejectPublishModalReq.tenant_slug,
        rejectPublishReason
      );
      setPublishRequests((prev) =>
        prev.filter((item) => item.id !== rejectPublishModalReq.id)
      );
      await logAudit(
        "reject_store_publish",
        `رفض طلب نشر المتجر للمنشأة (${rejectPublishModalReq.tenant_slug}) - السبب: ${rejectPublishReason.trim()}`
      );
      showToast(
        "success",
        `تم رفض طلب نشر المتجر للمنشأة (${rejectPublishModalReq.tenant_slug}).`
      );
      setRejectPublishModalReq(null);
      setRejectPublishReason("");
    } catch (err: any) {
      showToast("error", err?.message || "تعذر رفض طلب النشر");
    } finally {
      setProcessingPublishReqId(null);
    }
  };

  useEffect(() => {
    fetchData();
    fetchRegistrationRequests();
    fetchStoreSignupRequests();
    fetchPublishRequests();
  }, [fetchData, fetchRegistrationRequests, fetchStoreSignupRequests, fetchPublishRequests]);

  useEffect(() => {
    if (activeMainTab === "private_tenants") {
      fetchPrivatePharmacies();
    } else if (activeMainTab === "registrations") {
      fetchRegistrationRequests();
      fetchStoreSignupRequests();
    } else if (activeMainTab === "stores") {
      fetchStores();
      fetchPublishRequests();
    } else if (activeMainTab === "store_publish_requests") {
      fetchPublishRequests();
    }
  }, [activeMainTab, fetchPrivatePharmacies, fetchRegistrationRequests, fetchStoreSignupRequests, fetchStores, fetchPublishRequests]);

  // قفل واستعادة تمرير الصفحة عند فتح أي نافذة منبثقة مخصصة في لوحة المالك
  const isAnyOwnerCustomModalOpen = Boolean(
    approveModalReq ||
      rejectModalReq ||
      storeRejectTarget ||
      isAddModalOpen ||
      manageModalOpen ||
      isPaymentModalOpen ||
      invoiceToPrint ||
      selectedPaymentDetails ||
      pharmacyPlanModal ||
      pharmacyStatsModal ||
      pharmacyDocsModal ||
      customizingTenant
  );

  useEffect(() => {
    if (typeof document === "undefined" || !isAnyOwnerCustomModalOpen) return;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";

    return () => {
      unlockPageScroll();
    };
  }, [isAnyOwnerCustomModalOpen, unlockPageScroll]);

  const handleApprovePayment = async (paymentId: string | number, tenantSlug: string, planType: string, billingCycle: string) => {
    if (!window.confirm(`هل أنت متأكد من اعتماد الدفعة وتمديد اشتراك (${tenantSlug})؟`)) return;

    try {
      // 1. تحديث حالة الفاتورة
      const { error: payError } = await supabase
        .from("payments")
        .update({ status: "PAID" })
        .eq("id", paymentId);

      if (payError) throw new Error(`خطأ في الفاتورة: ${payError.message} (${payError.code})`);

      // 2. حساب تاريخ الانتهاء
      const daysToAdd = billingCycle === "YEARLY" ? 365 : 30;
      const newExpiryDate = new Date(Date.now() + daysToAdd * 24 * 60 * 60 * 1000).toISOString();
      const maxPoints = PLAN_CONFIG_MAP[planType as PlanType]?.maxPoints || 25;

      // 3. تحديث الاشتراك
      const { error: subError } = await supabase
        .from("subscriptions")
        .update({
          plan_type: planType,
          status: "ACTIVE",
          expires_at: newExpiryDate,
          max_points: maxPoints
        })
        .eq("tenant_slug", tenantSlug);

      if (subError) throw new Error(`خطأ في الاشتراك: ${subError.message} (${subError.code})`);

      showToast("success", `✅ تم اعتماد الدفعة وتمديد اشتراك (${tenantSlug}) بنجاح!`);
      await fetchData(); 
      
      if (tenantSlug === TenantIsolationService.getActiveTenant()) {
        window.dispatchEvent(
          new CustomEvent("medo:plan_updated", {
            detail: { tenantSlug, plan: planType, status: "ACTIVE" },
          })
        );
      }

    } catch (err: any) {
      showToast("error", err.message);
    }
  };

// 🟢 دالة رفض الطلب
const handleRejectPayment = async (paymentId: string | number, tenantSlug: string) => {
  const reason = window.prompt(`يرجى إدخال سبب رفض طلب الدفع للمنشأة (${tenantSlug}):`);
  
  if (reason === null) return;
  if (!reason.trim()) {
    alert("يجب إدخال سبب الرفض.");
    return;
  }

  try {
    const { error } = await supabase
      .from("payments")
      .update({ 
        status: "REJECTED",
        rejection_reason: reason 
      })
      .eq("id", paymentId);

    if (error) throw error;
    
    showToast("success", "تم رفض الطلب بنجاح.");
    await fetchData();
  } catch (err: any) {
    showToast("error", err.message);
  }
};

  // ✅ دالة تجديد الاشتراك لمدة سنة كاملة
  const handleRenewSubscription = async (tenantSlug: string, currentExpiry: string | null) => {
    if (!window.confirm(`هل أنت متأكد من تجديد اشتراك المنشأة (${tenantSlug}) لمدة سنة كاملة؟`)) return;

    try {
      let baseDate = new Date();
      
      if (currentExpiry) {
        const expiryDate = new Date(currentExpiry);
        if (expiryDate > baseDate) {
          baseDate = expiryDate;
        }
      }

      const newExpiryDate = new Date(baseDate.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();

      const { error } = await supabase
        .from("subscriptions")
        .update({ 
          trial_ends_at: newExpiryDate,
          status: 'ACTIVE'
        })
        .eq("tenant_slug", tenantSlug);

      if (error) throw error;

      showToast("success", `✅ تم تجديد اشتراك (${tenantSlug}) بنجاح حتى تاريخ: ${new Date(newExpiryDate).toLocaleDateString('ar-YE')}`);
      
      await logAudit(
        "renew_subscription",
        `تجديد اشتراك سنة كاملة للمنشأة (${tenantSlug}) حتى ${new Date(newExpiryDate).toLocaleDateString('ar-YE')}`
      );
      
      await fetchData();

    } catch (err: any) {
      showToast("error", `❌ فشل التجديد: ${err.message}`);
    }
  };

  // تحديث السعر وتاريخ الصلاحية آلياً
  useEffect(() => {
    const config = PLAN_CONFIG_MAP[payPlan] || PLAN_CONFIG_MAP.PRO;
    const price = payCycle === "MONTHLY" ? config.monthly : config.yearly;
    setPayAmount(price);

    const d = new Date();
    if (payCycle === "MONTHLY") {
      d.setDate(d.getDate() + 30);
    } else {
      d.setDate(d.getDate() + 365);
    }
    setPayValidUntil(d.toISOString().split("T")[0]);
  }, [payPlan, payCycle]);

  // تعيين أول منشأة افتراضية للدفعة
  useEffect(() => {
    if (subscriptions.length > 0 && !payTenant) {
      setPayTenant(subscriptions[0].tenant_slug);
    }
  }, [subscriptions, payTenant]);

  // 2. جلب موظفي منشأة محددة
  const fetchTenantUsers = async (slug: string) => {
    setUsersLoading(true);
    try {
      const { data, error } = await supabase
        .from("tenant_users")
        .select("*")
        .eq("tenant_slug", slug)
        .order("created_at", { ascending: false });

      if (error) {
        if (error.code === "42P01") {
          console.warn("tenant_users table not found (42P01), graceful fallback.");
        } else {
          showToast("error", `تعذر قراءة موظفي المنشأة: ${error.message}`);
        }
        setTenantUsers([]);
      } else {
        setTenantUsers(data || []);
      }
    } catch (err: any) {
      console.warn("خطأ أثناء الاتصال بموظفي المنشأة:", err);
      setTenantUsers([]);
    } finally {
      setUsersLoading(false);
    }
  };

  // 3. إنشاء منشأة جديدة وتوحيد بياناتها في جدول tenants + subscriptions + tenant_states
  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNameAr = newNameAr.trim() || newSlug.trim();
    const cleanSlug = (newSlug.trim() ? buildSafeTenantSlug(newSlug) : buildSafeTenantSlug(cleanNameAr));
    const cleanAdminEmail = newAdminEmail.trim().toLowerCase();
    const cleanPhone = newPhone.trim();
    const cleanAddress = newAddress.trim();
    const cleanTaxNumber = newTaxNumber.trim();

    if (!cleanNameAr) {
      showToast("error", "يرجى كتابة اسم المنشأة بالعربية");
      return;
    }

    if (!cleanSlug) {
      showToast("error", "يرجى كتابة معرّف صحيح للمنشأة (Slug بالإنجليزية)");
      return;
    }

    if (!cleanAdminEmail || !cleanAdminEmail.includes("@")) {
      showToast("error", "يرجى إدخال البريد الإلكتروني للمدير (Admin Email)");
      return;
    }

    if (subscriptions.some((s) => s.tenant_slug === cleanSlug)) {
      showToast("error", `معرّف المنشأة "${cleanSlug}" مسجل بالفعل!`);
      return;
    }

    setIsCreating(true);
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + Number(newDays || 14));
    const trialEndsAt = targetDate.toISOString();
    const maxPoints = PLAN_CONFIG_MAP[newPlan]?.maxPoints || 5;
    const nowIso = new Date().toISOString();
    const accessToken = generateSecureToken(32);

    try {
      // أ. توحيد وإدراج بيانات المنشأة في جدول tenants أولاً مع الرمز المشفر
      let { error: tenantError } = await supabase
        .from("tenants")
        .upsert(
          {
            tenant_slug: cleanSlug,
            name_ar: cleanNameAr,
            name_en: cleanNameAr,
            phone: cleanPhone,
            email: cleanAdminEmail,
            address: cleanAddress,
            access_token: accessToken,
            updated_at: nowIso,
          },
          { onConflict: "tenant_slug" }
        )
        .select("tenant_slug");

      if (tenantError?.code === "42703") {
        const retryTenant = await supabase
          .from("tenants")
          .upsert(
            {
              tenant_slug: cleanSlug,
              name_ar: cleanNameAr,
              name_en: cleanNameAr,
              phone: cleanPhone,
              email: cleanAdminEmail,
              address: cleanAddress,
              updated_at: nowIso,
            },
            { onConflict: "tenant_slug" }
          )
          .select("tenant_slug");
        tenantError = retryTenant.error;
      }

      if (tenantError) {
        console.error("[SuperAdmin] tenants upsert error:", tenantError);
        showToast("error", `تعذر تسجيل المنشأة في جدول tenants: ${tenantError.message}`);
        setIsCreating(false);
        return;
      }

      // ب. تهيئة الإعدادات الأولية في tenant_states لنقل الهاتف والعنوان والرقم الضريبي تلقائياً
      const initialSettings = {
        companyNameAr: cleanNameAr,
        companyNameEn: cleanNameAr,
        phone: cleanPhone,
        email: cleanAdminEmail,
        address: cleanAddress,
        taxNumber: cleanTaxNumber,
        updatedAt: nowIso,
      };
      const { error: stateError } = await supabase
        .from("tenant_states")
        .upsert(
          {
            tenant_slug: cleanSlug,
            state_data: { systemSettings: initialSettings },
            updated_at: nowIso,
          },
          { onConflict: "tenant_slug" }
        )
        .select("tenant_slug");

      if (stateError) {
        console.warn("[SuperAdmin] tenant_states init warning:", stateError.message);
      }

      // ج. إنشاء المنشأة في جدول subscriptions مع الرمز المشفر
      let { error: subError } = await supabase.from("subscriptions").insert([
        {
          tenant_slug: cleanSlug,
          plan_type: newPlan,
          status: newStatus,
          trial_ends_at: trialEndsAt,
          max_points: maxPoints,
          access_token: accessToken,
        },
      ]);

      if (subError?.code === "42703") {
        const retrySub = await supabase.from("subscriptions").insert([
          {
            tenant_slug: cleanSlug,
            plan_type: newPlan,
            status: newStatus,
            trial_ends_at: trialEndsAt,
            max_points: maxPoints,
          },
        ]);
        subError = retrySub.error;
      }

      if (subError) {
        showToast("error", `تعذر تسجيل الاشتراك في Supabase: ${subError.message}`);
        setIsCreating(false);
        return;
      }

      // د. إدراج سجل جديد في جدول tenant_users يحتوي على بيانات المدير
      const { error: userError } = await supabase.from("tenant_users").insert([
        {
          tenant_slug: cleanSlug,
          email: cleanAdminEmail,
          name: `مدير المنشأة (${cleanNameAr})`,
          role: "TENANT_ADMIN",
          status: "ACTIVE",
          points: 1,
        },
      ]);

      if (userError) {
        console.warn("Tenant user insertion warning:", userError.message);
      }

      // حفظ نسخة احتياطية في التخزين المحلي لتسجيل الدخول الفوري دون انقطاع
      try {
        const cachedUsers = [
          {
            id: `usr-${Date.now()}`,
            tenant_slug: cleanSlug,
            email: cleanAdminEmail,
            name: `مدير المنشأة (${cleanNameAr})`,
            role: "TENANT_ADMIN",
            status: "ACTIVE",
            points: 1,
            created_at: nowIso,
          },
        ];
        localStorage.setItem(`medo_cached_tenant_users_${cleanSlug}`, JSON.stringify(cachedUsers));
        localStorage.setItem(
          `medo_tenant_settings_${cleanSlug}`,
          JSON.stringify({ ...initialSettings, _savedAt: nowIso })
        );
      } catch {}

      // 🚨 وضع علامة للعميل الجديد لكي تظهر له شاشة التهيئة
      localStorage.setItem("medo_is_new_user", "true");

      showToast("success", `تم تسجيل المنشأة "${cleanNameAr}" (${cleanSlug}) ونقل كافة بياناتها بنجاح!`);
      await logAudit(
        "create_tenant",
        `تسجيل منشأة جديدة: (${cleanNameAr} / ${cleanSlug}) بالباقة (${newPlan}) - بريد المدير: (${cleanAdminEmail})`
      );
      await fetchData();
      setIsAddModalOpen(false);
      setNewNameAr("");
      setNewSlug("");
      setIsSlugManuallyEdited(false);
      setNewPhone("");
      setNewAddress("");
      setNewTaxNumber("");
      setNewAdminEmail("");
    } catch (err: any) {
      showToast("error", `خطأ استثناء: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  // الاسم البديل لدالة الحفظ حسب متطلبات النظام
  const handleSaveTenant = handleCreateTenant;

  // النطاق الديناميكي الحالي للمنظومة (يدعم المعاينة والإنتاج تلقائياً)
  const BASE_URL =
    typeof window !== "undefined" ? window.location.origin : "https://medo-erp-cloud.vercel.app";

  // ✅ دالة تصدير بيانات المنشأة كنسخة احتياطية JSON
  const handleExportTenantData = async (slug: string) => {
    try {
      const { data, error } = await supabase
        .from("tenant_states")
        .select("state_data")
        .eq("tenant_slug", slug)
        .maybeSingle();

      if (error) {
        showToast("error", `فشل جلب بيانات المنشأة: ${error.message}`);
        return;
      }

      if (data && data.state_data) {
        const blob = new Blob([JSON.stringify(data.state_data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `backup-${slug}-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("success", `تم تصدير نسخة احتياطية لبيانات المنشأة (${slug}) بنجاح!`);
      } else {
        showToast("error", "لا توجد بيانات محفوظة لهذه المنشأة.");
      }
    } catch (err: any) {
      showToast("error", `خطأ أثناء تصدير البيانات: ${err.message}`);
    }
  };

  // ✅ دالة استيراد بيانات المنشأة من ملف JSON
  const handleImportTenantData = async (slug: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsedData = JSON.parse(e.target?.result as string);
        const { error } = await supabase.from("tenant_states").upsert({
          tenant_slug: slug,
          state_data: parsedData,
          updated_at: new Date().toISOString(),
        });

        if (error) {
          showToast("error", `فشل استيراد البيانات في Supabase: ${error.message}`);
          return;
        }

        showToast("success", `تم استيراد بيانات المنشأة (${slug}) بنجاح!`);
        await fetchData();
      } catch (err) {
        showToast("error", "ملف غير صالح.");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  // 🔐 توليد أو تجديد رمز الدخول المشفر للمنشأة وحفظه في tenants + subscriptions + tenant_states
  const handleGenerateOrRotateTenantToken = async (slug: string): Promise<string | null> => {
    const newToken =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : generateSecureToken(32);
    const nowIso = new Date().toISOString();
    try {
      const [tenantRes, subRes, stateRes] = await Promise.all([
        supabase
          .from("tenants")
          .update({ access_token: newToken, updated_at: nowIso })
          .eq("tenant_slug", slug),
        supabase
          .from("subscriptions")
          .update({ access_token: newToken })
          .eq("tenant_slug", slug),
        supabase
          .from("tenant_states")
          .select("state_data")
          .eq("tenant_slug", slug)
          .maybeSingle(),
      ]);

      const existingState = (stateRes.data?.state_data as Record<string, any>) || {};
      const existingSettings = (existingState.systemSettings as Record<string, any>) || {};
      const { error: stateSaveErr } = await supabase
        .from("tenant_states")
        .upsert(
          {
            tenant_slug: slug,
            state_data: {
              ...existingState,
              systemSettings: {
                ...existingSettings,
                access_token: newToken,
                updatedAt: nowIso,
              },
            },
            updated_at: nowIso,
          },
          { onConflict: "tenant_slug" }
        );

      if (
        (tenantRes.error?.code === "42703" || subRes.error?.code === "42703") &&
        stateSaveErr
      ) {
        showToast(
          "error",
          "عمود access_token غير مضاف بعد في Supabase. افتح تبويب دليل الروابط وانسخ أوامر SQL الأمنية لتنفيذها."
        );
        return null;
      }

      setSubscriptions((prev) =>
        prev.map((item) =>
          item.tenant_slug === slug ? { ...item, access_token: newToken } : item
        )
      );

      await logAudit("generate_tenant_access_token", `توليد/تحديث رمز الدخول المشفر للمنشأة (${slug})`);
      showToast("success", `تم توليد رمز دخول مشفر جديد للمنشأة (${slug})`);
      return newToken;
    } catch (err: any) {
      showToast("error", `تعذر توليد الرمز المشفر: ${err?.message || "خطأ غير متوقع"}`);
      return null;
    }
  };

  // ✅ دالة نسخ رابط المنشأة (يفضّل الرابط المشفر عند توفره)
  const copyTenantLink = async (
    slug: string,
    type: "login" | "erp" | "encrypted" = "login"
  ) => {
    const matchedSub = subscriptions.find((s) => s.tenant_slug === slug);
    let token = matchedSub?.access_token || null;

    if (type === "encrypted" && !token) {
      token = await handleGenerateOrRotateTenantToken(slug);
    }

    const tenantUrl =
      token && type !== "erp"
        ? `${BASE_URL}/gate?token=${token}`
        : `${BASE_URL}/erp?tenant=${slug}`;

    try {
      await navigator.clipboard.writeText(tenantUrl);
      setCopiedSlug(slug);
      showToast(
        "success",
        `تم نسخ ${token ? "الرابط المشفر الآمن" : type === "erp" ? "رابط النظام (ERP)" : "رابط الدخول"}: ${tenantUrl}`
      );
      await logAudit("copy_tenant_link", `نسخ رابط المنشأة (${tenantUrl}) للمنشأة (${slug})`);
      setTimeout(() => setCopiedSlug(null), 3000);
    } catch {
      showToast("error", "تعذر نسخ الرابط إلى الحافظة");
    }
  };

  // 5. فتح إدارة مستخدمي المنشأة
  const openManageModal = (tenant: SubscriptionItem) => {
    setActiveTenant(tenant);
    setManageModalOpen(true);
    fetchTenantUsers(tenant.tenant_slug);
  };

  // 6. إضافة موظف مع فحص نقاط FUE
  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant) return;

    const name = newUserName.trim();
    const email = newUserEmail.trim().toLowerCase();

    if (!name || !email) {
      showToast("error", "يرجى تعبئة الاسم والبريد الإلكتروني للموظف");
      return;
    }

    const currentUsed = calculateUsedPoints(
      tenantUsers.map((u) => ({ role: u.role as RoleKey }))
    );

    const maxAllowedPoints = Number(activeTenant.max_points || PLAN_CONFIG_MAP[activeTenant.plan_type]?.maxPoints || 5);

    const check = canAddUser(currentUsed, maxAllowedPoints, newUserRole as RoleKey);
    if (!check.allowed) {
      const needed = ROLE_WEIGHTS[newUserRole as RoleKey]?.weight || 0;
      showToast(
        "error",
        `⚠️ رصيد النقاط غير كافٍ! يتطلب (${needed}) نقطة، والمتبقي (${(maxAllowedPoints - currentUsed).toFixed(2)}) فقط.`
      );
      return;
    }

    setIsAddingUser(true);
    const roleWeight = ROLE_WEIGHTS[newUserRole as RoleKey]?.weight || 0;
    const rolePoints = roleWeight;

    try {
      const { error } = await supabase.from("tenant_users").insert([
        {
          tenant_slug: activeTenant.tenant_slug,
          name,
          email,
          role: newUserRole,
          points: rolePoints,
          status: "ACTIVE",
        },
      ]);

      if (error) {
        showToast("error", `فشل إضافة الموظف: ${error.message}`);
      } else {
        showToast("success", `تم إضافة الموظف (${name}) واحتساب ${rolePoints} نقطة FUE`);
        await logAudit(
          "create_user",
          `إضافة موظف: (${name}) بدور (${newUserRole}) لمنشأة (${activeTenant.tenant_slug})`
        );
        await fetchTenantUsers(activeTenant.tenant_slug);
        setNewUserName("");
        setNewUserEmail("");
      }
    } catch (err: any) {
      showToast("error", `خطأ استثناء: ${err.message}`);
    } finally {
      setIsAddingUser(false);
    }
  };

  // 7. حذف موظف
  const handleDeleteUser = async (userId: string | number, userName: string, points: number) => {
    if (!activeTenant) return;
    if (!window.confirm(`هل أنت متأكد من حذف الموظف (${userName}) واسترجاع (${points}) نقطة؟`)) {
      return;
    }

    try {
      const { error } = await supabase.from("tenant_users").delete().eq("id", userId);
      if (error) {
        showToast("error", `فشل حذف الموظف: ${error.message}`);
      } else {
        showToast("success", `تم حذف الموظف واسترجاع ${points} نقطة بنجاح`);
        await logAudit(
          "delete_user",
          `حذف موظف: (${userName}) واسترجاع ${points} نقطة لمنشأة (${activeTenant.tenant_slug})`
        );
        await fetchTenantUsers(activeTenant.tenant_slug);
      }
    } catch (err: any) {
      showToast("error", `خطأ استثناء: ${err.message}`);
    }
  };

  // 8. تسجيل دفعة جديدة وتمديد الصلاحية (يدعم المنشآت العامة والخاصة)
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTenant) {
      showToast("error", "يرجى تحديد المنشأة المستفيدة من الدفعة");
      return;
    }

    setIsRecordingPayment(true);
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(payments.length + 1).padStart(4, "0")}`;
    const validUntilIso = new Date(payValidUntil).toISOString();

    try {
      const paymentPayload: Record<string, any> = {
        invoice_number: invoiceNumber,
        tenant_slug: payTenant,
        amount: Number(payAmount),
        currency: payCurrency,
        plan_type: payPlan,
        billing_cycle: payCycle,
        status: payStatus,
        valid_until: validUntilIso,
      };

      if (payTransferNumber.trim()) {
        paymentPayload.transfer_number = payTransferNumber.trim();
        paymentPayload.transfer_reference = payTransferNumber.trim();
      }
      if (payReceiptUrl.trim()) {
        paymentPayload.receipt_url = payReceiptUrl.trim();
      }

      let { error: payError } = await supabase.from("payments").insert([paymentPayload]);

      if (payError && payError.code === "42703") {
        // Fallback في حال لم تُنفذ ترحيلات الأعمدة الاختيارية بعد
        const corePayload = {
          invoice_number: invoiceNumber,
          tenant_slug: payTenant,
          amount: Number(payAmount),
          currency: payCurrency,
          plan_type: payPlan,
          billing_cycle: payCycle,
          status: payStatus,
          valid_until: validUntilIso,
        };
        const retry = await supabase.from("payments").insert([corePayload]);
        payError = retry.error;
      }

      if (payError) {
        showToast("error", `فشل تسجيل الدفعة في جدول payments: ${payError.message}`);
      } else {
        // عند تسجيل الدفعة كمدفوعة (PAID) ننشئ أو نحدّث صف الاشتراك في subscriptions لنفس tenant_slug
        if (payStatus === "PAID") {
          const newMaxPoints = PLAN_CONFIG_MAP[payPlan]?.maxPoints || 25;
          const { data: existingSub } = await supabase
            .from("subscriptions")
            .select("id")
            .eq("tenant_slug", payTenant)
            .maybeSingle();

          if (existingSub) {
            await supabase
              .from("subscriptions")
              .update({
                plan_type: payPlan,
                status: "ACTIVE",
                trial_ends_at: validUntilIso,
                max_points: newMaxPoints,
              })
              .eq("tenant_slug", payTenant);
          } else {
            await supabase.from("subscriptions").insert([
              {
                tenant_slug: payTenant,
                plan_type: payPlan,
                status: "ACTIVE",
                trial_ends_at: validUntilIso,
                max_points: newMaxPoints,
              },
            ]);
          }
        }

        showToast("success", `تم تسجيل الدفعة وإصدار الفاتورة (${invoiceNumber}) بنجاح!`);
        await logAudit(
          "record_payment",
          `تسجيل دفعة بقيمة $${payAmount} ${payCurrency} (${payStatus}) وتمديد اشتراك (${payTenant}) حتى ${payValidUntil}`
        );

        await Promise.all([fetchData(), fetchPrivatePharmacies()]);

        if (pharmacyDocsModal?.tenant_slug === payTenant) {
          const { data: refreshedDocs } = await supabase
            .from("payments")
            .select("*")
            .eq("tenant_slug", payTenant)
            .order("created_at", { ascending: false });
          if (refreshedDocs) setPharmacyDocsList(refreshedDocs as PaymentRecord[]);
        }

        setPayTransferNumber("");
        setPayReceiptUrl("");
        setPayStatus("PAID");
        setIsPaymentModalOpen(false);
      }
    } catch (err: any) {
      showToast("error", `خطأ استثناء: ${err.message}`);
    } finally {
      setIsRecordingPayment(false);
    }
  };

  // 9. طباعة الفاتورة
  const handlePrintInvoice = async (payment: PaymentRecord) => {
    setInvoiceToPrint(payment);
    await logAudit("issue_invoice", `معاينة وطباعة الفاتورة الضريبية رقم (${payment.invoice_number})`);
  };

  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((sub) => {
      const matchSearch = sub.tenant_slug.toLowerCase().includes(searchQuery.toLowerCase());
      const matchPlan =
        planFilter === "ALL" ||
        String(sub.plan_type || "").toLowerCase() === String(planFilter || "").toLowerCase();
      const matchStatus = statusFilter === "ALL" || sub.status === statusFilter;
      return matchSearch && matchPlan && matchStatus;
    });
  }, [subscriptions, searchQuery, planFilter, statusFilter]);

  const kpiStats = useMemo(() => {
    const totalTenants = subscriptions.length;
    const activeSubs = subscriptions.filter((s) => s.status === "ACTIVE").length;
    const expiredTrials = subscriptions.filter((s) => {
      const isPast = new Date(s.trial_ends_at).getTime() < Date.now();
      return isPast || s.status === "EXPIRED";
    }).length;
    return { totalTenants, activeSubs, expiredTrials };
  }, [subscriptions]);

  const pendingRegistrationsCount = useMemo(() => {
    const legacyPending = registrationRequests.filter((r) => r.status === "PENDING").length;
    const storePending = storeSignupRequests.filter(
      (r) => String(r.status || "").toLowerCase() === "pending"
    ).length;
    return legacyPending + storePending;
  }, [registrationRequests, storeSignupRequests]);

  const filteredStoreSignupRequests = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return storeSignupRequests.filter((req) => {
      const upperStatus = String(req.status || "pending").toUpperCase();
      const matchStatus = regStatusFilter === "ALL" || upperStatus === regStatusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        String(req.tenant_name || "").toLowerCase().includes(q) ||
        req.tenant_slug.toLowerCase().includes(q) ||
        String(req.email || "").toLowerCase().includes(q) ||
        String(req.phone || "").toLowerCase().includes(q) ||
        String(req.plan_type || "").toLowerCase().includes(q)
      );
    });
  }, [storeSignupRequests, regStatusFilter, regSearch]);

  const filteredRegistrationRequests = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return registrationRequests.filter((req) => {
      const matchStatus = regStatusFilter === "ALL" || req.status === regStatusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        req.companyNameAr.toLowerCase().includes(q) ||
        req.contactName.toLowerCase().includes(q) ||
        req.email.toLowerCase().includes(q) ||
        req.phone.toLowerCase().includes(q) ||
        req.requestNumber.toLowerCase().includes(q)
      );
    });
  }, [registrationRequests, regStatusFilter, regSearch]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      const matchSearch =
        (p.invoice_number || "").toLowerCase().includes((paymentSearch || "").toLowerCase()) ||
        (p.tenant_slug || "").toLowerCase().includes((paymentSearch || "").toLowerCase());
      const matchPlan = paymentPlanFilter === "ALL" || p.plan_type === paymentPlanFilter;
      return matchSearch && matchPlan;
    });
  }, [payments, paymentSearch, paymentPlanFilter]);

  const billingKpis = useMemo(() => {
    const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const paidCount = payments.filter((p) => p.status === "PAID").length;
    return { totalRevenue, paidCount };
  }, [payments]);

  const activeTenantPoints = useMemo(() => {
    if (!activeTenant) return { used: 0, max: 5, percentage: 0 };
    const max = Number(activeTenant.max_points || PLAN_CONFIG_MAP[activeTenant.plan_type]?.maxPoints || 5);
    const used = calculateUsedPoints(
      tenantUsers.map((u) => ({
        role: u.role as RoleKey,
      }))
    );
    const percentage = Math.min(100, Math.round((used / max) * 100));
    return { used, max, percentage };
  }, [activeTenant, tenantUsers]);

  return (
    <div
      className="admin-portal-themed min-h-screen w-full overflow-x-hidden overflow-y-auto pb-24 p-4 sm:p-6 lg:p-8 font-sans relative transition-colors duration-200"
      style={{
        backgroundColor: "var(--admin-bg, #0A192F)",
        color: "var(--admin-text, #F8FAFC)",
        fontFamily: "'Cairo', 'Tajawal', sans-serif",
        touchAction: "pan-y",
        WebkitOverflowScrolling: "touch",
      }}
      dir="rtl"
    >
      <style>{`
        .admin-portal-themed .bg-\\[\\#071322\\],
        .admin-portal-themed .bg-\\[\\#0A192F\\] {
          background-color: var(--admin-bg, #0A192F) !important;
        }
        .admin-portal-themed .bg-\\[\\#112240\\] {
          background-color: var(--admin-surface, #112240) !important;
        }
        .admin-portal-themed .bg-\\[\\#172A45\\],
        .admin-portal-themed .bg-\\[\\#1A365D\\] {
          background-color: var(--admin-secondary, #172A45) !important;
        }
        .admin-portal-themed .text-\\[\\#C9A227\\] {
          color: var(--admin-gold, #C9A227) !important;
        }
        .admin-portal-themed .bg-\\[\\#C9A227\\] {
          background-color: var(--admin-gold, #C9A227) !important;
        }
        .admin-portal-themed .border-\\[\\#C9A227\\],
        .admin-portal-themed .border-\\[\\#1E3A5F\\]\\/60,
        .admin-portal-themed .border-\\[\\#1E3A8A\\] {
          border-color: var(--admin-border, rgba(201, 162, 39, 0.25)) !important;
        }
      `}</style>
      {/* 🔔 Toast Notification الصارم */}
      {toast && (
        <div
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-[100] px-6 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border animate-fadeIn backdrop-blur-md ${
            toast.type === "success"
              ? "bg-emerald-950/95 border-emerald-500 text-emerald-200"
              : "bg-red-950/95 border-red-500 text-red-200"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          )}
          <span className="font-bold text-sm">{toast.message}</span>
        </div>
      )}

      {/* 🌟 الهيدر الرئيسي */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6 border-b border-[#1E3A5F]/60 pb-5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#C9A227] via-amber-500 to-amber-600 flex items-center justify-center shadow-[0_0_18px_rgba(201,162,39,0.45)] border border-amber-300/40">
            <ShieldCheck className="w-7 h-7 text-slate-950 font-black" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              لوحة مالك المنصة (MeDo SaaS Executive)
            </h1>
            <p className="text-xs sm:text-sm text-[#C9A227] font-bold">
              إدارة التراخيص، وحدات النظام، سجل التدقيق، وأمن التخزين السحابي
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {activeMainTab === "overview" && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold rounded-xl shadow-lg shadow-emerald-950/40 hover:shadow-[0_0_20px_rgba(16,185,129,0.5)] transition-all duration-200 cursor-pointer text-xs sm:text-sm group active:scale-95"
            >
              <PlusCircle className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform duration-200" />
              <span>تسجيل منشأة جديدة</span>
            </button>
          )}

          {activeMainTab === "billing" && (
            <button
              onClick={() => setIsPaymentModalOpen(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl shadow-lg shadow-emerald-950/40 hover:shadow-[0_0_20px_rgba(20,184,166,0.5)] transition-all duration-200 cursor-pointer text-xs sm:text-sm group active:scale-95"
            >
              <CreditCard className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform duration-200" />
              <span>+ تسجيل دفعة جديدة</span>
            </button>
          )}

          <AdminThemeSwitcher />

          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2.5 bg-[#112240] hover:bg-[#1A365D] border border-[#1E3A5F]/60 hover:border-amber-500/50 hover:shadow-[0_0_15px_rgba(201,162,39,0.35)] rounded-xl text-slate-300 transition-all duration-200 cursor-pointer group"
            title="تحديث البيانات من Supabase"
          >
            <RefreshCw className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${loading ? "animate-spin text-[#C9A227]" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              void signOutAdmin().then((res) => {
                if (!res.ok && res.error) {
                  showToast("error", `تنبيه أثناء تسجيل الخروج: ${res.error}`);
                }
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer"
            style={{
              backgroundColor: "var(--admin-secondary, #172A45)",
              borderColor: "var(--admin-border, rgba(201, 162, 39, 0.25))",
              color: "var(--admin-muted, #94A3B8)",
            }}
            title="تسجيل الخروج من بوابة المالك"
          >
            <Power className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </div>

      {/* 📱 قائمة أقسام لوحة المالك الانسيابية للهواتف */}
      <div className="md:hidden w-full mb-4 relative">
        <button
          type="button"
          onClick={() => setIsAdminMobileMenuOpen(!isAdminMobileMenuOpen)}
          className="w-full flex items-center justify-between bg-[#112240] border border-[#C9A227]/60 text-white px-4 py-3 rounded-xl font-bold text-sm cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#C9A227]" />
            <span>أقسام لوحة المالك</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              isAdminMobileMenuOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {isAdminMobileMenuOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-[#0A192F] border border-[#1E3A8A] rounded-xl shadow-2xl z-50 p-2 space-y-1 max-h-[70vh] overflow-y-auto">
            {(
              [
                {
                  id: "overview",
                  label: `إدارة المنشآت (${subscriptions.length})`,
                  icon: <Building2 className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "registrations",
                  label: "طلبات التسجيل",
                  icon: <PlusCircle className="w-4 h-4 shrink-0" />,
                  badge: pendingRegistrationsCount > 0 ? pendingRegistrationsCount : undefined,
                },
                {
                  id: "private_tenants",
                  label: "المنشآت الخاصة",
                  icon: <Building2 className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "stores",
                  label: `إدارة المتاجر (${storesList.length})`,
                  icon: <Store className="w-4 h-4 shrink-0" />,
                  badge: publishRequests.length > 0 ? publishRequests.length : undefined,
                  badgeClass: "bg-rose-600 text-white",
                },
                {
                  id: "store_publish_requests",
                  label: "طلبات نشر المتاجر",
                  icon: <span className="text-sm leading-none shrink-0" aria-hidden="true">🛍️</span>,
                  badge: publishRequests.length > 0 ? publishRequests.length : undefined,
                  badgeClass: "bg-red-500 text-white",
                },
                {
                  id: "app_distribution",
                  label: "اعتماد وتوزيع التطبيقات",
                  icon: <span className="text-sm leading-none shrink-0" aria-hidden="true">📲</span>,
                  badge: publishRequests.length > 0 ? publishRequests.length : undefined,
                  badgeClass: "bg-[#C9A227] text-[#0A192F]",
                },
                {
                  id: "owner_guide",
                  label: "دليل الإنذار المدني",
                  icon: <span className="text-sm leading-none shrink-0" aria-hidden="true">📘</span>,
                },
                {
                  id: "session_summary",
                  label: "ملخص جلسة العمل",
                  icon: <span className="text-sm leading-none shrink-0" aria-hidden="true">📋</span>,
                },
                {
                  id: "users_roles",
                  label: "المستخدمون والأدوار",
                  icon: <Users className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "billing",
                  label: `الفواتير والمدفوعات (${payments.length})`,
                  icon: <Receipt className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "finance",
                  label: "الخزينة والمالية",
                  icon: <Wallet className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "modules",
                  label: "وحدات النظام",
                  icon: <Layers className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "module-apps",
                  label: "تطبيقات الوحدات (34)",
                  icon: <span className="text-sm leading-none shrink-0" aria-hidden="true">🧩</span>,
                },
                {
                  id: "modules_points",
                  label: "الوحدات والنقاط",
                  icon: <Layers className="w-4 h-4 shrink-0 text-[#C9A227]" />,
                },
                {
                  id: "points_balance",
                  label: "رصيد النقاط",
                  icon: <Coins className="w-4 h-4 shrink-0 text-[#C9A227]" />,
                },
                {
                  id: "passwords",
                  label: "كلمات المرور",
                  icon: <KeyRound className="w-4 h-4 shrink-0 text-[#C9A227]" />,
                },
                {
                  id: "plan_policies",
                  label: "إدارة الباقات والشروط",
                  icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "quick_links",
                  label: "دليل الروابط",
                  icon: <ExternalLink className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "audit",
                  label: "سجل التدقيق",
                  icon: <Clock className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "security",
                  label: "الإعدادات الأمنية",
                  icon: <Sliders className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "storage",
                  label: "التخزين والنسخ الاحتياطي",
                  icon: <Database className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "cloud_sync",
                  label: "الربط السحابي",
                  icon: <Cloud className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "project_map",
                  label: "خريطة النظام",
                  icon: <Network className="w-4 h-4 shrink-0" />,
                },
                {
                  id: "marketing",
                  label: "إدارة الموقع التسويقي",
                  icon: <Globe className="w-4 h-4 shrink-0" />,
                },
              ] as const
            ).map((tab) => {
              const isActive = activeMainTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveMainTab(tab.id);
                    setIsAdminMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    isActive
                      ? "bg-[#112240] text-[#C9A227] border border-[#C9A227]/40"
                      : "text-slate-300 hover:bg-[#112240]/60 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    {tab.icon}
                    <span>{tab.label}</span>
                  </span>
                  {"badge" in tab && tab.badge ? (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                        "badgeClass" in tab && tab.badgeClass
                          ? tab.badgeClass
                          : "bg-amber-500 text-slate-950"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 🏷️ شريط التبويبات (يظهر على الشاشات المتوسطة والكبيرة فقط) */}
      <div className="hidden md:flex overflow-x-auto gap-2 mb-6 bg-[#0A192F]/90 backdrop-blur-sm p-1.5 rounded-2xl border border-[#1E3A5F]/60 w-fit shadow-md shadow-slate-950/40">
        <button
          onClick={() => setActiveMainTab("overview")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group ${
            activeMainTab === "overview"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-amber-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Building2 className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>إدارة المنشآت ({subscriptions.length})</span>
        </button>

        <button
          onClick={() => setActiveMainTab("registrations")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "registrations"
              ? "bg-[#112240] text-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.25)] border border-amber-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <PlusCircle className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>طلبات التسجيل</span>
          {pendingRegistrationsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black tabular-nums">
              {pendingRegistrationsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveMainTab("private_tenants")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group ${
            activeMainTab === "private_tenants"
              ? "bg-[#112240] text-emerald-400 shadow-[0_0_14px_rgba(16,185,129,0.25)] border border-emerald-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Building2 className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>المنشآت الخاصة</span>
        </button>

        <button
          onClick={() => setActiveMainTab("stores")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "stores"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-amber-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Store className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>إدارة المتاجر</span>
          {publishRequests.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black tabular-nums">
              {publishRequests.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveMainTab("store_publish_requests")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "store_publish_requests"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <span className="text-sm leading-none" aria-hidden="true">🛍️</span>
          <span>طلبات نشر المتاجر</span>
          {publishRequests.length > 0 && (
            <span className="bg-red-500 text-white rounded-full px-2 py-0.5 text-xs font-black tabular-nums">
              {publishRequests.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab("app_distribution")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "app_distribution"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <span className="text-sm leading-none" aria-hidden="true">📲</span>
          <span>اعتماد وتوزيع التطبيقات</span>
          {publishRequests.length > 0 && (
            <span className="bg-[#C9A227] text-[#0A192F] rounded-full px-2 py-0.5 text-xs font-black tabular-nums">
              {publishRequests.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab("owner_guide")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "owner_guide"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <span className="text-sm leading-none" aria-hidden="true">📘</span>
          <span>دليل الإنذار المدني</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab("session_summary")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "session_summary"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <span className="text-sm leading-none" aria-hidden="true">📋</span>
          <span>ملخص جلسة العمل</span>
        </button>

        <button
          onClick={() => setActiveMainTab("users_roles")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "users_roles"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Users className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>المستخدمون والأدوار</span>
        </button>

        <button
          onClick={() => setActiveMainTab("billing")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group ${
            activeMainTab === "billing"
              ? "bg-[#112240] text-emerald-400 shadow-[0_0_14px_rgba(16,185,129,0.25)] border border-emerald-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Receipt className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>الفواتير والمدفوعات ({payments.length})</span>
        </button>

        <button
          onClick={() => setActiveMainTab("finance")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group ${
            activeMainTab === "finance"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-amber-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Wallet className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>الخزينة والمالية</span>
        </button>

        <button
          onClick={() => setActiveMainTab("modules")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group ${
            activeMainTab === "modules"
              ? "bg-[#112240] text-pink-400 shadow-[0_0_14px_rgba(244,114,182,0.25)] border border-pink-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Layers className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>وحدات النظام</span>
        </button>

        <button
          onClick={() => setActiveMainTab("module-apps")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "module-apps"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <span className="text-sm leading-none" aria-hidden="true">🧩</span>
          <span>تطبيقات الوحدات (34)</span>
        </button>

        <button
          onClick={() => setActiveMainTab("modules_points")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "modules_points"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Layers className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>الوحدات والنقاط</span>
        </button>

        <button
          onClick={() => setActiveMainTab("points_balance")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "points_balance"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Coins className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>رصيد النقاط</span>
        </button>

        <button
          onClick={() => setActiveMainTab("passwords")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "passwords"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-[#C9A227]/50"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <KeyRound className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>كلمات المرور</span>
        </button>

        <button
          onClick={() => setActiveMainTab("plan_policies")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group ${
            activeMainTab === "plan_policies"
              ? "bg-[#112240] text-[#C9A227] shadow-[0_0_14px_rgba(201,162,39,0.25)] border border-amber-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <ShieldCheck className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>إدارة الباقات والشروط</span>
        </button>

        <button
          onClick={() => setActiveMainTab("quick_links")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group whitespace-nowrap ${
            activeMainTab === "quick_links"
              ? "bg-[#112240] text-blue-400 shadow-[0_0_14px_rgba(59,130,246,0.25)] border border-blue-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <ExternalLink className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>دليل الروابط</span>
        </button>

        <button
          onClick={() => setActiveMainTab("audit")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer group ${
            activeMainTab === "audit"
              ? "bg-[#112240] text-purple-400 shadow-[0_0_14px_rgba(192,132,252,0.25)] border border-purple-500/40"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Clock className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
          <span>سجل التدقيق</span>
        </button>

        <button
          onClick={() => setActiveMainTab("security")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            activeMainTab === "security"
              ? "bg-[#112240] text-blue-400 shadow-md border border-blue-500/30"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>الإعدادات الأمنية</span>
        </button>

        <button
          onClick={() => setActiveMainTab("storage")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            activeMainTab === "storage"
              ? "bg-[#112240] text-cyan-400 shadow-md border border-cyan-500/30"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Database className="w-4 h-4" />
          <span>التخزين والنسخ الاحتياطي</span>
        </button>

        <button
          onClick={() => setActiveMainTab("cloud_sync")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
            activeMainTab === "cloud_sync"
              ? "bg-[#112240] text-emerald-400 shadow-md border border-emerald-500/30"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Cloud className="w-4 h-4" />
          <span>الربط السحابي</span>
        </button>

        <button
          onClick={() => setActiveMainTab("project_map")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
            activeMainTab === "project_map"
              ? "bg-[#C9A227] text-[#0A192F] shadow-[0_0_14px_rgba(201,162,39,0.35)]"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Network className="w-4 h-4" />
          <span>خريطة النظام</span>
        </button>

        <button
          onClick={() => setActiveMainTab("marketing")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
            activeMainTab === "marketing"
              ? "bg-[#C9A227] text-[#0A192F] shadow-[0_0_14px_rgba(201,162,39,0.35)]"
              : "text-slate-400 hover:text-white hover:bg-[#112240]/50"
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>إدارة الموقع التسويقي</span>
        </button>
      </div>

      {/* ========================================================
          تبويب 1: إدارة المنشآت العامة (Overview)
          ======================================================== */}
      {activeMainTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
              <p className="text-xs text-slate-400 font-bold mb-1">إجمالي المنشآت</p>
              <h3 className="text-2xl font-black text-white font-mono">{kpiStats.totalTenants}</h3>
            </div>
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
              <p className="text-xs text-slate-400 font-bold mb-1">الاشتراكات النشطة</p>
              <h3 className="text-2xl font-black text-emerald-400 font-mono">{kpiStats.activeSubs}</h3>
            </div>
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
              <p className="text-xs text-slate-400 font-bold mb-1">تجارب منتهية</p>
              <h3 className="text-2xl font-black text-amber-400 font-mono">{kpiStats.expiredTrials}</h3>
            </div>
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
              <p className="text-xs text-slate-400 font-bold mb-1">حالة اتصال Supabase</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-sm font-black text-white">متصل (Online)</span>
              </div>
            </div>
          </div>

          {/* فلاتر المنشآت */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#112240] p-4 rounded-2xl border border-[#1E3A5F]">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بمعرّف المنشأة (Slug)..."
                className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="bg-[#071324] border border-[#1E3A5F] text-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
              >
                <option value="ALL">كافة الباقات</option>
                <option value="SHOP">باقة المحل (Shop)</option>
                <option value="TRIAL">تجريبية (Trial)</option>
                <option value="BASIC">الأساسية (Basic)</option>
                <option value="PRO">احترافية (Pro)</option>
                <option value="pro_trader_suite">نظام التاجر المحترف (pro_trader_suite)</option>
                <option value="ENTERPRISE">مؤسسية (Enterprise)</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-[#071324] border border-[#1E3A5F] text-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
              >
                <option value="ALL">كافة الحالات</option>
                <option value="ACTIVE">نشط (Active)</option>
                <option value="TRIAL">تجريبي (Trial)</option>
                <option value="EXPIRED">منتهي (Expired)</option>
              </select>
            </div>
          </div>

          {/* جدول المنشآت العامة */}
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl shadow-2xl">
            <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
              <table className="min-w-[900px] w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#071324] text-slate-400 border-b border-[#1E3A5F] uppercase tracking-wider text-[11px]">
                    <th className="py-4 px-6 font-bold">معرّف المنشأة (Slug)</th>
                    <th className="py-4 px-6 font-bold">نوع الباقة</th>
                    <th className="py-4 px-6 font-bold">الحالة</th>
                    <th className="py-4 px-6 font-bold">صلاحية الترخيص</th>
                    <th className="py-4 px-6 font-bold text-center">سقف النقاط (FUE)</th>
                    <th className="py-4 px-6 font-bold text-center">الرابط السحابي</th>
                    <th className="py-4 px-6 font-bold text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A5F]/60">
                  {loading && subscriptions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-400">
                        <div className="flex items-center justify-center gap-2">
                          <RefreshCw className="w-5 h-5 animate-spin text-[#C9A227]" />
                          <span>جاري تحميل قائمة المنشآت من Supabase...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredSubscriptions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-400 font-bold">
                        لا توجد منشآت مطابقة لمعايير البحث في Supabase.
                      </td>
                    </tr>
                  ) : (
                    filteredSubscriptions.map((sub) => {
                      const isExpired = new Date(sub.trial_ends_at).getTime() < Date.now();
                      const planConfig =
                        PLAN_CONFIG_MAP[sub.plan_type] ||
                        (String(sub.plan_type || "").toLowerCase() === "pro_trader_suite"
                          ? PLAN_CONFIG_MAP.pro_trader_suite
                          : PLAN_CONFIG_MAP.TRIAL);
                      const isTenantActive = sub.is_active !== false;

                      return (
                        <tr key={sub.id} className="hover:bg-[#162D50] transition">
                          <td className="py-4 px-6 font-mono font-bold text-white">
                            <div className="flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-[#C9A227]" />
                              <span className="text-sm">{sub.tenant_slug}</span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${planConfig.badgeColor}`}>
                              {planConfig.nameAr}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isTenantActive ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                  <CheckCircle2 className="w-3 h-3" /> نشط
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                  <Lock className="w-3 h-3" /> موقوف
                                </span>
                              )}
                              {sub.status === "ACTIVE" ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                  Active
                                </span>
                              ) : isExpired ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/15 text-red-300 border border-red-500/30">
                                  منتهي الصلاحية
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                  تجريبي (Trial)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-6 font-mono text-slate-300">
                            {new Date(sub.trial_ends_at).toLocaleDateString("ar-YE")}
                          </td>
                          <td className="py-4 px-6 text-center font-mono font-bold text-[#C9A227]">
                            {sub.max_points} FUE
                          </td>
                          <td className="py-4 px-6 text-center">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              {sub.access_token ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => copyTenantLink(sub.tenant_slug, "encrypted")}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-xl text-emerald-300 hover:text-emerald-200 transition cursor-pointer"
                                    title={`نسخ الرابط المشفر (${maskAccessToken(sub.access_token)})`}
                                  >
                                    {copiedSlug === sub.tenant_slug ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <Lock className="w-3.5 h-3.5 text-emerald-400" />
                                    )}
                                    <span className="text-[11px] font-bold">
                                      {copiedSlug === sub.tenant_slug ? "تم النسخ" : "رابط مشفر"}
                                    </span>
                                  </button>

                                  <a
                                    href={`${BASE_URL}/gate?token=${sub.access_token}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 rounded-xl text-blue-300 hover:text-blue-200 transition text-[11px] font-bold cursor-pointer"
                                    title={`دخول آمن عبر البوابة المشفرة (${maskAccessToken(sub.access_token)})`}
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>فتح آمن</span>
                                  </a>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleGenerateOrRotateTenantToken(sub.tenant_slug)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 rounded-xl text-amber-300 hover:text-amber-200 transition cursor-pointer"
                                    title="توليد رمز دخول مشفر خاص بالمنشأة"
                                  >
                                    <Lock className="w-3.5 h-3.5" />
                                    <span className="text-[11px] font-bold">توليد رابط مشفر</span>
                                  </button>

                                  <button
                                    onClick={() => copyTenantLink(sub.tenant_slug, "login")}
                                    className="inline-flex items-center gap-1 px-2 py-1.5 bg-[#071324] hover:bg-slate-800 border border-[#1E3A5F] rounded-xl text-slate-300 hover:text-white transition cursor-pointer"
                                    title={`نسخ رابط الدخول: ${BASE_URL}/erp?tenant=${sub.tenant_slug}`}
                                  >
                                    {copiedSlug === sub.tenant_slug ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-6 text-center">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleToggleTenantStatus(sub.tenant_slug, isTenantActive)}
                                disabled={togglingTenantSlug === sub.tenant_slug}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                  isTenantActive
                                    ? "bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25"
                                    : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
                                }`}
                                title={isTenantActive ? "إيقاف المنشأة" : "تفعيل المنشأة"}
                              >
                                <Power className="w-3.5 h-3.5" />
                                <span>{togglingTenantSlug === sub.tenant_slug ? "جاري..." : isTenantActive ? "إيقاف" : "تفعيل"}</span>
                              </button>

                              <button
                                onClick={() => handleExportTenantData(sub.tenant_slug)}
                                className="px-2.5 py-1.5 bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1"
                                title="تصدير نسخة احتياطية JSON لبيانات المنشأة"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>تصدير</span>
                              </button>

                              <label
                                htmlFor={`import-file-${sub.tenant_slug}`}
                                className="px-2.5 py-1.5 bg-purple-600/15 hover:bg-purple-600/25 border border-purple-500/30 text-purple-300 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1"
                                title="استيراد نسخة احتياطية من ملف JSON"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>استيراد</span>
                                <input
                                  id={`import-file-${sub.tenant_slug}`}
                                  type="file"
                                  accept=".json,application/json"
                                  className="hidden"
                                  onChange={(e) => handleImportTenantData(sub.tenant_slug, e)}
                                />
                              </label>

                              <button
                                onClick={() => handleRenewSubscription(sub.tenant_slug, sub.trial_ends_at)}
                                className="px-2.5 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1"
                                title="تجديد لمدة سنة كاملة"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>تجديد</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenCustomizeTenantModal(sub.tenant_slug, sub.tenant_slug, sub.plan_type)
                                }
                                className="px-2.5 py-1.5 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1"
                                title="تخصيص وحدات وشاشات المنشأة"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                                <span>تخصيص الباقة</span>
                              </button>

                              <button
                                onClick={() => openManageModal(sub)}
                                className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black rounded-xl shadow-md transition cursor-pointer text-xs"
                              >
                                إدارة
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          تبويب 2: إدارة المنشآت الخاصة (Private Tenants)
          ======================================================== */}
      {activeMainTab === "private_tenants" && (
        <div className="space-y-6">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 p-5 rounded-2xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                إدارة المنشآت الخاصة (المنشآت المسجلة)
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                متابعة المنشآت المسجلة، التحكم بالتفعيل/الإيقاف، إدارة الباقات، وعرض الإحصائيات المعزولة
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (privatePharmacies.length > 0) {
                    handleOpenPharmacyPaymentModal(privatePharmacies[0]);
                  } else {
                    setIsPaymentModalOpen(true);
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black rounded-xl shadow-lg transition-all cursor-pointer text-xs"
              >
                <CreditCard className="w-4 h-4" />
                + تسجيل دفعة لمنشأة
              </button>
              <button
                onClick={() => {
                  fetchPrivatePharmacies();
                  fetchData();
                }}
                disabled={loadingPrivatePharmacies}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-[#071324] hover:bg-[#1A365D] border border-[#1E3A5F] text-slate-200 font-bold rounded-xl transition text-xs cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loadingPrivatePharmacies ? "animate-spin text-[#C9A227]" : ""}`} />
                تحديث المنشآت
              </button>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl shadow-lg transition-all cursor-pointer text-xs"
              >
                <PlusCircle className="w-4 h-4" />
                تسجيل منشأة خاصة جديدة
              </button>
            </div>
          </div>

          {/* الخطوة 2: جدول المنشآت المسجلة (pharmacy_settings) */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl shadow-2xl">
            <div className="px-6 py-4 border-b border-[#1E3A5F] bg-[#0A192F]/80 flex items-center justify-between rounded-t-3xl">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#C9A227]" />
                المنشآت المسجلة ({privatePharmacies.length})
              </h3>
              <span className="text-[11px] text-slate-400 font-mono">Table: pharmacy_settings</span>
            </div>
            <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
              <table className="min-w-[900px] w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#071324] text-slate-400 border-b border-[#1E3A5F] uppercase tracking-wider text-[11px]">
                    <th className="py-4 px-6 font-bold">اسم المنشأة</th>
                    <th className="py-4 px-6 font-bold">المعرّف (tenant_slug)</th>
                    <th className="py-4 px-6 font-bold">تاريخ التسجيل</th>
                    <th className="py-4 px-6 font-bold">الحالة</th>
                    <th className="py-4 px-6 font-bold">الباقة</th>
                    <th className="py-4 px-6 font-bold text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A5F]/60">
                  {loadingPrivatePharmacies ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400 font-bold">
                        جاري جلب بيانات المنشآت المسجلة...
                      </td>
                    </tr>
                  ) : privatePharmacies.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400 font-bold">
                        لا توجد منشآت مسجلة في جدول pharmacy_settings حالياً.
                      </td>
                    </tr>
                  ) : (
                    privatePharmacies.map((pharmacy) => {
                      const planConfig = PLAN_CONFIG_MAP[pharmacy.plan_type] || PLAN_CONFIG_MAP.TRIAL;
                      const isToggling = togglingPharmacySlug === pharmacy.tenant_slug;
                      const pharmacyPayments = payments.filter((p) => p.tenant_slug === pharmacy.tenant_slug);
                      const pendingPharmacyPayments = pharmacyPayments.filter(
                        (p) => (p.status || "").toUpperCase() === "PENDING"
                      );
                      const latestPending = pendingPharmacyPayments[0];
                      const isApprovingThis =
                        latestPending != null && approvingPaymentId === latestPending.id;

                      return (
                        <tr key={pharmacy.tenant_slug} className="hover:bg-[#162D50] transition">
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-2.5">
                              <Building2 className="w-4 h-4 text-[#C9A227] shrink-0" />
                              <div>
                                <div className="font-bold text-white text-sm">{pharmacy.pharmacy_name}</div>
                                {pharmacy.phone && (
                                  <div className="text-[11px] text-slate-400 font-mono">{pharmacy.phone}</div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-6 font-mono font-bold text-blue-300">
                            <div className="flex items-center gap-2">
                              <span>{pharmacy.tenant_slug}</span>
                              <button
                                type="button"
                                onClick={() => copyTenantLink(pharmacy.tenant_slug, "erp")}
                                className="p-1 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition cursor-pointer"
                                title="نسخ رابط المنشأة"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-4 px-6 font-mono text-slate-300">
                            {new Date(pharmacy.created_at).toLocaleDateString("ar-YE")}
                          </td>
                          <td className="py-4 px-6">
                            {pharmacy.is_active ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3" /> نشطة
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">
                                <Lock className="w-3 h-3" /> موقوفة
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${planConfig.badgeColor}`}>
                              {planConfig.nameAr}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleTogglePharmacyStatus(pharmacy)}
                                disabled={isToggling}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                                  pharmacy.is_active
                                    ? "bg-red-500/15 hover:bg-red-500/25 text-red-300 border-red-500/30"
                                    : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30"
                                }`}
                              >
                                <Power className="w-3.5 h-3.5" />
                                {isToggling ? "جاري..." : pharmacy.is_active ? "إيقاف" : "تفعيل"}
                              </button>

                              <select
                                value={pharmacy.plan_type}
                                disabled={updatingPharmacyPlanSlug === pharmacy.tenant_slug}
                                onChange={(e) => handleQuickChangePharmacyPlan(pharmacy, e.target.value as PlanType)}
                                aria-label={`تغيير باقة ${pharmacy.pharmacy_name}`}
                                className="bg-[#071324] border border-[#1E3A5F] text-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] font-bold focus:outline-none focus:border-amber-500 cursor-pointer disabled:opacity-50"
                              >
                                {(Object.keys(PLAN_CONFIG_MAP) as PlanType[]).map((key) => (
                                  <option key={key} value={key}>
                                    {PLAN_CONFIG_MAP[key].nameAr}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                onClick={() => {
                                  setPharmacyPlanModal(pharmacy);
                                  setSelectedPharmacyPlan(pharmacy.plan_type);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-xl text-[11px] font-bold transition cursor-pointer"
                              >
                                <Package className="w-3.5 h-3.5" />
                                إدارة الباقة
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenCustomizeTenantModal(
                                    pharmacy.tenant_slug,
                                    pharmacy.pharmacy_name,
                                    pharmacy.plan_type
                                  )
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 rounded-xl text-[11px] font-bold transition cursor-pointer"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                                تخصيص الباقة
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenPharmacyPaymentModal(pharmacy)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 rounded-xl text-[11px] font-bold transition cursor-pointer"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                تسجيل دفعة
                              </button>

                              <button
                                type="button"
                                disabled={isApprovingThis}
                                onClick={() => {
                                  if (latestPending) {
                                    handleApprovePharmacyPayment(latestPending, pharmacy);
                                  } else {
                                    handleOpenPharmacyDocuments(pharmacy);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                                  pendingPharmacyPayments.length > 0
                                    ? "bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400 shadow-md"
                                    : "bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border-teal-500/30"
                                }`}
                              >
                                <CheckCheck className="w-3.5 h-3.5" />
                                {isApprovingThis
                                  ? "جاري الاعتماد..."
                                  : pendingPharmacyPayments.length > 0
                                    ? `اعتماد الدفع (${pendingPharmacyPayments.length})`
                                    : "اعتماد الدفع"}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenPharmacyDocuments(pharmacy)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 rounded-xl text-[11px] font-bold transition cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                عرض الوثائق ({pharmacyPayments.length})
                              </button>

                              <button
                                type="button"
                                onClick={() => handleViewPharmacyStats(pharmacy)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 rounded-xl text-[11px] font-bold transition cursor-pointer"
                              >
                                <BarChart3 className="w-3.5 h-3.5" />
                                عرض الإحصائيات
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* جدول الاشتراكات الخاصة المسجلة في subscriptions (للربط المباشر) */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl shadow-2xl">
            <div className="px-6 py-4 border-b border-[#1E3A5F] bg-[#0A192F]/80 rounded-t-3xl">
              <h3 className="text-sm font-black text-white">تراخيص الاشتراكات الخاصة (المنشآت والوحدات)</h3>
            </div>
            <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
              <table className="min-w-[900px] w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#071324] text-slate-400 border-b border-[#1E3A5F] uppercase tracking-wider text-[11px]">
                    <th className="py-4 px-6 font-bold">معرّف المنشأة</th>
                    <th className="py-4 px-6 font-bold">نوع الباقة</th>
                    <th className="py-4 px-6 font-bold">الحالة</th>
                    <th className="py-4 px-6 font-bold">صلاحية الترخيص</th>
                    <th className="py-4 px-6 font-bold text-center">الرابط السحابي</th>
                    <th className="py-4 px-6 font-bold text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A5F]/60">
                  {subscriptions
                    .filter(sub => sub.tenant_slug.includes('pharmacy') || sub.tenant_slug.includes('clinic') || (sub as any).tenant_type === 'PRIVATE')
                    .map((sub) => {
                      const isExpired = new Date(sub.trial_ends_at).getTime() < Date.now();
                      const planConfig = PLAN_CONFIG_MAP[sub.plan_type] || PLAN_CONFIG_MAP.TRIAL;

                      return (
                        <tr key={sub.id} className="hover:bg-[#162D50] transition">
                          <td className="py-4 px-6 font-mono font-bold text-white">
                            <div className="flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-[#C9A227]" />
                              <span className="text-sm">{sub.tenant_slug}</span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${planConfig.badgeColor}`}>
                              {planConfig.nameAr}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            {sub.status === "ACTIVE" ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">نشط</span>
                            ) : isExpired ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">منتهي</span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">تجريبي</span>
                            )}
                          </td>
                          <td className="py-4 px-6 font-mono text-slate-300">
                            {new Date(sub.trial_ends_at).toLocaleDateString("ar-YE")}
                          </td>
                          <td className="py-4 px-6 text-center">
                            <a
                              href={`${BASE_URL}/erp?tenant=${sub.tenant_slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 rounded-xl text-blue-300 hover:text-blue-200 transition text-[11px] font-bold"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> معاينة
                            </a>
                          </td>
                          <td className="py-4 px-6 text-center">
                            <button
                              onClick={() => openManageModal(sub)}
                              className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black rounded-xl shadow-md transition cursor-pointer text-xs"
                            >
                              إدارة الموظفين
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  {subscriptions.filter(sub => sub.tenant_slug.includes('pharmacy') || sub.tenant_slug.includes('clinic') || (sub as any).tenant_type === 'PRIVATE').length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 font-bold">
                        لا توجد اشتراكات منشآت خاصة مسجلة في جدول التراخيص حالياً.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          تبويب 3: الفواتير والمدفوعات (Billing)
          ======================================================== */}
      {activeMainTab === "billing" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
              <p className="text-xs text-slate-400 font-bold mb-1">إجمالي الإيرادات المحصلة</p>
              <h3 className="text-3xl font-black text-emerald-400 font-mono">
                ${billingKpis.totalRevenue.toLocaleString()} USD
              </h3>
            </div>
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg">
              <p className="text-xs text-slate-400 font-bold mb-1">عدد الفواتير الصادرة</p>
              <h3 className="text-3xl font-black text-white font-mono">{billingKpis.paidCount}</h3>
            </div>
          </div>

          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl shadow-2xl">
            <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
              <table className="min-w-[900px] w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#071324] text-slate-400 border-b border-[#1E3A5F] uppercase tracking-wider text-[11px]">
                    <th className="py-4 px-6 font-bold">رقم الفاتورة</th>
                    <th className="py-4 px-6 font-bold">المنشأة</th>
                    <th className="py-4 px-6 font-bold">الباقة والدورة</th>
                    <th className="py-4 px-6 font-bold text-center">المبلغ</th>
                    <th className="py-4 px-6 font-bold">رقم الحوالة والإشعار</th>
                    <th className="py-4 px-6 font-bold">تاريخ الدفع</th>
                    <th className="py-4 px-6 font-bold">صالح حتى</th>
                    <th className="py-4 px-6 font-bold text-center">الحالة</th>
                    <th className="py-4 px-6 font-bold text-center">طباعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A5F]/60">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-12 text-slate-400 font-bold">
                        لا توجد فواتير مسجلة في جدول payments بـ Supabase.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#162D50] transition">
                        <td className="py-4 px-6 font-mono font-bold text-emerald-400">
                          {p.invoice_number}
                        </td>
                        <td className="py-4 px-6 font-bold text-white">
                          <span className="px-2.5 py-1 rounded-lg bg-[#071324] border border-[#1E3A5F]">
                            {p.tenant_slug}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                            {p.plan_type} ({p.billing_cycle === "MONTHLY" ? "شهري" : "سنوي"})
                          </span>
                        </td>
                        <td className="py-4 px-6 text-center font-mono font-black text-sm text-emerald-400">
                          ${Number(p.amount).toFixed(2)} {p.currency}
                        </td>
                        <td className="py-4 px-6 font-mono text-slate-300">
                          {p.transfer_number ? (
                            <div className="space-y-1">
                              <span className="font-bold text-amber-300 block">{p.transfer_number}</span>
                              {p.receipt_url && (
                                <a 
                                  href={p.receipt_url} 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  className="text-emerald-400 hover:text-emerald-300 text-[10px] underline inline-block"
                                >
                                  عرض صورة الإشعار ↗
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>
                        <td className="py-4 px-6 font-mono text-slate-300 text-[11px]">
                          {new Date(p.created_at).toLocaleDateString("ar-YE")}
                        </td>
                        <td className="py-4 px-6 font-mono text-amber-300 text-[11px]">
                          {new Date(p.valid_until).toLocaleDateString("ar-YE")}
                        </td>
                        <td className="py-4 px-6 text-center">
                          {p.status?.toUpperCase() === "PAID" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
                              مدفوعة (PAID)
                            </span>
                          ) : p.status?.toUpperCase() === "REJECTED" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-400 text-xs font-bold border border-rose-500/20">
                              مرفوضة
                            </span>
                          ) : (
                            <div className="flex flex-col gap-2">
                              <button
                                type="button"
                                onClick={() => handleApprovePayment(p.id, p.tenant_slug, p.plan_type, p.billing_cycle)}
                                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs transition"
                              >
                                اعتماد الدفع
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectPayment(p.id, p.tenant_slug)}
                                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg text-xs transition"
                              >
                                رفض الطلب
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedPaymentDetails(p)}
                            className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-xs font-bold mt-2 transition block w-full"
                          >
                            عرض التفاصيل
                          </button>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <button
                            onClick={() => handlePrintInvoice(p)}
                            className="p-2 bg-[#0A192F] hover:bg-emerald-950/80 border border-[#1E3A5F] hover:border-emerald-500/50 text-slate-300 hover:text-emerald-300 rounded-xl transition cursor-pointer"
                            title="معاينة وطباعة الفاتورة"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          تبويب 3B-2: طلبات نشر المتاجر المستقل (StorePublishRequestsView)
          ======================================================== */}
      {activeMainTab === "store_publish_requests" && (
        <ModuleErrorBoundary moduleName="طلبات نشر المتاجر">
          <StorePublishRequestsView />
        </ModuleErrorBoundary>
      )}

      {/* ========================================================
          تبويب 3B-3: اعتماد وتوزيع التطبيقات (PWA / APK / QR)
          ======================================================== */}
      {activeMainTab === "app_distribution" && (
        <ModuleErrorBoundary moduleName="اعتماد وتوزيع التطبيقات">
          <OwnerAppDistributionTab onToast={showToast} />
        </ModuleErrorBoundary>
      )}

      {/* ========================================================
          تبويب 3B-4: دليل تشغيل واستخدام نظام الإنذار المدني
          ======================================================== */}
      {activeMainTab === "owner_guide" && (
        <ModuleErrorBoundary moduleName="دليل الإنذار المدني">
          <OwnerGuideTab onToast={showToast} />
        </ModuleErrorBoundary>
      )}

      {activeMainTab === "session_summary" && (
        <ModuleErrorBoundary moduleName="ملخص جلسة العمل">
          <OwnerSessionSummaryView onToast={showToast} />
        </ModuleErrorBoundary>
      )}

      {/* ========================================================
          تبويب 3B: إدارة المتاجر الإلكترونية (Storefronts)
          ======================================================== */}
      {activeMainTab === "stores" && (
        <div className="space-y-5">
          {/* شريط التبويبات الفرعية لإدارة المتاجر وطلبات النشر */}
          <div className="flex flex-wrap items-center gap-2 bg-[#112240] border border-[#1E3A5F] rounded-2xl p-2 w-fit">
            <button
              type="button"
              onClick={() => setStoresSubTab("LIST")}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                storesSubTab === "LIST"
                  ? "bg-[#C9A227] text-[#0A192F] font-black"
                  : "text-slate-300 hover:bg-[#0A192F]/70"
              }`}
            >
              <Store className="w-4 h-4" />
              <span>قائمة المتاجر ({storesList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStoresSubTab("PUBLISH_REQUESTS");
                fetchPublishRequests();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                storesSubTab === "PUBLISH_REQUESTS"
                  ? "bg-[#C9A227] text-[#0A192F] font-black"
                  : "text-slate-300 hover:bg-[#0A192F]/70"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>طلبات النشر</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                  publishRequests.length > 0
                    ? "bg-rose-600 text-white"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {publishRequests.length}
              </span>
            </button>
          </div>

          {storesSubTab === "PUBLISH_REQUESTS" ? (
            <ModuleErrorBoundary moduleName="طلبات نشر المتاجر">
              <StorePublishRequestsView />
            </ModuleErrorBoundary>
          ) : false ? (
            <div className="space-y-4">
              <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#C9A227]" />
                    <span>طلبات نشر المتاجر الإلكترونية (10$ / شهر)</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    مراجعة واعتماد أو رفض طلبات نشر المتاجر الواردة من المنشآت في جدول store_publish_requests.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fetchPublishRequests}
                  disabled={loadingPublishRequests}
                  className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] hover:border-[#C9A227] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingPublishRequests ? "animate-spin text-[#C9A227]" : ""}`} />
                  <span>تحديث الطلبات</span>
                </button>
              </div>

              {loadingPublishRequests ? (
                <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-10 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#C9A227] mx-auto mb-2" />
                  <span>جاري تحميل طلبات النشر المعلقة...</span>
                </div>
              ) : publishRequests.length === 0 ? (
                <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-10 text-center text-slate-400 text-xs space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                  <p className="font-bold text-slate-200">لا توجد طلبات نشر متاجر قيد الانتظار حالياً</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {publishRequests.map((req) => (
                    <div
                      key={req.id}
                      className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-4 shadow-lg"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-black text-white truncate">
                            {req.company_name || req.store_name || req.tenant_slug}
                          </h3>
                          <div className="text-xs font-mono text-[#C9A227] mt-0.5" dir="ltr">
                            tenant: {req.tenant_slug}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold shrink-0">
                          قيد المراجعة · {req.monthly_fee ?? 10}$/شهر
                        </span>
                      </div>

                      {req.notes && (
                        <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 text-xs text-slate-300 leading-relaxed">
                          {req.notes}
                        </div>
                      )}

                      <div className="text-[11px] text-slate-400 flex items-center justify-between pt-2 border-t border-[#1E3A5F]/60">
                        <span>
                          تاريخ الطلب: {new Date(req.created_at).toLocaleString("ar-YE")}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={processingPublishReqId === req.id}
                          onClick={() => handleApprovePublishRequest(req)}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>اعتماد</span>
                        </button>
                        <button
                          type="button"
                          disabled={processingPublishReqId === req.id}
                          onClick={() => {
                            setRejectPublishModalReq(req);
                            setRejectPublishReason("");
                          }}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/50 text-rose-300 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>رفض</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <Store className="w-5 h-5 text-[#C9A227]" />
                <span>إدارة المتاجر الإلكترونية المعزولة (Storefronts)</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                التحكم المباشر بأسماء المتاجر وأوصافها وحالة التفعيل من جدول store_settings.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={storesSearch}
                  onChange={(e) => setStoresSearch(e.target.value)}
                  placeholder="بحث باسم المتجر أو الرابط..."
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl py-2 pr-9 pl-3 text-xs text-white placeholder-slate-400 outline-none"
                />
              </div>
              <button
                type="button"
                onClick={fetchStores}
                disabled={loadingStores}
                className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] hover:border-[#C9A227] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStores ? "animate-spin text-[#C9A227]" : ""}`} />
                <span>تحديث</span>
              </button>
            </div>
          </div>

          {(() => {
            const q = storesSearch.trim().toLowerCase();
            const filteredStores = storesList.filter((s) => {
              if (!q) return true;
              return (
                s.company_name.toLowerCase().includes(q) ||
                s.tenant_slug.toLowerCase().includes(q) ||
                s.activity_desc.toLowerCase().includes(q)
              );
            });

            if (loadingStores) {
              return (
                <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-10 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#C9A227] mx-auto mb-2" />
                  <span>جاري تحميل المتاجر المسجلة...</span>
                </div>
              );
            }

            if (filteredStores.length === 0) {
              return (
                <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-10 text-center text-slate-400 text-xs space-y-2">
                  <Store className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="font-bold text-slate-200">لا توجد متاجر مطابقة في جدول store_settings</p>
                </div>
              );
            }

            return (
              <>
                {/* عرض البطاقات المتجاوب على الهاتف */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {filteredStores.map((store) => (
                    <div
                      key={store.tenant_slug}
                      className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3 shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-black text-white truncate">
                            {store.company_name}
                          </h3>
                          <div className="text-xs font-mono text-[#C9A227] mt-0.5" dir="ltr">
                            /shop/{store.tenant_slug}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                            store.is_store_active
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                          }`}
                        >
                          {store.is_store_active ? "نشط" : "معطل"}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                        {store.activity_desc || "بدون وصف مضاف"}
                      </p>

                      <div className="pt-2 border-t border-[#1E3A5F]/60 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditStoreModal(store)}
                          className="flex-1 py-2 px-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] hover:border-[#C9A227] text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#C9A227]" />
                          <span>تعديل</span>
                        </button>
                        <a
                          href={`/store-admin/${store.tenant_slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 px-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>لوحة المالك</span>
                        </a>
                        <a
                          href={`/shop/${store.tenant_slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 px-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center justify-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>المتجر</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>

                {/* عرض الجدول على الشاشات المتوسطة والكبيرة */}
                <div className="hidden md:block bg-[#112240] border border-[#1E3A5F] rounded-2xl shadow-lg">
                  <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
                    <table className="min-w-[900px] w-full text-right text-xs">
                      <thead className="bg-[#0A192F] border-b border-[#1E3A5F] text-slate-300 font-bold">
                        <tr>
                          <th className="py-3.5 px-4">اسم المنشأة</th>
                          <th className="py-3.5 px-4">الرابط (Slug)</th>
                          <th className="py-3.5 px-4">الوصف</th>
                          <th className="py-3.5 px-4 text-center">الحالة</th>
                          <th className="py-3.5 px-4 text-center">الإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A5F]/50 text-slate-200">
                        {filteredStores.map((store) => (
                          <tr key={store.tenant_slug} className="hover:bg-[#0A192F]/50 transition">
                            <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">
                              {store.company_name}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[#C9A227] whitespace-nowrap" dir="ltr">
                              /shop/{store.tenant_slug}
                            </td>
                            <td className="py-3.5 px-4 text-slate-300 max-w-md">
                              <div className="line-clamp-2">{store.activity_desc || "—"}</div>
                            </td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                  store.is_store_active
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                    : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                }`}
                              >
                                {store.is_store_active ? "نشط" : "معطل"}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditStoreModal(store)}
                                  className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A5F] hover:border-[#C9A227] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-[#C9A227]" />
                                  <span>تعديل</span>
                                </button>
                                <a
                                  href={`/store-admin/${store.tenant_slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black inline-flex items-center gap-1.5"
                                >
                                  <Sliders className="w-3.5 h-3.5" />
                                  <span>لوحة المالك</span>
                                </a>
                                <a
                                  href={`/shop/${store.tenant_slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>زيارة المتجر</span>
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            );
          })()}
            </>
          )}
        </div>
      )}

      {/* ========================================================
          تبويب 4: الخزينة والمالية (Finance)
          ======================================================== */}
      {activeMainTab === "finance" && (
        <PlatformFinanceTab payments={payments} onToast={showToast} />
      )}

      {/* ========================================================
          تبويب 5: وحدات النظام (System Modules)
          ======================================================== */}
      {activeMainTab === "modules" && (
        <SystemModulesTab tenants={subscriptions} onToast={showToast} />
      )}

      {/* ========================================================
          تبويب 5-1: إدارة تطبيقات الوحدات المخصصة (34 وحدة)
          ======================================================== */}
      {activeMainTab === "module-apps" && (
        <ModuleAppsManager
          activeSlug={activeSlug}
          activeBranchId={activeBranchId || ""}
        />
      )}

      {/* ========================================================
          تبويب 5A: الوحدات والنقاط (system_modules)
          ======================================================== */}
      {activeMainTab === "modules_points" && (
        <ModulesPointsTab onToast={showToast} onAudit={logAudit} />
      )}

      {/* ========================================================
          تبويب 5A-2: رصيد النقاط للمنشآت (tenant_points_balance)
          ======================================================== */}
      {activeMainTab === "points_balance" && (
        <TenantPointsBalanceTab
          tenants={subscriptions}
          onToast={showToast}
          onAudit={logAudit}
        />
      )}

      {/* ========================================================
          تبويب 5A-3: إدارة كلمات المرور المؤقتة (portal_password_overrides)
          ======================================================== */}
      {activeMainTab === "passwords" && (
        <PasswordManagementView
          tenants={subscriptions}
          onToast={showToast}
          onAudit={logAudit}
        />
      )}

      {/* ========================================================
          تبويب 5B: إدارة الباقات والشروط والأحكام (Plan Policies)
          ======================================================== */}
      {activeMainTab === "plan_policies" && (
        <PlanPoliciesTab onToast={showToast} />
      )}

      {/* ========================================================
          تبويب 5C: دليل الروابط السريعة (Quick Links)
          ======================================================== */}
      {activeMainTab === "quick_links" && (
        <QuickLinksTab
          tenants={subscriptions}
          onToast={showToast}
          onGenerateToken={handleGenerateOrRotateTenantToken}
        />
      )}

      {/* ========================================================
          تبويب 6: سجل التدقيق (Admin Audit Log)
          ======================================================== */}
      {activeMainTab === "audit" && (
        <AdminAuditLogTab onToast={showToast} />
      )}

      {/* ========================================================
          تبويب 7: الإعدادات الأمنية (Security Settings)
          ======================================================== */}
      {activeMainTab === "security" && (
        <SecuritySettingsTab onToast={showToast} />
      )}

      {/* ========================================================
          تبويب 8: التخزين والنسخ الاحتياطي (Storage & Backup)
          ======================================================== */}
      {activeMainTab === "storage" && (
        <SystemBackupPanel onToast={showToast} />
      )}

      {/* ========================================================
          تبويب 8B: الربط السحابي الخارجي (Huawei / Alibaba / Tencent)
          ======================================================== */}
      {activeMainTab === "cloud_sync" && (
        <ExternalCloudDbTab subscriptions={subscriptions} onToast={showToast} />
      )}

      {/* ========================================================
          تبويب 8C: الخريطة المستندية الشاملة للنظام (معزول للمالك)
          ======================================================== */}
      {activeMainTab === "project_map" && (
        <Suspense
          fallback={
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-2xl text-center py-12 text-[#C9A227] font-bold">
              جاري تحميل الخريطة...
            </div>
          }
        >
          <ProjectMapViewer />
        </Suspense>
      )}

      {/* ========================================================
          تبويب إدارة الموقع التسويقي (Marketing CMS)
          ======================================================== */}
      {activeMainTab === "marketing" && <MarketingAdminView />}

      {/* ========================================================
          تبويب إدارة المستخدمين والأدوار والصلاحيات الموحدة للمنشآت
          ======================================================== */}
      {activeMainTab === "users_roles" && (
        <UnifiedUsersRolesView
          isOwnerMode
          onUsersChanged={() => void fetchData()}
          tenantOptions={Array.from(
            [
              ...subscriptions.map((s) => ({
                slug: String(s.tenant_slug || "").trim().toLowerCase(),
                name: String((s as any).tenant_name || s.tenant_slug || "").trim(),
              })),
              ...privatePharmacies.map((ph) => ({
                slug: String(ph.tenant_slug || "").trim().toLowerCase(),
                name: String(ph.pharmacy_name || ph.tenant_slug || "").trim(),
              })),
            ]
              .filter((item) => Boolean(item.slug))
              .reduce((map, item) => {
                if (!map.has(item.slug)) map.set(item.slug, item);
                return map;
              }, new Map<string, { slug: string; name: string }>())
              .values()
          )}
        />
      )}

      {/* ========================================================
          تبويب 1B: طلبات التسجيل الواردة من الموقع (Registration Requests)
          ======================================================== */}
      {activeMainTab === "registrations" && (
        <div className="space-y-6">
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <span>طلبات التسجيل الواردة من الموقع التسويقي</span>
                <span className="text-xs px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold tabular-nums">
                  {pendingRegistrationsCount} طلب قيد الانتظار
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                عند اعتماد أي طلب، يتم إنشاء المنشأة تلقائياً في جدول tenants وتفعيل اشتراكها في subscriptions بالباقة المطلوبة.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {regTableMissing && (
                <button
                  type="button"
                  onClick={() => setShowRegSql((prev) => !prev)}
                  className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold cursor-pointer"
                >
                  {showRegSql ? "إخفاء كود SQL" : "كود SQL لجدول registration_requests"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  void fetchRegistrationRequests();
                  void fetchStoreSignupRequests();
                }}
                disabled={loadingRegistrations || loadingStoreSignups}
                className="px-4 py-2 rounded-xl bg-[#071324] border border-[#1E3A5F] text-slate-200 hover:text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingRegistrations || loadingStoreSignups ? "animate-spin text-amber-400" : ""}`} />
                <span>تحديث الطلبات</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMainTab("app_distribution")}
                className="px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-amber-400 text-[#0A192F] text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>اعتماد وتوزيع التطبيقات</span>
              </button>
            </div>
          </div>

          {showRegSql && (
            <div className="bg-[#071324] border border-amber-500/40 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-300">
                  نفّذ هذا الكود في Supabase SQL Editor لتخزين طلبات التسجيل سحابياً:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(REGISTRATION_REQUESTS_TABLE_SQL);
                    showToast("success", "تم نسخ كود SQL لجدول registration_requests");
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black cursor-pointer"
                >
                  نسخ SQL
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 font-mono text-[11px] overflow-x-auto" dir="ltr">
                {REGISTRATION_REQUESTS_TABLE_SQL}
              </pre>
            </div>
          )}

          {/* Filters */}
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                placeholder="بحث باسم المنشأة، المدير، الهاتف أو رقم الطلب..."
                className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
              {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setRegStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                    regStatusFilter === st
                      ? "bg-[#C9A227] text-slate-950"
                      : "bg-[#071324] text-slate-300 border border-[#1E3A5F]"
                  }`}
                >
                  {st === "ALL"
                    ? "الكل"
                    : st === "PENDING"
                    ? "قيد الانتظار"
                    : st === "APPROVED"
                    ? "معتمد"
                    : "مرفوض"}
                </button>
              ))}
            </div>
          </div>

          {/* طلبات التسجيل الجديدة من نموذج التسجيل الموحد (store_publish_requests) */}
          <div className="bg-[#112240] border border-[#C9A227]/35 rounded-3xl shadow-2xl">
            <div className="px-5 py-4 bg-[#071324] border-b border-[#1E3A5F] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C9A227]" />
                <h3 className="text-sm font-black text-white">
                  طلبات التسجيل والاشتراك المباشر (/marketing/signup)
                </h3>
                <span className="px-2 py-0.5 rounded-lg bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/35 text-[11px] font-bold tabular-nums">
                  {filteredStoreSignupRequests.length}
                </span>
              </div>
              <span className="text-[11px] text-slate-400">
                تظهر الطلبات فوراً بالأحدث أولاً وتُفعّل في التوزيع تلقائياً عند الاعتماد
              </span>
            </div>

            <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
              <table className="min-w-[900px] w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A5F] text-[11px]">
                    <th className="py-3.5 px-4 font-bold">المنشأة والمعرّف</th>
                    <th className="py-3.5 px-4 font-bold">النظام / النوع</th>
                    <th className="py-3.5 px-4 font-bold">التواصل</th>
                    <th className="py-3.5 px-4 font-bold">الباقة والمبلغ</th>
                    <th className="py-3.5 px-4 font-bold">الحالة</th>
                    <th className="py-3.5 px-4 font-bold text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A5F]/60">
                  {loadingStoreSignups ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400 font-bold">
                        جاري تحميل طلبات التسجيل الواردة...
                      </td>
                    </tr>
                  ) : filteredStoreSignupRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400 font-bold">
                        لا توجد طلبات واردة في store_publish_requests مطابقة للفلتر الحالي.
                      </td>
                    </tr>
                  ) : (
                    filteredStoreSignupRequests.map((req) => {
                      const statusLower = String(req.status || "pending").toLowerCase();
                      const isPending = statusLower === "pending";
                      const isBusy = storeSignupBusyId === req.id;
                      const entityLabels: Record<string, string> = {
                        tenant: "🏢 منشأة عامة",
                        pharmacy: "💊 صيدلية",
                        pro_trader: "🏪 تاجر محترف",
                        qat_farmer: "🌿 مزارع قات",
                        civil_defense: "🛡️ الإنذار المدني",
                      };
                      const entityBadge =
                        entityLabels[(req.entity_type || "tenant").toLowerCase()] ||
                        req.entity_type ||
                        "🏢 منشأة عامة";

                      return (
                        <tr key={`spr-${req.id}`} className="hover:bg-[#162D50] transition">
                          <td className="py-3.5 px-4">
                            <div className="font-black text-white text-sm">
                              {req.tenant_name || req.tenant_slug}
                            </div>
                            <div className="text-[11px] font-mono text-amber-300" dir="ltr">
                              {req.tenant_slug}
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {req.request_date || req.created_at
                                ? new Date(req.request_date || req.created_at || "").toLocaleString("ar-YE")
                                : "-"}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-block px-2.5 py-1 rounded-lg bg-[#071324] border border-[#1E3A5F] text-slate-200 font-bold text-[11px]">
                              {entityBadge}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-[11px] text-blue-300 font-mono">
                              {req.email || "—"}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono" dir="ltr">
                              {req.phone || "—"}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-white">
                              {req.plan_name_ar || req.plan_type || "—"}
                            </div>
                            <div className="text-[11px] font-mono text-emerald-400 font-bold">
                              {req.amount_usd != null ? `$${Number(req.amount_usd).toFixed(0)} / شهر` : "—"}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                isPending
                                  ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                  : statusLower === "approved"
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                  : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                              }`}
                            >
                              {isPending
                                ? "قيد الانتظار"
                                : statusLower === "approved"
                                ? "معتمد ومفعّل"
                                : "مرفوض"}
                            </span>
                            {req.rejection_reason && statusLower === "rejected" && (
                              <div className="text-[10px] text-rose-300 mt-1 max-w-[180px] truncate">
                                {req.rejection_reason}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {isPending ? (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy || storeSignupBusyId !== null}
                                  onClick={() => void handleApproveStoreSignupRequest(req)}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{isBusy ? "جاري التفعيل..." : "✅ اعتماد وتفعيل"}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy || storeSignupBusyId !== null}
                                  onClick={() => {
                                    setStoreRejectTarget(req);
                                    setStoreRejectReason("");
                                  }}
                                  className="px-3 py-1.5 bg-rose-600/80 hover:bg-rose-600 text-white rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>❌ رفض</span>
                                </button>
                              </div>
                            ) : statusLower === "approved" ? (
                              <button
                                type="button"
                                onClick={() => setActiveMainTab("app_distribution")}
                                className="px-3 py-1.5 bg-[#071324] hover:bg-slate-800 border border-[#C9A227]/40 text-[#C9A227] rounded-xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>عرض في التوزيع</span>
                              </button>
                            ) : (
                              <span className="text-slate-500 text-[11px]">مرفوض</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Requests Table */}
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl shadow-2xl">
            <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
              <table className="min-w-[900px] w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#071324] text-slate-400 border-b border-[#1E3A5F] text-[11px]">
                    <th className="py-4 px-5 font-bold">رقم الطلب</th>
                    <th className="py-4 px-5 font-bold">المنشأة والمدينة</th>
                    <th className="py-4 px-5 font-bold">المدير والتواصل</th>
                    <th className="py-4 px-5 font-bold">الباقة المطلوبة</th>
                    <th className="py-4 px-5 font-bold">الحالة</th>
                    <th className="py-4 px-5 font-bold text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A5F]/60">
                  {filteredRegistrationRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">
                        لا توجد طلبات تسجيل مطابقة للفلتر الحالي.
                      </td>
                    </tr>
                  ) : (
                    filteredRegistrationRequests.map((req) => {
                      const planKey = normalizePlanKey(req.planType || "TRIAL");
                      const planMeta = PLANS_CONFIG[planKey];
                      return (
                        <tr key={req.id} className="hover:bg-[#162D50] transition">
                          <td className="py-4 px-5 font-mono font-bold text-amber-400">
                            <div>{req.requestNumber}</div>
                            <div className="text-[10px] text-slate-500 font-sans mt-0.5">
                              {new Date(req.createdAt).toLocaleDateString("ar-YE")}
                            </div>
                          </td>
                          <td className="py-4 px-5">
                            <div className="font-black text-white text-sm">{req.companyNameAr}</div>
                            <div className="text-[11px] text-slate-400">{req.address || "اليمن"}</div>
                          </td>
                          <td className="py-4 px-5">
                            <div className="font-bold text-slate-200">{req.contactName}</div>
                            <div className="text-[11px] text-slate-400 font-mono" dir="ltr">
                              {req.phone}
                            </div>
                            <div className="text-[11px] text-blue-300 font-mono">{req.email}</div>
                          </td>
                          <td className="py-4 px-5">
                            <span className="inline-block px-2.5 py-1 rounded-lg bg-[#071324] border border-[#1E3A5F] text-white font-bold">
                              {planMeta?.nameAr || planKey}
                            </span>
                          </td>
                          <td className="py-4 px-5">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                req.status === "PENDING"
                                  ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                  : req.status === "APPROVED"
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                  : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                              }`}
                            >
                              {req.status === "PENDING"
                                ? "قيد الانتظار"
                                : req.status === "APPROVED"
                                ? "معتمد ومفعّل"
                                : "مرفوض"}
                            </span>
                            {req.approvedSlug && (
                              <div className="text-[10px] text-emerald-300 font-mono mt-1">
                                ?tenant={req.approvedSlug}
                              </div>
                            )}
                          </td>
                          <td className="py-4 px-5 text-center">
                            {req.status === "PENDING" ? (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openApproveRegistrationModal(req)}
                                  disabled={processingRegId === req.id}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>اعتماد وتفعيل</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectModalReq(req);
                                    setRejectRegReason("");
                                  }}
                                  disabled={processingRegId === req.id}
                                  className="px-3 py-1.5 bg-rose-600/80 hover:bg-rose-600 text-white rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>رفض</span>
                                </button>
                              </div>
                            ) : req.approvedSlug ? (
                              <button
                                type="button"
                                onClick={() => copyTenantLink(req.approvedSlug!, "login")}
                                className="px-3 py-1.5 bg-[#071324] hover:bg-slate-800 border border-[#1E3A5F] text-slate-200 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5 text-amber-400" />
                                <span>نسخ رابط الدخول</span>
                              </button>
                            ) : (
                              <span className="text-slate-500 text-[11px]">
                                {req.rejectionReason || "تمت المعالجة"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal: رفض طلب التسجيل الجديد (store_publish_requests) */}
      {storeRejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3">
              <h3 className="text-base font-black text-white">
                رفض طلب ({storeRejectTarget.tenant_name || storeRejectTarget.tenant_slug})
              </h3>
              <button
                type="button"
                onClick={() => setStoreRejectTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmRejectStoreSignup} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1.5">سبب الرفض *</label>
                <textarea
                  rows={3}
                  value={storeRejectReason}
                  onChange={(e) => setStoreRejectReason(e.target.value)}
                  placeholder="أدخل سبب رفض الطلب..."
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-3 text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={storeSignupBusyId === storeRejectTarget.id}
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 text-white font-black rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {storeSignupBusyId === storeRejectTarget.id ? "جاري الرفض..." : "تأكيد رفض الطلب"}
                </button>
                <button
                  type="button"
                  onClick={() => setStoreRejectTarget(null)}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: اعتماد طلب التسجيل وإنشاء المنشأة + الاشتراك */}
      {approveModalReq && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span>اعتماد وتفعيل منشأة جديدة</span>
              </h3>
              <button
                type="button"
                onClick={() => setApproveModalReq(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmApproveRegistration} className="space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-[#071324] border border-[#1E3A5F] space-y-1">
                <div className="font-black text-white text-sm">{approveModalReq.companyNameAr}</div>
                <div className="text-slate-400">
                  المدير: {approveModalReq.contactName} | {approveModalReq.email}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">معرف المنشأة (Slug)</label>
                <input
                  type="text"
                  value={approveSlugInput}
                  onChange={(e) => setApproveSlugInput(e.target.value)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono text-sm focus:outline-none focus:border-[#C9A227]"
                  dir="ltr"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">
                  كلمة مرور حساب المدير (Tenant User)
                </label>
                <input
                  type="text"
                  value={approvePasswordInput}
                  onChange={(e) => setApprovePasswordInput(e.target.value)}
                  placeholder={
                    isHashedPassword(approveModalReq.password)
                      ? "كلمة المرور المشفرة محفوظة من التسجيل (اتركها فارغة للإبقاء عليها)"
                      : "تُجلب تلقائياً من نموذج التسجيل أو أدخل كلمة مرور"
                  }
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono text-sm focus:outline-none focus:border-[#C9A227]"
                  dir="ltr"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">الباقة المفعّلة</label>
                  <select
                    value={approvePlanInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const val: PlanType =
                        raw.toLowerCase() === "pro_trader_suite"
                          ? "pro_trader_suite"
                          : normalizePlanKey(raw);
                      setApprovePlanInput(val);
                      setApproveDaysInput(val === "TRIAL" ? 14 : 365);
                    }}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-bold focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="SHOP">باقة المحل (SHOP)</option>
                    <option value="TRIAL">تجريبية (TRIAL)</option>
                    <option value="BASIC">الأساسية (BASIC)</option>
                    <option value="PRO">الاحترافية (PRO)</option>
                    <option value="pro_trader_suite">نظام التاجر المحترف (pro_trader_suite)</option>
                    <option value="ENTERPRISE">المؤسسية (ENTERPRISE)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">مدة الصلاحية (أيام)</label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={approveDaysInput}
                    onChange={(e) => setApproveDaysInput(Number(e.target.value))}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-[#C9A227]"
                    required
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="submit"
                  disabled={processingRegId === approveModalReq.id}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl cursor-pointer"
                >
                  {processingRegId === approveModalReq.id
                    ? "جاري الإنشاء والتفعيل..."
                    : "اعتماد وإنشاء المنشأة والاشتراك"}
                </button>
                <button
                  type="button"
                  onClick={() => setApproveModalReq(null)}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: رفض طلب التسجيل */}
      {rejectModalReq && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3">
              <h3 className="text-base font-black text-white">
                رفض طلب التسجيل ({rejectModalReq.requestNumber})
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalReq(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRejectRegistration} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1.5">سبب الرفض</label>
                <textarea
                  rows={3}
                  value={rejectRegReason}
                  onChange={(e) => setRejectRegReason(e.target.value)}
                  placeholder="أدخل سبب رفض الطلب..."
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-3 text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={processingRegId === rejectModalReq.id}
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 text-white font-black rounded-xl cursor-pointer"
                >
                  تأكيد رفض الطلب
                </button>
                <button
                  type="button"
                  onClick={() => setRejectModalReq(null)}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          Modal: تسجيل منشأة جديدة
          ======================================================== */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3 mb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-emerald-400" />
                تسجيل منشأة جديدة
              </h3>
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTenant} className="space-y-3.5 text-xs max-h-[75vh] overflow-y-auto pr-1">
              <div>
                <label className="font-bold text-slate-300 block mb-1">اسم المنشأة (بالعربية) *</label>
                <input
                  type="text"
                  placeholder="مثال: شركة البدر التجارية"
                  value={newNameAr}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewNameAr(val);
                    if (!isSlugManuallyEdited) {
                      setNewSlug(val.trim() ? buildSafeTenantSlug(val) : "");
                    }
                  }}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227] text-sm"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1 flex items-center justify-between">
                  <span>معرف المنشأة في الرابط (Slug تلقائي)</span>
                  <span className="text-[10px] text-emerald-400 font-normal">آمن للمتصفح والطباعة</span>
                </label>
                <input
                  type="text"
                  placeholder="مثال: shrk-albdr-altjaryh"
                  value={newSlug}
                  onChange={(e) => {
                    setIsSlugManuallyEdited(true);
                    setNewSlug(e.target.value);
                  }}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono text-sm"
                  required
                />
                {newSlug && (
                  <p className="text-[10px] text-amber-300/90 mt-1 font-mono" dir="ltr">
                    ?tenant={buildSafeTenantSlug(newSlug)}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    placeholder="+967 770 000 000"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">الرقم الضريبي</label>
                  <input
                    type="text"
                    placeholder="300000000000003"
                    value={newTaxNumber}
                    onChange={(e) => setNewTaxNumber(e.target.value)}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono"
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">العنوان</label>
                <input
                  type="text"
                  placeholder="المدينة - الشارع - المبنى"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1 flex items-center justify-between">
                  <span>البريد الإلكتروني للمدير (Admin Email)</span>
                  <span className="text-red-400 font-semibold">* إلزامي</span>
                </label>
                <input
                  type="email"
                  placeholder="admin@company.com"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono text-sm"
                  required
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  سيتم تعيين هذا البريد كمدير للمنشأة (TENANT_ADMIN) ليتمكن من تسجيل الدخول فوراً.
                </p>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">الباقة المختارة</label>
                <select
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value as PlanType)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="SHOP">باقة المحل (Shop) - 5 نقاط FUE</option>
                  <option value="TRIAL">تجريبية (Trial) - 5 نقاط FUE</option>
                  <option value="BASIC">الأساسية (Basic) - 10 نقاط FUE</option>
                  <option value="PRO">الاحترافية (Pro) - 25 نقطة FUE</option>
                  <option value="pro_trader_suite">نظام التاجر المحترف (pro_trader_suite) - 10,000 نقطة</option>
                  <option value="ENTERPRISE">المؤسسية (Enterprise) - 60 نقطة FUE</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">فترة الصلاحية (بالأيام)</label>
                <input
                  type="number"
                  min="1"
                  max="3650"
                  value={newDays}
                  onChange={(e) => setNewDays(Number(e.target.value))}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono"
                  required
                />
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg transition cursor-pointer"
                >
                  {isCreating ? "جاري التسجيل..." : "تأكيد تسجيل المنشأة"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          Modal: إدارة موظفي المنشأة بنقاط FUE
          ======================================================== */}
      {manageModalOpen && activeTenant && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-3xl p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-4 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  إدارة مستخدمي: <span className="text-[#C9A227] font-mono">{activeTenant.tenant_slug}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  الباقة: {activeTenant.plan_type} | سقف النقاط: {activeTenant.max_points} FUE
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyTenantLink(activeTenant.tenant_slug, "login")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#071324] hover:bg-slate-800 border border-[#1E3A5F] rounded-xl text-xs text-slate-300 hover:text-white transition cursor-pointer"
                  title={`نسخ رابط الدخول: ${BASE_URL}/erp?tenant=${activeTenant.tenant_slug}`}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">نسخ رابط الدخول</span>
                </button>
                <a
                  href={`${BASE_URL}/erp?tenant=${activeTenant.tenant_slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 rounded-xl text-xs font-bold text-blue-300 hover:text-blue-200 transition cursor-pointer"
                  title={`معاينة النظام: ${BASE_URL}/erp?tenant=${activeTenant.tenant_slug}`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>معاينة النظام</span>
                </a>
                <button type="button" onClick={() => setManageModalOpen(false)} className="text-slate-400 hover:text-white p-2 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* مؤشر رصيد النقاط FUE */}
            <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-4 mb-5">
              <div className="flex items-center justify-between text-xs font-bold mb-2">
                <span className="text-slate-300">رصيد نقاط الاستخدام الموحد (SAP FUE):</span>
                <span className="font-mono text-[#C9A227] font-black">
                  {activeTenantPoints.used} / {activeTenantPoints.max} نقطة مستهلكة ({activeTenantPoints.percentage}%)
                </span>
              </div>
              <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    activeTenantPoints.percentage > 90
                      ? "bg-red-500"
                      : activeTenantPoints.percentage > 70
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${activeTenantPoints.percentage}%` }}
                />
              </div>
            </div>

            {/* نموذج إضافة موظف */}
            <form onSubmit={handleAddUser} className="bg-[#071324] border border-[#1E3A5F]/70 rounded-2xl p-4 mb-5 space-y-3 shadow-inner">
              <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-400" />
                إضافة مستخدم جديد:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <input
                  type="text"
                  placeholder="اسم الموظف..."
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="w-full bg-[#112240] border border-[#1E3A5F]/60 rounded-xl p-2.5 text-white focus:outline-none focus:ring-2 focus:ring-[#0057D2]/50 focus:border-[#0057D2] transition-all"
                  required
                />
                <input
                  type="email"
                  placeholder="البريد الإلكتروني..."
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="w-full bg-[#112240] border border-[#1E3A5F]/60 rounded-xl p-2.5 text-white focus:outline-none focus:ring-2 focus:ring-[#0057D2]/50 focus:border-[#0057D2] transition-all font-mono"
                  required
                />
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as RoleKey)}
                  className="w-full bg-[#112240] border border-[#1E3A5F]/60 rounded-xl p-2.5 text-white focus:outline-none focus:ring-2 focus:ring-[#0057D2]/50 focus:border-[#0057D2] transition-all cursor-pointer"
                >
                  {Object.entries(ROLE_WEIGHTS).map(([roleKey, conf]) => (
                    <option key={roleKey} value={roleKey}>
                      {conf.nameAr} ({conf.weight} نقطة)
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isAddingUser}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 hover:shadow-[0_0_18px_rgba(16,185,129,0.5)] text-white font-bold rounded-xl transition-all duration-200 text-xs active:scale-95 cursor-pointer"
                >
                  {isAddingUser ? "جاري الإضافة..." : "+ إضافة الموظف"}
                </button>
              </div>
            </form>

            {/* جدول الموظفين */}
            <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl">
              <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
                <table className="min-w-[900px] w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-[#1E3A5F] text-slate-400 text-[11px]">
                      <th className="py-2.5 px-4 font-bold">الاسم</th>
                      <th className="py-2.5 px-4 font-bold">البريد الإلكتروني</th>
                      <th className="py-2.5 px-4 font-bold">الدور</th>
                      <th className="py-2.5 px-4 font-bold text-center">النقاط</th>
                      <th className="py-2.5 px-4 font-bold text-center">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A5F]/40">
                    {usersLoading ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          جاري تحميل الموظفين...
                        </td>
                      </tr>
                    ) : tenantUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          لا يوجد موظفون مسجلون في هذه المنشأة حالياً.
                        </td>
                      </tr>
                    ) : (
                      tenantUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-[#112240] transition">
                          <td className="py-2.5 px-4 font-bold text-white">{u.name}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-300">{u.email}</td>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                              {ROLE_WEIGHTS[u.role]?.nameAr || u.role}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center font-mono font-bold text-[#C9A227]">{u.points}</td>
                          <td className="py-2.5 px-4 text-center">
                            <button
                              onClick={() => handleDeleteUser(u.id, u.name, u.points)}
                              className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/20 rounded-lg transition"
                              title="حذف الموظف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          Modal: تسجيل دفعة جديدة
          ======================================================== */}
      {isPaymentModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3 mb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-400" />
                تسجيل دفعة واشتراك جديد
              </h3>
              <button type="button" onClick={() => setIsPaymentModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1">المنشأة المستفيدة (العامة والخاصة)</label>
                <select
                  value={payTenant}
                  onChange={(e) => setPayTenant(e.target.value)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-emerald-500"
                  required
                >
                  <option value="">-- اختر المنشأة --</option>
                  {subscriptions.map((s) => (
                    <option key={`sub-${s.tenant_slug}`} value={s.tenant_slug}>
                      {s.tenant_slug} ({s.plan_type})
                    </option>
                  ))}
                  {privatePharmacies
                    .filter((ph) => !subscriptions.some((s) => s.tenant_slug === ph.tenant_slug))
                    .map((ph) => (
                      <option key={`ph-${ph.tenant_slug}`} value={ph.tenant_slug}>
                        {ph.pharmacy_name} — [{ph.tenant_slug}] (منشأة خاصة)
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">نوع الباقة</label>
                <select
                  value={payPlan}
                  onChange={(e) => {
                    const nextPlan = e.target.value as PlanType;
                    setPayPlan(nextPlan);
                    const cfg = PLAN_CONFIG_MAP[nextPlan];
                    if (cfg) setPayAmount(payCycle === "YEARLY" ? cfg.yearly : cfg.monthly);
                  }}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="SHOP">باقة المحل (Shop) - 1,000 نقطة FUE</option>
                  <option value="STARTER">الباقة التأسيسية (Starter) - 5,000 نقطة FUE</option>
                  <option value="PRO">الاحترافية (Pro) - 25,000 نقطة FUE</option>
                  <option value="pro_trader_suite">نظام التاجر المحترف (pro_trader_suite) - 10,000 نقطة</option>
                  <option value="ENTERPRISE">المؤسسية الشاملة (Enterprise) - 100,000 نقطة FUE</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">دورة الفوترة</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPayCycle("MONTHLY");
                      const cfg = PLAN_CONFIG_MAP[payPlan];
                      if (cfg) setPayAmount(cfg.monthly);
                    }}
                    className={`p-2.5 rounded-xl font-bold border transition ${
                      payCycle === "MONTHLY"
                        ? "bg-emerald-600 text-white border-emerald-500 shadow-md"
                        : "bg-[#071324] text-slate-400 border-[#1E3A5F]"
                    }`}
                  >
                    شهرية
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPayCycle("YEARLY");
                      const cfg = PLAN_CONFIG_MAP[payPlan];
                      if (cfg) setPayAmount(cfg.yearly);
                    }}
                    className={`p-2.5 rounded-xl font-bold border transition ${
                      payCycle === "YEARLY"
                        ? "bg-emerald-600 text-white border-emerald-500 shadow-md"
                        : "bg-[#071324] text-slate-400 border-[#1E3A5F]"
                    }`}
                  >
                    سنوية
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">المبلغ ($)</label>
                  <input
                    type="number"
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-emerald-400 font-mono font-bold focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">صالحة حتى</label>
                  <input
                    type="date"
                    value={payValidUntil}
                    onChange={(e) => setPayValidUntil(e.target.value)}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">رقم الحوالة / المرجع (اختياري)</label>
                  <input
                    type="text"
                    value={payTransferNumber}
                    onChange={(e) => setPayTransferNumber(e.target.value)}
                    placeholder="مثال: TR-984512"
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">حالة الدفعة</label>
                  <select
                    value={payStatus}
                    onChange={(e) => setPayStatus(e.target.value as "PAID" | "PENDING")}
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="PAID">مدفوعة ومعتمدة (PAID)</option>
                    <option value="PENDING">قيد المراجعة (PENDING)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">رابط وثيقة / صورة الإشعار (اختياري)</label>
                <input
                  type="text"
                  value={payReceiptUrl}
                  onChange={(e) => setPayReceiptUrl(e.target.value)}
                  placeholder="https://... أو اتركه فارغاً"
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-emerald-500"
                  dir="ltr"
                />
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="submit"
                  disabled={isRecordingPayment}
                  className="flex-1 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-xl shadow-lg transition"
                >
                  {isRecordingPayment ? "جاري الإصدار..." : "تأكيد الدفع وإصدار الفاتورة"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          Modal: معاينة وطباعة الفاتورة الرسمية (SAP Fiori)
          ======================================================== */}
      {invoiceToPrint && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#071324] border border-amber-500/40 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain p-6 sm:p-8 shadow-2xl text-right relative">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-4 mb-6 print:hidden">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#C9A227]" />
                <h3 className="text-base font-black text-white">معاينة الفاتورة الضريبية الرسمية</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => universalPrint("official-tax-invoice")}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة الآن (Print)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceToPrint(null)}
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-white text-slate-900 p-6 sm:p-8 rounded-2xl shadow-inner border border-slate-200" id="official-tax-invoice">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-5 mb-5">
                <div>
                  <h2 className="text-xl font-black text-[#0A2540]">منظومة MeDo ERP السحابية</h2>
                  <p className="text-xs text-slate-600 mt-1">شركة ميدو تك للأنظمة والحلول التقنية المحدودة</p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    الرقم الضريبي: 300184920400003 | صنعاء - شارع الستين
                  </p>
                </div>
                <div className="text-left font-mono">
                  <div className="text-xs font-bold text-amber-700 uppercase">فاتورة ضريبية رسمية</div>
                  <div className="text-lg font-black text-[#0A2540]">{invoiceToPrint.invoice_number}</div>
                  <div className="text-[10px] text-slate-500">
                    التاريخ: {new Date(invoiceToPrint.created_at).toLocaleDateString("ar-YE")}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block text-[10px] font-bold">فاتورة إلى العميل:</span>
                  <span className="text-sm font-black text-[#0A2540] block">{invoiceToPrint.tenant_slug}</span>
                </div>
                <div className="text-left">
                  <span className="text-slate-500 block text-[10px] font-bold">حالة السداد:</span>
                  <span className="inline-block mt-0.5 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                    تم السداد بالكامل (PAID)
                  </span>
                </div>
              </div>

              <table className="w-full text-right text-xs mb-6 border border-slate-200">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                    <th className="py-2.5 px-4 font-bold">الوصف</th>
                    <th className="py-2.5 px-4 font-bold text-center">الدورة</th>
                    <th className="py-2.5 px-4 font-bold text-left">المبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-3 px-4">اشتراك سحابي ترخيص {invoiceToPrint.plan_type}</td>
                    <td className="py-3 px-4 text-center font-bold">
                      {invoiceToPrint.billing_cycle === "MONTHLY" ? "شهري" : "سنوي"}
                    </td>
                    <td className="py-3 px-4 text-left font-mono font-bold text-slate-900">
                      ${Number(invoiceToPrint.amount).toFixed(2)} {invoiceToPrint.currency}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-black text-slate-900 border-t-2 border-slate-900">
                    <td colSpan={2} className="py-3 px-4 text-left">الإجمالي النهائي:</td>
                    <td className="py-3 px-4 text-left font-mono text-base text-emerald-700">
                      ${Number(invoiceToPrint.amount).toFixed(2)} {invoiceToPrint.currency}
                    </td>
                  </tr>
                </tfoot>
              </table>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200 text-[11px] text-slate-500">
                <div>
                  <p className="font-bold text-slate-700">الختم الرقمي والاعتماد السيادي</p>
                  <p className="font-mono text-[9px] text-slate-400 mt-0.5">
                    VERIFIED CLOUD TRANSACTION # {invoiceToPrint.id}
                  </p>
                </div>
                <div className="w-16 h-16 border-2 border-emerald-600 rounded-xl flex items-center justify-center text-emerald-700 font-black text-center text-[10px] leading-tight rotate-6">
                  معتمد
                  <br />
                  سحابياً
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🟢 نافذة عرض تفاصيل الدفع المنبثقة */}
      {selectedPaymentDetails && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] p-4 overflow-y-auto overscroll-contain"
          dir="rtl"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto overscroll-contain shadow-2xl relative animate-fadeIn">
            <button
              type="button"
              onClick={() => setSelectedPaymentDetails(null)}
              className="absolute top-4 left-4 text-slate-400 hover:text-white bg-slate-800 w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer"
            >
              ✕
            </button>
            
            <h3 className="text-xl font-bold text-white mb-4 border-b border-[#1E3A5F] pb-3 flex items-center gap-2">
              تفاصيل إثبات الدفع
            </h3>
            
            <div className="space-y-4">
              <div>
                <p className="text-xs text-slate-400 mb-1">المنشأة / العميل:</p>
                <p className="text-white font-bold bg-[#0A192F] p-2 rounded border border-[#1E3A5F]">
                  {selectedPaymentDetails.tenant_slug}
                </p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-400 mb-1">الباقة المطلوبة:</p>
                  <p className="text-[#C9A227] font-bold">{selectedPaymentDetails.plan_type}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">المبلغ:</p>
                  <p className="text-emerald-400 font-bold font-mono">${selectedPaymentDetails.amount}</p>
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-400 mb-1">رقم الحوالة (مرجع العملية):</p>
                <p className="text-white font-mono bg-[#0A192F] p-2 rounded border border-[#1E3A5F]">
                  {selectedPaymentDetails.transfer_number || selectedPaymentDetails.transfer_reference || "غير متوفر"}
                </p>
              </div>
              
              {selectedPaymentDetails.receipt_url ? (
                <div>
                  <p className="text-xs text-slate-400 mb-2">صورة إشعار التحويل:</p>
                  <img 
                    src={selectedPaymentDetails.receipt_url} 
                    alt="إشعار التحويل" 
                    className="w-full rounded-xl border border-[#1E3A5F] max-h-64 object-contain bg-black"
                  />
                </div>
              ) : (
                <p className="text-amber-500 text-sm bg-amber-500/10 p-3 rounded-xl border border-amber-500/20 text-center">
                  لم يتم إرفاق صورة إشعار.
                </p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#1E3A5F] flex justify-end gap-3">
              <button 
                onClick={() => setSelectedPaymentDetails(null)}
                className="px-6 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-bold transition"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          Modal: إدارة باقة المنشأة
          ======================================================== */}
      {pharmacyPlanModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          dir="rtl"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3 mb-4">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-400" />
                إدارة باقة المنشأة
              </h3>
              <button
                type="button"
                onClick={() => setPharmacyPlanModal(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdatePharmacyPlan} className="space-y-4 text-xs">
              <div className="bg-[#071324] border border-[#1E3A5F] rounded-xl p-3">
                <div className="font-bold text-white text-sm">{pharmacyPlanModal.pharmacy_name}</div>
                <div className="font-mono text-blue-300 mt-0.5">{pharmacyPlanModal.tenant_slug}</div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1.5">اختر الباقة</label>
                <select
                  value={selectedPharmacyPlan}
                  onChange={(e) => setSelectedPharmacyPlan(e.target.value as PlanType)}
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-3 text-white font-bold focus:outline-none focus:border-amber-500"
                >
                  {(Object.keys(PLAN_CONFIG_MAP) as PlanType[]).map((key) => (
                    <option key={key} value={key}>
                      {PLAN_CONFIG_MAP[key].nameAr} — {PLAN_CONFIG_MAP[key].maxPoints} نقطة
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={savingPharmacyPlan}
                  className="flex-1 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  {savingPharmacyPlan ? "جاري الحفظ..." : "حفظ الباقة"}
                </button>
                <button
                  type="button"
                  onClick={() => setPharmacyPlanModal(null)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          Modal: عرض إحصائيات المنشأة المعزولة
          ======================================================== */}
      {pharmacyStatsModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          dir="rtl"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3 mb-4">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-blue-400" />
                  إحصائيات المنشأة: {pharmacyStatsModal.pharmacy_name}
                </h3>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                  tenant_slug: {pharmacyStatsModal.tenant_slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPharmacyStatsModal(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingPharmacyStats ? (
              <div className="py-10 text-center text-slate-400 font-bold text-xs">
                جاري تحميل الإحصائيات المعزولة...
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-4">
                  <p className="text-slate-400 font-bold mb-1">عدد الفواتير</p>
                  <p className="text-2xl font-black text-emerald-400 font-mono">
                    {pharmacyStatsModal.sales_count}
                  </p>
                </div>
                <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-4">
                  <p className="text-slate-400 font-bold mb-1">إجمالي المبيعات</p>
                  <p className="text-2xl font-black text-[#C9A227] font-mono">
                    {pharmacyStatsModal.total_sales_amount.toLocaleString()}
                  </p>
                </div>
                <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-4">
                  <p className="text-slate-400 font-bold mb-1">الأصناف والمنتجات</p>
                  <p className="text-2xl font-black text-blue-400 font-mono">
                    {pharmacyStatsModal.medicines_count}
                  </p>
                </div>
                <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-4">
                  <p className="text-slate-400 font-bold mb-1">العملاء / الموظفين</p>
                  <p className="text-2xl font-black text-white font-mono">
                    {pharmacyStatsModal.customers_count} / {pharmacyStatsModal.staff_count}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-[#1E3A5F] flex justify-end">
              <button
                type="button"
                onClick={() => setPharmacyStatsModal(null)}
                className="px-5 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold text-xs transition cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          Modal: وثائق وإثباتات الدفع الخاصة بالمنشأة
          ======================================================== */}
      {pharmacyDocsModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          dir="rtl"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl my-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E3A5F] pb-4 mb-5">
              <div>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-purple-400" />
                  وثائق ومدفوعات المنشأة: {pharmacyDocsModal.pharmacy_name}
                </h3>
                <p className="text-[11px] font-mono text-blue-300 mt-0.5">
                  tenant_slug: {pharmacyDocsModal.tenant_slug}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenPharmacyPaymentModal(pharmacyDocsModal)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  + تسجيل دفعة جديدة
                </button>
                <button
                  type="button"
                  onClick={() => setPharmacyDocsModal(null)}
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* بيانات المنشأة المرجعية من pharmacy_settings */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 text-xs">
              <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-3">
                <span className="text-slate-400 block text-[10px] font-bold">رقم الهاتف</span>
                <span className="text-white font-mono font-bold">{pharmacyDocsModal.phone || "غير مسجل"}</span>
              </div>
              <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-3">
                <span className="text-slate-400 block text-[10px] font-bold">الرقم الضريبي / الترخيص</span>
                <span className="text-amber-300 font-mono font-bold">{pharmacyDocsModal.tax_number || "غير مسجل"}</span>
              </div>
              <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-3">
                <span className="text-slate-400 block text-[10px] font-bold">العنوان</span>
                <span className="text-slate-200 font-bold">{pharmacyDocsModal.address || "غير مسجل"}</span>
              </div>
            </div>

            {/* قائمة الفواتير ووثائق الدفع المربوطة بـ tenant_slug */}
            {loadingPharmacyDocs ? (
              <div className="py-10 text-center text-slate-400 font-bold text-xs">
                جاري جلب الوثائق وسجل المدفوعات من السحابة...
              </div>
            ) : pharmacyDocsList.length === 0 ? (
              <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-8 text-center">
                <FileText className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-300">لا توجد فواتير أو وثائق دفع مسجلة لهذه المنشأة حتى الآن.</p>
                <button
                  type="button"
                  onClick={() => handleOpenPharmacyPaymentModal(pharmacyDocsModal)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  تسجيل أول دفعة للمنشأة
                </button>
              </div>
            ) : (
              <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                {pharmacyDocsList.map((doc) => {
                  const statusUpper = (doc.status || "").toUpperCase();
                  const transferRef = doc.transfer_number || doc.transfer_reference;
                  const isPending = statusUpper === "PENDING";
                  const isBusy = approvingPaymentId === doc.id;

                  return (
                    <div
                      key={doc.id}
                      className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-4 flex flex-col gap-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A5F]/60 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-emerald-400 text-sm">{doc.invoice_number}</span>
                          <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 font-bold text-[10px]">
                            {doc.plan_type} ({doc.billing_cycle === "YEARLY" ? "سنوي" : "شهري"})
                          </span>
                          {statusUpper === "PAID" ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold text-[10px]">
                              مدفوعة ومعتمدة
                            </span>
                          ) : statusUpper === "REJECTED" ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold text-[10px]">
                              مرفوضة
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold text-[10px]">
                              بانتظار الاعتماد
                            </span>
                          )}
                        </div>
                        <div className="font-mono font-black text-emerald-400 text-sm">
                          ${Number(doc.amount || 0).toFixed(2)} {doc.currency || "USD"}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-300">
                        <div>
                          <span className="text-slate-500">رقم الحوالة / المرجع: </span>
                          <span className="font-mono font-bold text-amber-300">{transferRef || "غير متوفر"}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">تاريخ الإرسال: </span>
                          <span className="font-mono">{new Date(doc.created_at).toLocaleDateString("ar-YE")}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">صالح حتى: </span>
                          <span className="font-mono">{doc.valid_until ? new Date(doc.valid_until).toLocaleDateString("ar-YE") : "-"}</span>
                        </div>
                      </div>

                      {doc.rejection_reason && (
                        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2 text-rose-300 text-[11px]">
                          سبب الرفض: {doc.rejection_reason}
                        </div>
                      )}

                      {doc.receipt_url && (
                        <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-2 flex items-center justify-between gap-3">
                          <img
                            src={doc.receipt_url}
                            alt={`إشعار ${doc.invoice_number}`}
                            className="h-16 w-24 object-cover rounded-lg border border-[#1E3A5F] bg-black shrink-0"
                          />
                          <div className="flex-1 text-[11px] text-slate-300">
                            مرفق صورة إشعار الدفع / الوثيقة
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedPaymentDetails(doc)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            معاينة كاملة
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        {isPending && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApprovePharmacyPayment(doc, pharmacyDocsModal)}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl transition cursor-pointer disabled:opacity-50"
                            >
                              <CheckCheck className="w-3.5 h-3.5" />
                              {isBusy ? "جاري الاعتماد..." : "اعتماد الدفع وتفعيل الاشتراك"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingPaymentId(rejectingPaymentId === doc.id ? null : doc.id);
                                setRejectReasonText("");
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 border border-rose-500/30 font-bold rounded-xl transition cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              رفض الطلب
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedPaymentDetails(doc)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          تفاصيل السند
                        </button>

                        <button
                          type="button"
                          onClick={() => handlePrintInvoice(doc)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-bold rounded-xl transition cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          طباعة الفاتورة
                        </button>
                      </div>

                      {rejectingPaymentId === doc.id && (
                        <div className="mt-1 p-3 bg-rose-950/30 border border-rose-500/30 rounded-xl flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={rejectReasonText}
                            onChange={(e) => setRejectReasonText(e.target.value)}
                            placeholder="اكتب سبب رفض طلب الدفع..."
                            className="flex-1 bg-[#071324] border border-rose-500/40 rounded-xl px-3 py-2 text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRejectPharmacyPayment(doc)}
                            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl transition cursor-pointer disabled:opacity-50"
                          >
                            تأكيد الرفض
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-[#1E3A5F] flex justify-end">
              <button
                type="button"
                onClick={() => setPharmacyDocsModal(null)}
                className="px-5 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-bold text-xs transition cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ========================================================
          Modal: تخصيص باقة المنشأة الفردية (module_overrides)
          ======================================================== */}
      {customizingTenant && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
          dir="rtl"
        >
          <div className="bg-[#112240] border border-indigo-500/40 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto overscroll-contain p-5 sm:p-6 shadow-2xl my-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E3A5F] pb-4 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-indigo-400" />
                  تخصيص وحدات الباقة للمنشأة: {customizingTenant.name}
                </h3>
                <p className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-blue-300">tenant_slug: {customizingTenant.tenant_slug}</span>
                  <span>•</span>
                  <span>
                    الباقة الأساسية:{" "}
                    <strong className="text-amber-300">
                      {PLANS_CONFIG[normalizePlanKey(customizingTenant.plan_type)]?.nameAr || customizingTenant.plan_type}
                    </strong>
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingTenant(null)}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={tenantOverrideSearch}
                  onChange={(e) => setTenantOverrideSearch(e.target.value)}
                  placeholder="ابحث عن وحدة أو شاشة (مثل: الموارد البشرية، الفوترة، الشركاء)..."
                  className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="button"
                onClick={handleResetTenantOverridesToPlan}
                className="px-3.5 py-2 bg-[#071324] hover:bg-slate-800 border border-[#1E3A5F] text-slate-200 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap"
              >
                استعادة افتراضي الباقة
              </button>
            </div>

            {loadingTenantOverrides ? (
              <div className="py-12 text-center text-slate-400 text-xs font-bold">
                جاري تحميل تخصيصات المنشأة...
              </div>
            ) : (
              <div className="max-h-[55vh] overflow-y-auto overscroll-contain pr-1 space-y-4">
                {Array.from(
                  ERP_MODULES_CATALOG.reduce((acc, item) => {
                    const q = tenantOverrideSearch.trim().toLowerCase();
                    if (
                      q &&
                      !item.labelAr.toLowerCase().includes(q) &&
                      !item.id.toLowerCase().includes(q) &&
                      !item.section.toLowerCase().includes(q)
                    ) {
                      return acc;
                    }
                    const list = acc.get(item.section) || [];
                    list.push(item);
                    acc.set(item.section, list);
                    return acc;
                  }, new Map<string, typeof ERP_MODULES_CATALOG>()).entries()
                ).map(([sectionName, items]) => (
                  <div key={sectionName} className="bg-[#071324]/80 border border-[#1E3A5F] rounded-2xl p-3.5">
                    <h4 className="text-xs font-black text-indigo-300 mb-2.5">{sectionName}</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {items.map((mod) => {
                        const isEnabled = tenantOverrideModules.includes(mod.id);
                        const isCoreDashboard = mod.id === "DASHBOARD";
                        const baseAllowed = getEffectivePlanConfig(
                          customizingTenant.plan_type,
                          getPlanOverridesFromStorage()
                        ).allowedModules.includes(mod.id);
                        const isAddedOverride = isEnabled && !baseAllowed;
                        const isRemovedOverride = !isEnabled && baseAllowed;

                        return (
                          <button
                            key={mod.id}
                            type="button"
                            disabled={isCoreDashboard}
                            onClick={() => handleToggleTenantOverrideModule(mod.id)}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-right transition cursor-pointer ${
                              isEnabled
                                ? isAddedOverride
                                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-100"
                                  : "bg-indigo-500/15 border-indigo-500/40 text-white"
                                : isRemovedOverride
                                  ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                                  : "bg-[#0A192F] border-[#1E3A5F] text-slate-400 hover:text-slate-200"
                            } disabled:opacity-70`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{mod.labelAr}</div>
                              <div className="text-[10px] font-mono text-slate-400 truncate">
                                {mod.id}
                                {isAddedOverride && " (+ مضافة)"}
                                {isRemovedOverride && " (- مستبعدة)"}
                              </div>
                            </div>
                            <span
                              className={`w-9 h-5 rounded-full p-0.5 transition shrink-0 flex items-center ${
                                isEnabled ? "bg-emerald-500 justify-start" : "bg-slate-700 justify-end"
                              }`}
                            >
                              <span className="w-4 h-4 rounded-full bg-white shadow" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-[#1E3A5F] flex flex-wrap items-center justify-between gap-3">
              <div className="text-[11px] text-slate-400">
                الوحدات المفعلة حالياً: <strong className="text-white">{tenantOverrideModules.length}</strong>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCustomizingTenant(null)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={savingTenantOverrides || loadingTenantOverrides}
                  onClick={handleSaveTenantOverrides}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-black rounded-xl text-xs shadow-lg transition cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingTenantOverrides ? "جاري الحفظ..." : "حفظ التخصيص"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* نافذة تعديل بيانات المتجر الإلكتروني (Edit Store Modal) */}
      <WindowModal
        isOpen={Boolean(editingStore)}
        onClose={() => setEditingStore(null)}
        title="تعديل إعدادات المتجر"
        subtitle={editingStore ? `/shop/${editingStore.tenant_slug}` : ""}
        icon={<Store className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
      >
        {editingStore && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleUpdateStore(editingStore.tenant_slug, {
                company_name: storeFormName,
                activity_desc: storeFormDesc,
                is_store_active: storeFormActive,
              });
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block text-slate-300 font-bold mb-1.5">اسم المنشأة / المتجر *</label>
              <input
                type="text"
                required
                value={storeFormName}
                onChange={(e) => setStoreFormName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1.5">وصف النشاط التجاري</label>
              <textarea
                rows={3}
                value={storeFormDesc}
                onChange={(e) => setStoreFormDesc(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-xs text-white outline-none leading-relaxed"
              />
            </div>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A5F] cursor-pointer">
              <div>
                <div className="font-bold text-white">حالة المتجر الإلكتروني</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {storeFormActive ? "المتجر نشط ومتاح للزوار" : "المتجر معطل مؤقتاً"}
                </div>
              </div>
              <input
                type="checkbox"
                checked={storeFormActive}
                onChange={(e) => setStoreFormActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-[#C9A227] focus:ring-[#C9A227] cursor-pointer"
              />
            </label>

            <div className="pt-3 border-t border-[#1E3A5F] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingStore(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingStore}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingStore ? "جاري الحفظ..." : "حفظ التعديلات"}</span>
              </button>
            </div>
          </form>
        )}
      </WindowModal>

      {/* نافذة رفض طلب نشر المتجر الإلكتروني مع إدخال السبب */}
      <WindowModal
        isOpen={Boolean(rejectPublishModalReq)}
        onClose={() => setRejectPublishModalReq(null)}
        title="رفض طلب نشر المتجر"
        subtitle={rejectPublishModalReq?.tenant_slug || ""}
        icon={<XCircle className="w-4 h-4 text-rose-400" />}
        maxWidthClass="max-w-md"
      >
        {rejectPublishModalReq && (
          <form onSubmit={handleConfirmRejectPublishRequest} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-300 font-bold mb-1.5">
                سبب رفض طلب النشر *
              </label>
              <textarea
                rows={3}
                required
                value={rejectPublishReason}
                onChange={(e) => setRejectPublishReason(e.target.value)}
                placeholder="أدخل سبب الرفض ليظهر لمدير المنشأة..."
                className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-rose-500 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none"
              />
            </div>

            <div className="pt-3 border-t border-[#1E3A5F] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRejectPublishModalReq(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={processingPublishReqId === rejectPublishModalReq.id}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black cursor-pointer disabled:opacity-50"
              >
                <XCircle className="w-4 h-4" />
                <span>
                  {processingPublishReqId === rejectPublishModalReq.id
                    ? "جاري الرفض..."
                    : "تأكيد الرفض"}
                </span>
              </button>
            </div>
          </form>
        )}
      </WindowModal>
    </div>
  );
};

export default SuperAdminSubscriptions;
