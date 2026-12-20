import React, { useState, useEffect, useMemo } from "react";
import {
  Shield,
  ShieldCheck,
  Users,
  Key,
  Lock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  Zap,
  Sliders,
  Terminal,
  FileSpreadsheet,
  Printer,
  Copy,
  Trash2,
  Send,
  HelpCircle,
  Layers,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  Info,
  Check,
  AlertTriangle,
  Building2,
} from "lucide-react";
import { BackButton } from "./common/BackButton";
import { Branch, ERPUser } from "../types/erp";
import { NavTab } from "./Sidebar";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { getRoleLabel } from "../App";
import { universalPrint } from "../utils/printHelper";
import {
  fetchBranchesFromCloud,
  fetchTenantUsersWithBranch,
  updateUserDefaultBranch,
  TenantUserBranchRecord,
  resolveActiveTenantSlug,
} from "../services/branchAccountingService";
import { deductPoints, FUE_POINTS_COST, INSUFFICIENT_POINTS_MESSAGE } from "../services/fuePointsService";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";
import { UnifiedUsersRolesView } from "./UnifiedUsersRolesView";

export interface RolePermissionConfig {
  id: string; // e.g. "MANAGER", "ACCOUNTANT", "CASHIER", "PURCHASER", "AUDITOR"
  code: string;
  nameAr: string;
  nameEn: string;
  description: string;
  badgeColor: string;
  defaultRoute: NavTab;
  defaultRouteNameAr: string;
  status: "ACTIVE" | "INACTIVE";
  coveragePercentage: number;
  allowedTabs: NavTab[];
  permissions: {
    dashboardView: boolean;
    chartOfAccounts: boolean;
    journalEntries: boolean;
    generalLedger: boolean;
    vouchers: boolean;
    financialReports: boolean;
    salesPos: boolean;
    purchasesVendors: boolean;
    inventory: boolean;
    fixedAssets: boolean;
    costCenters: boolean;
    settings: boolean;
    userManagement: boolean;
    cloudSync: boolean;
    backupArchive: boolean;
  };
}

export interface RoleSwitchAuditLogEntry {
  id: string;
  username: string;
  fromRole: string;
  toRole: string;
  timestamp: string;
  tenantSlug: string;
  tenantName: string;
  status: "SUCCESS" | "FAILED";
  details: string;
}

interface RolesAndPermissionsManagementViewProps {
  currentUser?: ERPUser | null;
  onSwitchRole?: (role: "MANAGER" | "ACCOUNTANT" | "PURCHASER" | "CASHIER" | "AUDITOR") => void;
  onSwitchBackToManager?: () => void;
  onNavigateToTab?: (tab: NavTab) => void;
}

const DEFAULT_ROLES_CONFIG: RolePermissionConfig[] = [
  {
    id: "MANAGER",
    code: "SYSTEM_ADMIN",
    nameAr: "المدير العام (الإدارة العليا)",
    nameEn: "Executive General Manager",
    description: "كامل الصلاحيات والتحكم السيادي بجميع مفاصل المنشأة، التقارير والرقابة العامة",
    badgeColor: "bg-purple-950 text-purple-300 border-purple-500/50",
    defaultRoute: "DASHBOARD",
    defaultRouteNameAr: "لوحة التحكم التنفيذية (Dashboard)",
    status: "ACTIVE",
    coveragePercentage: 100,
    allowedTabs: [
      "DASHBOARD", "CHART_OF_ACCOUNTS", "JOURNAL_ENTRIES", "GENERAL_LEDGER", "VOUCHERS",
      "SALES_RETURNS", "PURCHASES_RETURNS", "CUSTOMERS_AR", "VENDORS_AP", "INVENTORY",
      "FINANCIAL_REPORTS", "CASH_FLOW", "FIXED_ASSETS", "COST_CENTERS", "EXPENSES_AND_REVENUES",
      "SETTINGS", "SECURITY_AND_ROLES", "SCHEDULED_BACKUP", "CLOUD_SYNC", "SUPER_ADMIN_SUBSCRIPTIONS"
    ],
    permissions: {
      dashboardView: true,
      chartOfAccounts: true,
      journalEntries: true,
      generalLedger: true,
      vouchers: true,
      financialReports: true,
      salesPos: true,
      purchasesVendors: true,
      inventory: true,
      fixedAssets: true,
      costCenters: true,
      settings: true,
      userManagement: true,
      cloudSync: true,
      backupArchive: true,
    },
  },
  {
    id: "ACCOUNTANT",
    code: "ACCOUNTANT",
    nameAr: "المحاسب المالي العام",
    nameEn: "General Chief Accountant",
    description: "مسؤول الحسابات المالية، القيود اليومية، ميزان المراجعة، الخزينة، وإقفال الفترات",
    badgeColor: "bg-blue-950 text-blue-300 border-blue-500/50",
    defaultRoute: "GENERAL_LEDGER",
    defaultRouteNameAr: "دفتر الأستاذ العام (General Ledger)",
    status: "ACTIVE",
    coveragePercentage: 65,
    allowedTabs: [
      "DASHBOARD", "CHART_OF_ACCOUNTS", "JOURNAL_ENTRIES", "GENERAL_LEDGER", "VOUCHERS",
      "CASH_AND_BANK", "EXPENSES_AND_REVENUES", "CUSTOMERS_AR", "VENDORS_AP", "FINANCIAL_REPORTS",
      "CASH_FLOW", "FIXED_ASSETS", "COST_CENTERS", "COST_ACCOUNTING"
    ],
    permissions: {
      dashboardView: true,
      chartOfAccounts: true,
      journalEntries: true,
      generalLedger: true,
      vouchers: true,
      financialReports: true,
      salesPos: false,
      purchasesVendors: false,
      inventory: false,
      fixedAssets: true,
      costCenters: true,
      settings: false,
      userManagement: false,
      cloudSync: true,
      backupArchive: false,
    },
  },
  {
    id: "CASHIER",
    code: "CASHIER",
    nameAr: "مسؤول المبيعات ونقاط البيع (الكاشير)",
    nameEn: "Sales & POS Cashier",
    description: "إصدار فواتير المبيعات النقدية والآجلة، سندات القبض، ومتابعة رصيد الصندوق اليومي",
    badgeColor: "bg-emerald-950 text-emerald-300 border-emerald-500/50",
    defaultRoute: "SALES_RETURNS",
    defaultRouteNameAr: "فواتير المبيعات ونقاط البيع (Sales & POS)",
    status: "ACTIVE",
    coveragePercentage: 40,
    allowedTabs: [
      "DASHBOARD", "SALES_RETURNS", "CUSTOMERS_AR", "CLIENT_EXCHANGE", "VOUCHERS",
      "CASH_AND_BANK", "INVENTORY"
    ],
    permissions: {
      dashboardView: true,
      chartOfAccounts: false,
      journalEntries: false,
      generalLedger: false,
      vouchers: true,
      financialReports: false,
      salesPos: true,
      purchasesVendors: false,
      inventory: true,
      fixedAssets: false,
      costCenters: false,
      settings: false,
      userManagement: false,
      cloudSync: true,
      backupArchive: false,
    },
  },
  {
    id: "PURCHASER",
    code: "PURCHASER",
    nameAr: "مسؤول المشتريات والمخازن",
    nameEn: "Purchasing & Inventory Officer",
    description: "إدخال فواتير الشراء، إدارة الموردين، أوامر التوريد، ومراقبة جرد المخزون",
    badgeColor: "bg-amber-950 text-amber-300 border-amber-500/50",
    defaultRoute: "PURCHASES_RETURNS",
    defaultRouteNameAr: "فواتير المشتريات والموردين (Purchases)",
    status: "ACTIVE",
    coveragePercentage: 40,
    allowedTabs: [
      "DASHBOARD", "PURCHASES_RETURNS", "VENDORS_AP", "INVENTORY", "VOUCHERS",
      "CASH_AND_BANK"
    ],
    permissions: {
      dashboardView: true,
      chartOfAccounts: false,
      journalEntries: false,
      generalLedger: false,
      vouchers: true,
      financialReports: false,
      salesPos: false,
      purchasesVendors: true,
      inventory: true,
      fixedAssets: false,
      costCenters: false,
      settings: false,
      userManagement: false,
      cloudSync: true,
      backupArchive: false,
    },
  },
  {
    id: "AUDITOR",
    code: "AUDITOR",
    nameAr: "المراجع والمدقق المالي الخارجي",
    nameEn: "Financial Auditor & Compliance",
    description: "مطابقة الحسابات، التدقيق المحاسبي، مراجعة التقارير المالية والختامية (قراءة فقط)",
    badgeColor: "bg-teal-950 text-teal-300 border-teal-500/50",
    defaultRoute: "FINANCIAL_REPORTS",
    defaultRouteNameAr: "التقارير المالية وميزان المراجعة (Reports)",
    status: "ACTIVE",
    coveragePercentage: 35,
    allowedTabs: [
      "DASHBOARD", "CHART_OF_ACCOUNTS", "JOURNAL_ENTRIES", "GENERAL_LEDGER", "FINANCIAL_REPORTS",
      "CASH_FLOW", "FIXED_ASSETS", "COST_ACCOUNTING", "LEGAL_DOCUMENTS"
    ],
    permissions: {
      dashboardView: true,
      chartOfAccounts: true,
      journalEntries: true,
      generalLedger: true,
      vouchers: false,
      financialReports: true,
      salesPos: false,
      purchasesVendors: false,
      inventory: false,
      fixedAssets: true,
      costCenters: true,
      settings: false,
      userManagement: false,
      cloudSync: false,
      backupArchive: false,
    },
  },
];

