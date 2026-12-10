import { Partner, PartnerContribution, ProfitDistribution, PartnerWithdrawal } from "../types/erp";

export const INITIAL_PARTNERS: Partner[] = [
  {
    id: "pt-awad",
    name: "عوض يحيى ناشر الهباء",
    nameEn: "Awad Yahya Nasher Al-Haba",
    idNumber: "N/A",
    phone: "N/A",
    email: "awad@medoerp.com",
    address: "صنعاء - الجمهورية اليمنية",
    partnerType: "MAIN",
    partnerRole: "SILENT",
    contributionType: "CASH",
    sharePercentage: 66.67,
    effortShare: 0,
    capitalAmount: 5000000,
    paidCapital: 5000000,
    remainingCapital: 0,
    joinDate: new Date().toISOString().split("T")[0],
    isActive: true,
    notes: "الشريك الأول — رأس مال 5,000,000 ريال (نسبة 66.67%)",
    currency: "YER_SANAA",
    createdAt: new Date().toISOString(),
  },
  {
    id: "pt-bakr",
    name: "بكر خالد راشد العسودي",
    nameEn: "Bakr Khaled Rashed Al-Aswadi",
    idNumber: "N/A",
    phone: "N/A",
    email: "bakr@medoerp.com",
    address: "صنعاء - الجمهورية اليمنية",
    partnerType: "GENERAL",
    partnerRole: "SILENT",
    contributionType: "CASH",
    sharePercentage: 33.33,
    effortShare: 0,
    capitalAmount: 2500000,
    paidCapital: 2500000,
    remainingCapital: 0,
    joinDate: new Date().toISOString().split("T")[0],
    isActive: true,
    notes: "الشريك الثاني — رأس مال 2,500,000 ريال (نسبة 33.33%)",
    currency: "YER_SANAA",
    createdAt: new Date().toISOString(),
  },
];

export const INITIAL_PARTNER_CONTRIBUTIONS: PartnerContribution[] = [
  {
    id: "contrib-awad-1",
    partnerId: "pt-awad",
    partnerName: "عوض يحيى ناشر الهباء",
    contributionType: "CASH",
    amount: 5000000,
    date: new Date().toISOString().split("T")[0],
    description: "إيداع حصة رأس المال التأسيسية — الشريك الأول (66.67%)",
    status: "PAID",
    referenceAccount: "110101",
  },
  {
    id: "contrib-bakr-1",
    partnerId: "pt-bakr",
    partnerName: "بكر خالد راشد العسودي",
    contributionType: "CASH",
    amount: 2500000,
    date: new Date().toISOString().split("T")[0],
    description: "إيداع حصة رأس المال التأسيسية — الشريك الثاني (33.33%)",
    status: "PAID",
    referenceAccount: "110101",
  },
];

export const INITIAL_PROFIT_DISTRIBUTIONS: ProfitDistribution[] = [];

export const INITIAL_PARTNER_WITHDRAWALS: PartnerWithdrawal[] = [];
