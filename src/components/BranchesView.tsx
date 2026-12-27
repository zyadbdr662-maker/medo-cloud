import React, { useState, useEffect, useMemo, useCallback } from "react";
import { BackButton } from "./common/BackButton";
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Phone,
  User,
  CheckCircle2,
  X,
  FileText,
  DollarSign,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Layers,
  ShieldCheck,
  Activity,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  Link2,
  Power,
  Sparkles,
  AlertCircle,
  Users,
  Trash2,
  UserPlus,
  Info,
  Mail,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { WindowModal } from "./ui/WindowModal";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { formatMoney } from "../services/erpStorage";
import { useActiveBranch } from "../hooks/useActiveBranch";
import { PLANS_CONFIG, normalizePlanKey } from "../config/plans";
import { Branch, Invoice, JournalEntry, CurrencyCode } from "../types/erp";

interface BranchWithLink extends Branch {
  branchAccessToken?: string;
  branchLoginEnabled?: boolean;
}

type BranchRoleType =
  | "branch_manager"
  | "branch_accountant"
  | "cashier"
  | "branch_viewer";

interface BranchUserRecord {
  id: string;
  tenant_slug: string;
  user_email: string;
  branch_id: string;
  branch_role: BranchRoleType;
  is_active: boolean;
  created_at?: string | null;
}

const BRANCH_ROLE_OPTIONS: { value: BranchRoleType; label: string }[] = [
  { value: "branch_manager", label: "مدير فرع" },
  { value: "branch_accountant", label: "محاسب فرع" },
  { value: "cashier", label: "كاشير" },
  { value: "branch_viewer", label: "مشاهد" },
];

const normalizeRoleValue = (raw: unknown): BranchRoleType => {
  const val = String(raw || "").trim().toLowerCase();
  if (
    val === "branch_manager" ||
    val === "branch_accountant" ||
    val === "cashier" ||
    val === "branch_viewer"
  ) {
    return val;
  }
  return "cashier";
};

const mapBranchRoleToTenantRole = (role: BranchRoleType): string => {
  switch (role) {
    case "branch_manager":
      return "branch_manager";
    case "branch_accountant":
      return "branch_accountant";
    case "branch_viewer":
      return "viewer";
    case "cashier":
    default:
      return "cashier";
  }
};

