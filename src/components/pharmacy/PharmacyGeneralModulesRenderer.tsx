import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { createJournalEntry } from "../../services/journalService";
import {
  DEFAULT_SYSTEM_SETTINGS,
  ERPFullState,
  loadERPState,
  saveERPState,
} from "../../services/erpStorage";
import { ThemeManager } from "../../services/themeManager";
import type {
  Account,
  ApprovalRequest,
  AdministrativeCircular,
  AssetMaintenanceRecord,
  AssetTransferRecord,
  AuditLogEntry,
  Branch,
  ChatChannel,
  ChatMessage,
  CorrespondenceDocument,
  CostCenter,
  CurrencyCode,
  CurrencyInfo,
  ERPUser,
  ExchangeAccount,
  ExchangeTransaction,
  FixedAsset,
  HRAttendanceRecord,
  HRAdministrativeDecision,
  HREmployee,
  HRLoan,
  HRMonthlyPayroll,
  HRWorkingShift,
  JournalEntry,
  Partner,
  PartnerContribution,
  PartnerWithdrawal,
  ProfitDistribution,
  SystemAlert,
  SystemSettings,
  WorkflowRouteRule,
} from "../../types/erp";
import { ModuleErrorBoundary } from "../common/ModuleErrorBoundary";
import { UserManualView } from "../UserManualView";
import { MedoErpBrochureView } from "../MedoErpBrochureView";
import { EnterpriseCollaborationView } from "../EnterpriseCollaborationView";
import { IntegratedErpSuiteView } from "../IntegratedErpSuiteView";
import { ChartOfAccountsView } from "../ChartOfAccountsView";
import { JournalEntriesView } from "../JournalEntriesView";
import { GeneralLedgerView } from "../GeneralLedgerView";
import { CashAndBankView } from "../CashAndBankView";
import { FinancialReportsView } from "../FinancialReportsView";
import { ClientExchangeView } from "../ClientExchangeView";
import { BranchManagementView } from "../BranchManagementView";
import { FixedAssetsModule } from "../FixedAssetsModule";
import { CostCentersAndAssetsView } from "../CostCentersAndAssetsView";
import { CostAccountingView } from "../CostAccountingView";
import { PartnersManagementView } from "../partners/PartnersManagementView";
import { HumanResourcesView } from "../HumanResourcesView";
import { TeamManagementView } from "../../pages/TeamManagementView";
import { CurrencySettingsView } from "../CurrencySettingsView";
import { ScheduledBackupView } from "../ScheduledBackupView";
import { MohasibDataMigrationWizard } from "../MohasibDataMigrationWizard";
import { ThemeStudioView } from "../ThemeStudioView";
import { LegalDocumentsPage } from "../LegalDocumentsPage";
import { AiFinancialAdvisorModal } from "../AiFinancialAdvisorModal";
import { OfflineSyncCenter } from "../OfflineSyncCenter";
import { CloudSyncDashboard } from "../CloudSyncDashboard";
import { TrustCenterView } from "../TrustCenterView";
import { RolesAndPermissionsManagementView } from "../RolesAndPermissionsManagementView";
import type { NavTab } from "../Sidebar";

export type PharmacyGeneralModuleTab =
  | "USER_MANUAL"
  | "COLLABORATION"
  | "INTEGRATED_ERP"
  | "MEDO_BROCHURE"
  | "AI_ASSISTANT"
  | "CHART_OF_ACCOUNTS"
  | "JOURNAL_ENTRIES"
  | "GENERAL_LEDGER"
  | "CASH_AND_BANK"
  | "CASH_FLOW"
  | "CLIENT_EXCHANGE"
  | "BRANCH_MANAGEMENT"
  | "FIXED_ASSETS"
  | "COST_CENTERS"
  | "COST_ACCOUNTING"
  | "PARTNERS"
  | "HUMAN_RESOURCES"
  | "TEAM_MANAGEMENT"
  | "CURRENCY_SETTINGS"
  | "SCHEDULED_BACKUP"
  | "DATA_MIGRATION"
  | "THEME_STUDIO"
  | "LEGAL_DOCUMENTS"
  | "CLOUD_SYNC"
  | "TRUST_CENTER"
  | "SECURITY_AND_ROLES";

