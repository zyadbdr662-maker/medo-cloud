import React, { useEffect, useState } from "react";
import {
  Users, Coins, Percent, FileText, PieChart, 
  Building, Printer, FileSpreadsheet, CheckCircle2, TrendingUp,
  ShieldCheck, Briefcase, Scale, History, DollarSign,
  Archive, FileBarChart2, Wallet, BookOpen
} from "lucide-react";
import {
  Partner, PartnerContribution, ProfitDistribution, PartnerWithdrawal,
  CurrencyCode, Account, JournalEntry, ERPUser,
} from "../../types/erp";
import { formatMoney } from "../../services/erpStorage";
import { soundService } from "../../services/notificationSoundService";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { getActivePartnershipSlug } from "../../services/partnershipV2Service";
import { PartnersDirectoryTab } from "./PartnersDirectoryTab";
import { ProfitDistributionTab } from "./ProfitDistributionTab";
import { PartnerStatementTab } from "./PartnerStatementTab";
import { PartnerFormModal } from "./PartnerFormModal";
import { PartnerDetailsModal } from "./PartnerDetailsModal";
import { PartnerContributionModal } from "./PartnerContributionModal";
import { PartnerWithdrawalModal } from "./PartnerWithdrawalModal";
import { PartnershipDocuments } from "./PartnershipDocuments";
import { PartnershipHistoryTab } from "./PartnershipHistoryTab";
import { FinancialPositionTab } from "./FinancialPositionTab";
import { PartnershipFinancialPositionView } from "./v2/PartnershipFinancialPositionView";
import { PartnershipWithdrawalsView } from "./v2/PartnershipWithdrawalsView";
import { PartnershipPartnersSummaryView } from "./v2/PartnershipPartnersSummaryView";
import { PartnershipAssemblyReportView } from "./v2/PartnershipAssemblyReportView";
import { PartnershipLegalDocumentsView } from "./v2/PartnershipLegalDocumentsView";
import { ModuleErrorBoundary } from "../common/ModuleErrorBoundary";
import { BackButton } from "../common/BackButton";

interface PartnersManagementViewProps {
  partners: Partner[];
  partnerContributions: PartnerContribution[];
  profitDistributions: ProfitDistribution[];
  partnerWithdrawals: PartnerWithdrawal[];
  accounts: Account[];
  journalEntries: JournalEntry[];
  displayCurrency: CurrencyCode;
  currentUser?: ERPUser;
  onUpdatePartnersState: (data: any) => void;
}

type PartnersViewTab =
  | "V2_FINANCIAL"
  | "V2_WITHDRAWALS"
  | "V2_PARTNERS"
  | "V2_ASSEMBLY"
  | "DOCUMENTS"
  | "DIRECTORY"
  | "PROFITS"
  | "STATEMENTS"
  | "ANALYTICS"
  | "HISTORY"
  | "FINANCIALS";

const V2_TAB_IDS: PartnersViewTab[] = [
  "V2_FINANCIAL",
  "V2_WITHDRAWALS",
  "V2_PARTNERS",
  "V2_ASSEMBLY",
  "DOCUMENTS",
];

function readInitialPartnersV2Tab(): PartnersViewTab {
  if (typeof window === "undefined") return "V2_FINANCIAL";
  try {
    const param = new URLSearchParams(window.location.search).get("v2tab");
    if (param && V2_TAB_IDS.includes(param as PartnersViewTab)) {
      return param as PartnersViewTab;
    }
  } catch {
    // ignore URL read errors
  }
  return "V2_FINANCIAL";
}