const generateBranchToken = (): string => {
  try {
    const raw =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    return raw.replace(/-/g, "");
  } catch {
    return `${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
  }
};

const buildBranchLink = (slug: string, code: string, token: string): string => {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/login?tenant=${encodeURIComponent(slug)}&branch=${encodeURIComponent(code)}&key=${encodeURIComponent(token)}`;
};

interface BranchesViewProps {
  branches?: Branch[];
  invoices?: Invoice[];
  journalEntries?: JournalEntry[];
  displayCurrency?: CurrencyCode;
  onSaveBranch?: (branch: Branch) => void;
}

interface AuditRecord {
  id: string;
  timestamp: string;
  type: "SALES" | "PURCHASE" | "JOURNAL_ENTRY";
  typeLabelAr: string;
  employee: string;
  documentNo: string;
  amount: number;
}

export const BranchesView: React.FC<BranchesViewProps> = ({
  branches: propBranches = [],
  invoices: propInvoices = [],
  journalEntries: propJournalEntries = [],
  displayCurrency = "YER_SANAA",
  onSaveBranch,
}) => {
  const [activeSlug, setActiveSlug] = useState<string>(() => {
    return (
      TenantIsolationService.resolveActiveTenant() ||
      (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
      "medo-tech"
    ).trim().toLowerCase();
  });

  const { canWriteBranchData } = useActiveBranch();

  const [branches, setBranches] = useState<BranchWithLink[]>(propBranches as BranchWithLink[]);
  const [invoices, setInvoices] = useState<Invoice[]>(propInvoices);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(propJournalEntries);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBranchForDetails, setSelectedBranchForDetails] = useState<BranchWithLink | null>(null);

  // Branch Team Management State
  const [branchUsersByBranch, setBranchUsersByBranch] = useState<Record<string, BranchUserRecord[]>>({});
  const [teamModalBranch, setTeamModalBranch] = useState<BranchWithLink | null>(null);
  const [teamMembers, setTeamMembers] = useState<BranchUserRecord[]>([]);
  const [isLoadingTeam, setIsLoadingTeam] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<BranchRoleType>("cashier");
  const [isSavingMember, setIsSavingMember] = useState(false);
  const [teamFeedback, setTeamFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(null);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);

  // Branch Link & QR UI State
  const [copiedBranchId, setCopiedBranchId] = useState<string | null>(null);
  const [isGeneratingMissingTokens, setIsGeneratingMissingTokens] = useState(false);
  const [togglingBranchId, setTogglingBranchId] = useState<string | null>(null);
  const [linkActionFeedback, setLinkActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [qrModalBranch, setQrModalBranch] = useState<BranchWithLink | null>(null);

  // Add Branch Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchCity, setNewBranchCity] = useState("");
  const [newBranchAddress, setNewBranchAddress] = useState("");
  const [newBranchPhone, setNewBranchPhone] = useState("");
  const [newBranchManager, setNewBranchManager] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch branches & transactions from Supabase securely with tenant_slug filter
  const fetchBranchData = useCallback(async () => {
    try {
      const slug = activeSlug;
      if (!slug) return;

      const { data: bData, error: bError } = await supabase
        .from("branches")
        .select("*")
        .eq("tenant_slug", slug);

      if (bError) {
        console.warn("Failed to fetch branches from Supabase:", bError);
      }

      const rawBranches = Array.isArray(bData) ? bData : [];
      if (rawBranches.length > 0) {
        const mappedBranches: BranchWithLink[] = await Promise.all(
          rawBranches.map(async (b: any) => {
            const branchId = String(b.id || b.branch_id || `br-${Math.random()}`);
            let accessToken = typeof b.branch_access_token === "string" ? b.branch_access_token.trim() : "";
            const loginEnabled = b.branch_login_enabled !== false;

            // إصلاح تلقائي للفروع القديمة التي تفتقد branch_access_token
            if (!accessToken && b.id) {
              const generatedToken = generateBranchToken();
              try {
                const { error: updateErr } = await supabase
                  .from("branches")
                  .update({
                    branch_access_token: generatedToken,
                    branch_login_enabled: b.branch_login_enabled ?? true,
                  })
                  .eq("tenant_slug", slug)
                  .eq("id", b.id);

                if (!updateErr) {
                  accessToken = generatedToken;
                }
              } catch (tokenErr) {
                console.warn("Failed to backfill branch token:", tokenErr);
              }
            }

            return {
              id: branchId,
              code: b.branch_code || b.code || `BR-${b.id || "1"}`,
              nameAr: b.branch_name || b.name_ar || b.nameAr || "فرع رئيسي",
              nameEn: b.name_en || b.nameEn || b.branch_name || "",
              city: b.city || "",
              address: b.address || "",
              phone: b.phone || "",
              managerName: b.manager_name || b.managerName || "",
              currency: (b.currency as Branch["currency"]) || "YER_SANAA",
              status: b.status || (b.is_active === false ? "INACTIVE" : "ACTIVE"),
              branchAccessToken: accessToken,
              branchLoginEnabled: loginEnabled,
            };
          })
        );
        setBranches(mappedBranches);
      } else {
        setBranches([]);
      }

      const { data: invData } = await supabase
        .from("invoices")
        .select("*")
        .eq("tenant_slug", slug)
        .order("created_at", { ascending: false })
        .limit(200);

      const safeInvData = Array.isArray(invData) ? invData : [];
      if (safeInvData.length > 0) {
        const mappedInvoices: Invoice[] = safeInvData.map((inv: any) => ({
          id: inv.id,
          invoiceNumber: inv.invoice_number || inv.invoiceNumber || `INV-${inv.id}`,
          type: inv.type || "SALES",
          date: inv.date || inv.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
          customerName: inv.customer_name || inv.vendor_name || "عميل عام",
          currency: (inv.currency as Invoice["currency"]) || "YER_SANAA",
          exchangeRate: Number(inv.exchange_rate || inv.exchangeRate || 1),
          items: Array.isArray(inv.items) ? inv.items : [],
          subtotal: Number(inv.subtotal || inv.total_amount || inv.totalAmount || 0),
          totalAmount: Number(inv.total_amount || inv.totalAmount || 0),
          paidAmount: Number(inv.paid_amount || inv.paidAmount || 0),
          remainingAmount: Number(inv.remaining_amount || inv.remainingAmount || 0),
          status: inv.status || "PAID",
          branchId: inv.branch_id || inv.branchId || "branch-main",
        }));
        setInvoices(mappedInvoices);
      }

      // جلب فريق الموظفين لكل فرع لحساب العدد في البطاقات
      try {
        const { data: buData, error: buErr } = await supabase
          .from("branch_users")
          .select("*")
          .eq("tenant_slug", slug);

        if (!buErr && Array.isArray(buData)) {
          const grouped: Record<string, BranchUserRecord[]> = {};
          for (const row of buData as any[]) {
            const bId = String(row?.branch_id || "").trim();
            if (!bId) continue;
            if (!grouped[bId]) grouped[bId] = [];
            grouped[bId].push({
              id: String(row.id),
              tenant_slug: String(row.tenant_slug || slug),
              user_email: String(row.user_email || ""),
              branch_id: bId,
              branch_role: normalizeRoleValue(row.branch_role),
              is_active: row.is_active !== false,
              created_at: row.created_at ? String(row.created_at) : null,
            });
          }
          setBranchUsersByBranch(grouped);
        } else {
          setBranchUsersByBranch({});
        }
      } catch (buCatchErr) {
        console.warn("Failed to fetch branch_users:", buCatchErr);
        setBranchUsersByBranch({});
      }
    } catch (err) {
      console.warn("Failed to fetch branch data from Supabase:", err);
    }
  }, [activeSlug]);

  useEffect(() => {
    void fetchBranchData();
  }, [fetchBranchData]);

  const filteredBranches = useMemo(() => {
    return branches.filter(
      (b) =>
        (b.nameAr || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.city || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.code || "").toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [branches, searchQuery]);

  // Calculate totals per branch
  const branchMetrics = useMemo(() => {
    const map: Record<string, { salesTotal: number; purchaseTotal: number; count: number }> = {};
    branches.forEach((b) => {
      map[b.id] = { salesTotal: 0, purchaseTotal: 0, count: 0 };
    });

    invoices.forEach((inv) => {
      const bId = inv.branchId || "branch-main";
      if (!map[bId]) {
        map[bId] = { salesTotal: 0, purchaseTotal: 0, count: 0 };
      }
      map[bId].count += 1;
      if (inv.type === "SALES" || inv.type === "SALES_RETURN") {
        map[bId].salesTotal += inv.totalAmount || 0;
      } else if (inv.type === "PURCHASE" || inv.type === "PURCHASE_RETURN") {
        map[bId].purchaseTotal += inv.totalAmount || 0;
      }
    });

    return map;
  }, [branches, invoices]);

  // نسخ رابط الفرع
  const handleCopyBranchLink = async (branch: BranchWithLink) => {
    const token = (branch.branchAccessToken || "").trim();
    if (!token) {
      setLinkActionFeedback({
        type: "error",
        message: `الفرع "${branch.nameAr}" لا يملك توكن دخول بعد. اضغط "توليد روابط مفقودة" أولاً.`,
      });
      return;
    }
    const link = buildBranchLink(activeSlug, branch.code, token);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = link;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiedBranchId(branch.id);
      setTimeout(() => {
        setCopiedBranchId((prev) => (prev === branch.id ? null : prev));
      }, 2500);
    } catch {
      setLinkActionFeedback({
        type: "error",
        message: "تعذر النسخ التلقائي للحافظة، يمكنك تحديد الرابط ونسخه يدوياً.",
      });
    }
  };

  // فتح رابط الفرع في تبويب جديد
  const handleOpenBranchLink = (branch: BranchWithLink) => {
    const token = (branch.branchAccessToken || "").trim();
    if (!token) {
      setLinkActionFeedback({
        type: "error",
        message: `الفرع "${branch.nameAr}" لا يملك رابط دخول صالحاً بعد.`,
      });
      return;
    }
    const link = buildBranchLink(activeSlug, branch.code, token);
    window.open(link, "_blank", "noopener,noreferrer");
  };

  // توليد التوكنات المفقودة لجميع الفروع القديمة
  const handleGenerateMissingTokens = async () => {
    setIsGeneratingMissingTokens(true);
    setLinkActionFeedback(null);

    try {
      const { data: currentRows, error: fetchErr } = await supabase
        .from("branches")
        .select("*")
        .eq("tenant_slug", activeSlug);

      if (fetchErr) {
        setLinkActionFeedback({
          type: "error",
          message: `تعذر جلب الفروع: ${fetchErr.message}`,
        });
        return;
      }

      const rows = Array.isArray(currentRows) ? currentRows : [];
      const missingRows = rows.filter(
        (r: any) => !r.branch_access_token || !String(r.branch_access_token).trim()
      );

      if (missingRows.length === 0) {
        setLinkActionFeedback({
          type: "success",
          message: "جميع الفروع تملك روابط وتوكنات دخول مفعّلة بالفعل.",
        });
        return;
      }

      let updatedCount = 0;
      const updatedMap: Record<string, string> = {};

      for (const row of missingRows) {
        const newToken = generateBranchToken();
        const { error: updateErr } = await supabase
          .from("branches")
          .update({
            branch_access_token: newToken,
            branch_login_enabled: row.branch_login_enabled ?? true,
          })
          .eq("tenant_slug", activeSlug)
          .eq("id", row.id);

        if (updateErr) {
          setLinkActionFeedback({
            type: "error",
            message: `فشل توليد رابط للفرع (${row.branch_name || row.id}): ${updateErr.message}`,
          });
          return;
        }
        updatedCount += 1;
        updatedMap[String(row.id)] = newToken;
      }

      setBranches((prev) =>
        prev.map((b) =>
          updatedMap[b.id]
            ? {
                ...b,
                branchAccessToken: updatedMap[b.id],
                branchLoginEnabled: b.branchLoginEnabled ?? true,
              }
            : b
        )
      );

      setLinkActionFeedback({
        type: "success",
        message: `تم توليد وحفظ روابط الدخول لـ ${updatedCount} فرع بنجاح.`,
      });
    } catch (err: any) {
      setLinkActionFeedback({
        type: "error",
        message: `حدث خطأ غير متوقع أثناء توليد الروابط: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setIsGeneratingMissingTokens(false);
    }
  };

  // تفعيل / إيقاف رابط الدخول الخاص بالفرع
  const handleToggleBranchLogin = async (branch: BranchWithLink) => {
    const nextEnabled = !(branch.branchLoginEnabled !== false);
    setTogglingBranchId(branch.id);
    setLinkActionFeedback(null);

    try {
      const { error } = await supabase
        .from("branches")
        .update({ branch_login_enabled: nextEnabled })
        .eq("tenant_slug", activeSlug)
        .eq("id", branch.id);

      if (error) {
        setLinkActionFeedback({
          type: "error",
          message: `فشل تحديث حالة رابط الفرع "${branch.nameAr}": ${error.message}`,
        });
        return;
      }

      setBranches((prev) =>
        prev.map((b) =>
          b.id === branch.id ? { ...b, branchLoginEnabled: nextEnabled } : b
        )
      );
      setLinkActionFeedback({
        type: "success",
        message: nextEnabled
          ? `تم تفعيل رابط الدخول لفرع "${branch.nameAr}".`
          : `تم إيقاف رابط الدخول لفرع "${branch.nameAr}".`,
      });
    } catch (err: any) {
      setLinkActionFeedback({
        type: "error",
        message: `فشل تحديث حالة الرابط: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setTogglingBranchId(null);
    }
  };

  // جلب قائمة موظفي فرع محدد من branch_users
  const fetchTeamForBranch = useCallback(
    async (branchId: string) => {
      setIsLoadingTeam(true);
      try {
        const { data, error } = await supabase
          .from("branch_users")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .eq("branch_id", branchId)
          .order("created_at", { ascending: false });

        if (error) {
          setTeamFeedback({
            type: "error",
            message: `تعذر جلب فريق الفرع: ${error.message}`,
          });
          setTeamMembers([]);
          return;
        }

        const safeRows = Array.isArray(data) ? data : [];
        const mapped: BranchUserRecord[] = safeRows.map((row: any) => ({
          id: String(row.id),
          tenant_slug: String(row.tenant_slug || activeSlug),
          user_email: String(row.user_email || ""),
          branch_id: String(row.branch_id || branchId),
          branch_role: normalizeRoleValue(row.branch_role),
          is_active: row.is_active !== false,
          created_at: row.created_at ? String(row.created_at) : null,
        }));

        setTeamMembers(mapped);
        setBranchUsersByBranch((prev) => ({
          ...prev,
          [branchId]: mapped,
        }));
      } catch (err: any) {
        setTeamFeedback({
          type: "error",
          message: `حدث خطأ غير متوقع أثناء جلب الفريق: ${err?.message || "خطأ غير معروف"}`,
        });
        setTeamMembers([]);
      } finally {
        setIsLoadingTeam(false);
      }
    },
    [activeSlug]
  );

  const handleOpenTeamModal = (branch: BranchWithLink) => {
    setTeamModalBranch(branch);
    setNewMemberEmail("");
    setNewMemberRole("cashier");
    setTeamFeedback(null);
    setConfirmDeleteMemberId(null);
    void fetchTeamForBranch(branch.id);
  };

  // إضافة موظف للفرع أو تحديث دوره إذا كان موجوداً لنفس الفرع
  const handleAddBranchMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamModalBranch) return;

    const cleanEmail = newMemberEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setTeamFeedback({
        type: "error",
        message: "يرجى إدخال بريد إلكتروني صحيح للموظف.",
      });
      return;
    }

    setIsSavingMember(true);
    setTeamFeedback(null);

    try {
      // التحقق من وجود الموظف مسبقاً لنفس الفرع عبر maybeSingle()
      const { data: existing, error: checkErr } = await supabase
        .from("branch_users")
        .select("id, branch_role, is_active")
        .eq("tenant_slug", activeSlug)
        .eq("user_email", cleanEmail)
        .eq("branch_id", teamModalBranch.id)
        .maybeSingle();

      if (checkErr) {
        setTeamFeedback({
          type: "error",
          message: `تعذر التحقق من سجل الموظف: ${checkErr.message}`,
        });
        return;
      }

      if (existing?.id) {
        const { error: updateErr } = await supabase
          .from("branch_users")
          .update({
            branch_role: newMemberRole,
            is_active: true,
          })
          .eq("tenant_slug", activeSlug)
          .eq("id", existing.id);

        if (updateErr) {
          setTeamFeedback({
            type: "error",
            message: `فشل تحديث دور الموظف: ${updateErr.message}`,
          });
          return;
        }
      } else {
        // التحقق من حد المستخدمين في الباقة إذا كان البريد جديداً على المنشأة
        const { data: existingTenantUser } = await supabase
          .from("tenant_users")
          .select("id")
          .eq("tenant_slug", activeSlug)
          .eq("email", cleanEmail)
          .maybeSingle();

        if (!existingTenantUser?.id) {
          const [{ data: subRow }, { count: currentUsersCount }] = await Promise.all([
            supabase
              .from("subscriptions")
              .select("plan_type")
              .eq("tenant_slug", activeSlug)
              .order("start_date", { ascending: false })
              .limit(1)
              .maybeSingle(),
            supabase
              .from("tenant_users")
              .select("id", { count: "exact", head: true })
              .eq("tenant_slug", activeSlug),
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

          const used = Number(currentUsersCount || 0);
          if (used >= maxUsers) {
            setTeamFeedback({
              type: "error",
              message: `تم بلوغ الحد الأقصى للمستخدمين المسموح به في الباقة (${used} / ${maxUsers}). يرجى ترقية الباقة أولاً.`,
            });
            return;
          }
        }

        const payload = {
          tenant_slug: activeSlug,
          branch_id: teamModalBranch.id,
          user_email: cleanEmail,
          branch_role: newMemberRole,
          is_active: true,
        };

        let { error: upsertErr } = await supabase
          .from("branch_users")
          .upsert([payload], { onConflict: "tenant_slug,user_email,branch_id" })
          .select()
          .maybeSingle();

        // احتياطي في حال عدم وجود قيد فريد مركب في قاعدة البيانات
        if (upsertErr && String(upsertErr.code || "") === "42P10") {
          const insertRes = await supabase
            .from("branch_users")
            .insert([payload])
            .select()
            .maybeSingle();
          upsertErr = insertRes.error;
        }

        if (upsertErr) {
          setTeamFeedback({
            type: "error",
            message: `فشل إضافة الموظف: ${upsertErr.message}`,
          });
          return;
        }
      }

      // مزامنة الدور مع tenant_users لنفس المنشأة إن وُجد المستخدم
      await supabase
        .from("tenant_users")
        .update({ role: mapBranchRoleToTenantRole(newMemberRole) })
        .eq("tenant_slug", activeSlug)
        .eq("email", cleanEmail);

      setNewMemberEmail("");
      await fetchTeamForBranch(teamModalBranch.id);
      setTeamFeedback({
        type: "success",
        message: `✅ تم إضافة الموظف لفرع ${teamModalBranch.nameAr} ومزامنة الصلاحية`,
      });
    } catch (err: any) {
      setTeamFeedback({
        type: "error",
        message: `حدث خطأ غير متوقع أثناء حفظ الموظف: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setIsSavingMember(false);
    }
  };

  // تغيير دور موظف داخل الفرع ومزامنته مع tenant_users
  const handleChangeMemberRole = async (
    member: BranchUserRecord,
    nextRole: BranchRoleType
  ) => {
    if (!teamModalBranch || member.branch_role === nextRole) return;
    setUpdatingMemberId(member.id);
    setTeamFeedback(null);

    try {
      const { error } = await supabase
        .from("branch_users")
        .update({ branch_role: nextRole })
        .eq("tenant_slug", activeSlug)
        .eq("id", member.id);

      if (error) {
        setTeamFeedback({
          type: "error",
          message: `فشل تغيير دور "${member.user_email}": ${error.message}`,
        });
        return;
      }

      await supabase
        .from("tenant_users")
        .update({ role: mapBranchRoleToTenantRole(nextRole) })
        .eq("tenant_slug", activeSlug)
        .eq("email", member.user_email.trim().toLowerCase());

      await fetchTeamForBranch(teamModalBranch.id);
      setTeamFeedback({
        type: "success",
        message: `تم تحديث ومزامنة دور "${member.user_email}" بنجاح.`,
      });
    } catch (err: any) {
      setTeamFeedback({
        type: "error",
        message: `تعذر تحديث الدور: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setUpdatingMemberId(null);
    }
  };

  // تبديل حالة التفعيل/الإيقاف لموظف الفرع
  const handleToggleMemberActive = async (member: BranchUserRecord) => {
    if (!teamModalBranch) return;
    setUpdatingMemberId(member.id);
    setTeamFeedback(null);
    const nextActive = !member.is_active;

    try {
      const { error } = await supabase
        .from("branch_users")
        .update({ is_active: nextActive })
        .eq("tenant_slug", activeSlug)
        .eq("id", member.id);

      if (error) {
        setTeamFeedback({
          type: "error",
          message: `فشل تحديث حالة "${member.user_email}": ${error.message}`,
        });
        return;
      }

      await fetchTeamForBranch(teamModalBranch.id);
      setTeamFeedback({
        type: "success",
        message: nextActive
          ? `تم تفعيل صلاحية "${member.user_email}".`
          : `تم إيقاف صلاحية "${member.user_email}".`,
      });
    } catch (err: any) {
      setTeamFeedback({
        type: "error",
        message: `تعذر تحديث حالة الموظف: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setUpdatingMemberId(null);
    }
  };

  // حذف موظف من الفرع بعد التأكيد
  const handleDeleteMember = async (member: BranchUserRecord) => {
    if (!teamModalBranch) return;
    setUpdatingMemberId(member.id);
    setTeamFeedback(null);

    try {
      const { error } = await supabase
        .from("branch_users")
        .delete()
        .eq("tenant_slug", activeSlug)
        .eq("id", member.id);

      if (error) {
        setTeamFeedback({
          type: "error",
          message: `فشل حذف "${member.user_email}": ${error.message}`,
        });
        return;
      }

      setConfirmDeleteMemberId(null);
      await fetchTeamForBranch(teamModalBranch.id);
      setTeamFeedback({
        type: "success",
        message: `تم حذف "${member.user_email}" من فريق الفرع.`,
      });
    } catch (err: any) {
      setTeamFeedback({
        type: "error",
        message: `تعذر حذف الموظف: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setUpdatingMemberId(null);
    }
  };

  // Handle adding new branch
  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) {
      setFormError("يرجى إدخال اسم الفرع");
      return;
    }
    setFormError(null);
    setIsSaving(true);

    try {
      const token = generateBranchToken();

      const newBranch: BranchWithLink = {
        id: `br-${Date.now()}`,
        code: `BR-${branches.length + 1}`,
        nameAr: newBranchName.trim(),
        nameEn: newBranchName.trim(),
        city: newBranchCity.trim(),
        address: newBranchAddress.trim(),
        phone: newBranchPhone.trim(),
        managerName: newBranchManager.trim(),
        currency: "YER_SANAA",
        status: "ACTIVE",
        branchAccessToken: token,
        branchLoginEnabled: true,
      };

      // Save to Supabase with strict error verification
      const standardBranchPayload = {
        id: newBranch.id,
        tenant_slug: activeSlug,
        branch_name: newBranch.nameAr,
        branch_code: newBranch.code,
        address: [newBranch.city, newBranch.address].filter(Boolean).join(" - ") || null,
        phone: newBranch.phone || null,
        is_active: true,
        branch_access_token: token,
        branch_login_enabled: true,
      };

      let { data, error } = await supabase
        .from("branches")
        .insert([standardBranchPayload])
        .select()
        .single();

      if (error && (String(error.code || "") === "42703" || String(error.code || "") === "PGRST204" || /column|schema cache/i.test(error.message || ""))) {
        const legacyRetry = await supabase
          .from("branches")
          .insert([
            {
              id: newBranch.id,
              tenant_slug: activeSlug,
              code: newBranch.code,
              name_ar: newBranch.nameAr,
              city: newBranch.city,
              address: newBranch.address,
              phone: newBranch.phone,
              manager_name: newBranch.managerName,
              status: "ACTIVE",
              is_active: true,
              branch_access_token: token,
              branch_login_enabled: true,
            },
          ])
          .select()
          .single();
        data = legacyRetry.data;
        error = legacyRetry.error;
      }

      if (error) {
        console.error("خطأ الحفظ (Branches):", error);
        setFormError(`فشل الحفظ: ${error.message || "تعذر حفظ الفرع في قاعدة البيانات"}`);
        return;
      }

      const savedBranch: BranchWithLink = data
        ? {
            ...newBranch,
            id: data.id || newBranch.id,
            code: data.branch_code || data.code || newBranch.code,
            nameAr: data.branch_name || data.name_ar || newBranch.nameAr,
            branchAccessToken: data.branch_access_token || token,
            branchLoginEnabled: data.branch_login_enabled !== false,
          }
        : newBranch;

      setBranches((prev) => [savedBranch, ...prev]);
      if (onSaveBranch) onSaveBranch(savedBranch);
      setLinkActionFeedback({
        type: "success",
        message: `تم إنشاء فرع "${savedBranch.nameAr}" وتوليد رابط الدخول الخاص به تلقائياً.`,
      });

      // Reset form
      setNewBranchName("");
      setNewBranchCity("");
      setNewBranchAddress("");
      setNewBranchPhone("");
      setNewBranchManager("");
      setIsAddModalOpen(false);
    } catch (err: any) {
      console.error("خطأ الحفظ غير المتوقع (Branches):", err);
      setFormError(`فشل الحفظ: ${err?.message || "فشل حفظ الفرع الجديد في قاعدة البيانات"}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Branch Audit Trail records for selected branch
  const selectedBranchAuditTrail = useMemo<AuditRecord[]>(() => {
    if (!selectedBranchForDetails) return [];
    const bId = selectedBranchForDetails.id;

    const matchedInvoices = invoices.filter(
      (inv) => inv.branchId === bId || !inv.branchId
    );

    const records: AuditRecord[] = matchedInvoices.slice(0, 50).map((inv, idx) => {
      const isSales = inv.type === "SALES" || inv.type === "SALES_RETURN";
      return {
        id: inv.id || `aud-${idx}`,
        timestamp: (inv as any).date || new Date().toISOString().slice(0, 19).replace("T", " "),
        type: isSales ? "SALES" : "PURCHASE",
        typeLabelAr: isSales ? "فاتورة مبيعات" : "فاتورة مشتريات",
        employee: (inv as any).employeeName || (inv as any).createdBy || "مدير الفرع",
        documentNo: inv.invoiceNumber || `DOC-${idx}`,
        amount: inv.totalAmount || 0,
      };
    });

    return records;
  }, [selectedBranchForDetails, invoices]);

  return (
    <div className="min-h-screen w-full overflow-x-hidden pb-24 bg-[#0A192F] text-slate-100 p-4 md:p-6 space-y-6 animate-in fade-in" dir="rtl">
      {/* Top Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shadow-inner">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">إدارة الفروع وسجل العمليات (SAP FI/CO)</h1>
            <p className="text-xs text-slate-400 mt-1">متابعة الأداء المالي لكل فرع، وحركات الأستاذ وسجل التدقيق الفوري</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canWriteBranchData && (
            <>
              <button
                type="button"
                onClick={() => void handleGenerateMissingTokens()}
                disabled={isGeneratingMissingTokens}
                className="px-3.5 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-[#C9A227] font-bold rounded-xl text-xs flex items-center gap-2 border border-[#C9A227]/40 transition-all cursor-pointer disabled:opacity-50"
              >
                <Sparkles className={`w-4 h-4 ${isGeneratingMissingTokens ? "animate-spin" : ""}`} />
                <span>{isGeneratingMissingTokens ? "جاري التوليد..." : "توليد روابط مفقودة"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setIsAddModalOpen(true);
                }}
                className="px-4 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black rounded-xl text-xs flex items-center gap-2 transition-all shadow-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة فرع جديد</span>
              </button>
            </>
          )}
          <BackButton variant="close" />
        </div>
      </div>

      {linkActionFeedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-3 border ${
            linkActionFeedback.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
              : "bg-rose-500/15 border-rose-500/40 text-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {linkActionFeedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{linkActionFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setLinkActionFeedback(null)}
            className="text-slate-300 hover:text-white cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي الفروع المسجلة</span>
            <span className="text-2xl font-black text-white">{branches.length} <span className="text-xs font-normal text-slate-400">فرع</span></span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227]">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي مبيعات الفروع</span>
            <span className="text-2xl font-black text-emerald-400">
              {formatMoney(
                Object.values(branchMetrics).reduce((acc, m) => acc + m.salesTotal, 0),
                displayCurrency
              )}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي مشتريات الفروع</span>
            <span className="text-2xl font-black text-[#C9A227]">
              {formatMoney(
                Object.values(branchMetrics).reduce((acc, m) => acc + m.purchaseTotal, 0),
                displayCurrency
              )}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227]">
            <ArrowDownLeft className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="بحث في الفروع حسب الاسم أو المدينة..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A227] placeholder:text-slate-500 font-medium"
        />
      </div>

      {/* Branches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredBranches.map((branch) => {
          const metrics = branchMetrics[branch.id] || { salesTotal: 0, purchaseTotal: 0, count: 0 };
          const isActive = branch.status !== "INACTIVE";
          const hasToken = Boolean(branch.branchAccessToken && branch.branchAccessToken.trim());
          const isLinkEnabled = branch.branchLoginEnabled !== false;
          const branchLink = hasToken
            ? buildBranchLink(activeSlug, branch.code, branch.branchAccessToken || "")
            : "";
          const isCopied = copiedBranchId === branch.id;
          const isToggling = togglingBranchId === branch.id;

          return (
            <div
              key={branch.id}
              className="bg-[#112240] border border-[#1E3A8A]/70 hover:border-[#C9A227]/50 rounded-2xl p-5 space-y-4 shadow-xl transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227] shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-base">{branch.nameAr}</h3>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1">
                        <span className="text-[10px] font-mono text-[#C9A227] bg-[#C9A227]/10 px-2 py-0.5 rounded border border-[#C9A227]/30">
                          {branch.code}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isActive
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                          }`}
                        >
                          {isActive ? "نشط" : "موقوف"}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isLinkEnabled
                              ? "bg-[#C9A227]/15 text-[#C9A227] border-[#C9A227]/30"
                              : "bg-slate-700/40 text-slate-400 border-slate-600/40"
                          }`}
                        >
                          {isLinkEnabled ? "الرابط مفعّل" : "الرابط موقوف"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* رابط الدخول المباشر للفرع */}
                <div className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#C9A227] flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5" />
                      <span>رابط دخول الفرع المباشر</span>
                    </span>
                    {canWriteBranchData && (
                      <button
                        type="button"
                        onClick={() => void handleToggleBranchLogin(branch)}
                        disabled={isToggling}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                          isLinkEnabled
                            ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30"
                            : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        <span>{isLinkEnabled ? "إيقاف الرابط" : "تفعيل الرابط"}</span>
                      </button>
                    )}
                  </div>

                  {hasToken ? (
                    <>
                      <div
                        dir="ltr"
                        title={branchLink}
                        className="w-full bg-[#112240] border border-[#1E3A8A]/70 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-slate-200 select-all truncate"
                      >
                        {branchLink}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyBranchLink(branch)}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border transition-colors cursor-pointer ${
                            isCopied
                              ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-200"
                              : "bg-[#112240] hover:bg-[#1E3A8A]/50 border-[#1E3A8A] text-slate-100"
                          }`}
                        >
                          {isCopied ? (
                            <span>تم النسخ ✅</span>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-[#C9A227]" />
                              <span>نسخ الرابط</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenBranchLink(branch)}
                          className="py-1.5 px-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-100 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3 text-[#C9A227]" />
                          <span>فتح الرابط</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setQrModalBranch(branch)}
                          className="py-1.5 px-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-100 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <QrCode className="w-3 h-3 text-[#C9A227]" />
                          <span>رابط QR</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2">
                      <span>لا يوجد توكن دخول لهذا الفرع بعد.</span>
                      <button
                        type="button"
                        onClick={() => void handleGenerateMissingTokens()}
                        className="underline font-bold text-[#C9A227] cursor-pointer shrink-0"
                      >
                        توليد الآن
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-2 text-xs text-slate-300 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/50">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{branch.city ? `${branch.city} - ` : ""}{branch.address || "العنوان غير مسجل"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">المدير: {branch.managerName || "غير محدد"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono" dir="ltr">{branch.phone || "-"}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/40 text-center">
                    <span className="text-[10px] text-slate-400 block mb-0.5">مبيعات الفرع</span>
                    <span className="text-xs font-black text-emerald-400">{formatMoney(metrics.salesTotal, displayCurrency)}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/40 text-center">
                    <span className="text-[10px] text-slate-400 block mb-0.5">مشتريات الفرع</span>
                    <span className="text-xs font-black text-amber-400">{formatMoney(metrics.purchaseTotal, displayCurrency)}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => handleOpenTeamModal(branch)}
                  className="w-full py-2.5 px-3 bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-[#C9A227] border border-[#C9A227]/50 text-xs font-black rounded-xl shadow transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>إدارة الفريق ({(branchUsersByBranch[branch.id] || []).length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBranchForDetails(branch)}
                  className="w-full py-2.5 px-3 bg-gradient-to-r from-[#C9A227] to-amber-600 hover:from-[#b59020] hover:to-amber-700 text-[#0A192F] text-xs font-black rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>تفاصيل وسجل العمليات</span>
                  <ArrowUpRight className="w-4 h-4 rotate-45 shrink-0" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Branch WindowModal */}
      <WindowModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="إضافة فرع تشغيلي جديد"
      >
        <form onSubmit={handleCreateBranch} className="space-y-4" dir="rtl">
          {formError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold text-center">
              {formError}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">اسم الفرع *</label>
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              required
              placeholder="مثال: فرع صنعاء - الحصبة"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300 block">المدينة</label>
              <input
                type="text"
                value={newBranchCity}
                onChange={(e) => setNewBranchCity(e.target.value)}
                placeholder="صنعاء"
                className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300 block">رقم الهاتف</label>
              <input
                type="text"
                value={newBranchPhone}
                onChange={(e) => setNewBranchPhone(e.target.value)}
                placeholder="01 000 000"
                className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">العنوان التفصيلي</label>
            <input
              type="text"
              value={newBranchAddress}
              onChange={(e) => setNewBranchAddress(e.target.value)}
              placeholder="شارع الدائرة - بجوار..."
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">مدير الفرع</label>
            <input
              type="text"
              value={newBranchManager}
              onChange={(e) => setNewBranchManager(e.target.value)}
              placeholder="اسم المسؤول المعتمد"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-300 rounded-xl text-xs font-bold border border-[#1E3A8A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black shadow-lg cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSaving ? "جاري الحفظ..." : "حفظ الفرع"}</span>
            </button>
          </div>
        </form>
      </WindowModal>

      {/* Branch Details & Audit Trail Modal/View */}
      {selectedBranchForDetails && (
        <WindowModal
          isOpen={Boolean(selectedBranchForDetails)}
          onClose={() => setSelectedBranchForDetails(null)}
          title={`تفاصيل الفرع وسجل العمليات: ${selectedBranchForDetails.nameAr}`}
        >
          <div className="space-y-5" dir="rtl">
            {/* Top Quick Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                <span className="text-[11px] text-slate-400 block">إجمالي مبيعات الفرع</span>
                <span className="text-sm font-black text-emerald-400">
                  {formatMoney(branchMetrics[selectedBranchForDetails.id]?.salesTotal || 0, displayCurrency)}
                </span>
              </div>
              <div className="p-3 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                <span className="text-[11px] text-slate-400 block">إجمالي مشتريات الفرع</span>
                <span className="text-sm font-black text-amber-400">
                  {formatMoney(branchMetrics[selectedBranchForDetails.id]?.purchaseTotal || 0, displayCurrency)}
                </span>
              </div>
              <div className="p-3 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                <span className="text-[11px] text-slate-400 block">عدد الحركات المسجلة</span>
                <span className="text-sm font-black text-[#C9A227]">
                  {selectedBranchAuditTrail.length} حركة
                </span>
              </div>
            </div>

            {/* Audit Trail Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#C9A227]" />
                  <span>سجل عمليات الفرع (Audit Trail - آخر 50 حركة)</span>
                </h4>
                <span className="text-[10px] text-slate-400 font-mono">Tenant: {activeSlug}</span>
              </div>

              <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2 border border-[#1E3A8A] rounded-xl bg-[#0A192F]">
                <table className="min-w-[900px] w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E3A8A] bg-[#112240] text-slate-300 text-[11px]">
                      <th className="p-2.5">الوقت والتاريخ</th>
                      <th className="p-2.5">نوع العملية</th>
                      <th className="p-2.5">الموظف المسؤول</th>
                      <th className="p-2.5">رقم المستند</th>
                      <th className="p-2.5 text-left">المبلغ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/50 text-xs">
                    {selectedBranchAuditTrail.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400">
                          لا توجد حركات مسجلة لهذا الفرع حالياً.
                        </td>
                      </tr>
                    ) : (
                      selectedBranchAuditTrail.map((item) => (
                        <tr key={item.id} className="hover:bg-[#1E3A8A]/20 transition-colors">
                          <td className="p-2.5 font-mono text-slate-300 text-[11px]">{item.timestamp}</td>
                          <td className="p-2.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                item.type === "SALES"
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                  : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                              }`}
                            >
                              {item.typeLabelAr}
                            </span>
                          </td>
                          <td className="p-2.5 text-slate-200">{item.employee}</td>
                          <td className="p-2.5 font-mono text-[#C9A227]">{item.documentNo}</td>
                          <td className="p-2.5 text-left font-mono font-bold text-white">
                            {formatMoney(item.amount, displayCurrency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedBranchForDetails(null)}
                className="px-5 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                إغلاق التفاصيل
              </button>
            </div>
          </div>
        </WindowModal>
      )}
      {/* QR Code WindowModal for Branch Link */}
      {qrModalBranch && (
        <WindowModal
          isOpen={Boolean(qrModalBranch)}
          onClose={() => setQrModalBranch(null)}
          title={`رمز QR لدخول الفرع: ${qrModalBranch.nameAr}`}
        >
          <div className="space-y-4 text-center" dir="rtl">
            <div className="inline-flex p-4 bg-white rounded-2xl border-2 border-[#C9A227] shadow-lg mx-auto">
              <QRCodeSVG
                value={buildBranchLink(
                  activeSlug,
                  qrModalBranch.code,
                  qrModalBranch.branchAccessToken || ""
                )}
                size={200}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0A192F"
                includeMargin
              />
            </div>

            <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3 text-right space-y-1.5">
              <span className="text-[11px] font-bold text-[#C9A227] block">
                رابط الدخول المباشر للفرع ({qrModalBranch.code}):
              </span>
              <div
                dir="ltr"
                className="text-[11px] font-mono text-slate-200 break-all select-all bg-[#112240] p-2 rounded-lg border border-[#1E3A8A]/60"
              >
                {buildBranchLink(
                  activeSlug,
                  qrModalBranch.code,
                  qrModalBranch.branchAccessToken || ""
                )}
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => void handleCopyBranchLink(qrModalBranch)}
                className="px-4 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                {copiedBranchId === qrModalBranch.id ? (
                  <span>تم النسخ ✅</span>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setQrModalBranch(null)}
                className="px-4 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </WindowModal>
      )}
      {/* Branch Team & Permissions WindowModal */}
      {teamModalBranch && (
        <WindowModal
          isOpen={Boolean(teamModalBranch)}
          onClose={() => setTeamModalBranch(null)}
          title={`فريق فرع: ${teamModalBranch.nameAr}`}
        >
          <div className="space-y-4" dir="rtl">
            {teamFeedback && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 border ${
                  teamFeedback.type === "success"
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
                    : "bg-rose-500/15 border-rose-500/40 text-rose-200"
                }`}
              >
                <span>{teamFeedback.message}</span>
                <button
                  type="button"
                  onClick={() => setTeamFeedback(null)}
                  className="text-slate-300 hover:text-white cursor-pointer"
                  aria-label="إغلاق الرسالة"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* قسم إضافة موظف للفرع */}
            {canWriteBranchData && (
              <form
                onSubmit={handleAddBranchMember}
                className="bg-[#0A192F] border border-[#C9A227]/40 rounded-xl p-3.5 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-black text-[#C9A227]">
                  <UserPlus className="w-4 h-4" />
                  <span>إضافة موظف للفرع</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-6 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300 block">
                      البريد الإلكتروني
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={newMemberEmail}
                        onChange={(e) => setNewMemberEmail(e.target.value)}
                        placeholder="employee@company.com"
                        dir="ltr"
                        className="w-full bg-[#112240] border border-[#1E3A8A] focus:border-[#C9A227] rounded-lg pr-8 pl-3 py-2 text-xs text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-300 block">
                      الدور الوظيفي
                    </label>
                    <select
                      value={newMemberRole}
                      onChange={(e) =>
                        setNewMemberRole(normalizeRoleValue(e.target.value))
                      }
                      aria-label="اختيار دور الموظف"
                      className="w-full bg-[#112240] border border-[#1E3A8A] focus:border-[#C9A227] rounded-lg px-2.5 py-2 text-xs font-bold text-white outline-none cursor-pointer"
                    >
                      {BRANCH_ROLE_OPTIONS.map((opt) => (
                        <option
                          key={opt.value}
                          value={opt.value}
                          className="bg-[#0A192F] text-white"
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={isSavingMember}
                      className="w-full py-2 px-3 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-lg text-xs font-black transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isSavingMember ? "جاري..." : "إضافة"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* جدول الموظفين المرتبطين بالفرع */}
            <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
              <div className="px-3.5 py-2.5 bg-[#112240] border-b border-[#1E3A8A] flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#C9A227]" />
                  <span>الموظفون المرتبطون بالفرع ({teamMembers.length})</span>
                </span>
              </div>

              {isLoadingTeam ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  جاري تحميل قائمة فريق الفرع...
                </div>
              ) : teamMembers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  لا يوجد موظفون مرتبطون بهذا الفرع حالياً.
                </div>
              ) : (
                <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x pb-2">
                  <table className="min-w-[900px] w-full text-right text-xs border-collapse">
                    <thead className="bg-[#112240]/70 text-[#C9A227] border-b border-[#1E3A8A]">
                      <tr>
                        <th className="py-2.5 px-3 font-bold">البريد الإلكتروني</th>
                        <th className="py-2.5 px-3 font-bold">الدور</th>
                        <th className="py-2.5 px-3 font-bold">الحالة</th>
                        <th className="py-2.5 px-3 font-bold">تاريخ الإضافة</th>
                        {canWriteBranchData && (
                          <th className="py-2.5 px-3 font-bold text-left">الإجراءات</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/40">
                      {teamMembers.map((member) => {
                        const isBusy = updatingMemberId === member.id;
                        const isConfirmingDelete = confirmDeleteMemberId === member.id;
                        const formattedDate = member.created_at
                          ? String(member.created_at).slice(0, 10)
                          : "-";

                        return (
                          <tr key={member.id} className="hover:bg-[#112240]/40">
                            <td className="py-2.5 px-3 font-mono text-white" dir="ltr">
                              {member.user_email}
                            </td>
                            <td className="py-2.5 px-3">
                              {canWriteBranchData ? (
                                <select
                                  value={member.branch_role}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    void handleChangeMemberRole(
                                      member,
                                      normalizeRoleValue(e.target.value)
                                    )
                                  }
                                  aria-label={`تغيير دور ${member.user_email}`}
                                  className="bg-[#112240] border border-[#1E3A8A] focus:border-[#C9A227] rounded-lg px-2 py-1 text-[11px] font-bold text-white outline-none cursor-pointer disabled:opacity-50"
                                >
                                  {BRANCH_ROLE_OPTIONS.map((opt) => (
                                    <option
                                      key={opt.value}
                                      value={opt.value}
                                      className="bg-[#0A192F] text-white"
                                    >
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-slate-200 font-bold">
                                  {BRANCH_ROLE_OPTIONS.find((o) => o.value === member.branch_role)
                                    ?.label || member.branch_role}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  member.is_active
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                    : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                }`}
                              >
                                {member.is_active ? "نشط" : "موقوف"}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-400 text-[11px]">
                              {formattedDate}
                            </td>
                            {canWriteBranchData && (
                              <td className="py-2.5 px-3 text-left">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleToggleMemberActive(member)}
                                    className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                      member.is_active
                                        ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30"
                                        : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                    }`}
                                  >
                                    {member.is_active ? "إيقاف" : "تفعيل"}
                                  </button>

                                  {isConfirmingDelete ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleDeleteMember(member)}
                                        className="px-2 py-1 rounded-md text-[10px] font-black bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
                                      >
                                        تأكيد الحذف
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => setConfirmDeleteMemberId(null)}
                                        className="px-2 py-1 rounded-md text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A8A] cursor-pointer"
                                      >
                                        إلغاء
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setConfirmDeleteMemberId(member.id)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 cursor-pointer disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>حذف</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* مرجع سريع لصلاحيات الأدوار */}
            <div className="bg-[#112240] border border-[#C9A227]/35 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#C9A227]">
                <Info className="w-4 h-4" />
                <span>مرجع سريع لصلاحيات الأدوار</span>
              </div>
              <ul className="space-y-1 text-[11px] text-slate-200 leading-relaxed">
                <li>
                  <span className="font-bold text-[#C9A227]">• مدير فرع:</span> كل عمليات فرعه (بيع، شراء، تقارير، إدارة فريقه).
                </li>
                <li>
                  <span className="font-bold text-[#C9A227]">• محاسب فرع:</span> القيود، التقارير، السندات (قراءة/كتابة)، لا يدير الفريق.
                </li>
                <li>
                  <span className="font-bold text-[#C9A227]">• كاشير:</span> نقطة البيع، الفواتير، العرض فقط للمخزون.
                </li>
                <li>
                  <span className="font-bold text-[#C9A227]">• مشاهد:</span> قراءة فقط.
                </li>
              </ul>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setTeamModalBranch(null)}
                className="px-5 py-2 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </WindowModal>
      )}
    </div>
  );
};

export default BranchesView;
