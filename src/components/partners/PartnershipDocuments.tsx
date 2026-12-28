import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Printer,
  X,
  FileText,
  ShieldCheck,
  Users,
  Building,
  Scale,
  Handshake,
  Briefcase,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { sharedSupabaseClient } from "../../lib/supabaseClient";
import {
  getActivePartnershipSlug,
  formatPartnershipError,
  formatYER,
  formatPercent,
  isBadrPartnerName,
  isSalimPartnerName,
  type PartnershipPartner,
  type PartnershipCapitalEntry,
  type PartnershipFiscalYear,
} from "../../services/partnershipV2Service";
import { universalPrint } from "../../utils/printHelper";
import { Partner } from "../../types/erp";

interface PartnershipDocumentsProps {
  isOpen: boolean;
  onClose: () => void;
  /** Legacy prop kept optional — ignored in favor of Supabase */
  partners?: Partner[];
  activeSlug?: string;
}

interface DocPartnerRow {
  num: number;
  name: string;
  role: string;
  shares: number;
  sharePercent: number;
  capital: number;
  loan: number;
  type: string;
  joinYear: number;
}

export const PartnershipDocuments: React.FC<PartnershipDocumentsProps> = ({
  isOpen,
  onClose,
  activeSlug,
}) => {
  const cleanSlug = useMemo(
    () => String(activeSlug || getActivePartnershipSlug()).trim().toLowerCase(),
    [activeSlug]
  );

  const [activeDoc, setActiveDoc] = useState<
    "ARTICLES" | "SHAREHOLDERS_AGREEMENT" | "MANAGER_RESOLUTION" | "LEASE" | "PARTNER_REGISTER"
  >("ARTICLES");

  const [dbPartners, setDbPartners] = useState<PartnershipPartner[]>([]);
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [fiscalYears, setFiscalYears] = useState<PartnershipFiscalYear[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inFlightRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Body scroll lock cleanup
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
    };
  }, [isOpen]);

  const loadFromSupabase = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setErrorMessage(null);
    try {
      const [pRes, cRes, fyRes] = await Promise.all([
        sharedSupabaseClient
          .from("partnership_partners")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("join_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_capital_entries")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("fiscal_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_fiscal_years")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("fiscal_year", { ascending: true }),
      ]);
      if (pRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب الشركاء للوثائق", pRes.error));
      }
      if (cRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب مساهمات رأس المال", cRes.error));
      }
      if (fyRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب السنوات المالية", fyRes.error));
      }
      if (!isMountedRef.current) return;
      const sorted = ((pRes.data || []) as PartnershipPartner[]).sort((a, b) => {
        if ((a.join_year || 0) !== (b.join_year || 0)) {
          return (a.join_year || 0) - (b.join_year || 0);
        }
        return Number(b.shares || 0) - Number(a.shares || 0);
      });
      setDbPartners(sorted);
      setCapitalEntries((cRes.data || []) as PartnershipCapitalEntry[]);
      setFiscalYears((fyRes.data || []) as PartnershipFiscalYear[]);
    } catch (err) {
      if (!isMountedRef.current) return;
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      inFlightRef.current = false;
      if (isMountedRef.current) setLoading(false);
    }
  }, [cleanSlug]);

  useEffect(() => {
    if (!isOpen) return;
    void loadFromSupabase();
  }, [isOpen, loadFromSupabase]);

  const { docRows, totalShares, totalEquityCapital, totalLoans, managingPartner, landlordPartner, annualRent } =
    useMemo(() => {
      const active = dbPartners.filter((p) => p.is_active !== false);
      const sharesSum = active.reduce((s, p) => s + Number(p.shares || 0), 0);

      const eqMap = new Map<string, number>();
      const lnMap = new Map<string, number>();
      const prepaidSet = new Set<string>();
      let eqTotal = 0;
      let lnTotal = 0;

      for (const c of capitalEntries) {
        const key = String(c.partner_name || "").trim().replace(/\s+/g, " ");
        const amt = Number(c.amount || 0);
        const type = String(c.entry_type || "").toLowerCase();
        if (type === "partner_loan") {
          lnTotal += amt;
          lnMap.set(key, (lnMap.get(key) || 0) + amt);
        } else {
          eqTotal += amt;
          eqMap.set(key, (eqMap.get(key) || 0) + amt);
          if (type === "prepaid_rent" || type === "in_kind") {
            prepaidSet.add(key);
          }
        }
      }

      const rows: DocPartnerRow[] = dbPartners.map((p, idx) => {
        const key = String(p.name || "").trim().replace(/\s+/g, " ");
        const shares = Number(p.shares || 0);
        const sharePercent = sharesSum > 0 ? (shares / sharesSum) * 100 : 0;
        const isPrepaid = prepaidSet.has(key) || isSalimPartnerName(p.name);
        return {
          num: idx + 1,
          name: p.name,
          role: isBadrPartnerName(p.name) ? "شريك مدير" : "شريك",
          shares,
          sharePercent,
          capital: eqMap.get(key) || 0,
          loan: lnMap.get(key) || 0,
          type: isPrepaid ? "عيني (إيجار مقدم)" : Number(p.join_year) === 2022 ? "تأسيسي نقدي" : "نقدي",
          joinYear: Number(p.join_year || 0),
        };
      });

      const latestFy = fiscalYears[fiscalYears.length - 1];
      return {
        docRows: rows,
        totalShares: sharesSum,
        totalEquityCapital: eqTotal,
        totalLoans: lnTotal,
        managingPartner: rows.find((r) => isBadrPartnerName(r.name)) || rows[0] || null,
        landlordPartner: rows.find((r) => isSalimPartnerName(r.name)) || null,
        annualRent: Number(latestFy?.rent_expense || 0),
      };
    }, [dbPartners, capitalEntries, fiscalYears]);

  if (!isOpen) return null;

  const tenant = TenantIsolationService.getActiveTenantDetails();
  const companyName = tenant?.nameAr || "المنشأة النشطة";
  const today = new Date().toLocaleDateString("ar-YE");

  const documents = [
    { id: "ARTICLES", label: "عقد التأسيس (Articles of Association)", icon: FileText },
    { id: "SHAREHOLDERS_AGREEMENT", label: "اتفاقية الشركاء (Shareholders Agreement)", icon: Handshake },
    { id: "MANAGER_RESOLUTION", label: "قرار تعيين المدير (Manager Resolution)", icon: Briefcase },
    { id: "LEASE", label: "عقد إيجار المحل (Lease Agreement)", icon: Building },
    { id: "PARTNER_REGISTER", label: "سجل الشركاء (Partner Register)", icon: Users },
  ] as const;

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="وثائق الشراكة القانونية"
    >
      <div className="bg-white text-slate-900 w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden my-8 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0A192F] text-white print:hidden border-b border-[#C9A227]/40">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#C9A227]/20 text-[#C9A227] rounded-xl">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold">حزمة الوثائق القانونية للشراكة</h2>
              <p className="text-xs text-slate-300">
                بيانات حيّة من Supabase ({cleanSlug}) — {docRows.length} شريك · {totalShares} سهم
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadFromSupabase()}
              disabled={loading}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer disabled:opacity-50"
              title="تحديث من Supabase"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => onClose()}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-center gap-2 print:hidden"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto flex flex-col md:flex-row overscroll-contain">
          {/* Sidebar */}
          <div className="w-full md:w-64 bg-slate-50 border-b md:border-b-0 md:border-l border-slate-200 p-3 print:hidden">
            <p className="text-xs font-bold text-slate-500 mb-2 px-2">اختر الوثيقة للطباعة:</p>
            <div className="space-y-1">
              {documents.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setActiveDoc(doc.id)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-all text-right cursor-pointer ${
                    activeDoc === doc.id
                      ? "bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/60"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <doc.icon className="w-4 h-4 shrink-0" />
                  <span>{doc.label}</span>
                </button>
              ))}
            </div>

            <div className="mt-6 p-3 bg-amber-50 border border-amber-200 rounded-xl">
              <p className="text-[11px] text-amber-800 font-bold mb-1 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> ملاحظة:
              </p>
              <p className="text-[10px] text-amber-700 leading-relaxed">
                جميع أسماء الشركاء والأسهم والمبالغ تُجلب مباشرةً من قاعدة البيانات Supabase. يُنصح بمراجعة مستشار قانوني قبل التوقيع النهائي.
              </p>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 p-6 md:p-8 overflow-y-auto bg-white" id="printable-partnership-docs">
            {loading ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                جاري تحميل بيانات الشركاء من Supabase...
              </div>
            ) : (
              <>
                {activeDoc === "ARTICLES" && (
                  <div className="space-y-5 text-right" dir="rtl">
                    <div className="text-center border-b-2 border-slate-900 pb-4">
                      <h1 className="text-xl font-black">{companyName}</h1>
                      <h2 className="text-base font-bold mt-2 text-blue-900">عقد التأسيس (Articles of Association)</h2>
                      <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                    </div>
                    <div className="space-y-3 text-sm leading-relaxed">
                      <h3 className="font-bold text-blue-900">البند الأول: رأس المال والشركاء</h3>
                      <p>
                        يبلغ إجمالي رأس المال المدفوع للشركة{" "}
                        <strong className="font-mono">{formatYER(totalEquityCapital)} ريال يمني</strong>{" "}
                        موزعاً على <strong>{docRows.length} شركاء</strong> بإجمالي{" "}
                        <strong className="font-mono">{totalShares} سهم</strong>.
                        {totalLoans > 0 && (
                          <>
                            {" "}كما توجد قروض شركاء منفصلة خارج رأس المال بقيمة{" "}
                            <strong className="font-mono">{formatYER(totalLoans)} ريال يمني</strong>.
                          </>
                        )}
                      </p>
                      <h3 className="font-bold text-blue-900">البند الثاني: الإدارة والتوقيع</h3>
                      <p>
                        تُدار الشركة بواسطة{" "}
                        <strong>{managingPartner?.name || "الشريك المدير المعتمد"}</strong> وفق الصلاحيات المعتمدة من الجمعية العمومية.
                      </p>
                      <h3 className="font-bold text-blue-900">البند الثالث: توزيع الأرباح</h3>
                      <p>توزع الأرباح الصافية على الشركاء بنسبة عدد الأسهم المملوكة لكل شريك بعد خصم المصروفات والمسحوبات المعتمدة.</p>
                    </div>
                  </div>
                )}

                {activeDoc === "SHAREHOLDERS_AGREEMENT" && (
                  <div className="space-y-5 text-right" dir="rtl">
                    <div className="text-center border-b-2 border-slate-900 pb-4">
                      <h1 className="text-xl font-black">{companyName}</h1>
                      <h2 className="text-base font-bold mt-2 text-blue-900">اتفاقية الشركاء (Shareholders Agreement)</h2>
                      <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                    </div>
                    <div className="space-y-3 text-sm leading-relaxed">
                      <h3 className="font-bold text-blue-900">أطراف الاتفاقية ({docRows.length} شركاء):</h3>
                      <ul className="list-disc list-inside mr-4 space-y-1 text-xs">
                        {docRows.map((p) => (
                          <li key={p.num}>
                            <strong>{p.name}</strong> — {p.shares} سهم ({formatPercent(p.sharePercent)}) — مساهمة{" "}
                            <span className="font-mono">{formatYER(p.capital)}</span> ر.ي ({p.type})
                            {p.loan > 0 ? ` — دين منفصل: ${formatYER(p.loan)} ر.ي` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {activeDoc === "MANAGER_RESOLUTION" && (
                  <div className="space-y-5 text-right" dir="rtl">
                    <div className="text-center border-b-2 border-slate-900 pb-4">
                      <h1 className="text-xl font-black">{companyName}</h1>
                      <h2 className="text-base font-bold mt-2 text-blue-900">قرار الجمعية العمومية بتعيين المدير</h2>
                      <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                    </div>
                    <p className="text-sm leading-relaxed">
                      بناءً على اجتماع الجمعية العمومية للشركاء ({docRows.length} شركاء / {totalShares} سهم)، تم تعيين{" "}
                      <strong>{managingPartner?.name || "المدير التنفيذي"}</strong> مديراً تنفيذياً للشركة.
                    </p>
                  </div>
                )}

                {activeDoc === "LEASE" && (
                  <div className="space-y-5 text-right" dir="rtl">
                    <div className="text-center border-b-2 border-slate-900 pb-4">
                      <h1 className="text-xl font-black">عقد إيجار المحل التجاري</h1>
                      <h2 className="text-base font-bold mt-2 text-blue-900">Lease Agreement</h2>
                      <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                    </div>
                    <div className="space-y-3 text-sm leading-relaxed">
                      <p>
                        <strong>الطرف الأول (المالك):</strong>{" "}
                        {landlordPartner?.name || "غير محدد في السجل"}
                      </p>
                      <p>
                        <strong>الطرف الثاني (المستأجر):</strong> {companyName}
                        {managingPartner ? ` — ممثلة في ${managingPartner.name}` : ""}
                      </p>
                      {annualRent > 0 && (
                        <p>
                          <strong>قيمة الإيجار السنوي المسجل:</strong>{" "}
                          <span className="font-mono font-bold">{formatYER(annualRent)}</span> ريال يمني.
                        </p>
                      )}
                      {landlordPartner && landlordPartner.capital > 0 && (
                        <p>
                          <strong>المساهمة العينية المسجلة:</strong>{" "}
                          <span className="font-mono font-bold">{formatYER(landlordPartner.capital)}</span>{" "}
                          ريال يمني مقابل {landlordPartner.shares} سهم ({formatPercent(landlordPartner.sharePercent)}).
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {activeDoc === "PARTNER_REGISTER" && (
                  <div className="space-y-5 text-right" dir="rtl">
                    <div className="text-center border-b-2 border-slate-900 pb-4">
                      <h1 className="text-xl font-black">{companyName}</h1>
                      <h2 className="text-base font-bold mt-2 text-blue-900">سجل الشركاء الرسمي (من Supabase)</h2>
                      <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-slate-300 text-xs">
                        <thead className="bg-slate-200">
                          <tr>
                            <th className="border border-slate-300 p-2">#</th>
                            <th className="border border-slate-300 p-2">اسم الشريك</th>
                            <th className="border border-slate-300 p-2">نوع المساهمة</th>
                            <th className="border border-slate-300 p-2">الأسهم</th>
                            <th className="border border-slate-300 p-2">النسبة %</th>
                            <th className="border border-slate-300 p-2">رأس المال المدفوع</th>
                            <th className="border border-slate-300 p-2">دين منفصل</th>
                          </tr>
                        </thead>
                        <tbody>
                          {docRows.map((p) => (
                            <tr key={p.num}>
                              <td className="border border-slate-300 p-2 text-center font-mono">{p.num}</td>
                              <td className="border border-slate-300 p-2 font-bold">{p.name}</td>
                              <td className="border border-slate-300 p-2 text-center">{p.type}</td>
                              <td className="border border-slate-300 p-2 text-center font-mono">{p.shares}</td>
                              <td className="border border-slate-300 p-2 text-center font-mono font-bold">
                                {formatPercent(p.sharePercent)}
                              </td>
                              <td className="border border-slate-300 p-2 text-center font-mono">
                                {formatYER(p.capital)}
                              </td>
                              <td className="border border-slate-300 p-2 text-center font-mono">
                                {p.loan > 0 ? formatYER(p.loan) : "-"}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-slate-100 font-bold">
                            <td colSpan={3} className="border border-slate-300 p-2 text-center">
                              الإجمالي ({docRows.length} شركاء)
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono">{totalShares}</td>
                            <td className="border border-slate-300 p-2 text-center font-mono">100.00%</td>
                            <td className="border border-slate-300 p-2 text-center font-mono">
                              {formatYER(totalEquityCapital)}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono">
                              {formatYER(totalLoans)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="mt-8 pt-4 border-t border-slate-300 text-center text-[10px] text-slate-500 font-mono">
                  {companyName} ({cleanSlug}) | {today}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer Action */}
        <div className="px-6 py-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between print:hidden">
          <p className="text-xs text-slate-500">
            يمكنك طباعة الوثيقة الحالية أو حفظها كملف PDF مباشرةً.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onClose()}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition cursor-pointer"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={() => universalPrint("printable-partnership-docs")}
              className="px-5 py-2 rounded-xl text-xs font-bold text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] shadow-md transition flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الوثيقة الحالية</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