export const PartnersManagementView: React.FC<PartnersManagementViewProps> = ({
  partners, partnerContributions, profitDistributions, partnerWithdrawals,
  accounts, journalEntries, displayCurrency, currentUser, onUpdatePartnersState,
}) => {
  const [activeTab, setActiveTab] = useState<PartnersViewTab>(readInitialPartnersV2Tab);
  const [showLegacyTabs, setShowLegacyTabs] = useState<boolean>(false);

  const activeSlug = getActivePartnershipSlug();
  const activeCompanyName =
    TenantIsolationService.getActiveTenantDetails()?.nameAr || "مجموعة بن زياد";

  // Sync tab selection from Sidebar custom event (no localStorage/sessionStorage)
  useEffect(() => {
    const handleSidebarV2Tab = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: string }>).detail;
      const requested = detail?.tab;
      if (requested && V2_TAB_IDS.includes(requested as PartnersViewTab)) {
        setActiveTab(requested as PartnersViewTab);
      }
    };
    window.addEventListener("medo:partners_v2_tab", handleSidebarV2Tab);
    return () => window.removeEventListener("medo:partners_v2_tab", handleSidebarV2Tab);
  }, []);

  // Modals state
  const [isAddPartnerOpen, setIsAddPartnerOpen] = useState(false);
  const [partnerToEdit, setPartnerToEdit] = useState<Partner | null>(null);
  const [selectedPartnerDetails, setSelectedPartnerDetails] = useState<Partner | null>(null);
  const [isContributionOpen, setIsContributionOpen] = useState(false);
  const [contributionPartnerId, setContributionPartnerId] = useState<string | undefined>(undefined);
  const [isWithdrawalOpen, setIsWithdrawalOpen] = useState(false);
  const [withdrawalPartnerId, setWithdrawalPartnerId] = useState<string | undefined>(undefined);
  const [statementPartnerId, setStatementPartnerId] = useState<string | undefined>(undefined);
  const [isDocsOpen, setIsDocsOpen] = useState(false);

  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const showToast = (msg: string) => { setSuccessBanner(msg); setTimeout(() => setSuccessBanner(null), 4500); };

  // 1. Save / Edit Partner
  const handleSavePartner = (data: Omit<Partner, "id" | "createdAt">, editId?: string) => {
    let updatedList: Partner[];
    if (editId) {
      updatedList = partners.map((p) => p.id === editId ? { ...p, ...data } : p);
      showToast(`تم تحديث بيانات الشريك (${data.name}) بنجاح`);
    } else {
      const newPartner: Partner = { ...data, id: `pt-${Date.now().toString().slice(-4)}`, createdAt: new Date().toISOString() };
      updatedList = [...partners, newPartner];
      showToast(`تمت إضافة الشريك الجديد (${newPartner.name}) بنجاح بنسبة ${newPartner.sharePercentage}%`);
    }
    onUpdatePartnersState({ partners: updatedList });
    setPartnerToEdit(null);
  };

  // 2. Delete Partner
  const handleDeletePartner = (id: string) => {
    const partner = partners.find((p) => p.id === id);
    if (!partner) return;
    if (window.confirm(`هل أنت متأكد من حذف الشريك (${partner.name})؟ سيتم حذف جميع السجلات المرتبطة به.`)) {
      const updatedList = partners.filter((p) => p.id !== id);
      onUpdatePartnersState({ partners: updatedList });
      showToast(`تم حذف الشريك (${partner.name})`);
      soundService.playSound("CASH_FLOW_PULSE");
    }
  };

  // 3. Save Contribution
  const handleSaveContribution = (contribData: Omit<PartnerContribution, "id">, createJournalEntry: boolean) => {
    const newContrib: PartnerContribution = { ...contribData, id: `contrib-${Date.now().toString().slice(-4)}` };
    const updatedContribs = [...partnerContributions, newContrib];
    
    const updatedPartners = partners.map((p) => {
      if (p.id === contribData.partnerId) {
        const newPaid = p.paidCapital + contribData.amount;
        const newRem = Math.max(0, p.capitalAmount - newPaid);
        return { ...p, paidCapital: newPaid, remainingCapital: newRem };
      }
      return p;
    });

    let updatedJournals = journalEntries;
    if (createJournalEntry) {
      const jeNumber = `JE-CAPITAL-${Date.now().toString().slice(-5)}`;
      const newJE: JournalEntry = {
        id: `je-${Date.now()}`, entryNumber: jeNumber, date: contribData.date, period: contribData.date.slice(0, 7), type: "STANDARD", currency: "YER_SANAA",
        description: `إيداع حصة رأس المال - الشريك ${contribData.partnerName} (${contribData.description})`,
        lines: [
          { id: `line-1-${Date.now()}`, accountId: contribData.referenceAccount || "110101", accountCode: contribData.referenceAccount || "110101", accountNameAr: "الصندوق الرئيسي / البنك", accountName: "الصندوق الرئيسي / البنك", debit: contribData.amount, credit: 0, currency: "YER_SANAA", exchangeRate: 1, memo: `إيداع نقدي لحصة رأس المال - ${contribData.partnerName}` },
          { id: `line-2-${Date.now()}`, accountId: "310101", accountCode: "310101", accountNameAr: `رأس المال المدفوع - الشريك ${contribData.partnerName}`, accountName: `رأس المال المدفوع - الشريك ${contribData.partnerName}`, debit: 0, credit: contribData.amount, currency: "YER_SANAA", exchangeRate: 1, memo: `حصة رأس مال الشريك ${contribData.partnerName}` },
        ],
        totalDebit: contribData.amount, totalCredit: contribData.amount, isBalanced: true, status: "POSTED", createdBy: currentUser?.name || "الإدارة السيادية", createdAt: new Date().toISOString(), branchId: "b-sanaa",
      };
      updatedJournals = [newJE, ...journalEntries];
    }

    onUpdatePartnersState({ partnerContributions: updatedContribs, partners: updatedPartners, journalEntries: updatedJournals });
    showToast(`تم قيد المساهمة بمبلغ ${contribData.amount.toLocaleString()} ريال وترحيل القيد المحاسبي بنجاح`);
  };

  // 4. Save Withdrawal
  const handleSaveWithdrawal = (withdrawalData: Omit<PartnerWithdrawal, "id">, createJournalEntry: boolean) => {
    const newWithdrawal: PartnerWithdrawal = { ...withdrawalData, id: `pwd-${Date.now().toString().slice(-4)}` };
    const updatedWithdrawals = [...partnerWithdrawals, newWithdrawal];
    
    let updatedJournals = journalEntries;
    if (createJournalEntry) {
      const jeNumber = `JE-DRAWING-${Date.now().toString().slice(-5)}`;
      const paymentAcc = withdrawalData.paymentMethod === "BANK" ? "110201" : "110101";
      const newJE: JournalEntry = {
        id: `je-${Date.now()}`, entryNumber: jeNumber, date: withdrawalData.date, period: withdrawalData.date.slice(0, 7), type: "STANDARD", currency: "YER_SANAA",
        description: `مسحوبات شخصية جارية - الشريك ${withdrawalData.partnerName} (${withdrawalData.description})`,
        lines: [
          { id: `line-1-${Date.now()}`, accountId: "310201", accountCode: "310201", accountNameAr: `جاري الشريك (مسحوبات) - ${withdrawalData.partnerName}`, accountName: `جاري الشريك (مسحوبات) - ${withdrawalData.partnerName}`, debit: withdrawalData.amount, credit: 0, currency: "YER_SANAA", exchangeRate: 1, memo: `مسحوبات شخصية - الشريك ${withdrawalData.partnerName}` },
          { id: `line-2-${Date.now()}`, accountId: paymentAcc, accountCode: paymentAcc, accountNameAr: withdrawalData.paymentMethod === "BANK" ? "بنك الكريمي الإسلامي" : "الصندوق الرئيسي / الخزينة", accountName: withdrawalData.paymentMethod === "BANK" ? "بنك الكريمي الإسلامي" : "الصندوق الرئيسي / الخزينة", debit: 0, credit: withdrawalData.amount, currency: "YER_SANAA", exchangeRate: 1, memo: `صرف مسحوبات شخصية نقداً / بنك` },
        ],
        totalDebit: withdrawalData.amount, totalCredit: withdrawalData.amount, isBalanced: true, status: "POSTED", createdBy: currentUser?.name || "الإدارة السيادية", createdAt: new Date().toISOString(), branchId: "b-sanaa",
      };
      updatedJournals = [newJE, ...journalEntries];
    }

    onUpdatePartnersState({ partnerWithdrawals: updatedWithdrawals, journalEntries: updatedJournals });
    showToast(`تم تسجيل مسحوبات الشريك بمبلغ ${withdrawalData.amount.toLocaleString()} ريال بنجاح`);
  };

  // 5. Save Profit Distribution
  const handleSaveDistribution = (newDist: ProfitDistribution, autoPostJournal: boolean) => {
    const updatedDistributions = [newDist, ...profitDistributions];
    let updatedJournals = journalEntries;
    
    if (autoPostJournal) {
      const jeNumber = `JE-DIVIDEND-${newDist.fiscalYear}-${Date.now().toString().slice(-4)}`;
      const newJE: JournalEntry = {
        id: `je-${Date.now()}`, entryNumber: jeNumber, date: newDist.distributionDate, period: newDist.distributionDate.slice(0, 7), type: "STANDARD", currency: "YER_SANAA",
        description: `اعتماد توزيع الأرباح السنوية لسنة ${newDist.fiscalYear}م - مجموعة بن زياد`,
        lines: [
          { id: `line-1-${Date.now()}`, accountId: "320101", accountCode: "320101", accountNameAr: "أرباح مبقاة ومحتجزة / احتياطي أرباح", accountName: "أرباح مبقاة ومحتجزة / احتياطي أرباح", debit: newDist.distributableAmount, credit: 0, currency: "YER_SANAA", exchangeRate: 1, memo: `تحميل الأرباح الموزعة على الأرباح المحتجزة لسنة ${newDist.fiscalYear}` },
          { id: `line-2-${Date.now()}`, accountId: "210601", accountCode: "210601", accountNameAr: "أرباح معتمدة ومستحقة الصرف للشركاء", accountName: "أرباح معتمدة ومستحقة الصرف للشركاء", debit: 0, credit: newDist.distributableAmount, currency: "YER_SANAA", exchangeRate: 1, memo: `توزيعات الأرباح المستحقة للشركاء لسنة ${newDist.fiscalYear}` },
        ],
        totalDebit: newDist.distributableAmount, totalCredit: newDist.distributableAmount, isBalanced: true, status: "POSTED", createdBy: currentUser?.name || "الإدارة السيادية", createdAt: new Date().toISOString(), branchId: "b-sanaa",
      };
      updatedJournals = [newJE, ...journalEntries];
    }

    onUpdatePartnersState({ profitDistributions: updatedDistributions, journalEntries: updatedJournals });
    showToast(`تم اعتماد قرار توزيع أرباح سنة ${newDist.fiscalYear} بمبلغ ${newDist.distributableAmount.toLocaleString()} ريال وترحيل القيد بنجاح`);
  };

  // 6. Mark Share Paid
  const handleMarkSharePaid = (distId: string, partnerId: string) => {
    let paidAmount = 0; let partnerName = "";
    const updatedDistributions = profitDistributions.map((d) => {
      if (d.id === distId) {
        const updatedShares = d.shares.map((s) => {
          if (s.partnerId === partnerId) {
            paidAmount = s.profitAmount; partnerName = s.partnerName;
            return { ...s, status: "PAID" as const, paidDate: new Date().toISOString().split("T")[0] };
          }
          return s;
        });
        const allPaid = updatedShares.every((s) => s.status === "PAID");
        return { ...d, shares: updatedShares, status: allPaid ? ("PAID" as const) : d.status };
      }
      return d;
    });

    const newJE: JournalEntry = {
      id: `je-${Date.now()}`, entryNumber: `JE-PAYOUT-${Date.now().toString().slice(-4)}`, date: new Date().toISOString().split("T")[0], period: new Date().toISOString().slice(0, 7), type: "STANDARD", currency: "YER_SANAA",
      description: `صرف حصة أرباح الشريك ${partnerName} نقداً / بنك`,
      lines: [
        { id: `line-1-${Date.now()}`, accountId: "210601", accountCode: "210601", accountNameAr: "أرباح معتمدة ومستحقة الصرف للشركاء", accountName: "أرباح معتمدة ومستحقة الصرف للشركاء", debit: paidAmount, credit: 0, currency: "YER_SANAA", exchangeRate: 1, memo: `تسوية وسداد أرباح الشريك ${partnerName}` },
        { id: `line-2-${Date.now()}`, accountId: "110201", accountCode: "110201", accountNameAr: "بنك الكريمي الإسلامي / الصندوق", accountName: "بنك الكريمي الإسلامي / الصندوق", debit: 0, credit: paidAmount, currency: "YER_SANAA", exchangeRate: 1, memo: `صرف الأرباح بتحويل مصرفي للشريك ${partnerName}` },
      ],
      totalDebit: paidAmount, totalCredit: paidAmount, isBalanced: true, status: "POSTED", createdBy: currentUser?.name || "الإدارة السيادية", createdAt: new Date().toISOString(), branchId: "b-sanaa",
    };

    onUpdatePartnersState({ profitDistributions: updatedDistributions, journalEntries: [newJE, ...journalEntries] });
    soundService.playSound("ROYAL_BANK_CHIME");
    showToast(`تم صرف وتسوية أرباح الشريك (${partnerName}) بمبلغ ${paidAmount.toLocaleString()} ريال بنجاح`);
  };

  return (
    <>
      <div 
        className="p-4 md:p-6 space-y-6 w-full animate-in fade-in duration-300 min-h-screen bg-[#0A192F] text-slate-100" 
        dir="rtl"
      >
        
        {/* Toast Banner */}
        {successBanner && (
          <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-xl text-xs font-bold text-emerald-300 flex items-center justify-between gap-3 shadow-lg shadow-black/20 animate-in slide-in-from-top-3">
            <div className="flex items-center gap-2.5"><CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" /><span>{successBanner}</span></div>
            <button onClick={() => setSuccessBanner(null)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-emerald-400 hover:bg-emerald-500/20 hover:text-white transition-colors cursor-pointer">✕</button>
          </div>
        )}

        {/* Main Module Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 md:p-6 shadow-lg shadow-black/20">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#0A192F] flex items-center justify-center text-[#C9A227] border border-[#1E3A8A]/50 font-black shrink-0">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl md:text-2xl font-black text-white">إدارة الشراكات والشركاء وتوزيع الأرباح</h1>
                <span className="text-xs font-bold text-[#C9A227]">
                  · {TenantIsolationService.getActiveTenantDetails()?.nameAr || "مجموعة بن زياد"}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">إدارة حصص رأس المال، توثيق المساهمات والمسحوبات، وتوزيع الأرباح المحاسبي الآلي</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button onClick={() => setIsDocsOpen(true)} className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
              <Scale className="w-3.5 h-3.5 text-[#C9A227] shrink-0" /><span>وثائق الشراكة</span>
            </button>
            <button onClick={() => { setContributionPartnerId(undefined); setIsContributionOpen(true); }} className="min-h-[40px] px-3 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
              <Coins className="w-3.5 h-3.5 shrink-0" /><span>مساهمة رأس مال</span>
            </button>
            <button onClick={() => { setWithdrawalPartnerId(undefined); setIsWithdrawalOpen(true); }} className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-rose-400 hover:text-rose-200 bg-rose-500/15 border border-rose-500/40 hover:bg-rose-500/25 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
              <Coins className="w-3.5 h-3.5 text-rose-400 shrink-0" /><span>مسحوبات جارية</span>
            </button>
            <BackButton variant="close" />
          </div>
        </div>

        {/* Navigation Sub-Tabs (v2 Primary + Collapsible Legacy Archive) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="bg-[#112240] border border-[#1E3A8A]/50 p-1.5 rounded-xl flex flex-wrap gap-2 w-full lg:w-fit">
              {[
                { id: "V2_FINANCIAL", label: "الموقف المالي (2022–2026)", icon: Scale },
                { id: "V2_WITHDRAWALS", label: "المسحوبات", icon: Wallet },
                { id: "V2_PARTNERS", label: "أرصدة الشركاء", icon: Users },
                { id: "V2_ASSEMBLY", label: "تقرير الجمعية العمومية", icon: FileBarChart2 },
                { id: "DOCUMENTS", label: "📚 وثائق الشراكة", icon: BookOpen },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      const nextTab = tab.id as PartnersViewTab;
                      setActiveTab(nextTab);
                      try {
                        const url = new URL(window.location.href);
                        url.searchParams.set("v2tab", nextTab);
                        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
                        window.dispatchEvent(
                          new CustomEvent("medo:partners_v2_tab", { detail: { tab: nextTab } })
                        );
                      } catch {
                        // ignore URL update errors
                      }
                    }}
                    className={`min-h-[40px] flex items-center justify-center gap-2 px-3 rounded-lg text-xs transition-colors border whitespace-nowrap cursor-pointer ${
                      isActive
                        ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                        : "text-slate-200 border-transparent font-bold hover:bg-[#0A192F] hover:text-white"
                    }`}
                  >
                    <tab.icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#0A192F]" : "text-[#C9A227]"}`} />
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowLegacyTabs((prev) => !prev)}
              className="min-h-[40px] px-3 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-[#112240] border border-[#1E3A8A]/60 hover:border-[#C9A227]/50 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Archive className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>{showLegacyTabs ? "إخفاء الأرشيف المحلي (Legacy)" : "عرض الأرشيف المحلي (Legacy)"}</span>
            </button>
          </div>

          {showLegacyTabs && (
            <div className="bg-[#112240] border border-[#1E3A8A]/50 p-1.5 rounded-xl flex flex-wrap gap-2 w-full lg:w-fit">
              {[
                { id: "DIRECTORY", label: "دليل الشركاء", icon: Users },
                { id: "PROFITS", label: "توزيع الأرباح", icon: Coins },
                { id: "STATEMENTS", label: "كشوفات الحساب", icon: FileText },
                { id: "ANALYTICS", label: "التقارير و ROI", icon: TrendingUp },
                { id: "HISTORY", label: "السجل التاريخي", icon: History },
                { id: "FINANCIALS", label: "الموقف المالي", icon: DollarSign },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as PartnersViewTab)}
                    className={`min-h-[40px] flex items-center justify-center gap-2 px-3 rounded-lg text-xs transition-colors border whitespace-nowrap cursor-pointer ${
                      isActive
                        ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                        : "text-slate-200 border-transparent font-bold hover:bg-[#0A192F] hover:text-white"
                    }`}
                  >
                    <tab.icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#0A192F]" : "text-[#C9A227]"}`} />
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* v2 Supabase-backed Tabs */}
        {activeTab === "V2_FINANCIAL" && (
          <ModuleErrorBoundary moduleName="الموقف المالي للشراكة (2022–2026)">
            <PartnershipFinancialPositionView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_WITHDRAWALS" && (
          <ModuleErrorBoundary moduleName="مسحوبات الشركاء">
            <PartnershipWithdrawalsView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_PARTNERS" && (
          <ModuleErrorBoundary moduleName="أرصدة الشركاء">
            <PartnershipPartnersSummaryView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_ASSEMBLY" && (
          <ModuleErrorBoundary moduleName="تقرير الجمعية العمومية">
            <PartnershipAssemblyReportView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "DOCUMENTS" && (
          <ModuleErrorBoundary moduleName="مكتبة وثائق الشراكة القانونية">
            <PartnershipLegalDocumentsView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
            />
          </ModuleErrorBoundary>
        )}

        {/* Legacy Tab Body (Preserved intact without deletion) */}
        {activeTab === "DIRECTORY" && (
          <PartnersDirectoryTab activeSlug={activeSlug} partners={partners} contributions={partnerContributions} profitDistributions={profitDistributions} withdrawals={partnerWithdrawals} displayCurrency={displayCurrency} onOpenAddPartner={() => { setPartnerToEdit(null); setIsAddPartnerOpen(true); }} onSelectPartner={(p) => setSelectedPartnerDetails(p)} onOpenStatement={(id) => { setStatementPartnerId(id); setActiveTab("STATEMENTS"); }} onOpenAddContribution={(id) => { setContributionPartnerId(id); setIsContributionOpen(true); }} onOpenAddWithdrawal={(id) => { setWithdrawalPartnerId(id); setIsWithdrawalOpen(true); }} onEditPartner={(p) => { setPartnerToEdit(p); setIsAddPartnerOpen(true); }} onDeletePartner={handleDeletePartner} onGoToProfits={() => setActiveTab("PROFITS")} />
        )}
        {activeTab === "PROFITS" && (
          <ProfitDistributionTab activeSlug={activeSlug} currentUser={currentUser} partners={partners} distributions={profitDistributions} withdrawals={partnerWithdrawals} displayCurrency={displayCurrency} onSaveDistribution={handleSaveDistribution} onMarkSharePaid={handleMarkSharePaid} />
        )}
        {activeTab === "STATEMENTS" && (
          <PartnerStatementTab activeSlug={activeSlug} partners={partners} contributions={partnerContributions} profitDistributions={profitDistributions} withdrawals={partnerWithdrawals} displayCurrency={displayCurrency} selectedPartnerId={statementPartnerId} />
        )}
        {activeTab === "ANALYTICS" && (
          <div className="space-y-6">
            <div className="p-4 md:p-6 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 space-y-4 shadow-lg shadow-black/20">
              <h3 className="text-base font-bold text-white flex items-center gap-2"><TrendingUp className="w-5 h-5 text-[#C9A227]" /><span>تحليل العائد على استثمار الشركاء (Partners ROI & Equity Matrix)</span></h3>
              <p className="text-xs text-slate-400 leading-relaxed">يقيس هذا التقرير العائد التراكمي على رأس المال المدفوع لكل شريك ونسبة التوزيعات المسددة مقارنة بالأرباح المبقاة.</p>
              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#112240]">
                <table className="w-full text-right text-xs min-w-[850px]">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                    <tr><th className="py-3 px-4 whitespace-nowrap">الشريك</th><th className="py-3 px-4 whitespace-nowrap">النوع</th><th className="py-3 px-4 whitespace-nowrap">نسبة الحصة</th><th className="py-3 px-4 whitespace-nowrap">رأس المال المدفوع</th><th className="py-3 px-4 whitespace-nowrap">إجمالي الأرباح المستلمة</th><th className="py-3 px-4 whitespace-nowrap">إجمالي المسحوبات</th><th className="py-3 px-4 whitespace-nowrap">صافي الرصيد الجاري</th><th className="py-3 px-4 whitespace-nowrap">معدل العائد التراكمي (ROI)</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                    {partners.map((p) => {
                      const pDistProfits = profitDistributions.reduce((sum, dist) => { const share = dist.shares.find((s) => s.partnerId === p.id); return sum + (share ? share.profitAmount : 0); }, 0);
                      const pWithdrawals = partnerWithdrawals.filter((w) => w.partnerId === p.id).reduce((sum, w) => sum + w.amount, 0);
                      const currentBalance = p.paidCapital + pDistProfits - pWithdrawals;
                      const roi = p.paidCapital > 0 ? ((pDistProfits / p.paidCapital) * 100).toFixed(1) : "0.0";
                      return (
                        <tr key={p.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                          <td className="p-3.5 font-bold text-white whitespace-nowrap">{p.name}</td><td className="p-3.5 text-slate-300 whitespace-nowrap">{p.partnerType}</td><td className="p-3.5 font-bold font-mono tabular-nums text-[#C9A227] whitespace-nowrap">{p.sharePercentage}%</td><td className="p-3.5 font-mono tabular-nums text-emerald-400 whitespace-nowrap">{formatMoney(p.paidCapital, displayCurrency)}</td><td className="p-3.5 font-mono tabular-nums text-emerald-400 font-bold whitespace-nowrap">{formatMoney(pDistProfits, displayCurrency)}</td><td className={`p-3.5 font-mono tabular-nums whitespace-nowrap ${pWithdrawals > 0 ? "text-rose-400" : "text-slate-200"}`}>{formatMoney(pWithdrawals, displayCurrency)}</td><td className={`p-3.5 font-mono tabular-nums font-bold whitespace-nowrap ${currentBalance < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(currentBalance, displayCurrency)}</td><td className={`p-3.5 font-mono tabular-nums font-black text-sm whitespace-nowrap ${Number(roi) < 0 ? "text-rose-400" : "text-emerald-400"}`}>{roi}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "HISTORY" && (
          <PartnershipHistoryTab activeSlug={activeSlug} />
        )}

        {/* 🟢 التعديل هنا: تمرير الخصائص اللازمة لعمل زر الترحيل */}
        {activeTab === "FINANCIALS" && (
          <FinancialPositionTab 
            activeSlug={activeSlug}
            partners={partners} 
            displayCurrency={displayCurrency} 
            onUpdatePartnersState={onUpdatePartnersState}
            journalEntries={journalEntries}
            currentUser={currentUser}
          />
        )}

      </div>

      {/* Modals */}
      <PartnerFormModal isOpen={isAddPartnerOpen} onClose={() => { setIsAddPartnerOpen(false); setPartnerToEdit(null); }} onSave={handleSavePartner} partnerToEdit={partnerToEdit} existingPartners={partners} />
      <PartnerDetailsModal isOpen={Boolean(selectedPartnerDetails)} onClose={() => setSelectedPartnerDetails(null)} partner={selectedPartnerDetails} contributions={partnerContributions} profitDistributions={profitDistributions} withdrawals={partnerWithdrawals} displayCurrency={displayCurrency} onOpenAddContribution={(id) => { setSelectedPartnerDetails(null); setContributionPartnerId(id); setIsContributionOpen(true); }} onOpenAddWithdrawal={(id) => { setSelectedPartnerDetails(null); setWithdrawalPartnerId(id); setIsWithdrawalOpen(true); }} onOpenStatement={(id) => { setSelectedPartnerDetails(null); setStatementPartnerId(id); setActiveTab("STATEMENTS"); }} onEditPartner={(p) => { setSelectedPartnerDetails(null); setPartnerToEdit(p); setIsAddPartnerOpen(true); }} />
      <PartnerContributionModal isOpen={isContributionOpen} onClose={() => setIsContributionOpen(false)} partners={partners} accounts={accounts} preSelectedPartnerId={contributionPartnerId} onSaveContribution={handleSaveContribution} />
      <PartnerWithdrawalModal isOpen={isWithdrawalOpen} onClose={() => setIsWithdrawalOpen(false)} partners={partners} accounts={accounts} preSelectedPartnerId={withdrawalPartnerId} onSaveWithdrawal={handleSaveWithdrawal} />
      <PartnershipDocuments isOpen={isDocsOpen} onClose={() => setIsDocsOpen(false)} partners={partners} />
    </>
  );
};
