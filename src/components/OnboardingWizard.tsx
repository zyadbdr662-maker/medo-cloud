import React, { useState, useRef, useEffect } from "react";
import {
  Building2,
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Upload,
  FileText,
  Coins,
  Calendar,
  Receipt,
  Phone,
  Mail,
  Briefcase,
  MapPin,
  Loader2,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import { MeDoLogo } from "./MeDoLogo";
import { supabase, sharedSupabaseClient } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import {
  DEFAULT_SYSTEM_SETTINGS,
  loadERPState,
  saveERPState,
} from "../services/erpStorage";
import { CurrencyCode, SystemSettings } from "../types/erp";

interface OnboardingWizardProps {
  isOpen: boolean;
  companyName: string;
  systemSettings?: Partial<SystemSettings>;
  onUpdateSystemSettings?: (settings: SystemSettings) => void;
  onComplete: (data: {
    commercialRegister: string;
    taxNumber: string;
    phone: string;
    address: string;
    currency: string;
    importedAccounts?: any[];
  }) => void;
}

const STEP_META = [
  { id: 1, label: "الترحيب" },
  { id: 2, label: "بيانات المنشأة" },
  { id: 3, label: "الإعدادات المالية" },
  { id: 4, label: "التهيئة النهائية" },
];

const ACTIVITY_OPTIONS = [
  "التجارة العامة والتجزئة",
  "المقاولات والإنشاءات",
  "الخدمات اللوجستية والنقل",
  "الصيدليات والمستلزمات الطبية",
  "المطاعم والضيافة",
  "الخدمات والاستشارات المهنية",
  "التصنيع والإنتاج",
  "أخرى",
];

const CURRENCY_LABELS: Record<string, string> = {
  YER_SANAA: "ريال يمني - صنعاء (YER)",
  YER_ADEN: "ريال يمني - عدن (YER)",
  SAR: "ريال سعودي (SAR)",
  USD: "دولار أمريكي (USD)",
};

const TAX_SYSTEM_LABELS: Record<string, string> = {
  VAT_15: "خاضع لضريبة القيمة المضافة 15% (ZATCA)",
  VAT_5: "خاضع لضريبة المبيعات 5%",
  EXEMPT: "معفى من الضريبة (0%)",
};

function resolveActiveTenantSlug(): string {
  try {
    const fromService =
      TenantIsolationService.resolveActiveTenant() ||
      TenantIsolationService.getActiveTenant();
    if (fromService && fromService.trim()) {
      return fromService.trim();
    }
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    const stored =
      localStorage.getItem("medo_active_tenant_slug") ||
      localStorage.getItem("active_tenant") ||
      localStorage.getItem("mdo_active_tenant") ||
      sessionStorage.getItem("medo_tenant_session") ||
      "";
    if (stored.trim()) return stored.trim();
  }
  return "";
}

function readCachedTenantSettings(slug: string): Record<string, any> {
  if (typeof window === "undefined" || !slug) return {};
  try {
    const raw = localStorage.getItem(`medo_tenant_settings_${slug}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const { _savedAt: _ignored, ...clean } = parsed;
    return clean;
  } catch {
    return {};
  }
}

function readCachedFiscalPeriod(slug: string): Record<string, any> {
  if (typeof window === "undefined" || !slug) return {};
  try {
    const raw = localStorage.getItem(`medo_fiscal_period_${slug}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function isMissingColumnError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("column") ||
    msg.includes("schema cache")
  );
}

function isNetworkOrPlaceholderError(err: any): boolean {
  if (!err) return false;
  const msg = String(err.message || "").toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("fetch failed") ||
    msg.includes("load failed") ||
    msg.includes("err_name_not_resolved")
  );
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  isOpen,
  companyName,
  systemSettings,
  onUpdateSystemSettings,
  onComplete,
}) => {
  const [step, setStep] = useState(1);
  const [annualGate, setAnnualGate] = useState<"checking" | "show" | "suppress">("checking");
  const currentYear = new Date().getFullYear();

  // بوابة الظهور السنوي (مرة كل 365 يوماً) عبر tenant_welcome_state مع عزل tenant_slug
  useEffect(() => {
    if (!isOpen) {
      setAnnualGate("checking");
      return;
    }

    let cancelled = false;
    const checkAnnualWelcomeGate = async () => {
      const activeSlug = resolveActiveTenantSlug();
      if (!activeSlug) {
        if (!cancelled) setAnnualGate("show");
        return;
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const nextDueIso = new Date(nowMs + 365 * 24 * 60 * 60 * 1000).toISOString();

      try {
        const { data: row, error } = await sharedSupabaseClient
          .from("tenant_welcome_state")
          .select("last_shown_at, next_due_at")
          .eq("tenant_slug", activeSlug)
          .maybeSingle();

        if (cancelled) return;

        if (!error && row?.next_due_at) {
          const dueMs = new Date(row.next_due_at).getTime();
          if (Number.isFinite(dueMs) && dueMs > nowMs) {
            try {
              localStorage.removeItem("medo_is_new_user");
              localStorage.setItem("medo_first_login_welcome", "done");
            } catch {
              // ignore storage errors
            }
            setAnnualGate("suppress");
            return;
          }
        }

        if (!error) {
          const payload: Record<string, any> = {
            tenant_slug: activeSlug,
            last_shown_at: nowIso,
            next_due_at: nextDueIso,
          };
          if (!row) {
            payload.first_activated_at = nowIso;
          }
          await sharedSupabaseClient
            .from("tenant_welcome_state")
            .upsert(payload, { onConflict: "tenant_slug" });
        }

        if (!cancelled) setAnnualGate("show");
      } catch {
        if (!cancelled) setAnnualGate("show");
      }
    };

    void checkAnnualWelcomeGate();

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const [formData, setFormData] = useState({
    companyNameAr:
      companyName && companyName !== "عميلنا العزيز" ? companyName : "",
    activity: "التجارة العامة والتجزئة",
    phone: "",
    email: "",
    commercialRegister: "",
    taxNumber: "",
    address: "",
    currency: "YER_SANAA",
    fiscalYearStart: `${currentYear}-01-01`,
    taxSystem: "VAT_15",
  });

  const hasUserEditedRef = useRef(false);

  const updateFormField = <K extends keyof typeof formData>(
    key: K,
    value: (typeof formData)[K]
  ) => {
    hasUserEditedRef.current = true;
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  // مزامنة القيم الافتراضية والمحفوظة من التخزين المحلي والسحابة عند فتح المعالج
  useEffect(() => {
    if (!isOpen) return;
    let isCancelled = false;
    hasUserEditedRef.current = false;

    const slug = resolveActiveTenantSlug();
    const cachedSettings = readCachedTenantSettings(slug);
    const cachedFiscal = readCachedFiscalPeriod(slug);
    let localSettings: Record<string, any> = {};
    try {
      const localState = loadERPState(slug || undefined);
      localSettings = (localState?.systemSettings as any) || {};
    } catch {
      localSettings = {};
    }

    const propSettings = (systemSettings || {}) as Record<string, any>;
    const fallbackCompany =
      companyName && companyName !== "عميلنا العزيز" ? companyName : "";

    const pickText = (...values: Array<string | undefined | null>) => {
      for (const v of values) {
        if (typeof v === "string" && v.trim() !== "") return v.trim();
      }
      return "";
    };

    const hydratedTaxSystem =
      cachedSettings.taxSystem ||
      cachedFiscal.taxSystem ||
      propSettings.taxSystem ||
      localSettings.taxSystem ||
      (propSettings.taxRate === 5 || cachedSettings.taxRate === 5
        ? "VAT_5"
        : propSettings.taxRate === 0 || cachedSettings.taxRate === 0
        ? "EXEMPT"
        : "VAT_15");

    setFormData((prev) => ({
      ...prev,
      companyNameAr:
        pickText(
          cachedSettings.companyNameAr,
          propSettings.companyNameAr,
          fallbackCompany,
          localSettings.companyNameAr
        ) || prev.companyNameAr,
      activity:
        pickText(
          cachedSettings.activity,
          propSettings.activity,
          localSettings.activity
        ) || prev.activity,
      phone:
        pickText(
          cachedSettings.phone,
          propSettings.phone,
          localSettings.phone
        ) || prev.phone,
      email:
        pickText(
          cachedSettings.email,
          propSettings.email,
          localSettings.email
        ) || prev.email,
      commercialRegister:
        pickText(
          cachedSettings.commercialRegister,
          propSettings.commercialRegister,
          localSettings.commercialRegister
        ) || prev.commercialRegister,
      taxNumber:
        pickText(
          cachedSettings.taxNumber,
          propSettings.taxNumber,
          localSettings.taxNumber
        ) || prev.taxNumber,
      address:
        pickText(
          cachedSettings.address,
          propSettings.address,
          localSettings.address
        ) || prev.address,
      currency:
        pickText(
          cachedSettings.baseCurrency,
          cachedFiscal.baseCurrency,
          propSettings.baseCurrency,
          localSettings.baseCurrency
        ) || prev.currency,
      fiscalYearStart:
        pickText(
          cachedSettings.fiscalYearStart,
          cachedFiscal.fiscalYearStart,
          propSettings.fiscalYearStart,
          localSettings.fiscalYearStart
        ) || prev.fiscalYearStart,
      taxSystem: hydratedTaxSystem || prev.taxSystem,
    }));

    // جلب أحدث نسخة من Supabase لضمان بقاء الإعدادات بعد F5 حتى لو فُتح المعالج تلقائياً
    if (slug) {
      (async () => {
        try {
          const [tenantRes, stateRes] = await Promise.all([
            supabase
              .from("tenants")
              .select("*")
              .eq("tenant_slug", slug)
              .maybeSingle(),
            supabase
              .from("tenant_states")
              .select("state_data")
              .eq("tenant_slug", slug)
              .maybeSingle(),
          ]);

          if (isCancelled || hasUserEditedRef.current) return;

          const tenantRow: any =
            !tenantRes.error && tenantRes.data ? tenantRes.data : null;
          const cloudSettings: Record<string, any> =
            !stateRes.error &&
            stateRes.data?.state_data &&
            typeof stateRes.data.state_data === "object"
              ? stateRes.data.state_data.systemSettings || {}
              : {};

          if (!tenantRow && Object.keys(cloudSettings).length === 0) return;

          const cloudTaxSystem =
            cloudSettings.taxSystem ||
            (cloudSettings.taxRate === 5
              ? "VAT_5"
              : cloudSettings.taxRate === 0
              ? "EXEMPT"
              : undefined);

          setFormData((prev) => ({
            ...prev,
            companyNameAr:
              pickText(
                cloudSettings.companyNameAr,
                tenantRow?.name_ar,
                prev.companyNameAr
              ) || prev.companyNameAr,
            activity:
              pickText(
                cloudSettings.activity,
                tenantRow?.activity,
                prev.activity
              ) || prev.activity,
            phone:
              pickText(
                cloudSettings.phone,
                tenantRow?.phone,
                prev.phone
              ) || prev.phone,
            email:
              pickText(
                cloudSettings.email,
                tenantRow?.email,
                prev.email
              ) || prev.email,
            commercialRegister:
              pickText(
                cloudSettings.commercialRegister,
                tenantRow?.commercial_reg,
                prev.commercialRegister
              ) || prev.commercialRegister,
            taxNumber:
              pickText(
                cloudSettings.taxNumber,
                tenantRow?.tax_number,
                prev.taxNumber
              ) || prev.taxNumber,
            address:
              pickText(
                cloudSettings.address,
                tenantRow?.address,
                prev.address
              ) || prev.address,
            currency:
              pickText(cloudSettings.baseCurrency, prev.currency) ||
              prev.currency,
            fiscalYearStart:
              pickText(cloudSettings.fiscalYearStart, prev.fiscalYearStart) ||
              prev.fiscalYearStart,
            taxSystem: cloudTaxSystem || prev.taxSystem,
          }));
        } catch {
          // ignore offline hydration error
        }
      })();
    }

    return () => {
      isCancelled = true;
    };
  }, [isOpen, companyName, systemSettings]);

  // حالات استيراد ملف الحسابات والحفظ
  const [isImporting, setIsImporting] = useState(false);
  const [importedData, setImportedData] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen || annualGate !== "show") return null;

  const progressPercent = Math.round((step / 4) * 100);

  const handleNext = () => {
    setErrorMessage(null);
    if (step === 2 && !formData.companyNameAr.trim()) {
      setErrorMessage("يرجى إدخال اسم المنشأة للمتابعة.");
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handlePrev = () => {
    setErrorMessage(null);
    setStep((s) => Math.max(1, s - 1));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setIsImporting(true);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const csvText = event.target?.result as string;
        const rows = csvText
          .split("\n")
          .map((row) =>
            row.split(/[;,](?![^"]*"(?:(?:[^"]*"){2})*[^"]*$)/)
          );

        const parsedData = rows
          .slice(1)
          .filter((row) => row.length >= 2 && row[0].trim() !== "")
          .map((row) => ({
            code: row[0]?.replace(/"/g, "").trim(),
            nameAr: row[1]?.replace(/"/g, "").trim(),
            nature: row[2]?.replace(/"/g, "").trim() || "DEBIT",
          }));

        setImportedData(parsedData);
      } catch {
        setErrorMessage(
          "حدث خطأ أثناء قراءة الملف. يرجى التأكد من صحة صيغة ملف CSV."
        );
      } finally {
        setIsImporting(false);
      }
    };
    reader.readAsText(file);
  };

  const handleFinish = async () => {
    if (isSaving) return;
    setErrorMessage(null);
    setSaveMessage(null);

    if (!formData.companyNameAr.trim()) {
      setErrorMessage("يرجى إدخال اسم المنشأة قبل الحفظ.");
      return;
    }

    setIsSaving(true);

    const activeSlug = resolveActiveTenantSlug();
    const savedAt = new Date().toISOString();

    const parsedYear =
      Number((formData.fiscalYearStart || "").split("-")[0]) || currentYear;
    const fiscalYearEnd = `${parsedYear}-12-31`;
    const taxRate =
      formData.taxSystem === "VAT_15"
        ? 15
        : formData.taxSystem === "VAT_5"
        ? 5
        : 0;

    const currentLocalState = loadERPState(activeSlug || undefined);
    const cachedSettings = readCachedTenantSettings(activeSlug);

    const mergedSystemSettings = {
      ...DEFAULT_SYSTEM_SETTINGS,
      ...(currentLocalState?.systemSettings || {}),
      ...(systemSettings || {}),
      ...cachedSettings,
      companyNameAr:
        formData.companyNameAr.trim() ||
        (companyName !== "عميلنا العزيز" ? companyName : "") ||
        "المنشأة",
      activity: formData.activity,
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      commercialRegister: formData.commercialRegister.trim(),
      taxNumber: formData.taxNumber.trim(),
      address: formData.address.trim(),
      baseCurrency: formData.currency as CurrencyCode,
      fiscalYearStart: formData.fiscalYearStart || `${currentYear}-01-01`,
      fiscalYearEnd,
      taxRate,
      taxSystem: formData.taxSystem,
      onboardingCompleted: true,
    };

    const updatedCurrencies = (currentLocalState?.currencies || []).map(
      (c: any) =>
        c.code === formData.currency
          ? { ...c, isDefault: true }
          : { ...c, isDefault: false }
    );

    const persistLocalBackup = (targetSlug: string) => {
      try {
        const latestLocal = loadERPState(targetSlug || undefined);
        const latestCurrencies = (latestLocal?.currencies || updatedCurrencies).map(
          (c: any) =>
            c.code === formData.currency
              ? { ...c, isDefault: true }
              : { ...c, isDefault: false }
        );
        saveERPState(
          {
            ...latestLocal,
            currencies: latestCurrencies,
            selectedDisplayCurrency: formData.currency as CurrencyCode,
            systemSettings: {
              ...(latestLocal?.systemSettings || {}),
              ...mergedSystemSettings,
            } as SystemSettings,
          },
          targetSlug || undefined
        );
        if (targetSlug) {
          localStorage.setItem(
            `medo_tenant_settings_${targetSlug}`,
            JSON.stringify({ ...mergedSystemSettings, _savedAt: savedAt })
          );
          localStorage.setItem(
            `medo_fiscal_period_${targetSlug}`,
            JSON.stringify({
              fiscalYearStart: mergedSystemSettings.fiscalYearStart,
              fiscalYearEnd,
              baseCurrency: mergedSystemSettings.baseCurrency,
              taxSystem: formData.taxSystem,
              taxRate,
              updatedAt: savedAt,
            })
          );
        }
        if (mergedSystemSettings.companyNameAr) {
          localStorage.setItem(
            "medo_active_tenant_name",
            mergedSystemSettings.companyNameAr
          );
        }
      } catch (storageErr) {
        console.warn("[OnboardingWizard] LocalStorage backup error:", storageErr);
      }
    };

    // 1. حفظ الإعدادات محلياً فوراً كنسخة احتياطية آمنة
    persistLocalBackup(activeSlug);

    // 2. تحديث جدول tenants و tenant_states في Supabase مع التحقق من الاستجابة والأخطاء
    const upsertTenantsWithFallback = async (slug: string) => {
      const fullPayload = {
        tenant_slug: slug,
        name_ar: mergedSystemSettings.companyNameAr,
        phone: mergedSystemSettings.phone,
        email: mergedSystemSettings.email,
        address: mergedSystemSettings.address,
        commercial_reg: mergedSystemSettings.commercialRegister,
        tax_number: mergedSystemSettings.taxNumber,
        activity: mergedSystemSettings.activity,
        updated_at: savedAt,
      };

      const firstAttempt = await supabase
        .from("tenants")
        .upsert(fullPayload, { onConflict: "tenant_slug" })
        .select("tenant_slug");

      if (!firstAttempt.error) return firstAttempt;

      if (isMissingColumnError(firstAttempt.error)) {
        const standardPayload = {
          tenant_slug: slug,
          name_ar: mergedSystemSettings.companyNameAr,
          phone: mergedSystemSettings.phone,
          email: mergedSystemSettings.email,
          address: mergedSystemSettings.address,
          updated_at: savedAt,
        };
        const secondAttempt = await supabase
          .from("tenants")
          .upsert(standardPayload, { onConflict: "tenant_slug" })
          .select("tenant_slug");

        if (!secondAttempt.error) return secondAttempt;

        if (isMissingColumnError(secondAttempt.error)) {
          return supabase
            .from("tenants")
            .upsert(
              {
                tenant_slug: slug,
                name_ar: mergedSystemSettings.companyNameAr,
                phone: mergedSystemSettings.phone,
                updated_at: savedAt,
              },
              { onConflict: "tenant_slug" }
            )
            .select("tenant_slug");
        }
        return secondAttempt;
      }

      return firstAttempt;
    };

    const syncTenantStatesToCloud = async (slug: string) => {
      const { data: existingStateRow, error: fetchStateError } = await supabase
        .from("tenant_states")
        .select("state_data")
        .eq("tenant_slug", slug)
        .maybeSingle();

      if (fetchStateError && !isNetworkOrPlaceholderError(fetchStateError)) {
        console.warn("[OnboardingWizard] tenant_states fetch warning:", fetchStateError);
      }

      const baseStateData =
        existingStateRow?.state_data &&
        typeof existingStateRow.state_data === "object"
          ? existingStateRow.state_data
          : currentLocalState || {};

      const baseCurrencies = Array.isArray(baseStateData.currencies)
        ? baseStateData.currencies.map((c: any) =>
            c.code === formData.currency
              ? { ...c, isDefault: true }
              : { ...c, isDefault: false }
          )
        : updatedCurrencies;

      const nextStateData = {
        ...baseStateData,
        currencies: baseCurrencies,
        selectedDisplayCurrency: formData.currency,
        systemSettings: {
          ...(baseStateData.systemSettings || {}),
          ...mergedSystemSettings,
        },
      };

      return supabase
        .from("tenant_states")
        .upsert(
          {
            tenant_slug: slug,
            state_data: nextStateData,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "tenant_slug" }
        )
        .select("tenant_slug");
    };

    if (activeSlug) {
      try {
        const tenantUpsertRes = await upsertTenantsWithFallback(activeSlug);
        if (tenantUpsertRes.error) {
          console.error(
            "[OnboardingWizard] tenants upsert failed:",
            tenantUpsertRes.error
          );
          if (!isNetworkOrPlaceholderError(tenantUpsertRes.error)) {
            setIsSaving(false);
            setErrorMessage(
              `تعذر حفظ بيانات المنشأة في قاعدة البيانات (tenants): ${tenantUpsertRes.error.message}. تأكد من تفعيل صلاحيات RLS في Supabase.`
            );
            return;
          }
        }

        const stateUpsertRes = await syncTenantStatesToCloud(activeSlug);
        if (stateUpsertRes.error) {
          console.error(
            "[OnboardingWizard] tenant_states upsert failed:",
            stateUpsertRes.error
          );
          if (!isNetworkOrPlaceholderError(stateUpsertRes.error)) {
            setIsSaving(false);
            setErrorMessage(
              `تعذر حفظ الإعدادات المالية في قاعدة البيانات (tenant_states): ${stateUpsertRes.error.message}`
            );
            return;
          }
        }
        // حفظ حالة الإعداد السنوي (setup_completed = true + next_due_at = now + 365 days)
        const nowDoneMs = Date.now();
        const nowDoneIso = new Date(nowDoneMs).toISOString();
        const nextDueDoneIso = new Date(nowDoneMs + 365 * 24 * 60 * 60 * 1000).toISOString();
        try {
          await sharedSupabaseClient
            .from("tenant_setup_data")
            .upsert(
              {
                tenant_slug: activeSlug,
                setup_completed: true,
                updated_at: nowDoneIso,
              },
              { onConflict: "tenant_slug" }
            );
        } catch {
          // ignore if table/column differs
        }
        try {
          await sharedSupabaseClient
            .from("tenant_welcome_state")
            .upsert(
              {
                tenant_slug: activeSlug,
                last_shown_at: nowDoneIso,
                next_due_at: nextDueDoneIso,
              },
              { onConflict: "tenant_slug" }
            );
        } catch {
          // ignore if table/column differs
        }
      } catch (err: any) {
        console.warn("[OnboardingWizard] Supabase sync error:", err);
        if (!isNetworkOrPlaceholderError(err)) {
          setIsSaving(false);
          setErrorMessage(
            `حدث خطأ أثناء الاتصال بالسحابة: ${err?.message || "يرجى المحاولة مرة أخرى"}`
          );
          return;
        }
      }
    }

    try {
      localStorage.removeItem("medo_is_new_user");
      localStorage.setItem("medo_first_login_welcome", "done");
    } catch {
      // ignore storage errors
    }

    onUpdateSystemSettings?.(mergedSystemSettings as unknown as SystemSettings);
    setSaveMessage("تم حفظ الإعدادات بنجاح في قاعدة البيانات والتخزين المحلي");

    window.setTimeout(() => {
      setIsSaving(false);
      onComplete({
        commercialRegister: formData.commercialRegister.trim(),
        taxNumber: formData.taxNumber.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        currency: formData.currency,
        importedAccounts: importedData,
      });

      window.dispatchEvent(
        new CustomEvent("tenant_settings_updated", {
          detail: {
            tenantSlug: activeSlug,
            systemSettings: mergedSystemSettings,
          },
        })
      );
      window.dispatchEvent(
        new CustomEvent("navigate_app_tab", { detail: "DASHBOARD" })
      );

      // حماية فورية لبيانات التخزين المحلي بعد تنفيذ onComplete في App.tsx
      window.setTimeout(() => {
        persistLocalBackup(activeSlug);
      }, 80);

      // حماية ثانية بعد انتهاء مهلة المزامنة التلقائية في App.tsx (2000ms) لمنع مسح الحقول الموسعة
      if (activeSlug) {
        window.setTimeout(async () => {
          persistLocalBackup(activeSlug);
          try {
            await syncTenantStatesToCloud(activeSlug);
          } catch {
            // ignore background sync
          }
        }, 2500);
      }
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-[9999] bg-[#0A192F]/95 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 font-sans overflow-y-auto"
      dir="rtl"
    >
      <div className="w-full max-w-2xl bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* رأس المعالج ومؤشر التقدم SAP Fiori */}
        <div className="bg-[#0A192F] px-5 sm:px-8 py-5 border-b border-[#1E3A8A]/60 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <MeDoLogo variant="cloud" className="h-11 w-11 rounded-xl bg-[#0A192F] p-0.5 border border-[#C9A227]/40 shrink-0" />
              <div>
                <h2 className="text-sm sm:text-base font-black text-white">
                  معالج التهيئة الأولية للمنشأة
                </h2>
                <p className="text-xs text-slate-400">
                  إعداد ملف المنشأة والنظام المالي وفق معايير SAP Fiori
                </p>
              </div>
            </div>
            <div className="text-left">
              <span className="text-xs font-bold text-[#C9A227] tabular-nums">
                الخطوة {step} من 4
              </span>
              <span className="text-xs text-slate-400 mr-2 font-mono tabular-nums">
                ({progressPercent}%)
              </span>
            </div>
          </div>

          {/* شريط التقدم (Progress Bar) */}
          <div className="w-full h-2 bg-[#112240] rounded-full overflow-hidden border border-[#1E3A8A]/50">
            <div
              className="h-full bg-[#C9A227] rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* مسار الخطوات الأربع */}
          <div className="grid grid-cols-4 gap-2 pt-1">
            {STEP_META.map((item) => {
              const isCompleted = step > item.id;
              const isActive = step === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col items-center text-center gap-1.5"
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs border transition-colors ${
                      isActive || isCompleted
                        ? "bg-[#C9A227] border-[#C9A227] text-[#0A192F]"
                        : "bg-[#112240] border-[#1E3A8A]/60 text-slate-400"
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      item.id
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-bold truncate max-w-full ${
                      isActive
                        ? "text-[#C9A227]"
                        : isCompleted
                        ? "text-slate-200"
                        : "text-slate-400"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* محتوى الخطوات */}
        <div className="p-5 sm:p-8 min-h-[380px] flex flex-col justify-center">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {saveMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm font-black flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{saveMessage}</span>
            </div>
          )}

          {/* الخطوة 1: الترحيب */}
          {step === 1 && (
            <div className="text-center space-y-5 animate-fadeIn">
              <div className="w-24 h-24 rounded-2xl bg-[#0A192F] border border-[#C9A227]/40 mx-auto flex items-center justify-center shadow-lg p-2">
                <MeDoLogo variant="cloud" className="h-20 w-20 rounded-xl" />
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-black text-white">
                  مرحباً بك في منظومة MeDo ERP
                </h1>
                <p className="text-slate-300 text-sm max-w-lg mx-auto leading-relaxed">
                  أهلاً بك في منصة{" "}
                  <strong className="text-[#C9A227]">
                    {formData.companyNameAr || companyName || "منشأتك"}
                  </strong>
                  . تم تجهيز بيئة العمل السحابية الخاصة بك؛ دعنا نكمل التهيئة
                  الأساسية في ثلاث خطوات سريعة للانطلاق الفوري.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-right pt-2">
                <div className="p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50">
                  <div className="text-xs font-bold text-[#C9A227] mb-1">
                    1. بيانات المنشأة
                  </div>
                  <div className="text-xs text-slate-400">
                    تحديد الاسم التجاري والنشاط وبيانات التواصل الرسمية.
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50">
                  <div className="text-xs font-bold text-[#C9A227] mb-1">
                    2. الإعدادات المالية
                  </div>
                  <div className="text-xs text-slate-400">
                    ضبط العملة الأساسية وبداية السنة المالية والنظام الضريبي.
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50">
                  <div className="text-xs font-bold text-[#C9A227] mb-1">
                    3. الاعتماد والانطلاق
                  </div>
                  <div className="text-xs text-slate-400">
                    مراجعة الملخص وحفظ الإعدادات في السحابة والانتقال للنظام.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* الخطوة 2: بيانات المنشأة */}
          {step === 2 && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#1E3A8A]/50">
                <div className="p-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    بيانات المنشأة الأساسية
                  </h3>
                  <p className="text-xs text-slate-400">
                    تظهر هذه البيانات في الفواتير الرسمية والتقارير الختامية
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>اسم المنشأة *</span>
                  </label>
                  <input
                    type="text"
                    value={formData.companyNameAr}
                    onChange={(e) =>
                      updateFormField("companyNameAr", e.target.value)
                    }
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 placeholder-slate-500 focus:border-[#C9A227] outline-none transition-colors"
                    placeholder="مثال: شركة النخبة للتجارة المحدودة"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>النشاط التجاري</span>
                  </label>
                  <select
                    value={formData.activity}
                    onChange={(e) =>
                      updateFormField("activity", e.target.value)
                    }
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 focus:border-[#C9A227] outline-none transition-colors"
                  >
                    {ACTIVITY_OPTIONS.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>رقم الهاتف</span>
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => updateFormField("phone", e.target.value)}
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 placeholder-slate-500 focus:border-[#C9A227] outline-none font-mono transition-colors"
                    placeholder="+967 77..."
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>البريد الإلكتروني</span>
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => updateFormField("email", e.target.value)}
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 placeholder-slate-500 focus:border-[#C9A227] outline-none font-mono transition-colors"
                    placeholder="info@company.com"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    السجل التجاري (اختياري)
                  </label>
                  <input
                    type="text"
                    value={formData.commercialRegister}
                    onChange={(e) =>
                      updateFormField("commercialRegister", e.target.value)
                    }
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 placeholder-slate-500 focus:border-[#C9A227] outline-none font-mono transition-colors"
                    placeholder="مثال: 1010500037"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    الرقم الضريبي (اختياري)
                  </label>
                  <input
                    type="text"
                    value={formData.taxNumber}
                    onChange={(e) =>
                      updateFormField("taxNumber", e.target.value)
                    }
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 placeholder-slate-500 focus:border-[#C9A227] outline-none font-mono transition-colors"
                    placeholder="مثال: 300748291000003"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>العنوان الوطني / المقر الرئيسي</span>
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => updateFormField("address", e.target.value)}
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 placeholder-slate-500 focus:border-[#C9A227] outline-none transition-colors"
                    placeholder="المدينة - الحي - الشارع"
                  />
                </div>
              </div>
            </div>
          )}

          {/* الخطوة 3: الإعدادات المالية */}
          {step === 3 && (
            <div className="space-y-5 animate-fadeIn">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#1E3A8A]/50">
                <div className="p-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    الإعدادات المالية والمحاسبية
                  </h3>
                  <p className="text-xs text-slate-400">
                    ضبط العملة الافتراضية والفترة المحاسبية والنظام الضريبي
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                    <Coins className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>العملة الأساسية للنظام</span>
                  </label>
                  <select
                    value={formData.currency}
                    onChange={(e) =>
                      updateFormField("currency", e.target.value)
                    }
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 focus:border-[#C9A227] outline-none transition-colors"
                  >
                    <option value="YER_SANAA">ريال يمني - صنعاء (YER)</option>
                    <option value="YER_ADEN">ريال يمني - عدن (YER)</option>
                    <option value="SAR">ريال سعودي (SAR)</option>
                    <option value="USD">دولار أمريكي (USD)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>بداية السنة المالية</span>
                  </label>
                  <input
                    type="date"
                    value={formData.fiscalYearStart}
                    onChange={(e) =>
                      updateFormField("fiscalYearStart", e.target.value)
                    }
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 font-mono focus:border-[#C9A227] outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                    <Receipt className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>نظام الضرائب المعتمد</span>
                  </label>
                  <select
                    value={formData.taxSystem}
                    onChange={(e) =>
                      updateFormField("taxSystem", e.target.value)
                    }
                    className="w-full h-[42px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 text-sm text-slate-200 focus:border-[#C9A227] outline-none transition-colors"
                  >
                    <option value="VAT_15">
                      ضريبة القيمة المضافة 15% (ZATCA)
                    </option>
                    <option value="VAT_5">ضريبة المبيعات 5%</option>
                    <option value="EXEMPT">معفى من الضريبة (0%)</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 text-xs text-slate-400 leading-relaxed">
                سيتم تطبيق العملة وبداية السنة المالية والنظام الضريبي مباشرة على
                إعدادات النظام، ويمكنك تعديلها أو إضافة عملات إضافية لاحقاً من
                إعدادات النظام.
              </div>
            </div>
          )}

          {/* الخطوة 4: التهيئة النهائية والملخص */}
          {step === 4 && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#1E3A8A]/50">
                <div className="p-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227]">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    مراجعة واعتماد التهيئة النهائية
                  </h3>
                  <p className="text-xs text-slate-400">
                    تحقق من ملخص بيانات المنشأة والإعدادات المالية قبل الحفظ
                  </p>
                </div>
              </div>

              {/* ملخص البيانات المدخلة */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-2">
                  <div className="text-[11px] font-black text-[#C9A227] border-b border-[#1E3A8A]/40 pb-1">
                    بيانات المنشأة
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">اسم المنشأة:</span>
                    <span className="text-slate-200 font-bold truncate">
                      {formData.companyNameAr || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">النشاط:</span>
                    <span className="text-slate-200 font-semibold truncate">
                      {formData.activity}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">الهاتف:</span>
                    <span className="text-slate-200 font-mono" dir="ltr">
                      {formData.phone || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">البريد:</span>
                    <span className="text-slate-200 font-mono truncate" dir="ltr">
                      {formData.email || "—"}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-2">
                  <div className="text-[11px] font-black text-[#C9A227] border-b border-[#1E3A8A]/40 pb-1">
                    الإعدادات المالية
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">العملة الأساسية:</span>
                    <span className="text-slate-200 font-bold">
                      {CURRENCY_LABELS[formData.currency] || formData.currency}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">بداية السنة المالية:</span>
                    <span className="text-slate-200 font-mono tabular-nums">
                      {formData.fiscalYearStart}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">نظام الضرائب:</span>
                    <span className="text-slate-200 font-semibold truncate">
                      {TAX_SYSTEM_LABELS[formData.taxSystem] || formData.taxSystem}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">السجل / الضريبي:</span>
                    <span className="text-slate-200 font-mono truncate">
                      {formData.commercialRegister || formData.taxNumber
                        ? `${formData.commercialRegister || "—"} / ${formData.taxNumber || "—"}`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* قسم استيراد دليل الحسابات الاختياري */}
              <div className="bg-[#0A192F] border border-dashed border-[#1E3A8A]/70 hover:border-[#C9A227]/60 rounded-xl p-4 transition-colors">
                <input
                  type="file"
                  accept=".csv, .txt"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                />

                {importedData.length === 0 ? (
                  <div
                    className="flex items-center justify-between gap-3 cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-[#112240] border border-[#1E3A8A]/60 text-[#C9A227]">
                        <Upload className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-200">
                          استيراد دليل الحسابات (CSV) — اختياري
                        </p>
                        <p className="text-[11px] text-slate-400">
                          يمكنك رفع ملف حسابات مخصص أو المتابعة بالدليل القياسي
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#C9A227] whitespace-nowrap">
                      اختيار ملف
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-5 h-5 text-emerald-400 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-emerald-400">
                          تم تجهيز {importedData.length} حساباً للاستيراد
                        </p>
                        <p className="text-[11px] text-slate-400">
                          ستُضاف تلقائياً إلى شجرة الحسابات عند التأكيد
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setImportedData([])}
                      className="text-xs text-rose-400 hover:underline font-bold cursor-pointer"
                    >
                      إلغاء الملف
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* شريط أزرار التنقل السفلي */}
        <div className="p-5 sm:px-8 bg-[#0A192F] border-t border-[#1E3A8A]/60 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <button
            type="button"
            onClick={handlePrev}
            disabled={step === 1 || isImporting || isSaving}
            className={`min-h-[42px] px-5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition whitespace-nowrap ${
              step === 1
                ? "opacity-0 pointer-events-none hidden sm:inline-flex"
                : "bg-[#112240] border border-[#1E3A8A]/60 text-slate-200 hover:bg-[#1E3A8A]/40 cursor-pointer"
            }`}
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {step === 1 && (
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[42px] px-8 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm rounded-xl inline-flex items-center justify-center gap-2 shadow-lg transition cursor-pointer whitespace-nowrap"
              >
                <span>ابدأ الإعداد</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            {step > 1 && step < 4 && (
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[42px] px-8 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm rounded-xl inline-flex items-center justify-center gap-2 shadow-lg transition cursor-pointer whitespace-nowrap"
              >
                <span>التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {step === 4 && (
              <button
                type="button"
                onClick={handleFinish}
                disabled={isImporting || isSaving}
                className="min-h-[42px] px-8 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm rounded-xl inline-flex items-center justify-center gap-2 shadow-lg transition cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الحفظ والتهيئة...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد وحفظ</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
