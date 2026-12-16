import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FolderTree,
  Plus,
  Search,
  BookOpen,
  AlertTriangle,
  RefreshCw,
  X,
} from "lucide-react";
import { Account, AccountCategory, AccountNature, CurrencyCode, CurrencyInfo, JournalEntry } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { AccountLedgerModal } from "./AccountLedgerModal";
import { BackButton } from "./common/BackButton";
import { WindowModal } from "./ui/WindowModal";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";

interface ChartOfAccountsViewProps {
  accounts?: Account[];
  journalEntries?: JournalEntry[];
  onAddAccount: (newAcc: Account) => void;
  currencies?: CurrencyInfo[];
  displayCurrency?: CurrencyCode;
}

interface TreeNode {
  account: Account;
  depth: number;
  children: TreeNode[];
  isVirtualGroup?: boolean;
}

const CATEGORY_FALLBACK_ROOTS: Record<
  AccountCategory,
  { code: string; nameAr: string; nameEn: string; nature: AccountNature }
> = {
  ASSET: { code: "1", nameAr: "الأصول", nameEn: "Assets", nature: "DEBIT" },
  LIABILITY: { code: "2", nameAr: "الخصوم والالتزامات", nameEn: "Liabilities", nature: "CREDIT" },
  EQUITY: { code: "3", nameAr: "حقوق الملكية", nameEn: "Equity", nature: "CREDIT" },
  REVENUE: { code: "4", nameAr: "الإيرادات", nameEn: "Revenues", nature: "CREDIT" },
  EXPENSE: { code: "5", nameAr: "المصروفات", nameEn: "Expenses", nature: "DEBIT" },
};

const normalizeCategory = (rawCategory: unknown, code?: string): AccountCategory => {
  const val = String(rawCategory || "").trim().toUpperCase();
  if (val === "ASSET" || val === "ASSETS" || val === "أصول") return "ASSET";
  if (val === "LIABILITY" || val === "LIABILITIES" || val === "خصوم") return "LIABILITY";
  if (val === "EQUITY" || val === "CAPITAL" || val === "حقوق ملكية") return "EQUITY";
  if (val === "REVENUE" || val === "REVENUES" || val === "INCOME" || val === "إيرادات") return "REVENUE";
  if (val === "EXPENSE" || val === "EXPENSES" || val === "مصروفات") return "EXPENSE";

  const firstDigit = String(code || "").trim()[0];
  if (firstDigit === "2") return "LIABILITY";
  if (firstDigit === "3") return "EQUITY";
  if (firstDigit === "4") return "REVENUE";
  if (firstDigit === "5") return "EXPENSE";
  return "ASSET";
};

const normalizeSupabaseAccountRow = (row: Record<string, any>): Account => {
  const code = String(row.code ?? row.account_code ?? row.id ?? "").trim();
  const category = normalizeCategory(row.category ?? row.type ?? row.account_type, code);
  const defaultNature = CATEGORY_FALLBACK_ROOTS[category].nature;
  const rawNature = String(row.nature ?? row.account_nature ?? "").trim().toUpperCase();
  const nature: AccountNature =
    rawNature === "CREDIT" || rawNature === "دائن"
      ? "CREDIT"
      : rawNature === "DEBIT" || rawNature === "مدين"
      ? "DEBIT"
      : defaultNature;

  const balanceDebit = Number(row.balanceDebit ?? row.balance_debit ?? row.debit ?? 0) || 0;
  const balanceCredit = Number(row.balanceCredit ?? row.balance_credit ?? row.credit ?? 0) || 0;
  const currentBalance =
    row.currentBalance !== undefined || row.current_balance !== undefined || row.balance !== undefined
      ? Number(row.currentBalance ?? row.current_balance ?? row.balance ?? 0) || 0
      : nature === "DEBIT"
      ? balanceDebit - balanceCredit
      : balanceCredit - balanceDebit;

  return {
    id: String(row.id ?? code),
    code: code || String(row.id ?? ""),
    nameAr: String(row.nameAr ?? row.name_ar ?? row.name ?? row.account_name ?? code),
    nameEn: String(row.nameEn ?? row.name_en ?? ""),
    name: row.name ? String(row.name) : undefined,
    type: row.type ? String(row.type) : undefined,
    category,
    nature,
    level: Number(row.level) || 1,
    parentId: row.parentId ?? row.parent_id ?? row.parent_code ?? undefined,
    isHeader: Boolean(row.isHeader ?? row.is_header ?? false),
    currency: (row.currency as CurrencyCode | "MULTI") || "YER_SANAA",
    currentBalance,
    balanceDebit,
    balanceCredit,
    description: row.description ? String(row.description) : undefined,
    costCenterRequired: Boolean(row.costCenterRequired ?? row.cost_center_required ?? false),
    isActive: row.isActive ?? row.is_active ?? true,
  };
};

