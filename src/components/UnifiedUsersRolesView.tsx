import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Users,
  ShieldCheck,
  Building2,
  UserPlus,
  Search,
  RefreshCw,
  Edit3,
  Power,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Mail,
  Lock,
  User,
  KeyRound,
  Link2,
  Save,
  Sliders,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { WindowModal } from "./ui/WindowModal";
import { BackButton } from "./common/BackButton";
import { ERP_MODULES_CATALOG, PLANS_CONFIG, normalizePlanKey } from "../config/plans";
import { unlockPageScroll } from "../utils/scrollUnlock";

export const ALL_TENANTS_KEY = "__ALL__";

export type UnifiedTab = "USERS" | "ROLES" | "BRANCHES";
export type UnifiedRoleCode =
  | "admin"
  | "branch_manager"
  | "branch_accountant"
  | "cashier"
  | "viewer";

export interface TenantPickerOption {
  slug: string;
  name: string;
}

export interface UnifiedUsersRolesViewProps {
  isOwnerMode?: boolean;
  initialTenantSlug?: string;
  tenantOptions?: TenantPickerOption[];
  initialTab?: UnifiedTab;
  showBackButton?: boolean;
  onUsersChanged?: () => void;
}

interface TenantUserRow {
  id: string;
  tenant_slug: string;
  name: string;
  email: string;
  role: string;
  default_branch_id?: string | null;
  is_active: boolean;
  created_at?: string | null;
}

interface BranchRow {
  id: string;
  tenant_slug?: string;
  branch_name: string;
  branch_code?: string | null;
  is_active: boolean;
}

interface BranchUserLinkRow {
  id: string;
  tenant_slug: string;
  user_email: string;
  branch_id: string;
  branch_role: string;
  is_active: boolean;
  created_at?: string | null;
}

interface UnifiedRoleMeta {
  code: UnifiedRoleCode;
  labelAr: string;
  scopeAr: string;
  summaryAr: string;
  defaultModules: string[];
  capabilities: string[];
}

const UNIFIED_ROLES: UnifiedRoleMeta[] = [
  {
    code: "admin",
    labelAr: "مدير النظام / المنشأة (Admin)",
    scopeAr: "مستوى المنشأة",
    summaryAr: "صلاحيات كاملة على جميع الفروع والوحدات وإدارة المستخدمين والأدوار والإعدادات.",
    defaultModules: ["*"],
    capabilities: [
      "إدارة المستخدمين والأدوار والصلاحيات",
      "عرض وإدارة كافة الفروع والتقارير المجمّعة",
      "إعدادات النظام والنسخ الاحتياطي والموافقات المالية",
    ],
  },
  {
    code: "branch_manager",
    labelAr: "مدير فرع (Branch Manager)",
    scopeAr: "مستوى الفرع",
    summaryAr: "إدارة كاملة لعمليات فرعه (المبيعات، المشتريات، المخزون، تقارير الفرع، وفريق الفرع).",
    defaultModules: [
      "DASHBOARD",
      "SALES_RETURNS",
      "PURCHASES_RETURNS",
      "CUSTOMERS_AR",
      "VENDORS_AP",
      "CASH_AND_BANK",
      "INVENTORY",
      "FINANCIAL_REPORTS",
      "BRANCHES",
      "BRANCH_REPORTS",
    ],
    capabilities: [
      "إدارة فواتير المبيعات والمشتريات والمخزون لفرعه",
      "استعراض تقارير الفرع المالية والمبيعات",
      "إدارة فريق الموظفين داخل فرعه",
    ],
  },
  {
    code: "branch_accountant",
    labelAr: "محاسب فرع (Branch Accountant)",
    scopeAr: "مستوى الفرع",
    summaryAr: "صلاحيات المحاسبة والقيود والسندات والتقارير المالية على مستوى الفرع (قراءة/كتابة).",
    defaultModules: [
      "DASHBOARD",
      "CHART_OF_ACCOUNTS",
      "JOURNAL_ENTRIES",
      "GENERAL_LEDGER",
      "VOUCHERS",
      "EXPENSES_AND_REVENUES",
      "CASH_AND_BANK",
      "CASH_FLOW",
      "FINANCIAL_REPORTS",
      "CUSTOMERS_AR",
      "VENDORS_AP",
      "BRANCH_REPORTS",
    ],
    capabilities: [
      "إنشاء وتعديل قيود اليومية وسندات القبض والصرف",
      "مراجعة دفتر الأستاذ وميزان المراجعة والقوائم المالية",
      "لا يدير فريق الفرع أو إعدادات النظام العليا",
    ],
  },
  {
    code: "cashier",
    labelAr: "كاشير / مبيعات (Cashier)",
    scopeAr: "نقطة البيع / الفرع",
    summaryAr: "تنفيذ عمليات نقطة البيع وفواتير المبيعات والعملاء وعرض المخزون فقط بدون قيود أو تقارير كاملة.",
    defaultModules: [
      "DASHBOARD",
      "SALES_RETURNS",
      "CUSTOMERS_AR",
      "INVENTORY",
    ],
    capabilities: [
      "إصدار فواتير المبيعات والمرتجعات ونقطة البيع",
      "اختيار وإضافة العملاء السريعة",
      "عرض المخزون فقط بدون تعديل القيود أو التقارير الكاملة",
    ],
  },
  {
    code: "viewer",
    labelAr: "مشاهد / مراجع (Viewer)",
    scopeAr: "قراءة فقط",
    summaryAr: "وصول قراءة فقط للتقارير والبيانات بدون أزرار حفظ أو إضافة أو تعديل أو حذف.",
    defaultModules: [
      "DASHBOARD",
      "FINANCIAL_REPORTS",
      "GENERAL_LEDGER",
      "BRANCH_REPORTS",
      "INVENTORY",
    ],
    capabilities: [
      "استعراض التقارير ولوحة المعلومات والبيانات",
      "منع الإضافة والتعديل والحذف في الشاشات",
      "مناسب للمراجعة والتدقيق والمراقبة",
    ],
  },
];

const BRANCH_LINK_ROLE_OPTIONS = [
  { value: "branch_manager", label: "مدير فرع" },
  { value: "branch_accountant", label: "محاسب فرع" },
  { value: "cashier", label: "كاشير" },
  { value: "branch_viewer", label: "مشاهد" },
];

function resolveDefaultSlug(): string {
  try {
    return (
      TenantIsolationService.resolveActiveTenant?.() ||
      TenantIsolationService.getActiveTenant?.() ||
      (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
      "medo-tech"
    )
      .trim()
      .toLowerCase();
  } catch {
    return "medo-tech";
  }
}

function normalizeDisplayRole(raw: unknown): UnifiedRoleCode {
  const clean = String(raw || "").trim().toLowerCase();
  if (
    clean === "admin" ||
    clean === "manager" ||
    clean === "tenant_admin" ||
    clean === "super_admin" ||
    clean === "owner" ||
    clean === "system_admin"
  ) {
    return "admin";
  }
  if (clean === "branch_manager") return "branch_manager";
  if (clean === "branch_accountant" || clean === "accountant" || clean === "chief_accountant") {
    return "branch_accountant";
  }
  if (clean === "cashier" || clean === "sales") return "cashier";
  if (clean === "viewer" || clean === "branch_viewer" || clean === "auditor") {
    return "viewer";
  }
  return "cashier";
}

function getRoleArabicLabel(raw: unknown): string {
  const norm = normalizeDisplayRole(raw);
  const found = UNIFIED_ROLES.find((r) => r.code === norm);
  return found ? found.labelAr : String(raw || "مستخدم");
}

function getBranchRoleArabicLabel(raw: unknown): string {
  const clean = String(raw || "").trim().toLowerCase();
  const match = BRANCH_LINK_ROLE_OPTIONS.find((o) => o.value === clean);
  if (match) return match.label;
  return getRoleArabicLabel(clean);
}

function parseModulesArray(val: unknown): string[] | null {
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof val === "string" && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim()).filter(Boolean);
      }
    } catch {
      return val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return null;
}

