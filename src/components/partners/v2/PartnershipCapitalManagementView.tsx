import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Download,
  HeartCrack,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import type { ERPUser } from "../../../types/erp";
import {
  YEAR_POSITION_CONFIGS,
  addPartner,
  approveGoodwillRevaluation,
  calculateGoodwill,
  computePartnerCurrentTotals,
  deathOfPartner,
  fetchPartnerLifecycleEvents,
  fetchPartnershipPartners,
  fetchPositionStatementsByYear,
  getPartnerCurrentAccount,
  increaseCapital,
  sellPartnerShares,
  separatePartner,
  type PartnershipPartner,
  type PositionManagedYear,
} from "../../../services/partnershipV2Service";

interface PartnershipCapitalManagementViewProps {
  activeSlug: string;
  companyName?: string;
  currentUser?: ERPUser;
}

type CapitalSubTab =
  | "INCREASE"
  | "ADD_PARTNER"
  | "SEPARATION"
  | "DEATH"
  | "SALE"
  | "GOODWILL"
  | "REFERENCE";

type TreatmentCategory = "الكل" | "رأس المال والشركاء" | "التقييم والشهرة" | "الالتزامات والنتائج" | "الإفصاحات";

interface AccountingTreatmentRef {
  id: number;
  category: Exclude<TreatmentCategory, "الكل">;
  title: string;
  entry: string;
  standard: string;
  note: string;
}

const YEARS: PositionManagedYear[] = [2022, 2023, 2024, 2025, 2026];

const ACCOUNTING_TREATMENTS: AccountingTreatmentRef[] = [
  {
    id: 1,
    category: "رأس المال والشركاء",
    title: "زيادة رأس المال (نقدي / عيني / احتياطيات)",
    entry: "Dr النقدية أو الأصل أو الاحتياطي / Cr رأس المال",
    standard: "IAS 32",
    note: "لا أثر على قائمة الدخل؛ تُثبت ضمن حقوق الملكية مباشرة.",
  },
  {
    id: 2,
    category: "رأس المال والشركاء",
    title: "إدخال شريك جديد",
    entry: "Dr النقدية / Cr رأس المال  +  Dr الشهرة / Cr احتياطي إعادة تقييم",
    standard: "IFRS 3 / IAS 32",
    note: "تُسجل الحصة الدفترية برأس المال وأي فرق بالقيمة العادلة كشهرة أو علاوة إصدار.",
  },
  {
    id: 3,
    category: "رأس المال والشركاء",
    title: "انفصال شريك",
    entry: "Dr جاري/رأس مال الشريك / Cr النقدية",
    standard: "IAS 32",
    note: "تسوية حقوق ملكية وليست مصروفاً على قائمة الدخل.",
  },
  {
    id: 4,
    category: "رأس المال والشركاء",
    title: "وفاة شريك وتوزيع حصته",
    entry: "Dr رأس مال الشريك المتوفى / Cr رأس مال وجاري الورثة",
    standard: "قانون الشركات 22/1997 م 137",
    note: "توزع الحصة حسب نسب الورثة الشرعية دون التأثير على الأرباح.",
  },
  {
    id: 5,
    category: "رأس المال والشركاء",
    title: "بيع حصة بين شركاء",
    entry: "Dr جاري/رأس مال البائع / Cr جاري/رأس مال المشتري",
    standard: "IAS 32 / م 82",
    note: "إعادة تبويب بين الشركاء دون تغيّر إجمالي حقوق الملكية للمنشأة.",
  },
  {
    id: 6,
    category: "التقييم والشهرة",
    title: "الشهرة (Goodwill)",
    entry: "Dr الشهرة / Cr احتياطي إعادة تقييم",
    standard: "IFRS 3 / IAS 36",
    note: "تُحسب كـ (القيمة العادلة − حقوق الملكية الدفترية) وتخضع لاختبار انخفاض سنوي.",
  },
  {
    id: 7,
    category: "التقييم والشهرة",
    title: "علاوة الإصدار",
    entry: "Dr النقدية / Cr رأس المال  +  Cr علاوة إصدار",
    standard: "IAS 32",
    note: "الفرق بين ما دفعه الشريك الجديد وحصته الدفترية.",
  },
  {
    id: 8,
    category: "التقييم والشهرة",
    title: "مكافأة الإدارة (40% من الشهرة)",
    entry: "Dr أرباح محتجزة / Cr جاري الشريك المدير",
    standard: "IAS 1 / IAS 24",
    note: "توزيع أرباح وليس مصروفاً تشغيلياً؛ تُحتسب تلقائياً 40% من الشهرة وقابلة للتعديل.",
  },
  {
    id: 9,
    category: "الالتزامات والنتائج",
    title: "الأرباح المحتجزة",
    entry: "Dr ملخص الدخل / Cr الأرباح المحتجزة",
    standard: "IAS 1",
    note: "بند حقوق ملكية وليست نقداً بالضرورة.",
  },
  {
    id: 10,
    category: "الالتزامات والنتائج",
    title: "قروض قصيرة الأجل",
    entry: "Dr النقدية / Cr قروض قصيرة الأجل  (الفائدة: Dr مصروف تمويل / Cr النقدية)",
    standard: "IAS 32 / IFRS 9",
    note: "أصل القرض التزام مالي، بينما الفوائد مصروف في قائمة الدخل.",
  },
  {
    id: 11,
    category: "الالتزامات والنتائج",
    title: "دين الجمعية / التمويل التعاوني",
    entry: "Dr النقدية (أو المصروف) / Cr قروض قصيرة الأجل",
    standard: "IAS 32",
    note: "تثبت التزاماً قصير الأجل يُسدد من التدفقات التشغيلية.",
  },
  {
    id: 12,
    category: "الالتزامات والنتائج",
    title: "أرباح وخسائر النشاط",
    entry: "قائمة الدخل → الإقفال في الأرباح المحتجزة / جاري الشركاء",
    standard: "IAS 1",
    note: "تنعكس نتيجة الفترة الصافية في حقوق الملكية نهاية السنة المالية.",
  },
  {
    id: 13,
    category: "الالتزامات والنتائج",
    title: "الضرائب والزكاة",
    entry: "Dr مصروف الضريبة / Cr التزام ضريبي مستحق",
    standard: "IAS 12",
    note: "تُحمّل على الفترة المالية وفق مبدأ الاستحقاق.",
  },
  {
    id: 14,
    category: "الإفصاحات",
    title: "الإفصاحات الجوهرية الإلزامية",
    entry: "إيضاحات مرفقة بالقوائم المالية (بدون قيد محاسبي)",
    standard: "IAS 1 / IAS 24 / IFRS 13 / IAS 36",
    note: "عرض القوائم، أطراف ذات علاقة، منهجية القيمة العادلة، واختبار انخفاض الشهرة.",
  },
];

