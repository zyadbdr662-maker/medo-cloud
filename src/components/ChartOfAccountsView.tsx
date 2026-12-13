import React, { useMemo, useState } from "react";
import {
  FolderTree,
  Folder,
  FolderOpen,
  Plus,
  Search,
  ChevronRight,
  ChevronDown,
  FileText,
  BookOpen,
} from "lucide-react";
import { Account, AccountCategory, AccountNature, CurrencyCode, CurrencyInfo, JournalEntry } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { AccountLedgerModal } from "./AccountLedgerModal";
import { BackButton } from "./common/BackButton";
import { WindowModal } from "./ui/WindowModal";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";

interface ChartOfAccountsViewProps {
  accounts: Account[];
  journalEntries: JournalEntry[];
  onAddAccount: (newAcc: Account) => void;
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
}

export const ChartOfAccountsView: React.FC<ChartOfAccountsViewProps> = ({
  accounts,
  journalEntries,
  onAddAccount,
  currencies,
  displayCurrency,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<AccountCategory | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLedgerAccount, setSelectedLedgerAccount] = useState<Account | null>(null);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    "1": true,
    "11": true,
    "1101": true,
    "12": true,
    "2": true,
    "21": true,
    "3": true,
    "4": true,
    "5": true,
  });
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedParentAccount, setSelectedParentAccount] = useState<Account | null>(null);

  // New Account Form State
  const [newCode, setNewCode] = useState("");
  const [newNameAr, setNewNameAr] = useState("");
  const [newNameEn, setNewNameEn] = useState("");
  const [newCategory, setNewCategory] = useState<AccountCategory>("ASSET");
  const [newNature, setNewNature] = useState<AccountNature>("DEBIT");
  const [newCurrency, setNewCurrency] = useState<CurrencyCode | "MULTI">("YER_SANAA");
  const [newIsHeader, setNewIsHeader] = useState(false);

  const toggleNode = (id: string) => {
    setExpandedNodes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const all: Record<string, boolean> = {};
    accounts.forEach((a) => {
      all[a.id] = true;
    });
    setExpandedNodes(all);
  };

  const collapseAll = () => {
    setExpandedNodes({});
  };

  const openAddChildModal = (parent: Account) => {
    setSelectedParentAccount(parent);
    setNewCategory(parent.category);
    setNewNature(parent.nature);
    setNewCurrency(parent.currency);
    setNewIsHeader(false);

    // Auto calculate next code suggestion
    const siblings = accounts.filter((a) => a.parentId === parent.id);
    let nextSuffix = "01";
    if (siblings.length > 0) {
      const highestCode = siblings[siblings.length - 1].code;
      const num = parseInt(highestCode.slice(-2)) || siblings.length;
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

  const accountById = useMemo(() => {
    const map = new Map<string, Account>();
    accounts.forEach((a) => map.set(a.id, a));
    return map;
  }, [accounts]);

  const hasActiveFilter = selectedCategory !== "ALL" || searchQuery.trim().length > 0;

  // Determine visible nodes + ancestors so searching a child account preserves its parent branch
  const { visibleAccountIds, forcedExpandIds } = useMemo(() => {
    if (!hasActiveFilter) {
      return { visibleAccountIds: null as Set<string> | null, forcedExpandIds: new Set<string>() };
    }

    const q = searchQuery.trim().toLowerCase();
    const visible = new Set<string>();
    const expand = new Set<string>();

    accounts.forEach((acc) => {
      const catMatch = selectedCategory === "ALL" || acc.category === selectedCategory;
      const textMatch =
        !q ||
        acc.code.toLowerCase().includes(q) ||
        acc.nameAr.toLowerCase().includes(q) ||
        (acc.nameEn || "").toLowerCase().includes(q);

      if (catMatch && textMatch) {
        visible.add(acc.id);
        let parentId = acc.parentId;
        const guard = new Set<string>();
        while (parentId && !guard.has(parentId)) {
          guard.add(parentId);
          visible.add(parentId);
          expand.add(parentId);
          parentId = accountById.get(parentId)?.parentId;
        }
      }
    });

    return { visibleAccountIds: visible, forcedExpandIds: expand };
  }, [accounts, accountById, hasActiveFilter, selectedCategory, searchQuery]);

  // Calculate aggregated balance for headers
  const getAggregatedBalance = (account: Account): number => {
    if (!account.isHeader) return account.currentBalance;
    const descendants = accounts.filter((a) => a.code.startsWith(account.code) && !a.isHeader);
    return descendants.reduce((sum, d) => sum + d.currentBalance, 0);
  };

  // Group root accounts (Level 1)
  const rootAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          (a.level === 1 || !a.parentId) &&
          (!visibleAccountIds || visibleAccountIds.has(a.id))
      ),
    [accounts, visibleAccountIds]
  );

  // Render tree node recursive (SAP Fiori Dark Hierarchy)
  const renderAccountNode = (acc: Account) => {
    const children = accounts.filter(
      (a) => a.parentId === acc.id && (!visibleAccountIds || visibleAccountIds.has(a.id))
    );
    const hasChildren = acc.isHeader || children.length > 0;
    const isExpanded = Boolean(expandedNodes[acc.id] || (hasActiveFilter && forcedExpandIds.has(acc.id)));
    const balance = getAggregatedBalance(acc);

    return (
      <div key={acc.id} className="space-y-1">
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl transition-colors border ${
            hasChildren
              ? "bg-[#112240] border-[#C9A227]/25 hover:border-[#C9A227]/60"
              : "bg-[#0A192F]/80 border-[#1E3A8A]/40 hover:bg-[#112240]/70 hover:border-[#1E3A8A]/80"
          }`}
          style={{ paddingRight: `${Math.max(acc.level * 18, 14)}px` }}
        >
          {/* Account Code & Name */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleNode(acc.id)}
                aria-label={isExpanded ? "طي الفرع" : "توسيع الفرع"}
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-[#0A192F] border border-[#C9A227]/35 text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F] transition-colors cursor-pointer shrink-0"
              >
                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            ) : (
              <span className="w-7 inline-block shrink-0" aria-hidden="true" />
            )}

            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {hasChildren ? (
                isExpanded ? (
                  <FolderOpen className="w-4 h-4 text-[#C9A227] shrink-0" />
                ) : (
                  <Folder className="w-4 h-4 text-[#C9A227] shrink-0" />
                )
              ) : (
                <FileText className="w-4 h-4 text-slate-300 shrink-0" />
              )}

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

          {/* Account Attributes & Balance (Zero-Pill Clean Text + Tabular Figures) */}
          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-300 whitespace-nowrap">
              <span className={acc.nature === "DEBIT" ? "text-sky-300" : "text-amber-300"}>
                {acc.nature === "DEBIT" ? "مدين" : "دائن"}
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-mono text-slate-400">
                {acc.currency === "MULTI" ? "متعدد" : acc.currency}
              </span>
            </div>

            <div className="text-left font-mono tabular-nums font-bold text-xs min-w-[130px]">
              <span
                className={
                  balance > 0 ? "text-emerald-400" : balance < 0 ? "text-rose-400" : "text-slate-300"
                }
              >
                {formatMoney(balance, displayCurrency, currencies)}
              </span>
            </div>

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
          </div>
        </div>

        {/* Children Nodes */}
        {hasChildren && isExpanded && children.length > 0 && (
          <div className="space-y-1 pr-3 border-r border-[#C9A227]/25 mr-2">
            {children.map((child) => renderAccountNode(child))}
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
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:text-white hover:border-[#C9A227]/50 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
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
            className="w-full min-h-[42px] bg-[#112240] border border-[#C9A227]/40 rounded-xl pr-10 pl-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
          />
        </div>
      </div>

      {/* Tree Container */}
      <div className="bg-[#112240]/60 border border-[#1E3A8A]/50 rounded-2xl p-4 shadow-xl space-y-2">
        {rootAccounts.length === 0 ? (
          <div className="text-center py-12 text-slate-300 font-bold text-xs">
            لا توجد حسابات مطابقة لمعايير البحث
          </div>
        ) : (
          rootAccounts.map((root) => renderAccountNode(root))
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
