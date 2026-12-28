import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ShieldCheck, AlertTriangle, Lock, FileText, Clock, ArrowRight, XCircle } from "lucide-react";
import { sharedSupabaseClient as supabase } from "../lib/supabaseClient";
import { isValidSecureToken } from "../utils/secureToken";
import { resolveSharedLinkToken, SharedLinkRecord } from "../services/sharedLinksService";
import {
  buildEncryptedLink,
  clearGeneralSessionKeys,
  getAppBySuite,
} from "../config/appRegistry";

export const SecureGatewayView: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const token = (searchParams.get("token") || searchParams.get("access_token") || "").trim();
  const isShareRoute = location.pathname.startsWith("/share");

  const [status, setStatus] = useState<
    "CHECKING" | "REDIRECTING" | "SHARED_DOC" | "SUSPENDED" | "INVALID"
  >("CHECKING");
  const [errorReason, setErrorReason] = useState<string>(
    "الرمز غير صالح أو منتهي الصلاحية"
  );
  const [tenantName, setTenantName] = useState<string>("");
  const [sharedDoc, setSharedDoc] = useState<SharedLinkRecord | null>(null);

  useEffect(() => {
    let active = true;
    let redirectTimer: ReturnType<typeof setTimeout> | null = null;

    const verifyAccessToken = async () => {
      if (!isValidSecureToken(token)) {
        if (active) {
          setErrorReason("الرمز غير صالح أو منتهي الصلاحية");
          setStatus("INVALID");
        }
        return;
      }

      // 1. إذا كان المسار /share نتحقق أولاً من روابط مشاركة المستندات المؤقتة
      if (isShareRoute) {
        const res = await resolveSharedLinkToken(token);
        if (!active) return;

        if (res.valid && res.record) {
          setSharedDoc(res.record);
          setStatus("SHARED_DOC");
          return;
        }

        setErrorReason(
          res.reason === "expired"
            ? "انتهت صلاحية رابط مشاركة المستند (المدة القصوى 7 أيام)"
            : "رابط غير صالح أو منتهي الصلاحية"
        );
        setStatus("INVALID");
        return;
      }

      // 2. البحث عن رمز دخول المنشأة في جدول tenants ثم جدول subscriptions
      let matchedSlug: string | null = null;
      let matchedNameAr: string = "";
      let matchedEntityType: string = "tenant";
      let resolvedIsActive: boolean | null = null;

      try {
        const { data: tenantRow, error: tenantErr } = await supabase
          .from("tenants")
          .select("tenant_slug, name_ar, access_token, is_active, entity_type")
          .eq("access_token", token)
          .maybeSingle();

        if (!tenantErr && tenantRow?.tenant_slug) {
          matchedSlug = String(tenantRow.tenant_slug).trim().toLowerCase();
          matchedNameAr = tenantRow.name_ar || "";
          matchedEntityType = String((tenantRow as any).entity_type || "tenant").trim().toLowerCase();
          if (typeof (tenantRow as any).is_active === "boolean") {
            resolvedIsActive = (tenantRow as any).is_active;
          }
        }
      } catch {
        // fallback check in subscriptions
      }

      if (!matchedSlug) {
        try {
          const { data: subRow, error: subErr } = await supabase
            .from("subscriptions")
            .select("tenant_slug, access_token")
            .eq("access_token", token)
            .maybeSingle();

          if (!subErr && subRow?.tenant_slug) {
            matchedSlug = String(subRow.tenant_slug).trim().toLowerCase();
          }
        } catch {
          // ignore
        }
      }

      if (!matchedSlug) {
        try {
          const { data: stateRow, error: stateErr } = await supabase
            .from("tenant_states")
            .select("tenant_slug, state_data")
            .filter("state_data->systemSettings->>access_token", "eq", token)
            .maybeSingle();

          if (!stateErr && stateRow?.tenant_slug) {
            matchedSlug = String(stateRow.tenant_slug).trim().toLowerCase();
            matchedNameAr =
              (stateRow.state_data as any)?.systemSettings?.companyNameAr || matchedNameAr;
          }
        } catch {
          // ignore
        }
      }

      // فحص حالة التفعيل (tenants.is_active كمرجع أساسي ثم pharmacy_settings.is_active كمرجع احتياطي)
      if (matchedSlug && (resolvedIsActive === null || !matchedNameAr)) {
        try {
          const { data: tenantStatusRow } = await supabase
            .from("tenants")
            .select("name_ar, is_active")
            .eq("tenant_slug", matchedSlug)
            .maybeSingle();

          if (
            !matchedNameAr &&
            tenantStatusRow?.name_ar &&
            String(tenantStatusRow.name_ar).trim() !== matchedSlug
          ) {
            matchedNameAr = String(tenantStatusRow.name_ar).trim();
          }
          if (resolvedIsActive === null && typeof (tenantStatusRow as any)?.is_active === "boolean") {
            resolvedIsActive = (tenantStatusRow as any).is_active;
          }
        } catch {
          // ignore
        }

        if (resolvedIsActive === null || !matchedNameAr) {
          try {
            const { data: phRow } = await supabase
              .from("pharmacy_settings")
              .select("pharmacy_name, is_active")
              .eq("tenant_slug", matchedSlug)
              .maybeSingle();

            if (
              !matchedNameAr &&
              phRow?.pharmacy_name &&
              String(phRow.pharmacy_name).trim() !== matchedSlug
            ) {
              matchedNameAr = String(phRow.pharmacy_name).trim();
            }
            if (resolvedIsActive === null && typeof (phRow as any)?.is_active === "boolean") {
              resolvedIsActive = (phRow as any).is_active;
            }
          } catch {
            // ignore
          }
        }
      }

      if (matchedSlug && resolvedIsActive === false && active) {
        setTenantName(matchedNameAr || matchedSlug);
        setStatus("SUSPENDED");
        return;
      }

      if (matchedSlug && active) {
        const matchedApp = getAppBySuite(matchedEntityType);
        if (matchedApp && matchedApp.entityType !== "tenant") {
          clearGeneralSessionKeys();
          if (matchedNameAr && matchedNameAr.trim() !== matchedSlug) {
            setTenantName(matchedNameAr.trim());
          }
          const urlBranch = (searchParams.get("branch") || "main").trim() || "main";
          const suiteUrl = buildEncryptedLink(matchedApp.entityType, matchedSlug, urlBranch, token);
          setStatus("REDIRECTING");
          redirectTimer = setTimeout(() => {
            if (!active) return;
            navigate(suiteUrl, { replace: true });
          }, 350);
          return;
        }

        try {
          localStorage.setItem("medo_active_tenant_slug", matchedSlug);
          localStorage.setItem("active_tenant", matchedSlug);
          localStorage.setItem("mdo_active_tenant", matchedSlug);
          localStorage.removeItem("medo_last_tenant");
          sessionStorage.setItem("medo_tenant_session", matchedSlug);
          if (matchedNameAr && matchedNameAr.trim() !== matchedSlug) {
            localStorage.setItem("medo_active_tenant_name", matchedNameAr.trim());
            setTenantName(matchedNameAr.trim());
          }
        } catch {
          // ignore storage quota errors
        }

        setStatus("REDIRECTING");
        redirectTimer = setTimeout(() => {
          if (!active) return;
          navigate("/erp", { replace: true });
        }, 450);
        return;
      }

      // 3. في حال لم يكن رمز منشأة، نفحص إن كان رابط مشاركة مستند مؤقتاً
      const docRes = await resolveSharedLinkToken(token);
      if (!active) return;

      if (docRes.valid && docRes.record) {
        setSharedDoc(docRes.record);
        setStatus("SHARED_DOC");
        return;
      }

      setErrorReason("الرمز غير صالح أو منتهي الصلاحية");
      setStatus("INVALID");
    };

    void verifyAccessToken();
    return () => {
      active = false;
      if (redirectTimer) clearTimeout(redirectTimer);
    };
  }, [token, isShareRoute, navigate]);

  const docTypeLabel = (type: SharedLinkRecord["document_type"]) => {
    switch (type) {
      case "INVOICE":
        return "فاتورة مالية معتمدة";
      case "VOUCHER":
        return "سند قبض / صرف مالي";
      case "STATEMENT":
        return "كشف حساب معتمد";
      default:
        return "مستند مالي";
    }
  };

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden bg-[#0A192F] text-slate-100 flex flex-col p-4 font-sans"
      dir="rtl"
    >
      <div className="w-full max-w-lg my-auto mx-auto bg-[#112240] border border-[#1E3A5F] rounded-3xl p-8 shadow-2xl text-center space-y-6">
        {status === "CHECKING" && (
          <>
            <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center">
              <Lock className="w-8 h-8 text-blue-400" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white mb-2">
                جاري التحقق من رمز الدخول المشفر...
              </h1>
              <p className="text-sm text-slate-400">
                يتم فحص صلاحية الرابط الآمن وربط الجلسة بالمنشأة المعتمدة.
              </p>
            </div>
            <div className="w-8 h-8 mx-auto border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
          </>
        )}

        {status === "REDIRECTING" && (
          <>
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <ShieldCheck className="w-8 h-8 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white mb-2">
                تم التحقق بنجاح {tenantName ? `— ${tenantName}` : ""}
              </h1>
              <p className="text-sm text-emerald-300">
                جاري تحويلك الآن إلى بوابة النظام المحاسبي الآمنة...
              </p>
            </div>
          </>
        )}

        {status === "SHARED_DOC" && sharedDoc && (
          <div className="text-right space-y-5">
            <div className="flex items-center gap-3 border-b border-[#1E3A5F] pb-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <FileText className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <h1 className="text-lg font-black text-white">
                  مستند مشارك وموثق عبر MeDo ERP
                </h1>
                <p className="text-xs text-emerald-400 font-bold">
                  رابط مؤقت محمي برمز وصول مشفر
                </p>
              </div>
            </div>

            <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-2xl p-4 space-y-2.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">نوع المستند:</span>
                <span className="font-bold text-white">{docTypeLabel(sharedDoc.document_type)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">رقم المستند المرجعي:</span>
                <span className="font-mono font-bold text-amber-400">{sharedDoc.document_id}</span>
              </div>
              {sharedDoc.metadata?.partyName && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">الجهة / الطرف:</span>
                  <span className="font-bold text-slate-200">{String(sharedDoc.metadata.partyName)}</span>
                </div>
              )}
              {sharedDoc.metadata?.totalFormatted && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">المبلغ الإجمالي:</span>
                  <span className="font-black text-emerald-400 tabular-nums">
                    {String(sharedDoc.metadata.totalFormatted)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-[#1E3A5F]/60 text-xs">
                <span className="text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>تاريخ انتهاء الرابط:</span>
                </span>
                <span className="font-mono text-slate-300">
                  {new Date(sharedDoc.expires_at).toLocaleDateString("ar-YE")}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <Link
                to="/"
                className="px-5 py-2.5 rounded-xl bg-[#0057D2] hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-2"
              >
                <span>العودة إلى بوابة MeDo ERP</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {status === "SUSPENDED" && (
          <>
            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center">
              <XCircle className="w-8 h-8 text-rose-400" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white mb-2">
                هذه المنشأة موقوفة حالياً {tenantName ? `— ${tenantName}` : ""}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                تم إيقاف حساب المنشأة مؤقتاً من إدارة المنصة. يرجى التواصل مع الإدارة العليا لإعادة التفعيل.
              </p>
            </div>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] rounded-xl font-black text-sm transition"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للصفحة الرئيسية</span>
            </Link>
          </>
        )}

        {status === "INVALID" && (
          <>
            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-rose-400" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white mb-2">{errorReason}</h1>
              <p className="text-sm text-slate-400 leading-relaxed">
                تعذر التحقق من رمز الوصول. يرجى التأكد من صحة الرابط المرسل أو طلب رابط دخول جديد من إدارة المنصة.
              </p>
            </div>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#0057D2] hover:bg-blue-600 text-white rounded-xl font-bold text-sm"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للصفحة الرئيسية</span>
            </Link>
          </>
        )}
      </div>
    </div>
  );
};

export default SecureGatewayView;