const ACCOUNTING_PRINCIPLES = [
  { title: "القيد المزدوج", desc: "لكل عملية طرف مدين وطرف دائن متساويان (مدين = دائن)." },
  { title: "الاستحقاق", desc: "إثبات الإيرادات والمصروفات عند تحققها لا عند التحصيل أو الدفع." },
  { title: "الاستمرارية", desc: "إعداد القوائم بافتراض استمرار نشاط المنشأة مستقبلاً." },
  { title: "الثبات", desc: "تطبيق نفس السياسات المحاسبية من فترة لأخرى للمقارنة العادلة." },
  { title: "الأهمية النسبية", desc: "الإفصاح عن كل بند يؤثر على قرار مستخدمي القوائم المالية." },
  { title: "الحيطة والحذر", desc: "الاعتراف بالخسائر المحتملة وعدم تضخيم الأرباح غير المحققة." },
  { title: "الموضوعية", desc: "الاستناد إلى مستندات وأدلة قابلة للتحقق والقياس." },
  { title: "الشمول", desc: "تغطية جميع العمليات والأحداث المالية دون استثناء." },
];

const STANDARDS_ACCORDION = [
  {
    id: "ifrs",
    title: "المعايير الدولية للتقارير المالية (IFRS / IAS)",
    items: [
      "IAS 1: عرض القوائم المالية وتبويب حقوق الملكية والأرباح المحتجزة.",
      "IAS 32: الأدوات المالية — التمييز بين حقوق الملكية والالتزامات المالية.",
      "IFRS 3: اندماج الأعمال واحتساب الشهرة الناتجة عن الفرق بين القيمة العادلة وصافي الأصول.",
      "IFRS 13: قياس القيمة العادلة ومستوياتها والإفصاح عنها.",
      "IAS 24: الإفصاح عن الأطراف ذات العلاقة (الشركاء، المدير، الأقارب).",
      "IAS 36: اختبار انخفاض قيمة الأصول والشهرة سنوياً.",
    ],
  },
  {
    id: "yemen-law",
    title: "القانون اليمني — قانون الشركات رقم 22 لسنة 1997م",
    items: [
      "المادة (137): استمرار الشركة أو تصفية حصة الشريك المتوفى وتوزيعها على الورثة وفق الاتفاق والعقد.",
      "المادة (82): تنظيم التنازل وبيع الحصص بين الشركاء وحق الأفضلية وموافقة الشركاء.",
    ],
  },
  {
    id: "partnership-principles",
    title: "مبادئ الشراكة المعتمدة",
    items: [
      "حق الأفضلية (الشُفعة) للشركاء الحاليين عند بيع أي حصة.",
      "الموافقة المسبقة للجمعية العمومية قبل دخول شريك جديد.",
      "تقييم الشهرة العادل وحماية حقوق المؤسسين عند التوسع.",
      "تسوية الانفصال والوفاة والبيع وفق القيمة الدفترية أو العادلة المعتمدة.",
    ],
  },
];