function mapUnifiedRoleToBranchRole(role: UnifiedRoleCode): string {
  switch (role) {
    case "admin":
    case "branch_manager":
      return "branch_manager";
    case "branch_accountant":
      return "branch_accountant";
    case "viewer":
      return "branch_viewer";
    case "cashier":
    default:
      return "cashier";
  }
}

function mapBranchRoleToUnifiedRole(branchRole: string): UnifiedRoleCode {
  const clean = String(branchRole || "").trim().toLowerCase();
  if (clean === "branch_manager") return "branch_manager";
  if (clean === "branch_accountant") return "branch_accountant";
  if (clean === "branch_viewer" || clean === "viewer") return "viewer";
  return "cashier";
}

function isMissingColumnError(err: any): boolean {
  const code = String(err?.code || "");
  const msg = String(err?.message || "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("column") || msg.includes("schema cache");
}

export const UnifiedUsersRolesView: React.FC<UnifiedUsersRolesViewProps> = ({
  isOwnerMode = false,
  initialTenantSlug,
  tenantOptions = [],
  initialTab = "USERS",
  showBackButton = false,
  onUsersChanged,
}) => {
  const [activeTab, setActiveTab] = useState<UnifiedTab>(initialTab);
  const [availableTenants, setAvailableTenants] = useState<TenantPickerOption[]>(tenantOptions);
  const [activeSlug, setActiveSlug] = useState<string>(() => {
    if (initialTenantSlug && initialTenantSlug.trim()) {
      return initialTenantSlug.trim().toLowerCase();
    }
    if (isOwnerMode) {
      return ALL_TENANTS_KEY;
    }
    return resolveDefaultSlug();
  });

  // البيانات الموحدة
  const [users, setUsers] = useState<TenantUserRow[]>([]);
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [branchLinks, setBranchLinks] = useState<BranchUserLinkRow[]>([]);
  const [roleModulesMap, setRoleModulesMap] = useState<Record<UnifiedRoleCode, string[]>>(() => {
    const init: Record<UnifiedRoleCode, string[]> = {
      admin: ["*"],
      branch_manager: UNIFIED_ROLES[1].defaultModules,
      branch_accountant: UNIFIED_ROLES[2].defaultModules,
      cashier: UNIFIED_ROLES[3].defaultModules,
      viewer: UNIFIED_ROLES[4].defaultModules,
    };
    return init;
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // تبويب 1: المستخدمون
  const [userSearch, setUserSearch] = useState<string>("");
  const [debouncedUserSearch, setDebouncedUserSearch] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | UnifiedRoleCode>("ALL");
  const [isUserModalOpen, setIsUserModalOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<TenantUserRow | null>(null);
  const [formTenantSlug, setFormTenantSlug] = useState<string>("");
  const [formName, setFormName] = useState<string>("");
  const [formEmail, setFormEmail] = useState<string>("");
  const [formPassword, setFormPassword] = useState<string>("");
  const [formRole, setFormRole] = useState<UnifiedRoleCode>("cashier");
  const [formDefaultBranchId, setFormDefaultBranchId] = useState<string>("");
  const [isSavingUser, setIsSavingUser] = useState<boolean>(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // تبويب 2: الأدوار
  const [selectedRoleCode, setSelectedRoleCode] = useState<UnifiedRoleCode>("branch_manager");
  const [roleTargetTenantSlug, setRoleTargetTenantSlug] = useState<string>("");
  const [isSavingRole, setIsSavingRole] = useState<boolean>(false);

  // تبويب 3: ربط الفروع
  const [branchFilterId, setBranchFilterId] = useState<string>("");
  const [linkEmailSearch, setLinkEmailSearch] = useState<string>("");
  const [newLinkTenantSlug, setNewLinkTenantSlug] = useState<string>("");
  const [newLinkEmail, setNewLinkEmail] = useState<string>("");
  const [newLinkBranchId, setNewLinkBranchId] = useState<string>("");
  const [newLinkRole, setNewLinkRole] = useState<string>("cashier");
  const [isSavingLink, setIsSavingLink] = useState<boolean>(false);
  const [busyLinkId, setBusyLinkId] = useState<string | null>(null);
  const [confirmDeleteLinkId, setConfirmDeleteLinkId] = useState<string | null>(null);

  const isAllTenantsView = isOwnerMode && activeSlug === ALL_TENANTS_KEY;

  const tenantOptionsRef = useRef<TenantPickerOption[]>(tenantOptions);
  tenantOptionsRef.current = tenantOptions;
  const availableTenantsRef = useRef<TenantPickerOption[]>(availableTenants);
  availableTenantsRef.current = availableTenants;
  const tenantsInFlightRef = useRef<boolean>(false);
  const accessInFlightRef = useRef<boolean>(false);

  const tenantOptionsKey = useMemo(
    () => (tenantOptions || []).map((t) => `${t?.slug || ""}:${t?.name || ""}`).join("|"),
    [tenantOptions]
  );

  // تحرير التمرير عند تغيير التبويب
  useEffect(() => {
    unlockPageScroll();
  }, [activeTab]);

  // تأخير بحث المستخدمين 250ms لمنع التجمّد أثناء الكتابة
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedUserSearch(userSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [userSearch]);

  // تحديث قائمة المنشآت في وضع المالك من الجدول الصحيح (tenant_slug, name_ar)
  useEffect(() => {
    if (!isOwnerMode) return;
    if (tenantsInFlightRef.current) return;

    let mounted = true;
    const loadTenantsForOwner = async () => {
      tenantsInFlightRef.current = true;
      try {
        const { data, error } = await supabase
          .from("tenants")
          .select("tenant_slug, name_ar, name_en")
          .order("name_ar", { ascending: true })
          .limit(300);

        if (!mounted) return;
        const dbTenants: TenantPickerOption[] =
          !error && Array.isArray(data)
            ? data
                .map((t: any) => ({
                  slug: String(t?.tenant_slug || t?.slug || "").trim().toLowerCase(),
                  name: String(t?.name_ar || t?.name_en || t?.tenant_slug || "").trim(),
                }))
                .filter((t) => Boolean(t.slug))
            : [];

        const mergedMap = new Map<string, TenantPickerOption>();
        dbTenants.forEach((item) => {
          if (!mergedMap.has(item.slug)) mergedMap.set(item.slug, item);
        });
        (tenantOptionsRef.current || []).forEach((item) => {
          const cleanSlug = String(item?.slug || "").trim().toLowerCase();
          if (cleanSlug && !mergedMap.has(cleanSlug)) {
            mergedMap.set(cleanSlug, { slug: cleanSlug, name: item.name || cleanSlug });
          }
        });

        const mergedList = Array.from(mergedMap.values());
        if (mergedList.length > 0) {
          setAvailableTenants(mergedList);
          setRoleTargetTenantSlug((prev) => prev || mergedList[0].slug);
          setNewLinkTenantSlug((prev) => prev || mergedList[0].slug);
        } else if (Array.isArray(tenantOptionsRef.current) && tenantOptionsRef.current.length > 0) {
          setAvailableTenants(tenantOptionsRef.current);
        }
      } catch {
        if (mounted && Array.isArray(tenantOptionsRef.current) && tenantOptionsRef.current.length > 0) {
          setAvailableTenants(tenantOptionsRef.current);
        }
      } finally {
        tenantsInFlightRef.current = false;
      }
    };

    void loadTenantsForOwner();
    return () => {
      mounted = false;
    };
  }, [isOwnerMode, tenantOptionsKey]);

  // جلب بيانات المنشأة المحددة أو جميع المنشآت (مستخدمون + أدوار + فروع + branch_users)
  const fetchAllTenantAccessData = useCallback(async () => {
    const slug = activeSlug.trim().toLowerCase();
    if (!slug) return;
    if (accessInFlightRef.current) return;
    accessInFlightRef.current = true;
    const fetchAll = isOwnerMode && slug === ALL_TENANTS_KEY;
    const roleSlug = fetchAll
      ? (roleTargetTenantSlug || availableTenantsRef.current[0]?.slug || "").trim().toLowerCase()
      : slug;

    setIsLoading(true);
    try {
      const usersQuery = fetchAll
        ? supabase.from("tenant_users").select("*").order("created_at", { ascending: false })
        : supabase
            .from("tenant_users")
            .select("*")
            .eq("tenant_slug", slug)
            .order("created_at", { ascending: false });

      const branchesQuery = fetchAll
        ? supabase.from("branches").select("id, tenant_slug, branch_name, branch_code, is_active")
        : supabase
            .from("branches")
            .select("id, tenant_slug, branch_name, branch_code, is_active")
            .eq("tenant_slug", slug);

      const branchUsersQuery = fetchAll
        ? supabase.from("branch_users").select("*").order("created_at", { ascending: false })
        : supabase
            .from("branch_users")
            .select("*")
            .eq("tenant_slug", slug)
            .order("created_at", { ascending: false });

      const rolePermsPromise = roleSlug
        ? supabase
            .from("role_permissions")
            .select("role_name, allowed_modules")
            .eq("tenant_slug", roleSlug)
        : Promise.resolve({ data: [], error: null });

      const [usersRes, branchesRes, branchUsersRes, rolePermsRes] = await Promise.allSettled([
        usersQuery,
        branchesQuery,
        branchUsersQuery,
        rolePermsPromise,
      ]);

      // 1. المستخدمون
      if (
        usersRes.status === "fulfilled" &&
        !usersRes.value.error &&
        Array.isArray(usersRes.value.data)
      ) {
        const mappedUsers: TenantUserRow[] = usersRes.value.data.map((u: any) => ({
          id: String(u.id),
          tenant_slug: String(u.tenant_slug || slug).trim().toLowerCase(),
          name: String(u.name || u.email || "مستخدم"),
          email: String(u.email || ""),
          role: String(u.role || "cashier"),
          default_branch_id: u.default_branch_id ? String(u.default_branch_id) : null,
          is_active:
            u.is_active !== false &&
            String(u.status || "ACTIVE").toUpperCase() !== "INACTIVE" &&
            String(u.status || "ACTIVE").toUpperCase() !== "SUSPENDED",
          created_at: u.created_at ? String(u.created_at) : null,
        }));
        setUsers(mappedUsers);
      } else {
        setUsers([]);
      }

      // 2. الفروع
      if (
        branchesRes.status === "fulfilled" &&
        !branchesRes.value.error &&
        Array.isArray(branchesRes.value.data)
      ) {
        const mappedBranches: BranchRow[] = branchesRes.value.data.map((b: any) => ({
          id: String(b.id),
          tenant_slug: b.tenant_slug ? String(b.tenant_slug).trim().toLowerCase() : undefined,
          branch_name: String(b.branch_name || b.branch_code || b.id),
          branch_code: b.branch_code ? String(b.branch_code) : null,
          is_active: b.is_active !== false,
        }));
        setBranches(mappedBranches);
        setNewLinkBranchId((prev) => prev || mappedBranches[0]?.id || "");
      } else {
        setBranches([]);
      }

      // 3. ربط الفروع (branch_users)
      if (
        branchUsersRes.status === "fulfilled" &&
        !branchUsersRes.value.error &&
        Array.isArray(branchUsersRes.value.data)
      ) {
        const mappedLinks: BranchUserLinkRow[] = branchUsersRes.value.data.map((l: any) => ({
          id: String(l.id),
          tenant_slug: String(l.tenant_slug || slug).trim().toLowerCase(),
          user_email: String(l.user_email || ""),
          branch_id: String(l.branch_id || ""),
          branch_role: String(l.branch_role || "cashier"),
          is_active: l.is_active !== false,
          created_at: l.created_at ? String(l.created_at) : null,
        }));
        setBranchLinks(mappedLinks);
      } else {
        setBranchLinks([]);
      }

      // 4. صلاحيات الأدوار (role_permissions)
      const nextModulesMap: Record<UnifiedRoleCode, string[]> = {
        admin: ["*"],
        branch_manager: [...UNIFIED_ROLES[1].defaultModules],
        branch_accountant: [...UNIFIED_ROLES[2].defaultModules],
        cashier: [...UNIFIED_ROLES[3].defaultModules],
        viewer: [...UNIFIED_ROLES[4].defaultModules],
      };

      if (
        rolePermsRes.status === "fulfilled" &&
        !rolePermsRes.value.error &&
        Array.isArray(rolePermsRes.value.data)
      ) {
        for (const row of rolePermsRes.value.data as any[]) {
          const rName = normalizeDisplayRole(row?.role_name);
          if (rName === "admin") continue;
          const parsed = parseModulesArray(row?.allowed_modules);
          if (parsed && parsed.length > 0) {
            nextModulesMap[rName] = parsed;
          }
        }
      }
      setRoleModulesMap(nextModulesMap);
    } catch (err: any) {
      setUsers([]);
      setBranches([]);
      setBranchLinks([]);
      setFeedback({
        type: "error",
        message: `تعذر جلب بيانات المستخدمين والأدوار: ${err?.message || "خطأ غير متوقع"}`,
      });
    } finally {
      accessInFlightRef.current = false;
      setIsLoading(false);
    }
  }, [activeSlug, isOwnerMode, roleTargetTenantSlug]);

  useEffect(() => {
    void fetchAllTenantAccessData();
  }, [fetchAllTenantAccessData]);

  const tenantNameBySlug = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of availableTenants) {
      if (t.slug) map[t.slug.toLowerCase()] = t.name || t.slug;
    }
    return map;
  }, [availableTenants]);

  const branchNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) {
      map[b.id] = b.branch_code ? `${b.branch_name} (${b.branch_code})` : b.branch_name;
    }
    return map;
  }, [branches]);

  const filteredUsers = useMemo(() => {
    const q = debouncedUserSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && normalizeDisplayRole(u.role) !== roleFilter) {
        return false;
      }
      if (!q) return true;
      const tenantLabel = (tenantNameBySlug[u.tenant_slug] || u.tenant_slug || "").toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.tenant_slug.toLowerCase().includes(q) ||
        tenantLabel.includes(q) ||
        getRoleArabicLabel(u.role).toLowerCase().includes(q)
      );
    });
  }, [users, debouncedUserSearch, roleFilter, tenantNameBySlug]);

  const filteredBranchLinks = useMemo(() => {
    const q = linkEmailSearch.trim().toLowerCase();
    return branchLinks.filter((l) => {
      if (branchFilterId && l.branch_id !== branchFilterId) return false;
      if (
        q &&
        !l.user_email.toLowerCase().includes(q) &&
        !l.tenant_slug.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [branchLinks, branchFilterId, linkEmailSearch]);

  // فتح مودال إضافة / تعديل مستخدم
  const openAddUserModal = () => {
    const defaultSlug = isAllTenantsView ? availableTenants[0]?.slug || "" : activeSlug;
    const tenantBranches = branches.filter(
      (b) => !b.tenant_slug || b.tenant_slug === defaultSlug
    );
    setEditingUser(null);
    setFormTenantSlug(defaultSlug);
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormRole("cashier");
    setFormDefaultBranchId(tenantBranches[0]?.id || "");
    setIsUserModalOpen(true);
  };

  const openEditUserModal = (user: TenantUserRow) => {
    setEditingUser(user);
    setFormTenantSlug(user.tenant_slug || activeSlug);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormPassword("");
    setFormRole(normalizeDisplayRole(user.role));
    setFormDefaultBranchId(user.default_branch_id || "");
    setIsUserModalOpen(true);
  };

  // التحقق من حد المستخدمين في الباقة قبل إضافة مستخدم جديد
  const checkTenantUserQuota = async (targetSlug: string): Promise<{ allowed: boolean; message?: string }> => {
    try {
      const [{ data: subRow }, { count: currentCount }] = await Promise.all([
        supabase
          .from("subscriptions")
          .select("plan_type")
          .eq("tenant_slug", targetSlug)
          .order("start_date", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("tenant_users")
          .select("id", { count: "exact", head: true })
          .eq("tenant_slug", targetSlug),
      ]);

      const planKeyRaw = String((subRow as any)?.plan_type || "TRIAL").trim();
      let maxUsers = PLANS_CONFIG[normalizePlanKey(planKeyRaw)]?.maxUsers ?? 2;

      const { data: planCfg } = await supabase
        .from("plan_configurations")
        .select("*")
        .eq("plan_type", planKeyRaw)
        .maybeSingle();

      if (planCfg && typeof (planCfg as any).max_users === "number" && (planCfg as any).max_users > 0) {
        maxUsers = Number((planCfg as any).max_users);
      } else if (planKeyRaw.toLowerCase() === "pharmacy_shop") {
        maxUsers = PLANS_CONFIG.SHOP.maxUsers;
      } else if (planKeyRaw.toLowerCase() === "pharmacy_basic") {
        maxUsers = PLANS_CONFIG.BASIC.maxUsers;
      } else if (planKeyRaw.toLowerCase() === "pharmacy_pro") {
        maxUsers = PLANS_CONFIG.PRO.maxUsers;
      } else if (planKeyRaw.toLowerCase() === "pharmacy_enterprise") {
        maxUsers = PLANS_CONFIG.ENTERPRISE.maxUsers;
      }

      const used = Number(currentCount || 0);
      if (used >= maxUsers) {
        return {
          allowed: false,
          message: `تم بلوغ الحد الأقصى للمستخدمين المسموح به في باقة "${planKeyRaw}" (${used} / ${maxUsers}). يرجى ترقية الباقة لإضافة مستخدمين جدد.`,
        };
      }
      return { allowed: true };
    } catch {
      return { allowed: true };
    }
  };

  // مزامنة الربط في branch_users عند تحديد الفرع الافتراضي للمستخدم
  const syncUserBranchLink = async (
    targetSlug: string,
    email: string,
    branchId: string | null,
    role: UnifiedRoleCode
  ) => {
    if (!branchId) return;
    const branchRole = mapUnifiedRoleToBranchRole(role);
    const { data: existing } = await supabase
      .from("branch_users")
      .select("id")
      .eq("tenant_slug", targetSlug)
      .eq("user_email", email)
      .eq("branch_id", branchId)
      .maybeSingle();

    if (existing?.id) {
      await supabase
        .from("branch_users")
        .update({ branch_role: branchRole, is_active: true })
        .eq("tenant_slug", targetSlug)
        .eq("id", existing.id);
    } else {
      const payload = {
        tenant_slug: targetSlug,
        branch_id: branchId,
        user_email: email,
        branch_role: branchRole,
        is_active: true,
      };
      const { error } = await supabase
        .from("branch_users")
        .upsert([payload], { onConflict: "tenant_slug,user_email,branch_id" })
        .select()
        .maybeSingle();
      if (error && String(error.code || "") === "42P10") {
        await supabase.from("branch_users").insert([payload]);
      }
    }
  };

  // حفظ مستخدم (إضافة أو تعديل)
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    const cleanEmail = formEmail.trim().toLowerCase();
    const targetSlug = (editingUser?.tenant_slug || formTenantSlug || (isAllTenantsView ? "" : activeSlug))
      .trim()
      .toLowerCase();

    if (!targetSlug || targetSlug === ALL_TENANTS_KEY) {
      setFeedback({
        type: "error",
        message: "يرجى اختيار المنشأة المستهدفة أولاً.",
      });
      return;
    }

    if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({
        type: "error",
        message: "يرجى إدخال اسم وبريد إلكتروني صحيحين.",
      });
      return;
    }

    if (!editingUser && formPassword.trim().length < 6) {
      setFeedback({
        type: "error",
        message: "يرجى إدخال كلمة مرور لا تقل عن 6 أحرف للمستخدم الجديد.",
      });
      return;
    }

    setIsSavingUser(true);
    setFeedback(null);

    try {
      if (editingUser) {
        const updatePayload: Record<string, any> = {
          name: cleanName,
          role: formRole,
          default_branch_id: formDefaultBranchId || null,
        };
        if (formPassword.trim()) {
          updatePayload.password = formPassword.trim();
        }

        let { error } = await supabase
          .from("tenant_users")
          .update(updatePayload)
          .eq("tenant_slug", targetSlug)
          .eq("id", editingUser.id);

        if (error && isMissingColumnError(error)) {
          const fallbackPayload: Record<string, any> = {
            name: cleanName,
            role: formRole,
          };
          if (formPassword.trim()) fallbackPayload.password = formPassword.trim();
          const retry = await supabase
            .from("tenant_users")
            .update(fallbackPayload)
            .eq("tenant_slug", targetSlug)
            .eq("id", editingUser.id);
          error = retry.error;
        }

        if (error) {
          setFeedback({ type: "error", message: `فشل تحديث المستخدم: ${error.message}` });
          return;
        }

        await syncUserBranchLink(targetSlug, cleanEmail, formDefaultBranchId || null, formRole);

        setIsUserModalOpen(false);
        await fetchAllTenantAccessData();
        if (onUsersChanged) onUsersChanged();
        setFeedback({ type: "success", message: `تم تحديث بيانات "${cleanName}" ومزامنة الفرع بنجاح.` });
      } else {
        // التحقق من حد الباقة (maxUsers)
        const quota = await checkTenantUserQuota(targetSlug);
        if (!quota.allowed) {
          setFeedback({ type: "error", message: quota.message || "تم بلوغ الحد الأقصى للمستخدمين في الباقة." });
          return;
        }

        // التحقق من عدم تكرار البريد داخل نفس المنشأة
        const { data: existing, error: checkErr } = await supabase
          .from("tenant_users")
          .select("id")
          .eq("tenant_slug", targetSlug)
          .eq("email", cleanEmail)
          .maybeSingle();

        if (checkErr) {
          setFeedback({ type: "error", message: `تعذر التحقق من البريد: ${checkErr.message}` });
          return;
        }

        if (existing?.id) {
          setFeedback({
            type: "error",
            message: `المستخدم (${cleanEmail}) مسجل بالفعل في منشأة (${targetSlug}).`,
          });
          return;
        }

        const insertPayload: Record<string, any> = {
          tenant_slug: targetSlug,
          name: cleanName,
          email: cleanEmail,
          password: formPassword.trim(),
          role: formRole,
          default_branch_id: formDefaultBranchId || null,
          is_active: true,
          status: "ACTIVE",
        };

        let { error } = await supabase.from("tenant_users").insert([insertPayload]);

        if (error && isMissingColumnError(error)) {
          const minimalInsert = {
            tenant_slug: targetSlug,
            name: cleanName,
            email: cleanEmail,
            password: formPassword.trim(),
            role: formRole,
            is_active: true,
          };
          const retry = await supabase.from("tenant_users").insert([minimalInsert]);
          error = retry.error;
        }

        if (error) {
          setFeedback({ type: "error", message: `فشل إضافة المستخدم: ${error.message}` });
          return;
        }

        await syncUserBranchLink(targetSlug, cleanEmail, formDefaultBranchId || null, formRole);

        setIsUserModalOpen(false);
        await fetchAllTenantAccessData();
        if (onUsersChanged) onUsersChanged();
        setFeedback({ type: "success", message: `✅ تم إضافة المستخدم "${cleanName}" ومزامنته بنجاح.` });
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        message: `حدث خطأ غير متوقع: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setIsSavingUser(false);
    }
  };

  // تفعيل / إيقاف مستخدم
  const handleToggleUserActive = async (user: TenantUserRow) => {
    const targetSlug = (user.tenant_slug || activeSlug).trim().toLowerCase();
    setBusyUserId(user.id);
    setFeedback(null);
    const nextActive = !user.is_active;

    try {
      let { error } = await supabase
        .from("tenant_users")
        .update({
          is_active: nextActive,
          status: nextActive ? "ACTIVE" : "INACTIVE",
        })
        .eq("tenant_slug", targetSlug)
        .eq("id", user.id);

      if (error && isMissingColumnError(error)) {
        const retry = await supabase
          .from("tenant_users")
          .update({ is_active: nextActive })
          .eq("tenant_slug", targetSlug)
          .eq("id", user.id);
        error = retry.error;
      }

      if (error) {
        setFeedback({ type: "error", message: `فشل تغيير حالة المستخدم: ${error.message}` });
        return;
      }

      await fetchAllTenantAccessData();
      if (onUsersChanged) onUsersChanged();
      setFeedback({
        type: "success",
        message: nextActive ? `تم تفعيل حساب "${user.name}".` : `تم إيقاف حساب "${user.name}".`,
      });
    } catch (err: any) {
      setFeedback({ type: "error", message: `خطأ: ${err?.message || "تعذر التحديث"}` });
    } finally {
      setBusyUserId(null);
    }
  };

  // حذف مستخدم
  const handleDeleteUser = async (user: TenantUserRow) => {
    const targetSlug = (user.tenant_slug || activeSlug).trim().toLowerCase();
    setBusyUserId(user.id);
    setFeedback(null);

    try {
      const { error } = await supabase
        .from("tenant_users")
        .delete()
        .eq("tenant_slug", targetSlug)
        .eq("id", user.id);

      if (error) {
        setFeedback({ type: "error", message: `فشل حذف المستخدم: ${error.message}` });
        return;
      }

      setConfirmDeleteUserId(null);
      await fetchAllTenantAccessData();
      if (onUsersChanged) onUsersChanged();
      setFeedback({ type: "success", message: `تم حذف المستخدم "${user.name}" بنجاح.` });
    } catch (err: any) {
      setFeedback({ type: "error", message: `خطأ: ${err?.message || "تعذر الحذف"}` });
    } finally {
      setBusyUserId(null);
    }
  };

  // تبديل وحدة في صلاحيات الدور وحفظها
  const handleToggleRoleModule = (roleCode: UnifiedRoleCode, moduleId: string) => {
    if (roleCode === "admin") return;
    setRoleModulesMap((prev) => {
      const current = prev[roleCode] || [];
      const exists = current.includes(moduleId);
      const next = exists ? current.filter((m) => m !== moduleId) : [...current, moduleId];
      return { ...prev, [roleCode]: next };
    });
  };

  const handleSaveRolePermissions = async (roleCode: UnifiedRoleCode) => {
    if (roleCode === "admin") {
      setFeedback({
        type: "success",
        message: "دور مدير النظام يمتلك كامل الصلاحيات (*) بشكل دائم.",
      });
      return;
    }

    const targetSlug = (isAllTenantsView ? roleTargetTenantSlug || availableTenants[0]?.slug : activeSlug)
      .trim()
      .toLowerCase();

    if (!targetSlug || targetSlug === ALL_TENANTS_KEY) {
      setFeedback({
        type: "error",
        message: "يرجى اختيار المنشأة المراد حفظ مصفوفة الصلاحيات لها.",
      });
      return;
    }

    setIsSavingRole(true);
    setFeedback(null);
    const allowedModules = roleModulesMap[roleCode] || [];

    try {
      const { data: existing, error: checkErr } = await supabase
        .from("role_permissions")
        .select("id")
        .eq("tenant_slug", targetSlug)
        .eq("role_name", roleCode)
        .maybeSingle();

      if (checkErr) {
        setFeedback({
          type: "error",
          message: `تعذر التحقق من جدول الصلاحيات: ${checkErr.message}`,
        });
        return;
      }

      if (existing?.id) {
        const { error: updErr } = await supabase
          .from("role_permissions")
          .update({ allowed_modules: allowedModules })
          .eq("tenant_slug", targetSlug)
          .eq("id", existing.id);

        if (updErr) {
          setFeedback({ type: "error", message: `فشل حفظ صلاحيات الدور: ${updErr.message}` });
          return;
        }
      } else {
        const { error: insErr } = await supabase.from("role_permissions").insert([
          {
            tenant_slug: targetSlug,
            role_name: roleCode,
            allowed_modules: allowedModules,
          },
        ]);

        if (insErr) {
          setFeedback({ type: "error", message: `فشل حفظ صلاحيات الدور: ${insErr.message}` });
          return;
        }
      }

      setFeedback({
        type: "success",
        message: `✅ تم حفظ صلاحيات دور "${getRoleArabicLabel(roleCode)}" لمنشأة (${targetSlug}) بنجاح.`,
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        message: `خطأ غير متوقع أثناء حفظ الصلاحيات: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setIsSavingRole(false);
    }
  };

  // ربط مستخدم بفرع في branch_users + مزامنة الدور مع tenant_users
  const handleAddBranchLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newLinkEmail.trim().toLowerCase();
    const targetSlug = (isAllTenantsView ? newLinkTenantSlug || availableTenants[0]?.slug : activeSlug)
      .trim()
      .toLowerCase();

    if (!targetSlug || targetSlug === ALL_TENANTS_KEY) {
      setFeedback({ type: "error", message: "يرجى اختيار المنشأة أولاً." });
      return;
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ type: "error", message: "يرجى إدخال بريد إلكتروني صحيح للموظف." });
      return;
    }
    if (!newLinkBranchId) {
      setFeedback({ type: "error", message: "يرجى اختيار الفرع المطلوب ربط الموظف به." });
      return;
    }

    setIsSavingLink(true);
    setFeedback(null);

    try {
      const { data: existing, error: checkErr } = await supabase
        .from("branch_users")
        .select("id")
        .eq("tenant_slug", targetSlug)
        .eq("user_email", cleanEmail)
        .eq("branch_id", newLinkBranchId)
        .maybeSingle();

      if (checkErr) {
        setFeedback({ type: "error", message: `تعذر التحقق من الربط: ${checkErr.message}` });
        return;
      }

      if (existing?.id) {
        const { error: updErr } = await supabase
          .from("branch_users")
          .update({ branch_role: newLinkRole, is_active: true })
          .eq("tenant_slug", targetSlug)
          .eq("id", existing.id);

        if (updErr) {
          setFeedback({ type: "error", message: `فشل تحديث ربط الفرع: ${updErr.message}` });
          return;
        }
      } else {
        const payload = {
          tenant_slug: targetSlug,
          branch_id: newLinkBranchId,
          user_email: cleanEmail,
          branch_role: newLinkRole,
          is_active: true,
        };

        let { error: upsertErr } = await supabase
          .from("branch_users")
          .upsert([payload], { onConflict: "tenant_slug,user_email,branch_id" })
          .select()
          .maybeSingle();

        if (upsertErr && String(upsertErr.code || "") === "42P10") {
          const retry = await supabase.from("branch_users").insert([payload]).select().maybeSingle();
          upsertErr = retry.error;
        }

        if (upsertErr) {
          setFeedback({ type: "error", message: `فشل ربط الموظف بالفرع: ${upsertErr.message}` });
          return;
        }
      }

      // مزامنة tenant_users.role إذا كان المستخدم مسجلاً في المنشأة
      await supabase
        .from("tenant_users")
        .update({ role: mapBranchRoleToUnifiedRole(newLinkRole) })
        .eq("tenant_slug", targetSlug)
        .eq("email", cleanEmail);

      setNewLinkEmail("");
      await fetchAllTenantAccessData();
      if (onUsersChanged) onUsersChanged();
      setFeedback({
        type: "success",
        message: `✅ تم ربط "${cleanEmail}" بفرع "${branchNameById[newLinkBranchId] || newLinkBranchId}" ومزامنة الدور بنجاح.`,
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        message: `حدث خطأ غير متوقع: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setIsSavingLink(false);
    }
  };

  const handleChangeBranchLinkRole = async (link: BranchUserLinkRow, nextRole: string) => {
    const targetSlug = (link.tenant_slug || activeSlug).trim().toLowerCase();
    setBusyLinkId(link.id);
    setFeedback(null);

    try {
      const { error } = await supabase
        .from("branch_users")
        .update({ branch_role: nextRole })
        .eq("tenant_slug", targetSlug)
        .eq("id", link.id);

      if (error) {
        setFeedback({ type: "error", message: `فشل تحديث دور الفرع: ${error.message}` });
        return;
      }

      // مزامنة tenant_users.role مع دور الفرع الجديد
      await supabase
        .from("tenant_users")
        .update({ role: mapBranchRoleToUnifiedRole(nextRole) })
        .eq("tenant_slug", targetSlug)
        .eq("email", link.user_email.trim().toLowerCase());

      await fetchAllTenantAccessData();
      if (onUsersChanged) onUsersChanged();
      setFeedback({ type: "success", message: `تم تحديث ومزامنة دور "${link.user_email}" بنجاح.` });
    } catch (err: any) {
      setFeedback({ type: "error", message: `خطأ: ${err?.message || "تعذر التحديث"}` });
    } finally {
      setBusyLinkId(null);
    }
  };

  const handleToggleBranchLinkActive = async (link: BranchUserLinkRow) => {
    const targetSlug = (link.tenant_slug || activeSlug).trim().toLowerCase();
    setBusyLinkId(link.id);
    setFeedback(null);
    const nextActive = !link.is_active;

    try {
      const { error } = await supabase
        .from("branch_users")
        .update({ is_active: nextActive })
        .eq("tenant_slug", targetSlug)
        .eq("id", link.id);

      if (error) {
        setFeedback({ type: "error", message: `فشل تحديث حالة الربط: ${error.message}` });
        return;
      }

      await fetchAllTenantAccessData();
      setFeedback({
        type: "success",
        message: nextActive
          ? `تم تفعيل دخول "${link.user_email}" للفرع.`
          : `تم إيقاف دخول "${link.user_email}" للفرع.`,
      });
    } catch (err: any) {
      setFeedback({ type: "error", message: `خطأ: ${err?.message || "تعذر التحديث"}` });
    } finally {
      setBusyLinkId(null);
    }
  };

  const handleDeleteBranchLink = async (link: BranchUserLinkRow) => {
    const targetSlug = (link.tenant_slug || activeSlug).trim().toLowerCase();
    setBusyLinkId(link.id);
    setFeedback(null);

    try {
      const { error } = await supabase
        .from("branch_users")
        .delete()
        .eq("tenant_slug", targetSlug)
        .eq("id", link.id);

      if (error) {
        setFeedback({ type: "error", message: `فشل إلغاء الربط: ${error.message}` });
        return;
      }

      setConfirmDeleteLinkId(null);
      await fetchAllTenantAccessData();
      setFeedback({ type: "success", message: `تم فك ارتباط "${link.user_email}" بالفرع.` });
    } catch (err: any) {
      setFeedback({ type: "error", message: `خطأ: ${err?.message || "تعذر الحذف"}` });
    } finally {
      setBusyLinkId(null);
    }
  };

  const selectedRoleMeta = useMemo(
    () => UNIFIED_ROLES.find((r) => r.code === selectedRoleCode) || UNIFIED_ROLES[0],
    [selectedRoleCode]
  );

  const activeUsersCount = users.filter((u) => u.is_active).length;
  const inactiveUsersCount = users.length - activeUsersCount;

  return (
    <div className="w-full min-h-[70vh] pb-24 bg-[#0A192F] text-slate-100 p-4 md:p-6 rounded-2xl space-y-5" dir="rtl">
      {/* الترويسة الموحدة SAP Fiori */}
      <div className="bg-[#112240] border border-[#C9A227]/35 rounded-2xl p-5 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            {showBackButton && <BackButton variant="close" />}
            <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/45 flex items-center justify-center text-[#C9A227] shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="text-lg md:text-2xl font-black text-white">
                  إدارة المستخدمين والأدوار والصلاحيات الموحدة
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/40 font-mono">
                  {isAllTenantsView ? "جميع المنشآت" : activeSlug}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                مركز موحد لإدارة حسابات المنشأة، مصفوفة الأدوار والصلاحيات، وربط الموظفين بالفروع
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isOwnerMode && (
              <div className="flex items-center gap-2 bg-[#0A192F] border border-[#C9A227]/40 rounded-xl px-3 py-1.5">
                <Building2 className="w-4 h-4 text-[#C9A227] shrink-0" />
                <select
                  value={activeSlug}
                  onChange={(e) => setActiveSlug(e.target.value)}
                  aria-label="اختيار المنشأة في لوحة المالك"
                  className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer min-w-[200px]"
                >
                  <option value={ALL_TENANTS_KEY} className="bg-[#0A192F] text-[#C9A227]">
                    جميع المنشآت ({availableTenants.length})
                  </option>
                  {availableTenants.map((t) => (
                    <option key={t.slug} value={t.slug} className="bg-[#0A192F] text-white">
                      {t.name} ({t.slug})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => void fetchAllTenantAccessData()}
              disabled={isLoading}
              className="px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${isLoading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* التبويبات الثلاثة */}
        <div className="mt-5 pt-4 border-t border-[#1E3A8A]/60 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("USERS")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all cursor-pointer border ${
              activeTab === "USERS"
                ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] shadow-md"
                : "bg-[#0A192F] text-slate-300 border-[#1E3A8A] hover:border-[#C9A227]/50 hover:text-white"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>المستخدمون ({users.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ROLES")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all cursor-pointer border ${
              activeTab === "ROLES"
                ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] shadow-md"
                : "bg-[#0A192F] text-slate-300 border-[#1E3A8A] hover:border-[#C9A227]/50 hover:text-white"
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>الأدوار ({UNIFIED_ROLES.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("BRANCHES")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all cursor-pointer border ${
              activeTab === "BRANCHES"
                ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] shadow-md"
                : "bg-[#0A192F] text-slate-300 border-[#1E3A8A] hover:border-[#C9A227]/50 hover:text-white"
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>الفروع ({branchLinks.length})</span>
          </button>
        </div>
      </div>

      {/* شريط التنبيهات */}
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-3 border ${
            feedback.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
              : "bg-rose-500/15 border-rose-500/40 text-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-300 hover:text-white cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== التبويب 1: المستخدمون ==================== */}
      {activeTab === "USERS" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-xl p-4">
              <span className="text-[11px] text-slate-400 block">إجمالي المستخدمين</span>
              <span className="text-2xl font-black text-white">{users.length}</span>
            </div>
            <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-xl p-4">
              <span className="text-[11px] text-slate-400 block">الحسابات النشطة</span>
              <span className="text-2xl font-black text-emerald-400">{activeUsersCount}</span>
            </div>
            <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-xl p-4">
              <span className="text-[11px] text-slate-400 block">الحسابات الموقوفة</span>
              <span className="text-2xl font-black text-amber-400">{inactiveUsersCount}</span>
            </div>
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="بحث بالاسم أو البريد أو المنشأة أو الدور..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl pr-10 pl-4 py-2 text-xs text-white outline-none"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as "ALL" | UnifiedRoleCode)}
                aria-label="تصفية حسب الدور"
                className="bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none cursor-pointer min-w-[170px]"
              >
                <option value="ALL">كل الأدوار</option>
                {UNIFIED_ROLES.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.labelAr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={openAddUserModal}
              className="px-4 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
            >
              <UserPlus className="w-4 h-4" />
              <span>إضافة مستخدم جديد</span>
            </button>
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl shadow-lg">
            {isLoading ? (
              <div className="p-10 text-center text-xs font-bold text-slate-400">
                جاري تحميل قائمة المستخدمين...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-10 text-center text-xs font-bold text-slate-400">
                لا يوجد مستخدمون مطابقون للبحث أو الفلتر الحالي.
              </div>
            ) : (
              <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
                <table className="min-w-[900px] w-full text-right text-xs border-collapse">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                    <tr>
                      <th className="py-3 px-4 font-bold">الاسم</th>
                      {isAllTenantsView && <th className="py-3 px-4 font-bold">المنشأة</th>}
                      <th className="py-3 px-4 font-bold">البريد الإلكتروني</th>
                      <th className="py-3 px-4 font-bold">الدور</th>
                      <th className="py-3 px-4 font-bold">الفرع الافتراضي</th>
                      <th className="py-3 px-4 font-bold">الحالة</th>
                      <th className="py-3 px-4 font-bold text-left">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/40">
                    {filteredUsers.map((user) => {
                      const isBusy = busyUserId === user.id;
                      const isConfirmingDel = confirmDeleteUserId === user.id;
                      return (
                        <tr key={user.id} className="hover:bg-[#0A192F]/40 transition-colors">
                          <td className="py-3 px-4 font-bold text-white">{user.name}</td>
                          {isAllTenantsView && (
                            <td className="py-3 px-4">
                              <div className="font-bold text-amber-300">
                                {tenantNameBySlug[user.tenant_slug] || user.tenant_slug}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400" dir="ltr">
                                {user.tenant_slug}
                              </div>
                            </td>
                          )}
                          <td className="py-3 px-4 font-mono text-slate-300" dir="ltr">
                            {user.email}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2.5 py-1 rounded-lg bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/35 text-[11px] font-bold">
                              {getRoleArabicLabel(user.role)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-300">
                            {user.default_branch_id
                              ? branchNameById[user.default_branch_id] || user.default_branch_id
                              : "المركز الرئيسي / الكل"}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                user.is_active
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                  : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                              }`}
                            >
                              {user.is_active ? "نشط" : "موقوف"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-left">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEditUserModal(user)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-[11px] font-bold cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3 text-[#C9A227]" />
                                <span>تعديل</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleUserActive(user)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                  user.is_active
                                    ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30"
                                    : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                }`}
                              >
                                <Power className="w-3 h-3" />
                                <span>{user.is_active ? "إيقاف" : "تفعيل"}</span>
                              </button>
                              {isConfirmingDel ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDeleteUser(user)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer"
                                  >
                                    تأكيد الحذف
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                    className="px-2 py-1 rounded-lg bg-[#0A192F] text-slate-300 border border-[#1E3A8A] text-[11px] font-bold cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteUserId(user.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-bold cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>حذف</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== التبويب 2: الأدوار والصلاحيات ==================== */}
      {activeTab === "ROLES" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* قائمة الأدوار الخمسة */}
          <div className="lg:col-span-5 space-y-3">
            {UNIFIED_ROLES.map((roleMeta) => {
              const isSelected = selectedRoleCode === roleMeta.code;
              const modulesCount =
                roleMeta.code === "admin"
                  ? "جميع الوحدات (*)"
                  : `${(roleModulesMap[roleMeta.code] || []).length} وحدة`;

              return (
                <button
                  key={roleMeta.code}
                  type="button"
                  onClick={() => setSelectedRoleCode(roleMeta.code)}
                  className={`w-full text-right p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? "bg-[#112240] border-[#C9A227] shadow-lg"
                      : "bg-[#112240]/70 border-[#1E3A8A]/70 hover:border-[#C9A227]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-white">{roleMeta.labelAr}</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] font-mono text-[10px] font-bold">
                      {roleMeta.code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{roleMeta.summaryAr}</p>
                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="text-slate-400">النطاق: {roleMeta.scopeAr}</span>
                    <span className="font-bold text-[#C9A227]">{modulesCount}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* تفاصيل وصلاحيات الدور المحدد */}
          <div className="lg:col-span-7 bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1E3A8A]/60">
              <div>
                <h2 className="text-base font-black text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#C9A227]" />
                  <span>صلاحيات دور: {selectedRoleMeta.labelAr}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{selectedRoleMeta.summaryAr}</p>
              </div>
              <div className="flex items-center gap-2">
                {isAllTenantsView && availableTenants.length > 0 && (
                  <select
                    value={roleTargetTenantSlug}
                    onChange={(e) => setRoleTargetTenantSlug(e.target.value)}
                    aria-label="المنشأة المستهدفة للأدوار"
                    className="bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none cursor-pointer"
                  >
                    {availableTenants.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.name} ({t.slug})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  disabled={isSavingRole}
                  onClick={() => void handleSaveRolePermissions(selectedRoleMeta.code)}
                  className="px-4 py-2 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingRole ? "جاري الحفظ..." : "حفظ الصلاحيات"}</span>
                </button>
              </div>
            </div>

            {/* ملخص قدرات الدور */}
            <div className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl p-3.5 space-y-1.5">
              <span className="text-xs font-bold text-[#C9A227] block">القدرات المعتمدة للدور:</span>
              <ul className="space-y-1 text-xs text-slate-200">
                {selectedRoleMeta.capabilities.map((cap, idx) => (
                  <li key={idx}>• {cap}</li>
                ))}
              </ul>
            </div>

            {/* مصفوفة الوحدات والشاشات */}
            {selectedRoleMeta.code === "admin" ? (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-xs font-bold text-emerald-200">
                دور مدير النظام (admin) يمتلك وصولاً كاملاً غير مقيد لجميع الوحدات والفروع والتقارير.
              </div>
            ) : (
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-300 block">
                  الشاشات والوحدات المسموح بها ({(roleModulesMap[selectedRoleMeta.code] || []).length}):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[380px] overflow-y-auto pr-1">
                  {ERP_MODULES_CATALOG.map((mod) => {
                    const activeList = roleModulesMap[selectedRoleMeta.code] || [];
                    const checked = activeList.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                          checked
                            ? "bg-[#C9A227]/15 border-[#C9A227]/50 text-white"
                            : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{mod.labelAr}</div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {mod.section}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleRoleModule(selectedRoleMeta.code, mod.id)}
                          className="w-4 h-4 accent-[#C9A227] cursor-pointer shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== التبويب 3: ربط المستخدمين بالفروع ==================== */}
      {activeTab === "BRANCHES" && (
        <div className="space-y-4">
          {/* نموذج ربط مستخدم بفرع */}
          <form
            onSubmit={handleAddBranchLink}
            className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-black text-[#C9A227]">
              <Link2 className="w-4 h-4" />
              <span>ربط مستخدم بفرع (branch_users)</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              {isAllTenantsView && availableTenants.length > 0 && (
                <div className="md:col-span-12 space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300 block">
                    المنشأة المستهدفة *
                  </label>
                  <select
                    value={newLinkTenantSlug}
                    onChange={(e) => {
                      const nextSlug = e.target.value;
                      setNewLinkTenantSlug(nextSlug);
                      const firstBr = branches.find(
                        (b) => !b.tenant_slug || b.tenant_slug === nextSlug
                      );
                      setNewLinkBranchId(firstBr?.id || "");
                    }}
                    aria-label="اختيار المنشأة لربط الفرع"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none cursor-pointer"
                  >
                    {availableTenants.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.name} ({t.slug})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="md:col-span-4 space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 block">
                  البريد الإلكتروني للمستخدم
                </label>
                <input
                  type="email"
                  required
                  list="unified-tenant-user-emails"
                  value={newLinkEmail}
                  onChange={(e) => setNewLinkEmail(e.target.value)}
                  placeholder="user@company.com"
                  dir="ltr"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <datalist id="unified-tenant-user-emails">
                  {users
                    .filter((u) => !isAllTenantsView || !newLinkTenantSlug || u.tenant_slug === newLinkTenantSlug)
                    .map((u) => (
                      <option key={u.id} value={u.email}>
                        {u.name}
                      </option>
                    ))}
                </datalist>
              </div>

              <div className="md:col-span-3 space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 block">الفرع</label>
                <select
                  value={newLinkBranchId}
                  onChange={(e) => setNewLinkBranchId(e.target.value)}
                  aria-label="اختيار الفرع"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none cursor-pointer"
                >
                  <option value="">-- اختر الفرع --</option>
                  {branches
                    .filter((b) => !isAllTenantsView || !newLinkTenantSlug || !b.tenant_slug || b.tenant_slug === newLinkTenantSlug)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.branch_name}
                        {b.branch_code ? ` (${b.branch_code})` : ""}
                      </option>
                    ))}
                </select>
              </div>

              <div className="md:col-span-3 space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 block">
                  الدور داخل الفرع
                </label>
                <select
                  value={newLinkRole}
                  onChange={(e) => setNewLinkRole(e.target.value)}
                  aria-label="اختيار الدور في الفرع"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none cursor-pointer"
                >
                  {BRANCH_LINK_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={isSavingLink}
                  className="w-full py-2.5 px-3 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {isSavingLink ? "جاري الربط..." : "ربط بالفرع"}
                </button>
              </div>
            </div>
          </form>

          {/* شريط الفلترة */}
          <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={linkEmailSearch}
                onChange={(e) => setLinkEmailSearch(e.target.value)}
                placeholder="بحث بالبريد الإلكتروني للموظف..."
                className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl pr-10 pl-4 py-2 text-xs text-white outline-none"
              />
            </div>
            <select
              value={branchFilterId}
              onChange={(e) => setBranchFilterId(e.target.value)}
              aria-label="تصفية حسب الفرع"
              className="bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none cursor-pointer min-w-[200px]"
            >
              <option value="">كل الفروع</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.branch_name}
                </option>
              ))}
            </select>
          </div>

          {/* جدول ارتباطات الفروع */}
          <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl shadow-lg">
            {isLoading ? (
              <div className="p-10 text-center text-xs font-bold text-slate-400">
                جاري تحميل ارتباطات الفروع...
              </div>
            ) : filteredBranchLinks.length === 0 ? (
              <div className="p-10 text-center text-xs font-bold text-slate-400">
                لا توجد ارتباطات مسجلة بين المستخدمين والفروع.
              </div>
            ) : (
              <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
                <table className="min-w-[900px] w-full text-right text-xs border-collapse">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                    <tr>
                      <th className="py-3 px-4 font-bold">البريد الإلكتروني</th>
                      {isAllTenantsView && <th className="py-3 px-4 font-bold">المنشأة</th>}
                      <th className="py-3 px-4 font-bold">الفرع</th>
                      <th className="py-3 px-4 font-bold">الدور في الفرع</th>
                      <th className="py-3 px-4 font-bold">الحالة</th>
                      <th className="py-3 px-4 font-bold text-left">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/40">
                    {filteredBranchLinks.map((link) => {
                      const isBusy = busyLinkId === link.id;
                      const isConfirmDel = confirmDeleteLinkId === link.id;
                      return (
                        <tr key={link.id} className="hover:bg-[#0A192F]/40">
                          <td className="py-3 px-4 font-mono text-white" dir="ltr">
                            {link.user_email}
                          </td>
                          {isAllTenantsView && (
                            <td className="py-3 px-4 text-xs">
                              <span className="font-bold text-slate-200">
                                {tenantNameBySlug[link.tenant_slug] || link.tenant_slug}
                              </span>
                            </td>
                          )}
                          <td className="py-3 px-4 font-bold text-[#C9A227]">
                            {branchNameById[link.branch_id] || link.branch_id}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={link.branch_role}
                              disabled={isBusy}
                              onChange={(e) =>
                                void handleChangeBranchLinkRole(link, e.target.value)
                              }
                              aria-label={`تغيير دور ${link.user_email}`}
                              className="bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-lg px-2 py-1 text-xs font-bold text-white outline-none cursor-pointer"
                            >
                              {BRANCH_LINK_ROLE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <span className="sr-only">
                              {getBranchRoleArabicLabel(link.branch_role)}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                link.is_active
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                  : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                              }`}
                            >
                              {link.is_active ? "نشط" : "موقوف"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-left">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleBranchLinkActive(link)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                  link.is_active
                                    ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30"
                                    : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                }`}
                              >
                                {link.is_active ? "إيقاف" : "تفعيل"}
                              </button>
                              {isConfirmDel ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDeleteBranchLink(link)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer"
                                  >
                                    تأكيد
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteLinkId(null)}
                                    className="px-2 py-1 rounded-lg bg-[#0A192F] text-slate-300 border border-[#1E3A8A] text-[11px] font-bold cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteLinkId(link.id)}
                                  className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-bold cursor-pointer"
                                >
                                  حذف
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* نافذة إضافة / تعديل مستخدم */}
      {isUserModalOpen && (
        <WindowModal
          isOpen={isUserModalOpen}
          onClose={() => setIsUserModalOpen(false)}
          title={editingUser ? `تعديل المستخدم: ${editingUser.name}` : "إضافة مستخدم جديد"}
        >
          <form onSubmit={handleSaveUser} className="space-y-4 text-xs" dir="rtl">
            {isAllTenantsView && !editingUser && (
              <div className="space-y-1">
                <label className="font-bold text-slate-300 block">المنشأة المستهدفة *</label>
                <select
                  required
                  value={formTenantSlug}
                  onChange={(e) => {
                    const nextSlug = e.target.value;
                    setFormTenantSlug(nextSlug);
                    const tenantBranches = branches.filter(
                      (b) => !b.tenant_slug || b.tenant_slug === nextSlug
                    );
                    setFormDefaultBranchId(tenantBranches[0]?.id || "");
                  }}
                  aria-label="اختيار المنشأة للمستخدم الجديد"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-white font-bold outline-none cursor-pointer"
                >
                  <option value="">-- اختر المنشأة --</option>
                  {availableTenants.map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.name} ({t.slug})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="font-bold text-slate-300 block">الاسم الكامل *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="أحمد محمد"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl pr-9 pl-3 py-2.5 text-white outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-300 block">البريد الإلكتروني *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  disabled={Boolean(editingUser)}
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="user@company.com"
                  dir="ltr"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl pr-9 pl-3 py-2.5 text-white font-mono outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-300 block">
                {editingUser ? "كلمة مرور جديدة (اختياري)" : "كلمة المرور *"}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required={!editingUser}
                  minLength={editingUser ? undefined : 6}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="••••••••"
                  dir="ltr"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl pr-9 pl-3 py-2.5 text-white font-mono outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-slate-300 block">الدور الوظيفي</label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UnifiedRoleCode)}
                  aria-label="اختيار الدور"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-white font-bold outline-none cursor-pointer"
                >
                  {UNIFIED_ROLES.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.labelAr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-300 block">الفرع الافتراضي</label>
                <select
                  value={formDefaultBranchId}
                  onChange={(e) => setFormDefaultBranchId(e.target.value)}
                  aria-label="اختيار الفرع الافتراضي"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-white font-bold outline-none cursor-pointer"
                >
                  <option value="">المركز الرئيسي / غير مقيد</option>
                  {branches
                    .filter((b) => !formTenantSlug || !b.tenant_slug || b.tenant_slug === formTenantSlug)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.branch_name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
              <button
                type="button"
                onClick={() => setIsUserModalOpen(false)}
                className="px-4 py-2 bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-300 rounded-xl font-bold border border-[#1E3A8A] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSavingUser}
                className="px-5 py-2 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl font-black cursor-pointer disabled:opacity-50"
              >
                {isSavingUser ? "جاري الحفظ..." : editingUser ? "حفظ التعديلات" : "إضافة المستخدم"}
              </button>
            </div>
          </form>
        </WindowModal>
      )}
    </div>
  );
};

export default UnifiedUsersRolesView;