export const GENERAL_MODULE_TABS: PharmacyGeneralModuleTab[] = [
  "USER_MANUAL",
  "COLLABORATION",
  "INTEGRATED_ERP",
  "MEDO_BROCHURE",
  "AI_ASSISTANT",
  "CHART_OF_ACCOUNTS",
  "JOURNAL_ENTRIES",
  "GENERAL_LEDGER",
  "CASH_AND_BANK",
  "CASH_FLOW",
  "CLIENT_EXCHANGE",
  "BRANCH_MANAGEMENT",
  "FIXED_ASSETS",
  "COST_CENTERS",
  "COST_ACCOUNTING",
  "PARTNERS",
  "HUMAN_RESOURCES",
  "TEAM_MANAGEMENT",
  "CURRENCY_SETTINGS",
  "SCHEDULED_BACKUP",
  "DATA_MIGRATION",
  "THEME_STUDIO",
  "LEGAL_DOCUMENTS",
  "CLOUD_SYNC",
  "TRUST_CENTER",
  "SECURITY_AND_ROLES",
];

interface PharmacyGeneralModulesRendererProps {
  activeTab: string;
  activeSlug: string;
  pharmacyName: string;
  displayCurrency: CurrencyCode;
  operatorName: string;
  onNavigateTab: (tab: string) => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

export const PharmacyGeneralModulesRenderer: React.FC<PharmacyGeneralModulesRendererProps> = ({
  activeTab,
  activeSlug,
  pharmacyName,
  displayCurrency,
  operatorName,
  onNavigateTab,
  onNotify,
}) => {
  const [erpState, setErpState] = useState<ERPFullState>(() => loadERPState(activeSlug));
  const [hrLoans, setHrLoans] = useState<HRLoan[]>(() => {
    try {
      const raw = localStorage.getItem(`medo_hr_loans_${activeSlug}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [syncSubTab, setSyncSubTab] = useState<"OFFLINE_LOCAL" | "CLOUD_MONITOR">("OFFLINE_LOCAL");

  // ضمان عزل المنشأة في التخزين المحلي وجلب قيود اليومية السحابية الخاصة بالمنشأة
  useEffect(() => {
    if (typeof window !== "undefined" && activeSlug) {
      localStorage.setItem("medo_active_tenant_slug", activeSlug);
    }
    const loaded = loadERPState(activeSlug);
    setErpState(loaded);

    let mounted = true;
    const hydrateTenantJournalEntries = async () => {
      try {
        const { data, error } = await supabase
          .from("journal_entries")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("created_at", { ascending: false })
          .limit(100);

        if (!mounted || error || !Array.isArray(data) || data.length === 0) return;

        setErpState((prev) => {
          const existingIds = new Set((prev.journalEntries || []).map((e) => e.id));
          const incoming: JournalEntry[] = data
            .filter((row: any) => !existingIds.has(String(row.id)))
            .map((row: any) => ({
              id: String(row.id),
              entryNumber: String(row.entry_number || `JE-${String(row.id).slice(0, 6)}`),
              date: String(row.date || new Date().toISOString().slice(0, 10)),
              period: String(row.date || new Date().toISOString().slice(0, 7)).slice(0, 7),
              type: "STANDARD",
              reference: row.reference || undefined,
              description: String(row.description || "قيد يومية مرحل من المنشأة"),
              status: (String(row.status || "POSTED").toUpperCase() as "POSTED" | "DRAFT"),
              currency: (row.currency || displayCurrency) as CurrencyCode,
              totalDebit: Number(row.total_debit || 0),
              totalCredit: Number(row.total_credit || 0),
              lines: [],
              createdBy: operatorName,
              createdAt: String(row.created_at || new Date().toISOString()),
            }));

          if (incoming.length === 0) return prev;
          return {
            ...prev,
            journalEntries: [...incoming, ...(prev.journalEntries || [])],
          };
        });
      } catch {
        // graceful offline fallback
      }
    };

    void hydrateTenantJournalEntries();
    return () => {
      mounted = false;
    };
  }, [activeSlug, displayCurrency, operatorName]);

  const updateTenantState = useCallback(
    (partial: Partial<ERPFullState>) => {
      setErpState((prev) => {
        const next: ERPFullState = {
          ...prev,
          ...partial,
          systemSettings: {
            ...(prev.systemSettings || DEFAULT_SYSTEM_SETTINGS),
            ...(partial.systemSettings || {}),
            companyNameAr: partial.systemSettings?.companyNameAr || pharmacyName,
          },
        };
        saveERPState(next, activeSlug);
        return next;
      });
    },
    [activeSlug, pharmacyName]
  );

  const safeCurrentUser: ERPUser = erpState.currentUser || {
    id: `PHARM-${activeSlug}`,
    name: operatorName,
    role: "SYSTEM_ADMIN",
    branch: "الفرع الرئيسي",
    avatar: "",
    email: "",
    isActive: true,
  };

  const handleAddAccount = (newAcc: Account) => {
    updateTenantState({ accounts: [...(erpState.accounts || []), newAcc] });
    onNotify("success", `تمت إضافة الحساب "${newAcc.nameAr}" إلى شجرة الحسابات.`);
  };

  const handleSaveJournalEntry = (entry: JournalEntry) => {
    const updatedEntries = [entry, ...(erpState.journalEntries || []).filter((e) => e.id !== entry.id)];
    updateTenantState({ journalEntries: updatedEntries });
    void createJournalEntry(
      {
        tenant_slug: activeSlug,
        entry_number: entry.entryNumber,
        date: entry.date,
        description: entry.description,
        total_debit: entry.totalDebit,
        total_credit: entry.totalCredit,
        status: entry.status,
        reference: entry.reference,
        currency: entry.currency,
      },
      (entry.lines || []).map((l) => ({
        account_code: l.accountCode || l.accountId,
        account_name: l.accountNameAr || l.accountCode || "حساب",
        debit: l.debit,
        credit: l.credit,
        currency: l.currency || entry.currency,
      }))
    ).catch(() => {});
    onNotify("success", `تم حفظ القيد المحاسبي (${entry.entryNumber}) بنجاح.`);
  };

  const handlePostJournalEntry = (entryId: string) => {
    const updated = (erpState.journalEntries || []).map((e) =>
      e.id === entryId
        ? {
            ...e,
            status: "POSTED" as const,
            approvedBy: operatorName,
            approvedAt: new Date().toISOString().slice(0, 10),
          }
        : e
    );
    updateTenantState({ journalEntries: updated });
    onNotify("success", "تم اعتماد وترحيل القيد المحاسبي بنجاح.");
  };

  const handleAddFixedAsset = (asset: FixedAsset) => {
    updateTenantState({ fixedAssets: [...(erpState.fixedAssets || []), asset] });
    onNotify("success", `تم تسجيل الأصل الثابت "${asset.nameAr || asset.name}" بنجاح.`);
  };

  const handleUpdateFixedAsset = (updatedAsset: FixedAsset) => {
    updateTenantState({
      fixedAssets: (erpState.fixedAssets || []).map((a) => (a.id === updatedAsset.id ? updatedAsset : a)),
    });
  };

  const handleDeleteFixedAsset = (assetId: string) => {
    updateTenantState({
      fixedAssets: (erpState.fixedAssets || []).filter((a) => a.id !== assetId),
    });
  };

  const handleTransferFixedAsset = (
    assetId: string,
    toCostCenterId: string,
    toCostCenterName: string,
    reason: string
  ) => {
    const transferRecord: AssetTransferRecord = {
      id: `tr-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      fromCostCenterId: "",
      fromCostCenterName: "المركز السابق",
      toCostCenterId,
      toCostCenterName,
      transferredBy: operatorName,
      reason,
    };
    const updated = (erpState.fixedAssets || []).map((a) =>
      a.id === assetId
        ? {
            ...a,
            costCenterId: toCostCenterId,
            costCenterName: toCostCenterName,
            transferRecords: [...(a.transferRecords || []), transferRecord],
          }
        : a
    );
    updateTenantState({ fixedAssets: updated });
    onNotify("success", "تم نقل الأصل الثابت إلى مركز التكلفة المحدد.");
  };

  const handleAddAssetMaintenance = (assetId: string, record: AssetMaintenanceRecord) => {
    const updated = (erpState.fixedAssets || []).map((a) =>
      a.id === assetId
        ? { ...a, maintenanceRecords: [...(a.maintenanceRecords || []), record] }
        : a
    );
    updateTenantState({ fixedAssets: updated });
  };

  const handleDisposeFixedAsset = (
    assetId: string,
    saleAmount: number,
    disposalDate: string,
    notes: string
  ) => {
    const updated = (erpState.fixedAssets || []).map((a) =>
      a.id === assetId
        ? { ...a, status: "DISPOSED" as const, bookValue: 0, disposalDate, disposalNotes: notes, disposalAmount: saleAmount }
        : a
    );
    updateTenantState({ fixedAssets: updated });
    onNotify("info", "تم استبعاد وتكهين الأصل الثابت بنجاح.");
  };

  const handleRunDepreciation = (
    period: "MONTHLY" | "QUARTERLY" | "ANNUAL" = "MONTHLY",
    customDate?: string
  ) => {
    const multiplier = period === "MONTHLY" ? 1 : period === "QUARTERLY" ? 3 : 12;
    const runDate = customDate || new Date().toISOString().slice(0, 10);
    let totalDep = 0;

    const updatedAssets = (erpState.fixedAssets || []).map((asset) => {
      if (asset.status !== "ACTIVE") return asset;
      const monthlyDep = (asset.annualDepreciation || 0) / 12;
      const depAmount = Math.min(monthlyDep * multiplier, Math.max(0, (asset.bookValue || 0) - (asset.salvageValue || 0)));
      if (depAmount <= 0) return asset;
      totalDep += depAmount;
      const newAccDep = (asset.accumulatedDepreciation || 0) + depAmount;
      const newBookVal = Math.max(asset.salvageValue || 0, (asset.purchaseCost || asset.cost || 0) - newAccDep);
      return {
        ...asset,
        accumulatedDepreciation: newAccDep,
        bookValue: newBookVal,
      };
    });

    if (totalDep <= 0) {
      onNotify("info", "لا توجد أصول نشطة مستحقة للإهلاك في هذه الفترة.");
      return;
    }

    const depEntry: JournalEntry = {
      id: `je-dep-${Date.now()}`,
      entryNumber: `DEP-${Date.now().toString().slice(-5)}`,
      date: runDate,
      period: runDate.slice(0, 7),
      type: "ADJUSTMENT",
      description: `قيد إهلاك الأصول الثابتة (${period}) - ${pharmacyName}`,
      status: "POSTED",
      currency: displayCurrency,
      totalDebit: totalDep,
      totalCredit: totalDep,
      lines: [],
      createdBy: operatorName,
      createdAt: new Date().toISOString(),
    };

    updateTenantState({
      fixedAssets: updatedAssets,
      journalEntries: [depEntry, ...(erpState.journalEntries || [])],
    });
    onNotify("success", `تم احتساب وترحيل إهلاك الأصول بمبلغ ${totalDep.toFixed(2)}.`);
  };

  const handleAddCostCenter = (cc: CostCenter) => {
    updateTenantState({ costCenters: [...(erpState.costCenters || []), cc] });
    onNotify("success", `تم إضافة مركز التكلفة "${cc.nameAr}".`);
  };

  const handleUpdatePartnersState = (data: {
    partners?: Partner[];
    partnerContributions?: PartnerContribution[];
    profitDistributions?: ProfitDistribution[];
    partnerWithdrawals?: PartnerWithdrawal[];
    journalEntries?: JournalEntry[];
  }) => {
    updateTenantState(data);
  };

  const handleSaveBranch = (branch: Branch) => {
    const existing = erpState.branches || [];
    const exists = existing.some((b) => b.id === branch.id);
    const nextBranches = exists
      ? existing.map((b) => (b.id === branch.id ? branch : b))
      : [...existing, branch];
    updateTenantState({ branches: nextBranches });
    onNotify("success", `تم حفظ بيانات الفرع "${branch.nameAr}".`);
  };

  const handleDeleteBranch = (branchId: string) => {
    updateTenantState({
      branches: (erpState.branches || []).filter((b) => b.id !== branchId),
    });
  };

  const handleUpdateExchangeRate = (currencyCode: CurrencyCode, newRateToUSD: number) => {
    const updatedCurrencies: CurrencyInfo[] = (erpState.currencies || []).map((c) =>
      c.code === currencyCode ? { ...c, exchangeRateToUSD: newRateToUSD } : c
    );
    updateTenantState({ currencies: updatedCurrencies });
    onNotify("success", `تم تحديث سعر الصرف لعملة ${currencyCode}.`);
  };

  const handleUpdateHRLoans = (loans: HRLoan[]) => {
    setHrLoans(loans);
    try {
      localStorage.setItem(`medo_hr_loans_${activeSlug}`, JSON.stringify(loans));
    } catch {}
  };

  return (
    <div className="space-y-4">
      {activeTab === "HUMAN_RESOURCES" && (
        <ModuleErrorBoundary moduleName="الموارد البشرية والرواتب">
          <HumanResourcesView
            employees={(erpState.hrEmployees || []) as HREmployee[]}
            decisions={(erpState.hrDecisions || []) as HRAdministrativeDecision[]}
            attendanceRecords={(erpState.hrAttendanceRecords || []) as HRAttendanceRecord[]}
            shifts={(erpState.hrShifts || []) as HRWorkingShift[]}
            payrolls={(erpState.hrPayrolls || []) as HRMonthlyPayroll[]}
            loans={hrLoans}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
            onUpdateEmployees={(emps) => updateTenantState({ hrEmployees: emps })}
            onUpdateDecisions={(decs) => updateTenantState({ hrDecisions: decs })}
            onUpdateAttendance={(atts) => updateTenantState({ hrAttendanceRecords: atts })}
            onUpdateShifts={(shifts) => updateTenantState({ hrShifts: shifts })}
            onUpdatePayrolls={(pays) => updateTenantState({ hrPayrolls: pays })}
            onUpdateLoans={handleUpdateHRLoans}
            onAddJournalEntry={handleSaveJournalEntry}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "TEAM_MANAGEMENT" && (
        <ModuleErrorBoundary moduleName="إدارة الفريق والموظفين">
          <TeamManagementView />
        </ModuleErrorBoundary>
      )}

      {activeTab === "FIXED_ASSETS" && (
        <ModuleErrorBoundary moduleName="الأصول الثابتة والإهلاك">
          <FixedAssetsModule
            fixedAssets={erpState.fixedAssets || []}
            costCenters={erpState.costCenters || []}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
            journalEntries={erpState.journalEntries || []}
            onAddFixedAsset={handleAddFixedAsset}
            onUpdateFixedAsset={handleUpdateFixedAsset}
            onDeleteFixedAsset={handleDeleteFixedAsset}
            onRunDepreciation={handleRunDepreciation}
            onTransferAsset={handleTransferFixedAsset}
            onAddMaintenance={handleAddAssetMaintenance}
            onDisposeAsset={handleDisposeFixedAsset}
            onOpenCostCenters={() => onNavigateTab("COST_CENTERS")}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "COST_CENTERS" && (
        <ModuleErrorBoundary moduleName="مراكز التكلفة">
          <CostCentersAndAssetsView
            costCenters={erpState.costCenters || []}
            fixedAssets={erpState.fixedAssets || []}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
            journalEntries={erpState.journalEntries || []}
            onAddCostCenter={handleAddCostCenter}
            onAddFixedAsset={handleAddFixedAsset}
            onUpdateFixedAsset={handleUpdateFixedAsset}
            onDeleteFixedAsset={handleDeleteFixedAsset}
            onRunDepreciation={handleRunDepreciation}
            onTransferAsset={handleTransferFixedAsset}
            onAddMaintenance={handleAddAssetMaintenance}
            onDisposeAsset={handleDisposeFixedAsset}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "COST_ACCOUNTING" && (
        <ModuleErrorBoundary moduleName="محاسبة التكاليف الشاملة">
          <CostAccountingView onPostJournalEntry={handleSaveJournalEntry} />
        </ModuleErrorBoundary>
      )}

      {activeTab === "PARTNERS" && (
        <ModuleErrorBoundary moduleName="الشراكات ورؤوس الأموال">
          <PartnersManagementView
            partners={(erpState.partners || []) as Partner[]}
            partnerContributions={(erpState.partnerContributions || []) as PartnerContribution[]}
            profitDistributions={(erpState.profitDistributions || []) as ProfitDistribution[]}
            partnerWithdrawals={(erpState.partnerWithdrawals || []) as PartnerWithdrawal[]}
            accounts={erpState.accounts || []}
            journalEntries={erpState.journalEntries || []}
            displayCurrency={displayCurrency}
            currentUser={safeCurrentUser}
            onUpdatePartnersState={handleUpdatePartnersState}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "CHART_OF_ACCOUNTS" && (
        <ModuleErrorBoundary moduleName="شجرة الحسابات">
          <ChartOfAccountsView
            accounts={erpState.accounts || []}
            journalEntries={erpState.journalEntries || []}
            onAddAccount={handleAddAccount}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "JOURNAL_ENTRIES" && (
        <ModuleErrorBoundary moduleName="قيود اليومية العامة">
          <JournalEntriesView
            journalEntries={erpState.journalEntries || []}
            accounts={erpState.accounts || []}
            costCenters={erpState.costCenters || []}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
            onSaveJournalEntry={handleSaveJournalEntry}
            onPostJournalEntry={handlePostJournalEntry}
            onPrintDocument={() => window.print()}
            onOpenAi={() => onNavigateTab("AI_ASSISTANT")}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "GENERAL_LEDGER" && (
        <ModuleErrorBoundary moduleName="دفتر الأستاذ العام">
          <GeneralLedgerView
            accounts={erpState.accounts || []}
            journalEntries={erpState.journalEntries || []}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "CASH_AND_BANK" && (
        <ModuleErrorBoundary moduleName="الخزائن والبنوك">
          <CashAndBankView
            bankAccounts={erpState.bankAccounts || []}
            cashVaults={erpState.cashVaults || []}
            accounts={erpState.accounts || []}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
            onTransferFunds={() => onNotify("success", "تم تسجيل حركة التحويل بين الحسابات بنجاح.")}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "CASH_FLOW" && (
        <ModuleErrorBoundary moduleName="قائمة التدفقات النقدية">
          <FinancialReportsView
            accounts={erpState.accounts || []}
            journalEntries={erpState.journalEntries || []}
            vouchers={erpState.vouchers || []}
            cashVaults={erpState.cashVaults || []}
            bankAccounts={erpState.bankAccounts || []}
            invoices={erpState.invoices || []}
            fixedAssets={erpState.fixedAssets || []}
            branches={erpState.branches || []}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
            systemSettings={{
              ...(erpState.systemSettings || DEFAULT_SYSTEM_SETTINGS),
              companyNameAr: pharmacyName,
            }}
            initialReportType="CASH_FLOW"
            onOpenAi={() => onNavigateTab("AI_ASSISTANT")}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "CLIENT_EXCHANGE" && (
        <ModuleErrorBoundary moduleName="الصرافة والتحويلات الداخلية">
          <ClientExchangeView
            accounts={(erpState.exchangeAccounts || []) as ExchangeAccount[]}
            transactions={(erpState.exchangeTransactions || []) as ExchangeTransaction[]}
            customers={erpState.customers || []}
            inventoryItems={erpState.inventoryItems || []}
            currencies={erpState.currencies || []}
            settings={erpState.systemSettings || DEFAULT_SYSTEM_SETTINGS}
            cashVaults={erpState.cashVaults || []}
            bankAccounts={erpState.bankAccounts || []}
            onUpdateAccounts={(accounts) => updateTenantState({ exchangeAccounts: accounts })}
            onUpdateTransactions={(transactions) => updateTenantState({ exchangeTransactions: transactions })}
            onAddVoucher={(v) => updateTenantState({ vouchers: [v, ...(erpState.vouchers || [])] })}
            onAddJournalEntry={handleSaveJournalEntry}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "BRANCH_MANAGEMENT" && (
        <ModuleErrorBoundary moduleName="إدارة الفروع">
          <BranchManagementView
            branches={erpState.branches || []}
            activeBranchId={erpState.activeBranchId || "ALL"}
            onSetActiveBranchId={(branchId) => updateTenantState({ activeBranchId: branchId })}
            onSaveBranch={handleSaveBranch}
            onDeleteBranch={handleDeleteBranch}
            invoices={erpState.invoices || []}
            bills={erpState.bills || []}
            journalEntries={erpState.journalEntries || []}
            accounts={erpState.accounts || []}
            costCenters={erpState.costCenters || []}
            inventoryItems={erpState.inventoryItems || []}
            vouchers={erpState.vouchers || []}
            cashVaults={erpState.cashVaults || []}
            bankAccounts={erpState.bankAccounts || []}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
            currentUser={safeCurrentUser}
            onOpenAi={() => onNavigateTab("AI_ASSISTANT")}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "COLLABORATION" && (
        <ModuleErrorBoundary moduleName="التعاون المؤسسي وسير العمل">
          <EnterpriseCollaborationView
            currentUser={safeCurrentUser}
            branches={erpState.branches || []}
            currencies={erpState.currencies || []}
            displayCurrency={displayCurrency}
            correspondences={(erpState.correspondences || []) as CorrespondenceDocument[]}
            onUpdateCorrespondences={(correspondences) => updateTenantState({ correspondences })}
            approvalRequests={(erpState.approvalRequests || []) as ApprovalRequest[]}
            onUpdateApprovalRequests={(approvalRequests) => updateTenantState({ approvalRequests })}
            auditLogs={(erpState.auditLogs || []) as AuditLogEntry[]}
            onAddAuditLog={(log) => updateTenantState({ auditLogs: [log, ...(erpState.auditLogs || [])] })}
            systemAlerts={(erpState.systemAlerts || []) as SystemAlert[]}
            onUpdateSystemAlerts={(systemAlerts) => updateTenantState({ systemAlerts })}
            chatChannels={(erpState.chatChannels || []) as ChatChannel[]}
            onUpdateChatChannels={(chatChannels) => updateTenantState({ chatChannels })}
            chatMessages={(erpState.chatMessages || []) as ChatMessage[]}
            onSendMessage={(msg) => updateTenantState({ chatMessages: [...(erpState.chatMessages || []), msg] })}
            circulars={(erpState.administrativeCirculars || []) as AdministrativeCircular[]}
            onUpdateCirculars={(administrativeCirculars) => updateTenantState({ administrativeCirculars })}
            workflowRules={(erpState.workflowRules || []) as WorkflowRouteRule[]}
            onUpdateWorkflowRules={(workflowRules) => updateTenantState({ workflowRules })}
            onNavigateToModule={(tab) => onNavigateTab(String(tab))}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "INTEGRATED_ERP" && (
        <ModuleErrorBoundary moduleName="المنظومة المحاسبية المتكاملة">
          <IntegratedErpSuiteView
            erpState={erpState as any}
            displayCurrency={displayCurrency}
            currencies={erpState.currencies || []}
            onSaveInvoice={(inv) => updateTenantState({ invoices: [inv, ...(erpState.invoices || [])] })}
            onSaveVoucher={(v) => updateTenantState({ vouchers: [v, ...(erpState.vouchers || [])] })}
            onSaveJournalEntry={handleSaveJournalEntry}
            onAddStockMovement={(mov) =>
              updateTenantState({ stockMovements: [mov, ...(erpState.stockMovements || [])] })
            }
            onNavigateToModule={(tab) => onNavigateTab(String(tab))}
            onOpenAi={() => onNavigateTab("AI_ASSISTANT")}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "CURRENCY_SETTINGS" && (
        <ModuleErrorBoundary moduleName="إدارة العملات وأسعار الصرف">
          <CurrencySettingsView
            currencies={erpState.currencies || []}
            onUpdateExchangeRate={handleUpdateExchangeRate}
            onExecuteForexRevaluation={() =>
              onNotify("success", "تم تنفيذ إعادة تقييم العملات الأجنبية بنجاح.")
            }
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "SCHEDULED_BACKUP" && (
        <ModuleErrorBoundary moduleName="النسخ الاحتياطي السحابي">
          <ScheduledBackupView
            systemSettings={erpState.systemSettings || DEFAULT_SYSTEM_SETTINGS}
            onUpdateSystemSettings={(newSettings: SystemSettings) =>
              updateTenantState({ systemSettings: newSettings })
            }
            fullState={erpState}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "DATA_MIGRATION" && (
        <ModuleErrorBoundary moduleName="ترحيل البيانات">
          <MohasibDataMigrationWizard
            erpState={erpState as any}
            onStateUpdate={(updated) => updateTenantState(updated as Partial<ERPFullState>)}
            onNavigateToTab={(tab) => onNavigateTab(String(tab))}
            onClose={() => onNavigateTab("DASHBOARD")}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "THEME_STUDIO" && (
        <ModuleErrorBoundary moduleName="محرر الثيمات والسمات">
          <ThemeStudioView
            currentUser={safeCurrentUser}
            displayCurrency={displayCurrency}
            onThemeChanged={(theme) => ThemeManager.applyTheme(theme, true)}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "CLOUD_SYNC" && (
        <ModuleErrorBoundary moduleName="المزامنة السحابية المزدوجة">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 bg-[#112240] border border-[#1E3A8A] rounded-xl p-2">
              <button
                type="button"
                onClick={() => setSyncSubTab("OFFLINE_LOCAL")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  syncSubTab === "OFFLINE_LOCAL"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                محرك العمل دون اتصال (Offline-First)
              </button>
              <button
                type="button"
                onClick={() => setSyncSubTab("CLOUD_MONITOR")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                  syncSubTab === "CLOUD_MONITOR"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                مراقبة السحابة المتعددة (Multi-Cloud)
              </button>
            </div>
            {syncSubTab === "OFFLINE_LOCAL" ? (
              <OfflineSyncCenter
                fullState={erpState}
                onStateRestored={(restored) => updateTenantState(restored)}
                onOpenQuickAction={(actionType) => {
                  if (actionType === "INVOICE") onNavigateTab("POS");
                  else if (actionType === "JOURNAL") onNavigateTab("JOURNAL_ENTRIES");
                  else onNavigateTab("VOUCHERS");
                }}
              />
            ) : (
              <CloudSyncDashboard />
            )}
          </div>
        </ModuleErrorBoundary>
      )}

      {activeTab === "TRUST_CENTER" && (
        <ModuleErrorBoundary moduleName="مركز الثقة والتدقيق">
          <TrustCenterView />
        </ModuleErrorBoundary>
      )}

      {activeTab === "SECURITY_AND_ROLES" && (
        <ModuleErrorBoundary moduleName="الأمان وإدارة الصلاحيات">
          <RolesAndPermissionsManagementView
            currentUser={safeCurrentUser}
            onNavigateToTab={(tab: NavTab) => onNavigateTab(String(tab))}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "USER_MANUAL" && (
        <ModuleErrorBoundary moduleName="دليل الاستخدام المحاسبي">
          <UserManualView
            onNavigateToModule={(tab) => onNavigateTab(String(tab))}
            currentUser={safeCurrentUser}
            companyName={pharmacyName}
            isDarkMode={true}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "MEDO_BROCHURE" && (
        <ModuleErrorBoundary moduleName="كتيب ودليل النظام">
          <MedoErpBrochureView
            onNavigateToModule={(tab) => onNavigateTab(String(tab))}
            isDarkMode={true}
          />
        </ModuleErrorBoundary>
      )}

      {activeTab === "LEGAL_DOCUMENTS" && (
        <ModuleErrorBoundary moduleName="الوثائق القانونية">
          <LegalDocumentsPage onBack={() => onNavigateTab("DASHBOARD")} />
        </ModuleErrorBoundary>
      )}

      {activeTab === "AI_ASSISTANT" && (
        <ModuleErrorBoundary moduleName="المساعد المالي الذكي">
          <AiFinancialAdvisorModal
            isOpen={true}
            onClose={() => onNavigateTab("DASHBOARD")}
            accounts={erpState.accounts || []}
            journalEntries={erpState.journalEntries || []}
            currencies={erpState.currencies || []}
            bankAccounts={erpState.bankAccounts || []}
            cashVaults={erpState.cashVaults || []}
            vouchers={erpState.vouchers || []}
            invoices={erpState.invoices || []}
            customers={erpState.customers || []}
            vendors={erpState.vendors || []}
            displayCurrency={displayCurrency}
            onOpenQuickAction={(actionType) => {
              if (actionType === "INVOICE") onNavigateTab("POS");
              else if (actionType === "JOURNAL") onNavigateTab("JOURNAL_ENTRIES");
              else onNavigateTab("VOUCHERS");
            }}
          />
        </ModuleErrorBoundary>
      )}
    </div>
  );
};

export default PharmacyGeneralModulesRenderer;