function r2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function fmt(n: number): string {
  return (Number(n) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export const PartnershipCapitalManagementView: React.FC<
  PartnershipCapitalManagementViewProps
> = ({ activeSlug, companyName = "المنشأة النشطة", currentUser }) => {
  const actorName = currentUser?.name || "الإدارة المعتمدة";

  const [subTab, setSubTab] = useState<CapitalSubTab>("INCREASE");
  const [fiscalYear, setFiscalYear] = useState<PositionManagedYear>(2023);
  const [bookEquity, setBookEquity] = useState<number>(
    YEAR_POSITION_CONFIGS[2023].defaultBalance.capital +
      YEAR_POSITION_CONFIGS[2023].defaultBalance.retainedEarnings
  );
  const [partners, setPartners] = useState<PartnershipPartner[]>([]);
  const [events, setEvents] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // 2.1 Increase Capital
  const [incAmount, setIncAmount] = useState("1000000");
  const [incSource, setIncSource] = useState<"cash" | "in_kind" | "reserves">("cash");
  const [incFairValue, setIncFairValue] = useState("");
  const [incBonusOverride, setIncBonusOverride] = useState<string>("");
  const [incDate, setIncDate] = useState(todayIso());
  const [incNotes, setIncNotes] = useState("");

  // 2.2 Add Partner
  const [newName, setNewName] = useState("");
  const [newShares, setNewShares] = useState("1");
  const [newAgreed, setNewAgreed] = useState("4000000");
  const [newPaid, setNewPaid] = useState("3990000");
  const [newDate, setNewDate] = useState("2023-01-01");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newNotes, setNewNotes] = useState("");

  // 2.3 Separation
  const [sepPartner, setSepPartner] = useState("");
  const [sepDate, setSepDate] = useState(todayIso());
  const [sepReason, setSepReason] = useState("");
  const [sepSettlement, setSepSettlement] = useState("0");
  const [sepBreakdown, setSepBreakdown] = useState<{
    capital: number;
    current: number;
    profits: number;
    withdrawals: number;
  } | null>(null);

  // 2.4 Death
  const [deathPartnerName, setDeathPartnerName] = useState("");
  const [deathDate, setDeathDate] = useState(todayIso());
  const [deathValue, setDeathValue] = useState("4000000");
  const [heirs, setHeirs] = useState<Array<{ id: string; name: string; percent: string }>>([
    { id: "h1", name: "وريث 1", percent: "50" },
    { id: "h2", name: "وريث 2", percent: "50" },
  ]);

  // 2.5 Sale of shares
  const [seller, setSeller] = useState("");
  const [buyer, setBuyer] = useState("");
  const [sharesSold, setSharesSold] = useState("0.5");
  const [salePrice, setSalePrice] = useState("2000000");
  const [saleDate, setSaleDate] = useState(todayIso());

  // 2.6 Goodwill & Share Premium
  const [gwFairValue, setGwFairValue] = useState("");
  const [gwNewPaid, setGwNewPaid] = useState("0");
  const [gwNewBookShare, setGwNewBookShare] = useState("0");
  const [gwBonusManual, setGwBonusManual] = useState<string>("");
  const [gwManagerName, setGwManagerName] = useState("بدر");

  // 2.7 Reference Accordion & Filter
  const [openAccordion, setOpenAccordion] = useState<string>("ifrs");
  const [refFilter, setRefFilter] = useState<TreatmentCategory>("الكل");

  const showNotice = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const loadData = useCallback(
    async (year: PositionManagedYear) => {
      if (!activeSlug) return;
      setLoading(true);
      try {
        const [statements, dbPartners, dbEvents] = await Promise.all([
          fetchPositionStatementsByYear(activeSlug, year),
          fetchPartnershipPartners(activeSlug),
          fetchPartnerLifecycleEvents(activeSlug),
        ]);

        const bal: any = statements.balanceSheet || YEAR_POSITION_CONFIGS[year].defaultBalance;
        const equity = r2(
          Number(bal.capital ?? YEAR_POSITION_CONFIGS[year].defaultBalance.capital) +
            Number(bal.retainedEarnings ?? YEAR_POSITION_CONFIGS[year].defaultBalance.retainedEarnings)
        );
        setBookEquity(equity);
        if (!incFairValue) setIncFairValue(String(equity));
        if (!gwFairValue) setGwFairValue(String(equity));

        const partnerList =
          dbPartners.length > 0
            ? dbPartners
            : YEAR_POSITION_CONFIGS[year].partners.map((p) => ({
                tenant_slug: activeSlug,
                name: p.name,
                shares: p.shares,
                join_year: year,
                is_active: true,
              }));
        setPartners(partnerList);
        setEvents(dbEvents);

        const activeNames = partnerList.filter((p) => p.is_active).map((p) => p.name);
        if (activeNames.length > 0) {
          setSepPartner((prev) => prev || activeNames[0]);
          setDeathPartnerName((prev) => prev || activeNames[0]);
          setSeller((prev) => prev || activeNames[0]);
          setBuyer((prev) => prev || activeNames[1] || activeNames[0]);
          setGwManagerName((prev) => prev || activeNames.find((n) => n.includes("بدر")) || activeNames[0]);
        }
      } catch (err) {
        console.warn("CapitalMgmt loadData error:", err);
      } finally {
        setLoading(false);
      }
    },
    [activeSlug] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    void loadData(fiscalYear);
  }, [fiscalYear, activeSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-calculate partner separation settlement
  useEffect(() => {
    if (!sepPartner || !activeSlug) return;
    let active = true;
    const calc = async () => {
      try {
        const res = await getPartnerCurrentAccount(activeSlug, sepPartner, fiscalYear);
        const computed = computePartnerCurrentTotals(res.lines || []);
        let capital = 0;
        let profits = 0;
        let withdrawals = 0;
        computed.lines.forEach((l) => {
          if (l.entry_type === "CAPITAL") capital += l.credit - l.debit;
          else if (l.entry_type === "PROFIT" || l.entry_type === "OPENING_BALANCE")
            profits += l.credit - l.debit;
          else if (l.entry_type === "WITHDRAWAL" || l.entry_type === "TRANSFER")
            withdrawals += l.debit - l.credit;
        });
        const total = r2(capital + profits - withdrawals);
        if (!active) return;
        setSepBreakdown({
          capital: r2(capital),
          current: r2(computed.totals.netBalance),
          profits: r2(profits),
          withdrawals: r2(withdrawals),
        });
        setSepSettlement(String(Math.max(0, total)));
      } catch {
        if (!active) return;
        setSepBreakdown(null);
      }
    };
    void calc();
    return () => {
      active = false;
    };
  }, [sepPartner, fiscalYear, activeSlug]);

  // Computed values
  const incGoodwill = useMemo(
    () =>
      calculateGoodwill({
        fairValue: Number(incFairValue || bookEquity),
        bookEquity,
        managementBonusOverride: incBonusOverride.trim() !== "" ? Number(incBonusOverride) : null,
      }),
    [incFairValue, bookEquity, incBonusOverride]
  );

  const gwCalc = useMemo(
    () =>
      calculateGoodwill({
        fairValue: Number(gwFairValue || bookEquity),
        bookEquity,
        newPartnerPaid: Number(gwNewPaid || 0),
        newPartnerBookShare: Number(gwNewBookShare || 0),
        managementBonusOverride: gwBonusManual.trim() !== "" ? Number(gwBonusManual) : null,
      }),
    [gwFairValue, bookEquity, gwNewPaid, gwNewBookShare, gwBonusManual]
  );

  const activePartners = useMemo(() => partners.filter((p) => p.is_active), [partners]);
  const totalSharesBefore = useMemo(
    () => r2(activePartners.reduce((s, p) => s + Number(p.shares || 0), 0)),
    [activePartners]
  );
  const totalSharesAfterAdd = r2(totalSharesBefore + Number(newShares || 0));
  const newRemaining = r2(Number(newAgreed || 0) - Number(newPaid || 0));

  const heirsPercentTotal = useMemo(
    () => r2(heirs.reduce((s, h) => s + (Number(h.percent) || 0), 0)),
    [heirs]
  );

  const saleBookValue = useMemo(() => {
    const shareUnitValue = totalSharesBefore > 0 ? bookEquity / totalSharesBefore : 0;
    return r2(shareUnitValue * Number(sharesSold || 0));
  }, [totalSharesBefore, bookEquity, sharesSold]);
  const saleDiff = r2(Number(salePrice || 0) - saleBookValue);

  const filteredTreatments = useMemo(
    () =>
      refFilter === "الكل"
        ? ACCOUNTING_TREATMENTS
        : ACCOUNTING_TREATMENTS.filter((t) => t.category === refFilter),
    [refFilter]
  );

  // Handlers
  const fillYounis2023Preset = () => {
    setFiscalYear(2023);
    setNewName("يونس");
    setNewShares("1");
    setNewAgreed("4000000");
    setNewPaid("3990000");
    setNewDate("2023-01-01");
    setNewNotes("28,500 ريال سعودي × 140 = 3,990,000 ر.ي (المتبقي 10,000 ر.ي)");
    showNotice("ok", "تمت تعبئة مثال الشريك يونس 2023 — راجع واضغط إدخال");
  };

  const handleIncreaseCapital = async () => {
    setSaving(true);
    try {
      const res = await increaseCapital(activeSlug, {
        fiscalYear,
        amount: Number(incAmount || 0),
        source: incSource,
        fairValue: Number(incFairValue || bookEquity),
        bookEquity,
        managementBonusOverride: incBonusOverride.trim() !== "" ? Number(incBonusOverride) : null,
        entryDate: incDate,
        notes: incNotes,
        actorName,
      });
      showNotice(
        "ok",
        res.eventRecorded
          ? `تم اعتماد زيادة رأس المال (${fmt(Number(incAmount))}) والشهرة (${fmt(res.goodwill.goodwill)})`
          : "تم تحديث الميزانية ورأس المال — نفّذ SQL لتفعيل سجل الأحداث"
      );
      await loadData(fiscalYear);
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddPartner = async () => {
    setSaving(true);
    try {
      await addPartner(activeSlug, {
        fiscalYear,
        name: newName,
        shares: Number(newShares || 0),
        agreedAmount: Number(newAgreed || 0),
        paidAmount: Number(newPaid || 0),
        remainingAmount: newRemaining,
        entryDate: newDate,
        phone: newPhone,
        email: newEmail,
        notes: newNotes,
        actorName,
      });
      showNotice("ok", `تم إدخال الشريك الجديد "${newName}" وتوليد قيود رأس المال والجاري`);
      setNewName("");
      await loadData(fiscalYear);
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleSeparatePartner = async () => {
    setSaving(true);
    try {
      await separatePartner(activeSlug, {
        fiscalYear,
        partnerName: sepPartner,
        eventDate: sepDate,
        reason: sepReason.trim() || "انسحاب بالتراضي",
        settlementAmount: Number(sepSettlement || 0),
        actorName,
      });
      showNotice("ok", `تم اعتماد انفصال الشريك "${sepPartner}" وتحديث حالته إلى غير نشط`);
      await loadData(fiscalYear);
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeathSubmit = async () => {
    setSaving(true);
    try {
      await deathOfPartner(activeSlug, {
        fiscalYear,
        partnerName: deathPartnerName,
        eventDate: deathDate,
        shareValueAmount: Number(deathValue || 0),
        heirs: heirs.map((h) => ({ name: h.name, percent: Number(h.percent || 0) })),
        actorName,
      });
      showNotice("ok", `تم تسجيل واقعة الوفاة وتوزيع حصة "${deathPartnerName}" على الورثة`);
      await loadData(fiscalYear);
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleSellShares = async () => {
    setSaving(true);
    try {
      const res = await sellPartnerShares(activeSlug, {
        fiscalYear,
        sellerName: seller,
        buyerName: buyer,
        sharesSold: Number(sharesSold || 0),
        salePrice: Number(salePrice || 0),
        bookValue: saleBookValue,
        eventDate: saleDate,
        actorName,
      });
      showNotice("ok", `تم بيع ${sharesSold} سهم من ${seller} إلى ${buyer} (الفرق عن الدفتري: ${fmt(res.diff)})`);
      await loadData(fiscalYear);
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleApproveGoodwill = async () => {
    setSaving(true);
    try {
      const res = await approveGoodwillRevaluation(activeSlug, {
        fiscalYear,
        fairValue: Number(gwFairValue || bookEquity),
        bookEquity,
        newPartnerPaid: Number(gwNewPaid || 0),
        newPartnerBookShare: Number(gwNewBookShare || 0),
        managementBonusOverride: gwBonusManual.trim() !== "" ? Number(gwBonusManual) : null,
        managerPartnerName: gwManagerName,
        entryDate: todayIso(),
        actorName,
      });
      showNotice(
        "ok",
        `تم اعتماد الشهرة (${fmt(res.result.goodwill)}) ومكافأة الإدارة (${fmt(res.result.managementBonus)})`
      );
      await loadData(fiscalYear);
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showNotice("ok", "تم نسخ القيد المحاسبي إلى الحافظة");
    } catch {
      showNotice("err", "تعذر النسخ التلقائي");
    }
  };

  const escapeHtml = (value: unknown): string =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const handleDownloadReferencePdf = async () => {
    try {
      const html2pdfMod = await import("html2pdf.js");
      const html2pdf = (html2pdfMod as any).default || html2pdfMod;
      const node = document.createElement("div");
      node.setAttribute("dir", "rtl");
      node.style.padding = "24px";
      node.style.fontFamily = "sans-serif";
      node.style.color = "#0f172a";
      node.innerHTML = `
        <h2 style="color:#0A192F;margin-bottom:8px;">مرجع المعالجات المحاسبية للشراكة — ${escapeHtml(companyName)}</h2>
        <p style="font-size:11px;color:#475569;margin-bottom:14px;">مرجع تعليمي للقراءة فقط — IFRS / قانون الشركات اليمني 22/1997</p>
        <table style="width:100%;border-collapse:collapse;font-size:11px;">
          <thead>
            <tr style="background:#0A192F;color:#C9A227;">
              <th style="border:1px solid #cbd5e1;padding:6px;">#</th>
              <th style="border:1px solid #cbd5e1;padding:6px;text-align:right;">العملية</th>
              <th style="border:1px solid #cbd5e1;padding:6px;text-align:right;">القيد</th>
              <th style="border:1px solid #cbd5e1;padding:6px;">المعيار</th>
            </tr>
          </thead>
          <tbody>
            ${filteredTreatments
              .map(
                (t) => `
                <tr>
                  <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${escapeHtml(t.id)}</td>
                  <td style="border:1px solid #cbd5e1;padding:5px;">${escapeHtml(t.title)}</td>
                  <td style="border:1px solid #cbd5e1;padding:5px;">${escapeHtml(t.entry)}</td>
                  <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${escapeHtml(t.standard)}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      `;
      await html2pdf()
        .set({
          margin: 10,
          filename: `Partnership_Accounting_Reference_${fiscalYear}.pdf`,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2 },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(node)
        .save();
      showNotice("ok", "تم تحميل مرجع المعالجات المحاسبية PDF");
    } catch {
      showNotice("err", "تعذر توليد ملف PDF");
    }
  };

  const tabs: Array<{ id: CapitalSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "INCREASE", label: "زيادة رأس المال", icon: TrendingUp },
    { id: "ADD_PARTNER", label: "إدخال شريك جديد", icon: UserPlus },
    { id: "SEPARATION", label: "انفصال شريك", icon: UserMinus },
    { id: "DEATH", label: "وفاة شريك", icon: HeartCrack },
    { id: "SALE", label: "بيع حصة شريك", icon: ArrowLeftRight },
    { id: "GOODWILL", label: "الشهرة وعلاوة الإصدار", icon: Award },
    { id: "REFERENCE", label: "مرجع المعايير والمعالجة", icon: BookOpen },
  ];

  return (
    <div dir="rtl" className="space-y-4 text-slate-100">
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-[#C9A227]">
              إدارة رأس المال والشركاء — {companyName}
            </h2>
            <p className="text-xs text-slate-300">
              حقوق الملكية الدفترية لسنة {fiscalYear}:{" "}
              <span className="font-mono font-bold text-emerald-300">{fmt(bookEquity)} ر.ي</span> • الشهرة متغيرة تلقائياً ومكافأة الإدارة 40%
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={fiscalYear}
              onChange={(e) => setFiscalYear(Number(e.target.value) as PositionManagedYear)}
              className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-xs font-bold text-slate-100"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  سنة {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadData(fiscalYear)}
              disabled={loading}
              className="min-h-[36px] px-3 rounded-lg bg-[#172A45] border border-[#1E3A8A]/60 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* 7 Sub-tabs */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#1E3A8A]/40">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                    : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/50 hover:bg-[#172A45]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Notification */}
      {toast && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold border flex items-center justify-between ${
            toast.type === "ok"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
              : "bg-rose-500/15 border-rose-500/40 text-rose-200"
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2.1 Increase Capital */}
      {subTab === "INCREASE" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-black text-[#C9A227]">زيادة رأس المال — {fiscalYear}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">مبلغ الزيادة</span>
              <input
                type="number"
                value={incAmount}
                onChange={(e) => setIncAmount(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">مصدر الزيادة</span>
              <select
                value={incSource}
                onChange={(e) => setIncSource(e.target.value as "cash" | "in_kind" | "reserves")}
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
              >
                <option value="cash">نقدي (Dr النقدية / Cr رأس المال)</option>
                <option value="in_kind">عيني (Dr الأصل / Cr رأس المال)</option>
                <option value="reserves">من الاحتياطيات (Dr احتياطي / Cr رأس المال)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">التاريخ</span>
              <input
                type="date"
                value={incDate}
                onChange={(e) => setIncDate(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">القيمة العادلة للمنشأة</span>
              <input
                type="number"
                value={incFairValue}
                onChange={(e) => setIncFairValue(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">مكافأة الإدارة 40% (تلقائية — قابلة للتعديل)</span>
              <input
                type="number"
                placeholder={String(incGoodwill.managementBonus)}
                value={incBonusOverride}
                onChange={(e) => setIncBonusOverride(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">ملاحظات</span>
              <input
                type="text"
                value={incNotes}
                onChange={(e) => setIncNotes(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3">
              <div className="text-slate-400">حقوق الملكية الدفترية</div>
              <div className="text-sm font-black font-mono text-sky-300 mt-1">{fmt(bookEquity)}</div>
            </div>
            <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-xl p-3">
              <div className="text-slate-400">الشهرة المحسوبة تلقائياً</div>
              <div className="text-sm font-black font-mono text-[#C9A227] mt-1">{fmt(incGoodwill.goodwill)}</div>
            </div>
            <div className="bg-[#0A192F] border border-emerald-500/40 rounded-xl p-3">
              <div className="text-slate-400">مكافأة الإدارة (40%)</div>
              <div className="text-sm font-black font-mono text-emerald-300 mt-1">{fmt(incGoodwill.managementBonus)}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleIncreaseCapital()}
            disabled={saving}
            className="min-h-[40px] px-5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>اعتماد زيادة رأس المال</span>
          </button>
        </div>
      )}

      {/* 2.2 Add New Partner */}
      {subTab === "ADD_PARTNER" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#C9A227]">إدخال شريك جديد</h3>
            <button
              type="button"
              onClick={fillYounis2023Preset}
              className="px-3 py-1.5 rounded-lg bg-[#172A45] border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold cursor-pointer"
            >
              تعبئة مثال يونس 2023 جاهز
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">اسم الشريك</span>
              <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">الحصة (عدد الأسهم)</span>
              <input type="number" step="0.25" value={newShares} onChange={(e) => setNewShares(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">قيمة الحصة المتفق عليها</span>
              <input type="number" value={newAgreed} onChange={(e) => setNewAgreed(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">المبلغ المدفوع</span>
              <input type="number" value={newPaid} onChange={(e) => setNewPaid(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">التاريخ</span>
              <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">الجوال</span>
              <input type="text" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">البريد الإلكتروني</span>
              <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">المتبقي (محسوب)</span>
              <div className="bg-[#0A192F] border border-[#C9A227]/50 rounded-lg px-3 py-2 font-mono font-bold text-[#C9A227]">
                {fmt(newRemaining)}
              </div>
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="text-slate-300">ملاحظات</span>
            <input type="text" value={newNotes} onChange={(e) => setNewNotes(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
          </label>

          {/* Before / After Comparison */}
          <div className="overflow-x-auto bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl">
            <table className="w-full text-xs">
              <thead className="bg-[#172A45] text-slate-300">
                <tr>
                  <th className="text-right py-2 px-3">الشريك</th>
                  <th className="text-center py-2 px-3">الأسهم قبل</th>
                  <th className="text-center py-2 px-3">النسبة قبل</th>
                  <th className="text-center py-2 px-3">الأسهم بعد</th>
                  <th className="text-center py-2 px-3">النسبة بعد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {activePartners.map((p) => (
                  <tr key={p.name}>
                    <td className="py-2 px-3 font-bold">{p.name}</td>
                    <td className="py-2 px-3 text-center font-mono">{p.shares}</td>
                    <td className="py-2 px-3 text-center font-mono">
                      {totalSharesBefore > 0 ? ((p.shares / totalSharesBefore) * 100).toFixed(2) : 0}%
                    </td>
                    <td className="py-2 px-3 text-center font-mono">{p.shares}</td>
                    <td className="py-2 px-3 text-center font-mono text-[#C9A227]">
                      {totalSharesAfterAdd > 0 ? ((p.shares / totalSharesAfterAdd) * 100).toFixed(2) : 0}%
                    </td>
                  </tr>
                ))}
                {newName && (
                  <tr className="bg-emerald-500/10 text-emerald-200 font-bold">
                    <td className="py-2 px-3">{newName} (جديد)</td>
                    <td className="py-2 px-3 text-center">0</td>
                    <td className="py-2 px-3 text-center">0%</td>
                    <td className="py-2 px-3 text-center font-mono">{newShares}</td>
                    <td className="py-2 px-3 text-center font-mono">
                      {totalSharesAfterAdd > 0
                        ? ((Number(newShares || 0) / totalSharesAfterAdd) * 100).toFixed(2)
                        : 0}
                      %
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={() => void handleAddPartner()}
            disabled={saving}
            className="min-h-[40px] px-5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>إدخال الشريك الجديد</span>
          </button>
        </div>
      )}

      {/* 2.3 Separation */}
      {subTab === "SEPARATION" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-black text-[#C9A227]">انفصال شريك (تسوية حقوق ملكية — لا مصروف)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">الشريك</span>
              <select value={sepPartner} onChange={(e) => setSepPartner(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100">
                {activePartners.map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">تاريخ الانفصال</span>
              <input type="date" value={sepDate} onChange={(e) => setSepDate(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">مبلغ التسوية النهائي</span>
              <input type="number" value={sepSettlement} onChange={(e) => setSepSettlement(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
          </div>
          {sepBreakdown && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
              <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3"><div className="text-slate-400">رأس المال</div><div className="font-mono font-bold text-sky-300">{fmt(sepBreakdown.capital)}</div></div>
              <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3"><div className="text-slate-400">الأرباح/الرواتب</div><div className="font-mono font-bold text-[#C9A227]">{fmt(sepBreakdown.profits)}</div></div>
              <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3"><div className="text-slate-400">المسحوبات (-)</div><div className="font-mono font-bold text-rose-300">{fmt(sepBreakdown.withdrawals)}</div></div>
              <div className="bg-[#0A192F] border border-emerald-500/40 rounded-xl p-3"><div className="text-slate-400">صافي المستحق</div><div className="font-mono font-bold text-emerald-300">{fmt(sepBreakdown.current)}</div></div>
            </div>
          )}
          <label className="block space-y-1 text-xs">
            <span className="text-slate-300">سبب الانفصال</span>
            <input type="text" value={sepReason} onChange={(e) => setSepReason(e.target.value)} placeholder="مثال: رغبة الشريك بالانسحاب بالتراضي" className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
          </label>
          <button
            type="button"
            onClick={() => void handleSeparatePartner()}
            disabled={saving || !sepPartner}
            className="min-h-[40px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>اعتماد الانفصال (Dr جاري الشريك / Cr النقدية)</span>
          </button>
        </div>
      )}

      {/* 2.4 Death of Partner */}
      {subTab === "DEATH" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-black text-[#C9A227]">وفاة شريك وتوزيع الحصة على الورثة (م 137)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">الشريك المتوفى</span>
              <select value={deathPartnerName} onChange={(e) => setDeathPartnerName(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100">
                {activePartners.map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">التاريخ</span>
              <input type="date" value={deathDate} onChange={(e) => setDeathDate(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">قيمة الحصة الإجمالية</span>
              <input type="number" value={deathValue} onChange={(e) => setDeathValue(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">الورثة (مجموع النسب يجب = 100%)</span>
              <span className={Math.abs(heirsPercentTotal - 100) <= 0.01 ? "text-emerald-300 font-bold" : "text-rose-300 font-bold"}>
                المجموع: {heirsPercentTotal}%
              </span>
            </div>
            {heirs.map((h, idx) => (
              <div key={h.id} className="grid grid-cols-12 gap-2 text-xs">
                <input
                  type="text"
                  value={h.name}
                  onChange={(e) =>
                    setHeirs((prev) => prev.map((x) => (x.id === h.id ? { ...x, name: e.target.value } : x)))
                  }
                  placeholder={`اسم الوريث ${idx + 1}`}
                  className="col-span-6 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
                />
                <input
                  type="number"
                  value={h.percent}
                  onChange={(e) =>
                    setHeirs((prev) => prev.map((x) => (x.id === h.id ? { ...x, percent: e.target.value } : x)))
                  }
                  placeholder="النسبة %"
                  className="col-span-3 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
                />
                <div className="col-span-2 bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg px-2 py-2 font-mono text-left text-[#C9A227]">
                  {fmt((Number(deathValue || 0) * Number(h.percent || 0)) / 100)}
                </div>
                <button
                  type="button"
                  onClick={() => setHeirs((prev) => prev.filter((x) => x.id !== h.id))}
                  disabled={heirs.length <= 1}
                  className="col-span-1 rounded-lg bg-rose-500/20 text-rose-300 flex items-center justify-center cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setHeirs((prev) => [...prev, { id: `h-${Date.now()}`, name: "", percent: "0" }])
              }
              className="px-3 py-1.5 rounded-lg bg-[#172A45] border border-[#1E3A8A]/60 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة وريث</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => void handleDeathSubmit()}
            disabled={saving || Math.abs(heirsPercentTotal - 100) > 0.01}
            className="min-h-[40px] px-5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>اعتماد التوزيع على الورثة</span>
          </button>
        </div>
      )}

      {/* 2.5 Sale of Partner Shares */}
      {subTab === "SALE" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-black text-[#C9A227]">بيع حصة شريك (بين الشركاء)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">البائع</span>
              <select value={seller} onChange={(e) => setSeller(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100">
                {activePartners.map((p) => (
                  <option key={p.name} value={p.name}>{p.name} ({p.shares} سهم)</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">المشتري</span>
              <select value={buyer} onChange={(e) => setBuyer(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100">
                {activePartners.map((p) => (
                  <option key={p.name} value={p.name}>{p.name} ({p.shares} سهم)</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">عدد الأسهم المباعة</span>
              <input type="number" step="0.25" value={sharesSold} onChange={(e) => setSharesSold(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">سعر البيع المتفق عليه</span>
              <input type="number" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">التاريخ</span>
              <input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3">
              <div className="text-slate-400">القيمة الدفترية للحصة المباعة</div>
              <div className="text-sm font-black font-mono text-sky-300 mt-1">{fmt(saleBookValue)}</div>
            </div>
            <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-xl p-3">
              <div className="text-slate-400">الفرق عن القيمة الدفترية</div>
              <div className={`text-sm font-black font-mono mt-1 ${saleDiff >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                {fmt(saleDiff)}
              </div>
            </div>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3">
              <div className="text-slate-400">القيد المحاسبي</div>
              <div className="text-xs font-bold text-slate-200 mt-1">Dr جاري {seller} / Cr جاري {buyer}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSellShares()}
            disabled={saving || !seller || !buyer || seller === buyer}
            className="min-h-[40px] px-5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>اعتماد البيع وتحويل الحصة</span>
          </button>
        </div>
      )}

      {/* 2.6 Goodwill & Share Premium (Auto-variable) */}
      {subTab === "GOODWILL" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-black text-[#C9A227]">الشهرة وعلاوة الإصدار ومكافأة الإدارة 40% (تلقائية)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">القيمة العادلة للمنشأة (مدخل)</span>
              <input type="number" value={gwFairValue} onChange={(e) => setGwFairValue(e.target.value)} className="w-full bg-[#0A192F] border border-[#C9A227]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">مدفوع الشريك الجديد (لعلاوة الإصدار)</span>
              <input type="number" value={gwNewPaid} onChange={(e) => setGwNewPaid(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">حصة الشريك الجديد الدفترية</span>
              <input type="number" value={gwNewBookShare} onChange={(e) => setGwNewBookShare(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">مكافأة الإدارة (تلقائياً 40% × الشهرة — قابلة للتعديل)</span>
              <input
                type="number"
                placeholder={String(gwCalc.managementBonus)}
                value={gwBonusManual}
                onChange={(e) => setGwBonusManual(e.target.value)}
                className="w-full bg-[#0A192F] border border-emerald-500/50 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">الشريك المدير المستحق للمكافأة</span>
              <select value={gwManagerName} onChange={(e) => setGwManagerName(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100">
                {activePartners.map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3"><div className="text-slate-400">حقوق الملكية الدفترية</div><div className="text-sm font-black font-mono text-sky-300 mt-1">{fmt(gwCalc.bookEquity)}</div></div>
            <div className="bg-[#0A192F] border border-[#C9A227]/60 rounded-xl p-3"><div className="text-slate-400">الشهرة المحسوبة</div><div className="text-sm font-black font-mono text-[#C9A227] mt-1">{fmt(gwCalc.goodwill)}</div></div>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3"><div className="text-slate-400">علاوة الإصدار</div><div className="text-sm font-black font-mono text-purple-300 mt-1">{fmt(gwCalc.sharePremium)}</div></div>
            <div className="bg-[#0A192F] border border-emerald-500/50 rounded-xl p-3"><div className="text-slate-400">مكافأة الإدارة (40%)</div><div className="text-sm font-black font-mono text-emerald-300 mt-1">{fmt(gwCalc.managementBonus)}</div></div>
          </div>

          {gwCalc.entries.length > 0 && (
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-[#172A45] text-xs font-bold flex justify-between">
                <span>القيد المزدوج التلقائي</span>
                <span className={gwCalc.isBalanced ? "text-emerald-300 inline-flex items-center gap-1" : "text-rose-300 inline-flex items-center gap-1"}>
                  {gwCalc.isBalanced ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  <span>مدين: {fmt(gwCalc.totalDebit)} = دائن: {fmt(gwCalc.totalCredit)}</span>
                </span>
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {gwCalc.entries.map((e, i) => (
                    <tr key={`${e.account}-${i}`}>
                      <td className="py-2 px-4">{e.account}</td>
                      <td className="py-2 px-4 text-left font-mono text-rose-300">{e.debit > 0 ? fmt(e.debit) : "-"}</td>
                      <td className="py-2 px-4 text-left font-mono text-emerald-300">{e.credit > 0 ? fmt(e.credit) : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleApproveGoodwill()}
            disabled={saving}
            className="min-h-[40px] px-5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>اعتماد الشهرة ومكافأة الإدارة</span>
          </button>
        </div>
      )}

      {/* 2.7 Educational Reference (STRICTLY READ-ONLY) */}
      {subTab === "REFERENCE" && (
        <div className="space-y-4">
          <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[#C9A227]">
                مرجع المعايير والقوانين + المعالجة المحاسبية الشاملة (قراءة فقط)
              </h3>
              <p className="text-xs text-slate-300">
                قسم تعليمي فقط — لا يُنفَّذ تلقائياً ولا يُعدّل أي بيانات في قاعدة البيانات
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleDownloadReferencePdf()}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تحميل PDF</span>
            </button>
          </div>

          {/* Standards Accordion */}
          <div className="space-y-2">
            {STANDARDS_ACCORDION.map((sec) => {
              const isOpen = openAccordion === sec.id;
              return (
                <div key={sec.id} className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(isOpen ? "" : sec.id)}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-black text-[#C9A227] cursor-pointer"
                  >
                    <span>{sec.title}</span>
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {isOpen && (
                    <ul className="px-6 pb-3 space-y-1.5 text-xs text-slate-200 list-disc">
                      {sec.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          {/* Filter + 14 Accounting Treatments Table */}
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
            <div className="p-3 border-b border-[#1E3A8A]/50 flex flex-wrap gap-1.5">
              {(["الكل", "رأس المال والشركاء", "التقييم والشهرة", "الالتزامات والنتائج", "الإفصاحات"] as TreatmentCategory[]).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setRefFilter(cat)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                      refFilter === cat
                        ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                        : "bg-[#0A192F] text-slate-300 border-[#1E3A8A]/50"
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="py-2.5 px-3 text-center w-10">#</th>
                    <th className="py-2.5 px-3 text-right">العملية</th>
                    <th className="py-2.5 px-3 text-right">المعالجة / القيد</th>
                    <th className="py-2.5 px-3 text-center">المعيار</th>
                    <th className="py-2.5 px-3 text-center w-24">نسخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {filteredTreatments.map((t) => (
                    <tr key={t.id} className="hover:bg-[#172A45]/40">
                      <td className="py-2.5 px-3 text-center font-bold text-[#C9A227]">{t.id}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-100">{t.title}</div>
                        <div className="text-[11px] text-slate-400">{t.note}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-emerald-300">{t.entry}</td>
                      <td className="py-2.5 px-3 text-center text-sky-300">{t.standard}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => void handleCopyText(`${t.title}: ${t.entry} (${t.standard})`)}
                          className="px-2 py-1 rounded bg-[#172A45] border border-[#1E3A8A]/60 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ClipboardCopy className="w-3 h-3" />
                          <span>نسخ</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 8 Accounting Principles */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            {ACCOUNTING_PRINCIPLES.map((pr, idx) => (
              <div key={pr.title} className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3 text-xs">
                <div className="font-black text-[#C9A227]">
                  {idx + 1}. {pr.title}
                </div>
                <p className="text-slate-300 mt-1 leading-relaxed">{pr.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Lifecycle Events Log */}
      {events.length > 0 && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-black text-[#C9A227]">
            آخر أحداث رأس المال والشركاء ({events.length})
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto text-xs">
            {events.slice(0, 8).map((ev) => (
              <div
                key={String(ev.id)}
                className="flex flex-wrap items-center justify-between gap-2 bg-[#0A192F] rounded-lg px-3 py-1.5"
              >
                <span className="font-bold text-slate-200">{String(ev.partner_name || "الشراكة")}</span>
                <span className="text-[#C9A227]">{String(ev.event_type)}</span>
                <span className="text-slate-400 tabular-nums">{String(ev.event_date || "")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