export const RolesAndPermissionsManagementView: React.FC<RolesAndPermissionsManagementViewProps> = ({
  currentUser,
  onSwitchRole,
  onSwitchBackToManager,
  onNavigateToTab,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<"ROLES_LIST" | "USER_BRANCHES" | "MATRIX" | "AUDIT_LOGS" | "DEBUG_LAB">("ROLES_LIST");
  const [tenantUsers, setTenantUsers] = useState<TenantUserBranchRecord[]>([]);
  const [branchesList, setBranchesList] = useState<Branch[]>([]);
  const [userBranchDrafts, setUserBranchDrafts] = useState<Record<string, string>>({});
  const [savingUserBranchId, setSavingUserBranchId] = useState<string | null>(null);

  useEffect(() => {
    const slug = resolveActiveTenantSlug();
    Promise.all([fetchTenantUsersWithBranch(slug), fetchBranchesFromCloud(slug)]).then(([uList, bList]) => {
      setTenantUsers(uList);
      setBranchesList(bList);
      const drafts: Record<string, string> = {};
      uList.forEach((u) => {
        drafts[u.id] = u.default_branch_id || bList[0]?.id || "BR-SANAA-MAIN";
      });
      setUserBranchDrafts(drafts);
    });
  }, []);
  const [rolesConfig, setRolesConfig] = useState<RolePermissionConfig[]>(() => {
    try {
      const saved = localStorage.getItem("medo_roles_permissions_config");
      return saved ? JSON.parse(saved) : DEFAULT_ROLES_CONFIG;
    } catch {
      return DEFAULT_ROLES_CONFIG;
    }
  });

  const [selectedRoleForEdit, setSelectedRoleForEdit] = useState<RolePermissionConfig | null>(null);
  const [debugLogs, setDebugLogs] = useState<string[]>([
    `[${new Date().toLocaleTimeString('ar-YE')}] 🛡️ تم تحميل منظومة إدارة الصلاحيات والأدوار بنجاح`,
    `[${new Date().toLocaleTimeString('ar-YE')}] 🏢 المنشأة النشطة: ${TenantIsolationService.resolveActiveTenant()} (${TenantIsolationService.getTenantName(TenantIsolationService.resolveActiveTenant())})`,
    `[${new Date().toLocaleTimeString('ar-YE')}] 🎭 الدور الحالي: ${currentUser?.role || "SYSTEM_ADMIN"} (${getRoleLabel(currentUser?.role)})`,
  ]);

  const [auditLogs, setAuditLogs] = useState<RoleSwitchAuditLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem("medo_role_switch_audit_logs");
      if (saved) return JSON.parse(saved);
    } catch {}
    
    const tenant = TenantIsolationService.resolveActiveTenant() || "binziyad";
    const tenantName = TenantIsolationService.getTenantName(tenant) || "بن زياد";
    return [
      {
        id: "LOG-001",
        username: "admin (أ. بدر عايض)",
        fromRole: "المدير العام",
        toRole: "المحاسب المالي",
        timestamp: new Date(Date.now() - 3600000).toLocaleTimeString("ar-YE"),
        tenantSlug: tenant,
        tenantName: tenantName,
        status: "SUCCESS",
        details: "تبديل تجريبي إلى دفتر الأستاذ العام",
      },
      {
        id: "LOG-002",
        username: "admin (أ. بدر عايض)",
        fromRole: "المحاسب المالي",
        toRole: "مسؤول المبيعات (الكاشير)",
        timestamp: new Date(Date.now() - 1800000).toLocaleTimeString("ar-YE"),
        tenantSlug: tenant,
        tenantName: tenantName,
        status: "SUCCESS",
        details: "تبديل تجريبي إلى فواتير المبيعات ونقاط البيع",
      },
      {
        id: "LOG-003",
        username: "admin (أ. بدر عايض)",
        fromRole: "مسؤول المبيعات (الكاشير)",
        toRole: "المدير العام",
        timestamp: new Date(Date.now() - 600000).toLocaleTimeString("ar-YE"),
        tenantSlug: tenant,
        tenantName: tenantName,
        status: "SUCCESS",
        details: "استعادة جلسة الإدارة العليا وصلاحيات المدير",
      },
    ];
  });

  const [copiedLogs, setCopiedLogs] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [isAddRoleModalOpen, setIsAddRoleModalOpen] = useState(false);
  const [newRoleNameAr, setNewRoleNameAr] = useState("");
  const [newRoleNameEn, setNewRoleNameEn] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");
  const [newRoleDefaultRoute, setNewRoleDefaultRoute] = useState<NavTab>("DASHBOARD");
  const [newRoleError, setNewRoleError] = useState<string | null>(null);

  const activeTenant = TenantIsolationService.resolveActiveTenant() || "binziyad";
  const activeTenantName = TenantIsolationService.getTenantName(activeTenant) || "مجموعة بن زياد التجارية";

  const addDebugLog = (msg: string) => {
    const timeStr = new Date().toLocaleTimeString("ar-YE");
    setDebugLogs((prev) => [`[${timeStr}] ${msg}`, ...prev.slice(0, 99)]);
  };

  const handleRoleSelectTest = (roleId: "MANAGER" | "ACCOUNTANT" | "PURCHASER" | "CASHIER" | "AUDITOR") => {
    addDebugLog(`🔄 Switching role to: ${roleId}`);
    addDebugLog(`🏢 Tenant: ${activeTenant} (${activeTenantName})`);
    
    const roleObj = rolesConfig.find((r) => r.id === roleId);
    const targetRoute = roleObj ? roleObj.defaultRoute : "DASHBOARD";
    addDebugLog(`🎯 Redirecting to: ${targetRoute}`);
    addDebugLog(`✅ Permissions applied for: ${getRoleLabel(roleId)}`);

    // Add to audit logs
    const newLog: RoleSwitchAuditLogEntry = {
      id: `LOG-${Date.now().toString().slice(-4)}`,
      username: currentUser?.name || "admin",
      fromRole: getRoleLabel(currentUser?.role),
      toRole: getRoleLabel(roleId),
      timestamp: new Date().toLocaleTimeString("ar-YE"),
      tenantSlug: activeTenant,
      tenantName: activeTenantName,
      status: "SUCCESS",
      details: `تبديل مباشر إلى ${roleObj?.nameAr || roleId} (${targetRoute})`,
    };

    const updatedLogs = [newLog, ...auditLogs.slice(0, 49)];
    setAuditLogs(updatedLogs);
    try {
      localStorage.setItem("medo_role_switch_audit_logs", JSON.stringify(updatedLogs));
    } catch {}

    if (roleId === "MANAGER") {
      if (onSwitchBackToManager) onSwitchBackToManager();
    } else {
      if (onSwitchRole) onSwitchRole(roleId);
    }
  };

  const handleSaveRoleEdit = () => {
    if (!selectedRoleForEdit) return;
    const updated = rolesConfig.map((r) => (r.id === selectedRoleForEdit.id ? selectedRoleForEdit : r));
    setRolesConfig(updated);
    try {
      localStorage.setItem("medo_roles_permissions_config", JSON.stringify(updated));
    } catch {}
    setSaveSuccessMsg(`✅ تم حفظ وتحديث مصفوفة صلاحيات دور (${selectedRoleForEdit.nameAr}) بنجاح!`);
    addDebugLog(`💾 تم تحديث صلاحيات الدور: ${selectedRoleForEdit.id}`);
    setTimeout(() => setSaveSuccessMsg(null), 4000);
    setSelectedRoleForEdit(null);
  };

  const handleCreateCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewRoleError(null);
    if (!newRoleNameAr.trim()) {
      setNewRoleError("يرجى إدخال اسم الدور بالعربية");
      return;
    }

    const canDeduct = await deductPoints(activeTenant, FUE_POINTS_COST.ADD_ROLE, "إضافة دور");
    if (!canDeduct) {
      setNewRoleError(INSUFFICIENT_POINTS_MESSAGE);
      return;
    }

    const customId = `CUSTOM_${Date.now().toString().slice(-5)}`;
    const newRole: RolePermissionConfig = {
      id: customId,
      code: customId,
      nameAr: newRoleNameAr.trim(),
      nameEn: newRoleNameEn.trim() || "Custom Role",
      description: newRoleDescription.trim() || "دور وظيفي مخصص جديد",
      badgeColor: "bg-indigo-950 text-indigo-300 border-indigo-500/50",
      defaultRoute: newRoleDefaultRoute,
      defaultRouteNameAr: newRoleDefaultRoute,
      status: "ACTIVE",
      coveragePercentage: 50,
      allowedTabs: ["DASHBOARD", newRoleDefaultRoute],
      permissions: {
        dashboardView: true,
        chartOfAccounts: false,
        journalEntries: false,
        generalLedger: false,
        vouchers: true,
        financialReports: false,
        salesPos: true,
        purchasesVendors: false,
        inventory: false,
        fixedAssets: false,
        costCenters: false,
        settings: false,
        userManagement: false,
        cloudSync: true,
        backupArchive: false,
      },
    };

    const updated = [...rolesConfig, newRole];
    setRolesConfig(updated);
    try {
      localStorage.setItem("medo_roles_permissions_config", JSON.stringify(updated));
    } catch {}

    setSaveSuccessMsg(`✅ تم إنشاء الدور "${newRole.nameAr}" بنجاح (-${FUE_POINTS_COST.ADD_ROLE} نقاط)!`);
    addDebugLog(`➕ تم إضافة دور جديد: ${newRole.nameAr}`);
    setTimeout(() => setSaveSuccessMsg(null), 4000);
    setNewRoleNameAr("");
    setNewRoleNameEn("");
    setNewRoleDescription("");
    setIsAddRoleModalOpen(false);
  };

  const handleResetAllToDefault = () => {
    if (window.confirm("هل أنت متأكد من استعادة مصفوفة الصلاحيات الافتراضية للنظام؟")) {
      setRolesConfig(DEFAULT_ROLES_CONFIG);
      try {
        localStorage.removeItem("medo_roles_permissions_config");
      } catch {}
      setSaveSuccessMsg("🔄 تم استعادة مصفوفة الصلاحيات القياسية لجميع الأدوار بنجاح!");
      addDebugLog("🔄 تم إعادة ضبط الصلاحيات إلى التكوين القياسي");
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    }
  };

  const handleToggleMatrixPermission = (roleId: string, permKey: keyof RolePermissionConfig["permissions"]) => {
    const updated = rolesConfig.map((role) => {
      if (role.id === roleId) {
        const newVal = !role.permissions[permKey];
        return {
          ...role,
          permissions: {
            ...role.permissions,
            [permKey]: newVal,
          },
        };
      }
      return role;
    });
    setRolesConfig(updated);
    try {
      localStorage.setItem("medo_roles_permissions_config", JSON.stringify(updated));
    } catch {}
    addDebugLog(`✏️ تم تعديل الصلاحية [${permKey}] للدور [${roleId}]`);
  };

  const handleCopyLogs = () => {
    navigator.clipboard.writeText(debugLogs.join("\n"));
    setCopiedLogs(true);
    setTimeout(() => setCopiedLogs(false), 2000);
  };

  const handleClearLogs = () => {
    setDebugLogs([`[${new Date().toLocaleTimeString("ar-YE")}] 🧹 تم مسح سجلات التشخيص بنجاح`]);
  };

  const handleExportAuditLogs = () => {
    const headers = "المعرف,المستخدم,من دور,إلى دور,الوقت,المنشأة,الحالة,التفاصيل\n";
    const rows = auditLogs
      .map((l) => `"${l.id}","${l.username}","${l.fromRole}","${l.toRole}","${l.timestamp}","${l.tenantName}","${l.status}","${l.details}"`)
      .join("\n");
    const blob = new Blob(["\uFEFF" + headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Medo_ERP_Role_Switch_Audit_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات إدارة الأدوار والأمان...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("SECURITY_AND_ROLES")) {
    return (
      <Unauthorized
        moduleKey="SECURITY_AND_ROLES"
        moduleName="الأمان والصلاحيات وإدارة الأدوار"
      />
    );
  }

  return <UnifiedUsersRolesView initialTab="ROLES" showBackButton />;
  return (
    <div className="space-y-6 animate-fadeIn pb-12" dir="rtl">
      {/* 👑 Top Sovereign Header Banner */}
      <div className="relative overflow-hidden rounded-xl bg-[#112240] border border-[#1E3A8A]/50 p-4 md:p-6 shadow-lg shadow-black/20">
        <div className="absolute top-0 right-0 w-72 h-72 bg-[#1E3A8A]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-[#C9A227]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center text-2xl sm:text-3xl shadow-lg shadow-black/20 shrink-0">
              🎭
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  إدارة الأدوار والمصفوفة السيادية للصلاحيات
                </h1>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/40 whitespace-nowrap">
                  Role-Based Access Control (RBAC)
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
                تحكم كامل في الأدوار الـ 5 المعتمدة، الصفحات الافتراضية، مصفوفة الصلاحيات، وسجل التدقيق الفوري لتبديلات الأدوار.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => {
                setNewRoleError(null);
                setIsAddRoleModalOpen(true);
              }}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black shadow-md transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>➕ إضافة دور جديد</span>
            </button>
            <button
              onClick={handleResetAllToDefault}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-200 text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 text-[#C9A227]" />
              <span>استعادة المصفوفة القياسية</span>
            </button>
            <button
              onClick={() => handleRoleSelectTest("MANAGER")}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-black shadow-md transition flex items-center gap-2 cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 text-[#C9A227]" />
              <span>وضع المدير العام 👑</span>
            </button>
            <BackButton variant="close" />
          </div>
        </div>

        {/* Success Alert Banner */}
        {saveSuccessMsg && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2.5 animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}
      </div>

      {/* 📊 KPI Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold">الأدوار المعتمدة</span>
            <div className="p-2 rounded-lg bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/60">
              <Shield className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black font-mono tabular-nums text-white mt-2">5</div>
          <span className="text-[11px] text-slate-400 font-medium block mt-1">مدير، محاسب، كاشير، مشتريات، مراجع</span>
        </div>

        <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold">المستخدمون النشطون</span>
            <div className="p-2 rounded-lg bg-[#0A192F] text-sky-400 border border-[#1E3A8A]/60">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black font-mono tabular-nums text-white mt-2">1,250+</div>
          <span className="text-[11px] text-sky-400 font-medium block mt-1">مربوطين بالمنشأة والمستودعات</span>
        </div>

        <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold">الجلسات المفتوحة</span>
            <div className="p-2 rounded-lg bg-[#0A192F] text-emerald-400 border border-[#1E3A8A]/60">
              <Key className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black font-mono tabular-nums text-emerald-400 mt-2">15 نشطة</div>
          <span className="text-[11px] text-emerald-400/90 font-medium block mt-1">مشفرة بتوكنات آمنة JWT</span>
        </div>

        <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-bold">الدور الحالي المفعل</span>
            <div className="p-2 rounded-lg bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/60">
              <Zap className="w-5 h-5" />
            </div>
          </div>
          <div className="text-lg font-black text-[#C9A227] mt-2 truncate">
            {getRoleLabel(currentUser?.role)}
          </div>
          <span className="text-[11px] text-slate-400 font-mono block mt-1 truncate">
            المنشأة: {activeTenantName}
          </span>
        </div>
      </div>

      {/* ⚡ Quick Live Role Switcher Test Bar */}
      <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C9A227] animate-ping shrink-0" />
          <span className="text-xs font-black text-white flex items-center gap-1.5">
            <span>⚡ اختبار سريع للتبديل الفوري بين الأدوار:</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleRoleSelectTest("MANAGER")}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-slate-200 border border-[#1E3A8A]/60 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>👑 المدير</span>
          </button>
          <button
            onClick={() => handleRoleSelectTest("ACCOUNTANT")}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-sky-300 border border-sky-500/40 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>📊 المحاسب</span>
          </button>
          <button
            onClick={() => handleRoleSelectTest("CASHIER")}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-emerald-300 border border-emerald-500/40 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>🛒 الكاشير</span>
          </button>
          <button
            onClick={() => handleRoleSelectTest("PURCHASER")}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-amber-300 border border-amber-500/40 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>📦 المشتريات</span>
          </button>
          <button
            onClick={() => handleRoleSelectTest("AUDITOR")}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-sky-300 border border-sky-500/40 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>🔍 المراجع</span>
          </button>
          <button
            onClick={() => handleRoleSelectTest("MANAGER")}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black shadow transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>↩️ العودة للمدير</span>
          </button>
        </div>
      </div>

      {/* 🧭 Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#1E3A8A]/50 pb-3">
        <button
          onClick={() => setActiveSubTab("ROLES_LIST")}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-black transition flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap ${
            activeSubTab === "ROLES_LIST"
              ? "bg-[#C9A227] text-[#0A192F] shadow-md"
              : "bg-[#112240] text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50"
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>الأدوار المتاحة والتخصيص</span>
        </button>

        <button
          onClick={() => setActiveSubTab("USER_BRANCHES")}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-black transition flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap ${
            activeSubTab === "USER_BRANCHES"
              ? "bg-[#C9A227] text-[#0A192F] shadow-md"
              : "bg-[#112240] text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50"
          }`}
        >
          <Building2 className={`w-4 h-4 ${activeSubTab === "USER_BRANCHES" ? "text-[#0A192F]" : "text-sky-400"}`} />
          <span>ربط المستخدمين بالفروع ({tenantUsers.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab("MATRIX")}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-black transition flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap ${
            activeSubTab === "MATRIX"
              ? "bg-[#C9A227] text-[#0A192F] shadow-md"
              : "bg-[#112240] text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50"
          }`}
        >
          <Key className="w-4 h-4" />
          <span>🔑 مصفوفة الصلاحيات التفاعلية</span>
        </button>

        <button
          onClick={() => setActiveSubTab("AUDIT_LOGS")}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-black transition flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap ${
            activeSubTab === "AUDIT_LOGS"
              ? "bg-[#C9A227] text-[#0A192F] shadow-md"
              : "bg-[#112240] text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50"
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>📜 سجل تبديلات الأدوار</span>
        </button>

        <button
          onClick={() => setActiveSubTab("DEBUG_LAB")}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-black transition flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap ${
            activeSubTab === "DEBUG_LAB"
              ? "bg-[#C9A227] text-[#0A192F] shadow-md"
              : "bg-[#112240] text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50"
          }`}
        >
          <Terminal className="w-4 h-4" />
          <span>🧪 مختبر الاختبار ووحدة التصحيح (Debug Console)</span>
        </button>
      </div>

      {/* 📑 TAB 1: Roles List */}
      {activeSubTab === "ROLES_LIST" && (
        <div className="space-y-6">
          <div className="bg-[#112240] rounded-xl border border-[#1E3A8A]/50 overflow-hidden shadow-lg shadow-black/20">
            <div className="p-4 sm:p-5 border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">قائمة الأدوار المعتمدة بالنظام</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  انقر على زر الإعدادات ⚙️ بجانب أي دور لتعديل مسمياته، صفحته الافتراضية، أو مصفوفة تصاريحه
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] text-xs">
                    <th className="py-3 px-4 font-bold">#</th>
                    <th className="py-3 px-4 font-bold">الدور والمعرف</th>
                    <th className="py-3 px-4 font-bold">الصفحة الافتراضية</th>
                    <th className="py-3 px-4 font-bold text-center">نسبة الصلاحيات</th>
                    <th className="py-3 px-4 font-bold text-center">الحالة</th>
                    <th className="py-3 px-4 font-bold text-center">اختبار فوري</th>
                    <th className="py-3 px-4 font-bold text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {rolesConfig.map((role, idx) => (
                    <tr key={role.id} className="hover:bg-[#1E3A8A]/30 transition">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-400 font-bold">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="text-base">
                            {role.id === "MANAGER" ? "👑" : role.id === "ACCOUNTANT" ? "📊" : role.id === "CASHIER" ? "🛒" : role.id === "PURCHASER" ? "📦" : "🔍"}
                          </span>
                          <div>
                            <div className="font-black text-white text-sm">{role.nameAr}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{role.id} ({role.code})</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-1 rounded-lg bg-[#0A192F] text-slate-200 border border-[#1E3A8A]/60 font-mono text-[11px] inline-block">
                          {role.defaultRouteNameAr}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-16 h-2 bg-[#0A192F] rounded-full overflow-hidden border border-[#1E3A8A]/40">
                            <div
                              className="h-full bg-[#C9A227] rounded-full"
                              style={{ width: `${role.coveragePercentage}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums font-bold text-slate-200 text-xs">{role.coveragePercentage}%</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 whitespace-nowrap">
                          ✅ {role.status === "ACTIVE" ? "نشط" : "معطل"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleRoleSelectTest(role.id as any)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-sky-300 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                        >
                          🔄 تبديل تجريبي
                        </button>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setSelectedRoleForEdit(JSON.parse(JSON.stringify(role)))}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/40 text-[#C9A227] font-bold text-xs transition cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>⚙️ تخصيص</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 📑 TAB: User Default Branch Assignment (ربط المستخدمين بالفروع) */}
      {activeSubTab === "USER_BRANCHES" && (
        <div className="space-y-4">
          <div className="bg-[#112240] rounded-xl border border-[#1E3A8A]/50 overflow-hidden shadow-lg shadow-black/20">
            <div className="p-4 sm:p-5 border-b border-[#1E3A8A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#C9A227]" />
                  <span>ربط مستخدمي المنشأة بالفرع الافتراضي (default_branch_id)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  اختر الفرع الافتراضي لكل مستخدم ليتم تسجيله تلقائياً عند إنشاء الفواتير والسندات والقيود
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] text-xs">
                    <th className="py-3 px-4 font-bold">اسم المستخدم</th>
                    <th className="py-3 px-4 font-bold">البريد الإلكتروني</th>
                    <th className="py-3 px-4 font-bold">الدور الوظيفي</th>
                    <th className="py-3 px-4 font-bold">الفرع الافتراضي (default_branch_id)</th>
                    <th className="py-3 px-4 font-bold text-center">حفظ التعيين</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {tenantUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        لا يوجد مستخدمون مسجلون حالياً لهذه المنشأة.
                      </td>
                    </tr>
                  ) : (
                    tenantUsers.map((usr) => (
                      <tr key={usr.id} className="hover:bg-[#1E3A8A]/30 transition">
                        <td className="py-3 px-4 font-bold text-slate-200">{usr.name}</td>
                        <td className="py-3 px-4 font-mono text-slate-300">{usr.email}</td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/40 font-bold whitespace-nowrap">
                            {getRoleLabel(usr.role)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={userBranchDrafts[usr.id] || usr.default_branch_id || ""}
                            onChange={(e) =>
                              setUserBranchDrafts((prev) => ({ ...prev, [usr.id]: e.target.value }))
                            }
                            className="w-full max-w-xs h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-xs focus:outline-none focus:border-[#C9A227]"
                          >
                            {branchesList.map((br) => (
                              <option key={br.id} value={br.id}>
                                {br.nameAr} ({br.code})
                              </option>
                            ))}
                            {branchesList.length === 0 && (
                              <option value="BR-SANAA-MAIN">الفرع الرئيسي (BR-SANAA-MAIN)</option>
                            )}
                          </select>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            disabled={savingUserBranchId === usr.id}
                            onClick={async () => {
                              const chosenBranchId =
                                userBranchDrafts[usr.id] || usr.default_branch_id || branchesList[0]?.id || "BR-SANAA-MAIN";
                              setSavingUserBranchId(usr.id);
                              try {
                                const slug = resolveActiveTenantSlug();
                                await updateUserDefaultBranch(
                                  { id: usr.id, email: usr.email },
                                  chosenBranchId,
                                  slug
                                );
                                setTenantUsers((prev) =>
                                  prev.map((u) =>
                                    u.id === usr.id ? { ...u, default_branch_id: chosenBranchId } : u
                                  )
                                );
                                const brName = branchesList.find((b) => b.id === chosenBranchId)?.nameAr || chosenBranchId;
                                setSaveSuccessMsg(`✅ تم ربط المستخدم (${usr.name}) بالفرع الافتراضي (${brName}) بنجاح!`);
                                addDebugLog(`🏢 تم تعيين الفرع الافتراضي [${brName}] للمستخدم [${usr.email || usr.name}]`);
                                setTimeout(() => setSaveSuccessMsg(null), 4000);
                              } finally {
                                setSavingUserBranchId(null);
                              }
                            }}
                            className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            {savingUserBranchId === usr.id ? "جاري الحفظ..." : "💾 حفظ الفرع"}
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

      {/* 📑 TAB 2: Interactive Permissions Matrix */}
      {activeSubTab === "MATRIX" && (
        <div className="space-y-6">
          <div className="bg-[#112240] rounded-xl border border-[#1E3A8A]/50 overflow-hidden shadow-lg shadow-black/20">
            <div className="p-4 sm:p-5 border-b border-[#1E3A8A]/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <span>🔑 مصفوفة الصلاحيات والوصول الشاملة (Permission Matrix)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  انقر على أي علامة ✅ أو ❌ لتفعيل أو حجب الوحدة فوراً عن الدور المحدد
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleResetAllToDefault}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>إعادة تعيين</span>
                </button>
                <button
                  onClick={() => {
                    localStorage.setItem("medo_roles_permissions_config", JSON.stringify(rolesConfig));
                    setSaveSuccessMsg("💾 تم حفظ مصفوفة الصلاحيات المعدلة بنجاح!");
                    setTimeout(() => setSaveSuccessMsg(null), 4000);
                  }}
                  className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black shadow transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  <span>حفظ المصفوفة</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] text-xs">
                    <th className="py-3 px-4 font-bold min-w-[200px]">الوحدة / الصفحة</th>
                    {rolesConfig.map((r) => (
                      <th key={r.id} className="py-3 px-4 font-bold text-center min-w-[120px]">
                        <div className="text-sm font-black text-white">{r.nameAr.split(" ")[0]} {r.nameAr.split(" ")[1] || ""}</div>
                        <div className="text-[10px] text-[#C9A227]/80 font-mono">{r.id}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {[
                    { key: "dashboardView" as const, title: "لوحة التحكم والملخص العام", tag: "DASHBOARD" },
                    { key: "chartOfAccounts" as const, title: "شجرة الحسابات (FI)", tag: "COA" },
                    { key: "journalEntries" as const, title: "قيود اليومية العامة", tag: "JOURNAL" },
                    { key: "generalLedger" as const, title: "دفتر الأستاذ وميزان المراجعة", tag: "LEDGER" },
                    { key: "vouchers" as const, title: "سندات القبض والصرف", tag: "VOUCHERS" },
                    { key: "salesPos" as const, title: "فواتير المبيعات ونقاط البيع", tag: "SALES" },
                    { key: "purchasesVendors" as const, title: "فواتير المشتريات والموردين", tag: "PURCHASES" },
                    { key: "inventory" as const, title: "إدارة المخزون والمستودعات", tag: "INVENTORY" },
                    { key: "financialReports" as const, title: "التقارير المالية والختامية", tag: "REPORTS" },
                    { key: "fixedAssets" as const, title: "الأصول الثابتة والإهلاك", tag: "ASSETS" },
                    { key: "costCenters" as const, title: "مراكز التكلفة والربحية", tag: "COST_CENTERS" },
                    { key: "settings" as const, title: "إعدادات المنشأة العامة", tag: "SETTINGS" },
                    { key: "userManagement" as const, title: "إدارة المستخدمين والصلاحيات", tag: "USERS" },
                    { key: "cloudSync" as const, title: "المزامنة السحابية وقواعد البيانات", tag: "SYNC" },
                  ].map((row) => (
                    <tr key={row.key} className="hover:bg-[#1E3A8A]/30 transition">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-200 text-xs">{row.title}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{row.tag}</div>
                      </td>
                      {rolesConfig.map((role) => {
                        const isAllowed = role.permissions[row.key];
                        return (
                          <td key={role.id} className="py-3 px-4 text-center">
                            <button
                              onClick={() => handleToggleMatrixPermission(role.id, row.key)}
                              className={`min-w-[36px] min-h-[36px] w-9 h-9 rounded-lg flex items-center justify-center mx-auto transition cursor-pointer ${
                                isAllowed
                                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/25"
                                  : "bg-rose-500/15 text-rose-400 border border-rose-500/40 hover:bg-rose-500/25"
                              }`}
                              title={isAllowed ? "مسموح (انقر للحجب)" : "محجوب (انقر للسماح)"}
                            >
                              {isAllowed ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 📑 TAB 3: Audit Logs */}
      {activeSubTab === "AUDIT_LOGS" && (
        <div className="space-y-6">
          <div id="printable-roles-audit-logs" className="bg-[#112240] rounded-xl border border-[#1E3A8A]/50 overflow-hidden shadow-lg shadow-black/20">
            <div className="p-4 sm:p-5 border-b border-[#1E3A8A]/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <span>📜 سجل تبديلات الأدوار وجلسات الفحص</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  توثيق زمني دقيق لكافة عمليات التبديل والاختبار بين الأدوار والمنشآت
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleExportAuditLogs}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>تصدير Excel (CSV)</span>
                </button>
                <button
                  onClick={() => universalPrint("printable-roles-audit-logs")}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-4 h-4 text-[#C9A227]" />
                  <span>طباعة</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] text-xs">
                    <th className="py-3 px-4 font-bold">#</th>
                    <th className="py-3 px-4 font-bold">المستخدم</th>
                    <th className="py-3 px-4 font-bold">من دور</th>
                    <th className="py-3 px-4 font-bold">إلى دور</th>
                    <th className="py-3 px-4 font-bold">الوقت</th>
                    <th className="py-3 px-4 font-bold">المنشأة</th>
                    <th className="py-3 px-4 font-bold text-center">الحالة</th>
                    <th className="py-3 px-4 font-bold">التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {auditLogs.map((log, idx) => (
                    <tr key={log.id} className="hover:bg-[#1E3A8A]/30 transition">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-400 font-bold">{idx + 1}</td>
                      <td className="py-3 px-4 font-bold text-slate-200">{log.username}</td>
                      <td className="py-3 px-4 text-slate-300">{log.fromRole}</td>
                      <td className="py-3 px-4 font-black text-[#C9A227]">{log.toRole}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-400">{log.timestamp}</td>
                      <td className="py-3 px-4 text-slate-300">{log.tenantName}</td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 whitespace-nowrap">
                          {log.status === "SUCCESS" ? "✅ ناجح" : "❌ فشل"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-400 text-[11px]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 📑 TAB 4: Debug Console & Role Testing Lab */}
      {activeSubTab === "DEBUG_LAB" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Live Debug Info Card */}
            <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20 space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🐛</span>
                  <h3 className="font-black text-white text-sm">معلومات التشخيص السيادية (Debug Info)</h3>
                </div>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50">
                  <span className="text-slate-400 font-bold">🎭 الدور الحالي:</span>
                  <span className="font-black text-[#C9A227]">{getRoleLabel(currentUser?.role)} ({currentUser?.role || "SYSTEM_ADMIN"})</span>
                </div>

                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50">
                  <span className="text-slate-400 font-bold">🏢 المنشأة النشطة:</span>
                  <span className="font-mono text-sky-300 font-bold">{activeTenantName} ({activeTenant})</span>
                </div>

                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50">
                  <span className="text-slate-400 font-bold">🔑 الصلاحيات الممنوحة:</span>
                  <span className="font-mono tabular-nums text-emerald-400 font-bold">
                    {rolesConfig.find((r) => r.id === (currentUser?.role || "MANAGER"))?.coveragePercentage || 100}% (مفعلة بالكامل)
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50">
                  <span className="text-slate-400 font-bold">⏰ آخر مزامنة وتحديث:</span>
                  <span className="font-mono tabular-nums text-slate-300">{new Date().toLocaleTimeString("ar-YE")}</span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => {
                    const infoText = `Debug Info:\nRole: ${currentUser?.role || "SYSTEM_ADMIN"}\nTenant: ${activeTenant}\nTime: ${new Date().toISOString()}`;
                    navigator.clipboard.writeText(infoText);
                    alert("تم نسخ معلومات التشخيص للحافظة!");
                  }}
                  className="w-full min-h-[40px] py-2 px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>نسخ تقرير Debug Info</span>
                </button>
              </div>
            </div>

            {/* Live Terminal & Console View */}
            <div className="lg:col-span-2 p-4 md:p-5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 shadow-lg shadow-black/20 flex flex-col h-[400px]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-3 mb-3">
                <div className="flex items-center gap-2 font-mono text-xs text-slate-200 font-bold">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  <span>Interactive Live Debug Console</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleCopyLogs}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 text-slate-200 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer border border-[#1E3A8A]/50 whitespace-nowrap"
                  >
                    <Copy className="w-3 h-3 text-[#C9A227]" />
                    <span>{copiedLogs ? "تم النسخ!" : "نسخ السجلات"}</span>
                  </button>
                  <button
                    onClick={handleClearLogs}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#112240] hover:bg-rose-500/15 text-rose-400 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer border border-rose-500/30 whitespace-nowrap"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>مسح</span>
                  </button>
                </div>
              </div>

              {/* Console log list */}
              <div className="flex-1 overflow-y-auto space-y-1.5 font-mono text-[11px] text-emerald-400/90 pr-1 select-text">
                {debugLogs.map((log, i) => (
                  <div key={i} className="leading-relaxed hover:bg-[#1E3A8A]/20 px-2 py-0.5 rounded transition">
                    {log}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ⚙️ ROLE EDIT MODAL */}
      {selectedRoleForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/80 backdrop-blur-sm animate-fadeIn" dir="rtl">
          <div className="w-full max-w-2xl bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl shadow-2xl overflow-hidden animate-slideDown max-h-[90vh] flex flex-col">
            <div className="p-5 bg-[#0A192F] border-b border-[#1E3A8A]/50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#112240] text-[#C9A227] border border-[#C9A227]/40">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    تخصيص وإعدادات الدور: {selectedRoleForEdit.nameAr}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">{selectedRoleForEdit.id}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedRoleForEdit(null)}
                className="min-w-[32px] min-h-[32px] w-8 h-8 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs flex-1">
              {/* Basic Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">اسم الدور بالعربية</label>
                  <input
                    type="text"
                    value={selectedRoleForEdit.nameAr}
                    onChange={(e) =>
                      setSelectedRoleForEdit({ ...selectedRoleForEdit, nameAr: e.target.value })
                    }
                    className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-xs focus:outline-none focus:border-[#C9A227]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">الصفحة الافتراضية عند تسجيل الدخول</label>
                  <select
                    value={selectedRoleForEdit.defaultRoute}
                    onChange={(e) => {
                      const tab = e.target.value as NavTab;
                      const tabNames: Record<string, string> = {
                        DASHBOARD: "لوحة التحكم (Dashboard)",
                        GENERAL_LEDGER: "دفتر الأستاذ العام (General Ledger)",
                        SALES_RETURNS: "فواتير المبيعات ونقاط البيع (Sales & POS)",
                        PURCHASES_RETURNS: "فواتير المشتريات والموردين (Purchases)",
                        FINANCIAL_REPORTS: "التقارير المالية وميزان المراجعة (Reports)",
                        CHART_OF_ACCOUNTS: "دليل الحسابات (Chart of Accounts)",
                        JOURNAL_ENTRIES: "قيود اليومية العامة (Journal Entries)",
                        VOUCHERS: "سندات القبض والصرف (Vouchers)",
                      };
                      setSelectedRoleForEdit({
                        ...selectedRoleForEdit,
                        defaultRoute: tab,
                        defaultRouteNameAr: tabNames[tab] || tab,
                      });
                    }}
                    className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-xs focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="DASHBOARD">لوحة التحكم (Dashboard)</option>
                    <option value="GENERAL_LEDGER">دفتر الأستاذ العام (General Ledger)</option>
                    <option value="SALES_RETURNS">فواتير المبيعات ونقاط البيع (Sales & POS)</option>
                    <option value="PURCHASES_RETURNS">فواتير المشتريات والموردين (Purchases)</option>
                    <option value="FINANCIAL_REPORTS">التقارير المالية وميزان المراجعة (Reports)</option>
                    <option value="CHART_OF_ACCOUNTS">دليل الحسابات (Chart of Accounts)</option>
                    <option value="JOURNAL_ENTRIES">قيود اليومية العامة (Journal Entries)</option>
                    <option value="VOUCHERS">سندات القبض والصرف (Vouchers)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">وصف الصلاحيات والمسؤوليات</label>
                <textarea
                  rows={2}
                  value={selectedRoleForEdit.description}
                  onChange={(e) =>
                    setSelectedRoleForEdit({ ...selectedRoleForEdit, description: e.target.value })
                  }
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              {/* Granular Permissions Checkboxes */}
              <div>
                <h4 className="font-bold text-white mb-2.5 flex items-center gap-2">
                  <Key className="w-4 h-4 text-[#C9A227]" />
                  <span>الصلاحيات والوحدات الممنوحة لهذا الدور:</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Object.entries(selectedRoleForEdit.permissions).map(([k, val]) => (
                    <label
                      key={k}
                      className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer transition ${
                        val
                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                          : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-400"
                      }`}
                    >
                      <span className="font-bold">
                        {k === "dashboardView" && "لوحة التحكم الرئيسية (View)"}
                        {k === "chartOfAccounts" && "دليل وشجرة الحسابات (COA)"}
                        {k === "journalEntries" && "إدخال وترحيل قيود اليومية"}
                        {k === "generalLedger" && "دفتر الأستاذ وميزان المراجعة"}
                        {k === "vouchers" && "سندات القبض والصرف"}
                        {k === "financialReports" && "القوائم والتقارير المالية"}
                        {k === "salesPos" && "فواتير المبيعات ونقاط البيع"}
                        {k === "purchasesVendors" && "فواتير المشتريات والموردين"}
                        {k === "inventory" && "إدارة المخزون والمستودعات"}
                        {k === "fixedAssets" && "الأصول الثابتة والإهلاك"}
                        {k === "costCenters" && "مراكز التكلفة والربحية"}
                        {k === "settings" && "إعدادات المنشأة العامة"}
                        {k === "userManagement" && "إدارة المستخدمين والأمان"}
                        {k === "cloudSync" && "المزامنة وقواعد البيانات"}
                        {k === "backupArchive" && "النسخ الاحتياطي والأرشيف"}
                      </span>
                      <input
                        type="checkbox"
                        checked={val}
                        onChange={(e) =>
                          setSelectedRoleForEdit({
                            ...selectedRoleForEdit,
                            permissions: {
                              ...selectedRoleForEdit.permissions,
                              [k]: e.target.checked,
                            },
                          })
                        }
                        className="w-4 h-4 rounded accent-[#C9A227] border-[#1E3A8A]/60"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#0A192F] border-t border-[#1E3A8A]/50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
              <button
                onClick={() => setSelectedRoleForEdit(null)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-200 font-bold transition cursor-pointer whitespace-nowrap"
              >
                إلغاء
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    handleRoleSelectTest(selectedRoleForEdit.id as any);
                    setSelectedRoleForEdit(null);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 text-[#C9A227] border border-[#C9A227]/40 font-bold transition cursor-pointer whitespace-nowrap"
                >
                  🧪 اختبار الدور الآن
                </button>
                <button
                  onClick={handleSaveRoleEdit}
                  className="min-h-[40px] px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black shadow-lg transition cursor-pointer whitespace-nowrap"
                >
                  💾 حفظ التعديلات
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create New Role Modal */}
      {isAddRoleModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A192F]/80 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 bg-[#0A192F] border-b border-[#1E3A8A]/50 flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-white">➕ إضافة دور وظيفي جديد</h3>
              <button
                type="button"
                onClick={() => setIsAddRoleModalOpen(false)}
                className="min-w-[32px] min-h-[32px] w-8 h-8 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateCustomRole} className="p-5 space-y-4 text-xs">
              {newRoleError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold">
                  {newRoleError}
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-300 mb-1">اسم الدور بالعربية *</label>
                <input
                  type="text"
                  required
                  value={newRoleNameAr}
                  onChange={(e) => setNewRoleNameAr(e.target.value)}
                  placeholder="مثال: مشرف الفروع والمخازن"
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">اسم الدور بالإنجليزية</label>
                <input
                  type="text"
                  value={newRoleNameEn}
                  onChange={(e) => setNewRoleNameEn(e.target.value)}
                  placeholder="Branch Supervisor"
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">الوصف</label>
                <textarea
                  rows={2}
                  value={newRoleDescription}
                  onChange={(e) => setNewRoleDescription(e.target.value)}
                  placeholder="وصف مختصر لصلاحيات الدور..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">الشاشة الافتراضية</label>
                <select
                  value={newRoleDefaultRoute}
                  onChange={(e) => setNewRoleDefaultRoute(e.target.value as NavTab)}
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="DASHBOARD">لوحة التحكم</option>
                  <option value="SALES_RETURNS">المبيعات ونقاط البيع</option>
                  <option value="PURCHASES_RETURNS">المشتريات والموردين</option>
                  <option value="INVENTORY">المخزون</option>
                  <option value="FINANCIAL_REPORTS">التقارير المالية</option>
                </select>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button
                  type="button"
                  onClick={() => setIsAddRoleModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-300 font-bold cursor-pointer whitespace-nowrap"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black shadow-lg cursor-pointer whitespace-nowrap"
                >
                  حفظ الدور (-5 نقاط)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