export const ChartOfAccountsView: React.FC<ChartOfAccountsViewProps> = ({
  accounts: propAccounts = [],
  journalEntries = [],
  onAddAccount,
  currencies = [],
  displayCurrency = "YER_SANAA",
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<AccountCategory | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLedgerAccount, setSelectedLedgerAccount] = useState<Account | null>(null);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedParentAccount, setSelectedParentAccount] = useState<Account | null>(null);

  // Supabase fetch state & crash protection
  const [remoteAccounts, setRemoteAccounts] = useState<Account[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // New Account Form State
  const [newCode, setNewCode] = useState("");
  const [newNameAr, setNewNameAr] = useState("");
  const [newNameEn, setNewNameEn] = useState("");
  const [newCategory, setNewCategory] = useState<AccountCategory>("ASSET");
  const [newNature, setNewNature] = useState<AccountNature>("DEBIT");
  const [newCurrency, setNewCurrency] = useState<CurrencyCode | "MULTI">("YER_SANAA");
  const [newIsHeader, setNewIsHeader] = useState(false);

  const activeSlug = useMemo(() => {
    try {
      return (
        TenantIsolationService.resolveActiveTenant() ||
        (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
        "medo-tech"
      )
        .trim()
        .toLowerCase();
    } catch {
      return "medo-tech";
    }
  }, []);

  const fetchAccountsFromSupabase = useCallback(async () => {
    setIsLoadingAccounts(true);
    setFetchError(null);
    try {
      const { data, error } = await supabase
        .from("chart_of_accounts")
        .select("*")
        .eq("tenant_slug", activeSlug)
        .order("code", { ascending: true });

      if (error) {
        throw error;
      }

      const normalized = Array.isArray(data)
        ? data.map((row) => normalizeSupabaseAccountRow(row))
        : [];
      setRemoteAccounts(normalized);
    } catch (err: any) {
      console.error("Error fetching chart_of_accounts:", err);
      setRemoteAccounts([]);
      setFetchError(
        err?.message
          ? `تعذر تحميل شجرة الحسابات من السحابة: ${err.message}`
          : "تعذر تحميل شجرة الحسابات من قاعدة البيانات."
      );
    } finally {
      setIsLoadingAccounts(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    fetchAccountsFromSupabase();
  }, [fetchAccountsFromSupabase]);

  // Merge propAccounts + remoteAccounts safely (defaulting to [])
  const accounts = useMemo<Account[]>(() => {
    const safeProps = Array.isArray(propAccounts) ? propAccounts : [];
    const safeRemote = Array.isArray(remoteAccounts) ? remoteAccounts : [];
    if (safeRemote.length === 0) return safeProps;
    if (safeProps.length === 0) return safeRemote;

    const mergedMap = new Map<string, Account>();
    safeProps.forEach((acc) => {
      if (acc && acc.id) mergedMap.set(String(acc.id), acc);
    });
    safeRemote.forEach((acc) => {
      if (acc && acc.id && !mergedMap.has(String(acc.id))) {
        mergedMap.set(String(acc.id), acc);
      }
    });
    return Array.from(mergedMap.values());
  }, [propAccounts, remoteAccounts]);

  // Build hierarchical tree using parent_id / parent_code with category fallback
  const { rootTreeNodes, allNodeMeta, parentById } = useMemo(() => {
    const safeAccounts = Array.isArray(accounts) ? accounts : [];
    const byId = new Map<string, Account>();
    const byCode = new Map<string, Account>();

    safeAccounts.forEach((acc) => {
      if (!acc) return;
      const idKey = String(acc.id || acc.code);
      const codeKey = String(acc.code || acc.id);
      byId.set(idKey, acc);
      if (codeKey) byCode.set(codeKey, acc);
    });

    // Resolve parentId via parentId / parent_id / parent_code
    const resolvedParent = new Map<string, string | null>();
    safeAccounts.forEach((acc) => {
      const idKey = String(acc.id || acc.code);
      const rawParent =
        acc.parentId ??
        (acc as any).parent_id ??
        (acc as any).parent_code ??
        undefined;

      if (rawParent !== undefined && rawParent !== null && String(rawParent).trim() !== "") {
        const parentStr = String(rawParent).trim();
        const target = byId.get(parentStr) || byCode.get(parentStr);
        if (target && String(target.id || target.code) !== idKey) {
          resolvedParent.set(idKey, String(target.id || target.code));
          return;
        }
      }
      resolvedParent.set(idKey, null);
    });

    // Category fallback for unlinked accounts (when no parent_id / parent_code exists)
    const categoryRootMap = new Map<AccountCategory, Account>();
    safeAccounts.forEach((acc) => {
      const idKey = String(acc.id || acc.code);
      if (resolvedParent.get(idKey) === null && (acc.level === 1 || acc.isHeader)) {
        const cat = normalizeCategory(acc.category, acc.code);
        if (!categoryRootMap.has(cat)) {
          categoryRootMap.set(cat, acc);
        }
      }
    });

    const workingAccounts: Account[] = [...safeAccounts];
    const virtualGroupIds = new Set<string>();

    safeAccounts.forEach((acc) => {
      const idKey = String(acc.id || acc.code);
      if (resolvedParent.get(idKey) !== null) return;

      const cat = normalizeCategory(acc.category, acc.code);
      const existingRoot = categoryRootMap.get(cat);

      if (existingRoot && String(existingRoot.id || existingRoot.code) !== idKey) {
        resolvedParent.set(idKey, String(existingRoot.id || existingRoot.code));
      } else if (!existingRoot && !acc.isHeader && (acc.level || 1) >= 1) {
        // Create a virtual SAP category root if data is completely flat without level-1 headers
        const virtualId = `__CAT_${cat}__`;
        if (!byId.has(virtualId)) {
          const meta = CATEGORY_FALLBACK_ROOTS[cat];
          const virtualAcc: Account = {
            id: virtualId,
            code: meta.code,
            nameAr: meta.nameAr,
            nameEn: meta.nameEn,
            category: cat,
            nature: meta.nature,
            level: 1,
            isHeader: true,
            currency: "MULTI",
            currentBalance: 0,
            balanceDebit: 0,
            balanceCredit: 0,
          };
          workingAccounts.push(virtualAcc);
          byId.set(virtualId, virtualAcc);
          resolvedParent.set(virtualId, null);
          categoryRootMap.set(cat, virtualAcc);
          virtualGroupIds.add(virtualId);
        }
        resolvedParent.set(idKey, virtualId);
      }
    });

    // Group children by parent id
    const childrenMap = new Map<string, Account[]>();
    const rootList: Account[] = [];

    workingAccounts.forEach((acc) => {
      const idKey = String(acc.id || acc.code);
      const pId = resolvedParent.get(idKey);
      if (!pId || !byId.has(pId)) {
        rootList.push(acc);
      } else {
        const list = childrenMap.get(pId) || [];
        list.push(acc);
        childrenMap.set(pId, list);
      }
    });

    const sortByCode = (a: Account, b: Account) =>
      String(a.code || "").localeCompare(String(b.code || ""), "en", { numeric: true });

    rootList.sort(sortByCode);

    const nodeMeta = new Map<string, { account: Account; depth: number; hasChildren: boolean }>();
    const visited = new Set<string>();

    const buildNode = (acc: Account, depth: number): TreeNode => {
      const idKey = String(acc.id || acc.code);
      visited.add(idKey);
      const rawChildren = (childrenMap.get(idKey) || []).filter(
        (c) => !visited.has(String(c.id || c.code))
      );
      rawChildren.sort(sortByCode);

      const childNodes = rawChildren.map((child) => buildNode(child, depth + 1));
      nodeMeta.set(idKey, {
        account: acc,
        depth,
        hasChildren: acc.isHeader || childNodes.length > 0,
      });

      return {
        account: acc,
        depth,
        children: childNodes,
        isVirtualGroup: virtualGroupIds.has(idKey),
      };
    };

    const roots = rootList.map((r) => buildNode(r, 0));

    return {
      rootTreeNodes: roots,
      allNodeMeta: nodeMeta,
      parentById: resolvedParent,
    };
  }, [accounts]);

  const toggleNode = (id: string, currentExpanded: boolean) => {
    setExpandedNodes((prev) => ({ ...prev, [id]: !currentExpanded }));
  };

  const expandAll = () => {
    const all: Record<string, boolean> = {};
    allNodeMeta.forEach((meta, id) => {
      if (meta.hasChildren) {
        all[id] = true;
      }
    });
    setExpandedNodes(all);
  };

  const collapseAll = () => {
    const collapsed: Record<string, boolean> = {};
    allNodeMeta.forEach((meta, id) => {
      if (meta.hasChildren) {
        collapsed[id] = false;
      }
    });
    setExpandedNodes(collapsed);
  };

  const openAddChildModal = (parent: Account) => {
    setSelectedParentAccount(parent);
    setNewCategory(parent.category);
    setNewNature(parent.nature);
    setNewCurrency(parent.currency);
    setNewIsHeader(false);

    // Auto calculate next code suggestion
    const siblings = accounts.filter((a) => String(a.parentId || "") === String(parent.id));
    let nextSuffix = "01";
    if (siblings.length > 0) {
      const highestCode = siblings[siblings.length - 1].code;
      const num = parseInt(highestCode.slice(-2), 10) || siblings.length;
      nextSuffix = (num + 1).toString().padStart(2, "0");
    }
    setNewCode(`${parent.code}${nextSuffix}`);
    setShowAddModal(true);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode || !newNameAr) return;

    const parent = selectedParentAccount;
    const newAccount: Account = {
      id: newCode,
      code: newCode,
      nameAr: newNameAr,
      nameEn: newNameEn || newNameAr,
      category: newCategory,
      nature: newNature,
      level: parent ? parent.level + 1 : 1,
      parentId: parent ? parent.id : undefined,
      isHeader: newIsHeader,
      currency: newCurrency,
      currentBalance: 0,
      balanceDebit: 0,
      balanceCredit: 0,
    };

    onAddAccount(newAccount);
    setShowAddModal(false);
    setNewCode("");
    setNewNameAr("");
    setNewNameEn("");
  };

  const hasActiveFilter = selectedCategory !== "ALL" || searchQuery.trim().length > 0;

  // Determine visible nodes + ancestors so searching a child account preserves & auto-expands its parent branch
  const { visibleAccountIds, forcedExpandIds } = useMemo(() => {
    if (!hasActiveFilter) {
      return { visibleAccountIds: null as Set<string> | null, forcedExpandIds: new Set<string>() };
    }

    const q = searchQuery.trim().toLowerCase();
    const visible = new Set<string>();
    const expand = new Set<string>();

    allNodeMeta.forEach((meta, idKey) => {
      const acc = meta.account;
      const catMatch = selectedCategory === "ALL" || acc.category === selectedCategory;
      const textMatch =
        !q ||
        String(acc.code || "").toLowerCase().includes(q) ||
        String(acc.nameAr || "").toLowerCase().includes(q) ||
        String(acc.nameEn || "").toLowerCase().includes(q) ||
        String(acc.name || "").toLowerCase().includes(q);

      if (catMatch && textMatch) {
        visible.add(idKey);
        let pId = parentById.get(idKey) || null;
        const guard = new Set<string>();
        while (pId && !guard.has(pId)) {
          guard.add(pId);
          visible.add(pId);
          expand.add(pId);
          pId = parentById.get(pId) || null;
        }
      }
    });

    return { visibleAccountIds: visible, forcedExpandIds: expand };
  }, [allNodeMeta, parentById, hasActiveFilter, selectedCategory, searchQuery]);

  // Calculate aggregated balance + debit/credit totals recursively from TreeNode
  const computeNodeFinancials = useCallback(
    (node: TreeNode): { netBalance: number; debit: number; credit: number } => {
      if (node.children.length === 0) {
        return {
          netBalance: Number(node.account.currentBalance) || 0,
          debit: Number(node.account.balanceDebit) || 0,
          credit: Number(node.account.balanceCredit) || 0,
        };
      }
      return node.children.reduce(
        (acc, child) => {
          const cFin = computeNodeFinancials(child);
          return {
            netBalance: acc.netBalance + cFin.netBalance,
            debit: acc.debit + cFin.debit,
            credit: acc.credit + cFin.credit,
          };
        },
        { netBalance: 0, debit: 0, credit: 0 }
      );
    },
    []
  );

  const visibleRootNodes = useMemo(
    () =>
      rootTreeNodes.filter(
        (node) => !visibleAccountIds || visibleAccountIds.has(String(node.account.id || node.account.code))
      ),
    [rootTreeNodes, visibleAccountIds]
  );

  // Render tree node recursive (SAP Fiori Dark Hierarchy)
  const renderTreeNode = (node: TreeNode) => {
    const acc = node.account;
    const nodeId = String(acc.id || acc.code);
    const visibleChildren = node.children.filter(
      (child) => !visibleAccountIds || visibleAccountIds.has(String(child.account.id || child.account.code))
    );
    const hasChildren = acc.isHeader || visibleChildren.length > 0;

    // Default behavior: Level 1 (depth 0) and Level 2 (depth 1) expanded by default; deeper levels collapsed
    const defaultExpanded = node.depth < 2;
    const manualState = expandedNodes[nodeId];
    const isExpanded =
      hasActiveFilter && forcedExpandIds.has(nodeId)
        ? true
        : manualState !== undefined
        ? manualState
        : defaultExpanded;

    const { netBalance, debit, credit } = computeNodeFinancials(node);

    // Balance side & color rule: Credit = Green (أخضر للدائن), Debit = Red (أحمر للمدين)
    const isCreditBalance =
      credit > debit ||
      (credit === debit &&
        netBalance !== 0 &&
        ((acc.nature === "CREDIT" && netBalance > 0) || (acc.nature === "DEBIT" && netBalance < 0)));
    const isDebitBalance =
      debit > credit ||
      (credit === debit &&
        netBalance !== 0 &&
        ((acc.nature === "DEBIT" && netBalance > 0) || (acc.nature === "CREDIT" && netBalance < 0)));

    const balanceColorClass = isCreditBalance
      ? "text-emerald-400"
      : isDebitBalance
      ? "text-rose-400"
      : "text-slate-300";

    const balanceSideLabel = isCreditBalance ? "دائن" : isDebitBalance ? "مدين" : "";

    return (
      <div key={nodeId} className="space-y-1">
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl transition-colors border ${
            hasChildren
              ? "bg-[#112240] border-[#C9A227]/30 hover:border-[#C9A227]/70"
              : "bg-[#0A192F]/85 border-[#1E3A8A]/40 hover:bg-[#112240]/75 hover:border-[#1E3A8A]/80"
          }`}
          style={{ paddingInlineStart: `${node.depth * 24 + 14}px` }}
        >
          {/* Account Code, Toggle & Name */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleNode(nodeId, isExpanded)}
                aria-label={isExpanded ? "طي الفرع" : "توسيع الفرع"}
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F] transition-colors cursor-pointer shrink-0 text-sm leading-none"
              >
                {isExpanded ? "▾" : "▸"}
              </button>
            ) : (
              <span className="w-7 inline-block shrink-0" aria-hidden="true" />
            )}

            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="text-sm shrink-0 select-none" aria-hidden="true">
                {hasChildren ? "📁" : "📄"}
              </span>

              <span
                className={`font-mono tabular-nums text-xs shrink-0 ${
                  hasChildren ? "font-bold text-[#C9A227]" : "font-medium text-slate-300"
                }`}
              >
                {acc.code}
              </span>

              <span
                className={`text-xs truncate ${
                  hasChildren ? "text-[#C9A227] font-bold" : "text-white font-normal"
                }`}
              >
                {acc.nameAr}
              </span>

              {acc.nameEn && (
                <span className="text-[11px] text-slate-400 font-mono hidden xl:inline truncate">
                  / {acc.nameEn}
                </span>
              )}
            </div>
          </div>

          {/* Account Attributes & Balance (Debit = Red, Credit = Green) */}
          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-300 whitespace-nowrap">
              <span className={acc.nature === "DEBIT" ? "text-rose-300" : "text-emerald-300"}>
                {acc.nature === "DEBIT" ? "مدين" : "دائن"}
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-mono text-slate-400">
                {acc.currency === "MULTI" ? "متعدد" : acc.currency}
              </span>
            </div>

            <div className="flex flex-col items-end font-mono tabular-nums text-xs min-w-[140px]">
              <div className={`font-bold flex items-center gap-1.5 ${balanceColorClass}`}>
                <span>{formatMoney(Math.abs(netBalance), displayCurrency, currencies)}</span>
                {balanceSideLabel && (
                  <span className="text-[10px] font-sans font-semibold">({balanceSideLabel})</span>
                )}
              </div>
              {(debit > 0 || credit > 0) && (
                <div className="flex items-center gap-2 text-[10px] font-normal">
                  <span className="text-rose-400">م: {debit.toLocaleString("en-US")}</span>
                  <span className="text-emerald-400">د: {credit.toLocaleString("en-US")}</span>
                </div>
              )}
            </div>

            {!node.isVirtualGroup && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedLedgerAccount(acc)}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-slate-200 hover:text-[#C9A227] text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  title="عرض كشف حساب الأستاذ العام"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">كشف حساب</span>
                </button>

                {acc.isHeader && (
                  <button
                    type="button"
                    onClick={() => openAddChildModal(acc)}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#0A192F] hover:bg-[#C9A227] border border-[#C9A227]/35 text-[#C9A227] hover:text-[#0A192F] transition-colors cursor-pointer"
                    title="إضافة حساب فرعي"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Children Nodes */}
        {hasChildren && isExpanded && visibleChildren.length > 0 && (
          <div className="space-y-1 pr-2 border-r border-[#C9A227]/25 mr-2">
            {visibleChildren.map((child) => renderTreeNode(child))}
          </div>
        )}
      </div>
    );
  };

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات شجرة الحسابات...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("CHART_OF_ACCOUNTS")) {
    return (
      <Unauthorized
        moduleKey="CHART_OF_ACCOUNTS"
        moduleName="شجرة الحسابات"
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-[#0A192F] text-slate-100 space-y-5 p-3 sm:p-5 rounded-2xl" dir="rtl">
      {/* Top Header & SAP Fiori Actions */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
            <FolderTree className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              دليل وشجرة الحسابات الموحدة (SAP FI Chart of Accounts)
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              هيكل هرمي متعدد المستويات · {accounts.length} حساب مسجل
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/35 text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            توسيع الكل
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:text-white hover:border-[#C9A227]/50 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            طي الكل
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedParentAccount(null);
              setNewCode("");
              setNewNameAr("");
              setShowAddModal(true);
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة حساب رئيسي</span>
          </button>
          <BackButton variant="close" />
        </div>
      </div>

      {/* Fetch Error Banner (Protected via try/catch) */}
      {fetchError && (
        <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl px-4 py-3 text-xs font-bold flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={fetchAccountsFromSupabase}
            disabled={isLoadingAccounts}
            className="px-3 py-1.5 rounded-lg bg-[#112240] border border-rose-400/40 hover:border-[#C9A227] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAccounts ? "animate-spin" : ""}`} />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* Category Tabs & Smart Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto p-1.5 bg-[#112240] border border-[#1E3A8A]/50 rounded-xl text-xs">
          {[
            { id: "ALL", label: "كافة الحسابات" },
            { id: "ASSET", label: "1. الأصول" },
            { id: "LIABILITY", label: "2. الخصوم" },
            { id: "EQUITY", label: "3. حقوق الملكية" },
            { id: "REVENUE", label: "4. الإيرادات" },
            { id: "EXPENSE", label: "5. المصروفات" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedCategory(tab.id as any)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg whitespace-nowrap font-bold transition-colors cursor-pointer shrink-0 ${
                selectedCategory === tab.id
                  ? "bg-[#C9A227] text-[#0A192F]"
                  : "text-slate-300 hover:text-white hover:bg-[#0A192F]/70"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-[#C9A227]" />
          <input
            type="text"
            placeholder="بحث ذكي برقم الحساب أو اسمه..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[42px] bg-[#112240] border border-[#C9A227]/40 rounded-xl pr-10 pl-9 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tree Container */}
      <div className="bg-[#112240]/60 border border-[#1E3A8A]/50 rounded-2xl p-4 shadow-xl space-y-2">
        {isLoadingAccounts && visibleRootNodes.length === 0 ? (
          <div className="text-center py-12 text-[#C9A227] font-bold text-xs flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>جاري تحميل شجرة الحسابات...</span>
          </div>
        ) : visibleRootNodes.length === 0 ? (
          <div className="text-center py-12 text-slate-300 font-bold text-xs">
            لا توجد حسابات مطابقة لمعايير البحث
          </div>
        ) : (
          visibleRootNodes.map((root) => renderTreeNode(root))
        )}
      </div>

      {/* Add Account Modal */}
      <WindowModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={
          selectedParentAccount
            ? `إضافة حساب فرعي تحت (${selectedParentAccount.nameAr})`
            : "إضافة حساب رئيسي جديد"
        }
        icon={<FolderTree className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
        bodyClassName="text-right"
      >
            <form onSubmit={handleCreateAccount} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">رمز / رقم الحساب *</label>
                  <input
                    type="text"
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="مثال: 110105"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">التصنيف المحاسبي</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as AccountCategory)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="ASSET">أصول (Assets)</option>
                    <option value="LIABILITY">خصوم (Liabilities)</option>
                    <option value="EQUITY">حقوق ملكية (Equity)</option>
                    <option value="REVENUE">إيرادات (Revenues)</option>
                    <option value="EXPENSE">مصروفات (Expenses)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-semibold">اسم الحساب بالعربية *</label>
                <input
                  type="text"
                  required
                  value={newNameAr}
                  onChange={(e) => setNewNameAr(e.target.value)}
                  placeholder="مثال: صندوق فرع المكلا"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-semibold">اسم الحساب بالإنجليزية (اختياري)</label>
                <input
                  type="text"
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  placeholder="مثال: Mukalla Branch Cash Vault"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">طبيعة الحساب</label>
                  <select
                    value={newNature}
                    onChange={(e) => setNewNature(e.target.value as AccountNature)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="DEBIT">مدين (Debit)</option>
                    <option value="CREDIT">دائن (Credit)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">العملة الأساسية للحساب</label>
                  <select
                    value={newCurrency}
                    onChange={(e) => setNewCurrency(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="MULTI">متعدد العملات (Multi-Currency)</option>
                    <option value="YER_SANAA">ريال يمني (صنعاء)</option>
                    <option value="YER_ADEN">ريال يمني (عدن)</option>
                    <option value="SAR">ريال سعودي (SAR)</option>
                    <option value="USD">دولار أمريكي (USD)</option>
                  </select>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-200">حساب رئيسي / تجميعي (Header Account)</div>
                  <div className="text-[10px] text-slate-400">إذا تم تفعيله، لن يتم قبول قيود مباشرة عليه بل ستجمع أرصدة فروعه</div>
                </div>
                <input
                  type="checkbox"
                  checked={newIsHeader}
                  onChange={(e) => setNewIsHeader(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all shadow-md shadow-emerald-600/20 active:scale-95"
                >
                  حفظ الحساب في الدليل
                </button>
              </div>
            </form>
      </WindowModal>

      {/* Account Ledger Modal */}
      {selectedLedgerAccount && (
        <AccountLedgerModal
          account={selectedLedgerAccount}
          accounts={accounts}
          journalEntries={journalEntries}
          currencies={currencies}
          displayCurrency={displayCurrency}
          onClose={() => setSelectedLedgerAccount(null)}
          onSelectAccount={(acc) => setSelectedLedgerAccount(acc)}
        />
      )}
    </div>
  );
};

