import * as XLSX from "xlsx";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "./tenantIsolationService";
import { enqueueArOutboxLocally } from "./medoArOfflineOutbox";
import {
  AiIncomeBridgeRecord,
  ArCurrency,
  ArImportQualityReport,
  ArRecoveryLedgerRecord,
  ArRiskGrade,
  ArSettlementType,
  BarterAssetType,
  BarterSettlementRecord,
  CollectionCaseRecord,
  CustomerArRecord,
  ParsedArCustomerRow,
  WhatsAppTemplateKey,
} from "../components/ar-suite/types";

export const AR_BENCHMARK = {
  EXPECTED_COUNT: 1335,
  EXPECTED_NET: 15677344.59,
  EXPECTED_NEGATIVE_COUNT: 40,
};

export function resolveActiveTenantSlug(): string {
  if (typeof window === "undefined") return "medo-tech";
  try {
    return (
      TenantIsolationService.resolveActiveTenant?.() ||
      TenantIsolationService.getActiveTenant?.() ||
      localStorage.getItem("medo_active_tenant_slug") ||
      "medo-tech"
    )
      .trim()
      .toLowerCase();
  } catch {
    return "medo-tech";
  }
}

export function convertArabicDigitsToEnglish(input: unknown): string {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function parseSignedFinancialNumber(input: unknown): number {
  if (typeof input === "number") {
    return Number.isFinite(input) ? Number(input.toFixed(2)) : NaN;
  }
  let text = convertArabicDigitsToEnglish(input)
    .replace(/\u00A0|\u200F|\u200E|\u202A|\u202C/g, "")
    .trim();

  if (!text || text === "-" || text === "—") return 0;

  let isNegative = false;
  if (/^\(.*\)$/.test(text)) {
    isNegative = true;
    text = text.slice(1, -1).trim();
  }
  if (text.endsWith("-")) {
    isNegative = true;
    text = text.slice(0, -1).trim();
  }
  if (text.startsWith("-") || text.startsWith("−")) {
    isNegative = true;
    text = text.slice(1).trim();
  }
  if (text.startsWith("+")) {
    text = text.slice(1).trim();
  }

  text = text
    .replace(/[،,\s]/g, "")
    .replace(/٫/g, ".")
    .replace(/[^\d.]/g, "");

  const parts = text.split(".");
  if (parts.length > 2) {
    const decimalPart = parts.pop();
    text = `${parts.join("")}.${decimalPart}`;
  }

  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return NaN;
  const signed = isNegative ? -Math.abs(parsed) : parsed;
  return Number(signed.toFixed(2));
}

export function normalizeYemeniPhone(raw: unknown): string | null {
  const digits = convertArabicDigitsToEnglish(raw).replace(/[^\d]/g, "");
  if (!digits) return null;

  let clean = digits;
  if (clean.startsWith("00967")) clean = clean.slice(5);
  else if (clean.startsWith("967") && clean.length >= 12) clean = clean.slice(3);
  else if (clean.startsWith("0") && clean.length === 10) clean = clean.slice(1);

  if (clean.length === 9 && clean.startsWith("7")) {
    return `+967${clean}`;
  }
  if (clean.length >= 8 && clean.length <= 15) {
    return `+${clean}`;
  }
  return null;
}

/**
 * تنظيف وتوحيد رقم الهاتف اليمني لروابط المشاركة المباشرة (بدون + أو 00 أو مسافات)
 * الناتج القياسي لليمن: 967XXXXXXXXX (12 رقماً)
 */
export function normalizePhoneForShareLinks(raw: unknown): string | null {
  let digits = convertArabicDigitsToEnglish(raw).replace(/\D/g, "");
  if (!digits) return null;

  // إزالة 00 الدولية إن وُجدت
  if (digits.startsWith("00967")) {
    digits = digits.slice(2); // تصبح 967...
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  // معالجة الأرقام المحلية اليمنية (07XXXXXXXX أو 9 أرقام)
  if (digits.startsWith("07") && digits.length === 10) {
    digits = `967${digits.slice(1)}`;
  } else if (digits.startsWith("0") && digits.length === 10) {
    digits = `967${digits.slice(1)}`;
  } else if (digits.length === 9) {
    digits = `967${digits}`;
  }

  // التحقق النهائي: رقم يمني 967 + 9 أرقام (12 رقماً) أو دولي صالح (10–15 رقماً)
  if (digits.startsWith("967") && digits.length === 12) {
    return digits;
  }
  if (digits.length >= 10 && digits.length <= 15 && !digits.startsWith("0")) {
    return digits;
  }
  return null;
}

export function normalizeArabicKey(text: unknown): string {
  return convertArabicDigitsToEnglish(text)
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase();
}

function normalizeHeader(h: unknown): string {
  return String(h ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/[*]/g, "")
    .replace(/[\s_\-\/]+/g, " ")
    .trim()
    .toLowerCase();
}

function findHeaderIndex(headers: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const normAlias = normalizeHeader(alias);
    const exact = headers.findIndex((h) => h === normAlias);
    if (exact >= 0) return exact;
  }
  for (const alias of aliases) {
    const normAlias = normalizeHeader(alias);
    const partial = headers.findIndex((h) => h.includes(normAlias) || normAlias.includes(h));
    if (partial >= 0 && headers[partial].length > 1) return partial;
  }
  return -1;
}

function parseRiskGrade(raw: unknown): ArRiskGrade {
  const val = String(raw ?? "").trim().toUpperCase();
  if (val === "A" || val === "B" || val === "C" || val === "D") return val;
  return "UNCLASSIFIED";
}

function generateClientUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function formatSupabaseError(error: any, fallbackContext: string): string {
  if (!error) return "";
  const code = error.code ? `[${error.code}] ` : "";
  const msg = error.message || String(error);
  const hint = error.hint ? ` (${error.hint})` : "";
  return `${fallbackContext}: ${code}${msg}${hint}`;
}

export async function parseArCustomersImportFile(
  file: File,
  existingCustomers: CustomerArRecord[] = []
): Promise<{ rows: ParsedArCustomerRow[]; report: ArImportQualityReport }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", raw: false, codepage: 65001 });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    return {
      rows: [],
      report: {
        fileName: file.name,
        detectedFormat: "MIXED",
        totalRows: 0,
        validRows: 0,
        duplicateRows: 0,
        missingPhoneRows: 0,
        missingEnglishNameRows: 0,
        missingAddressRows: 0,
        positiveCount: 0,
        positiveSum: 0,
        negativeCount: 0,
        negativeSum: 0,
        zeroCount: 0,
        netBalance: 0,
        errors: ["الملف لا يحتوي على أي ورقة عمل صالحة."],
        benchmarkCheck: {
          matchesExpectedCount1335: false,
          matchesExpectedNet15677344: false,
          matchesExpectedNegative40: false,
          expectedCount: AR_BENCHMARK.EXPECTED_COUNT,
          expectedNet: AR_BENCHMARK.EXPECTED_NET,
          expectedNegativeCount: AR_BENCHMARK.EXPECTED_NEGATIVE_COUNT,
        },
      },
    };
  }

  const sheet = workbook.Sheets[sheetName];
  const rawMatrix: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  if (rawMatrix.length <= 1) {
    return {
      rows: [],
      report: {
        fileName: file.name,
        detectedFormat: "MIXED",
        totalRows: 0,
        validRows: 0,
        duplicateRows: 0,
        missingPhoneRows: 0,
        missingEnglishNameRows: 0,
        missingAddressRows: 0,
        positiveCount: 0,
        positiveSum: 0,
        negativeCount: 0,
        negativeSum: 0,
        zeroCount: 0,
        netBalance: 0,
        errors: ["الملف فارغ أو يحتوي على صف العناوين فقط."],
        benchmarkCheck: {
          matchesExpectedCount1335: false,
          matchesExpectedNet15677344: false,
          matchesExpectedNegative40: false,
          expectedCount: AR_BENCHMARK.EXPECTED_COUNT,
          expectedNet: AR_BENCHMARK.EXPECTED_NET,
          expectedNegativeCount: AR_BENCHMARK.EXPECTED_NEGATIVE_COUNT,
        },
      },
    };
  }

  const headers = (rawMatrix[0] || []).map(normalizeHeader);
  const idxNameAr = findHeaderIndex(headers, [
    "الاسم بالعربي",
    "اسم العميل بالعربي",
    "اسم العميل",
    "الاسم",
    "name ar",
    "customer name ar",
    "name_ar",
    "arabic name",
  ]);
  const idxNameEn = findHeaderIndex(headers, [
    "الاسم بالانجليزي",
    "الاسم بالإنجليزي",
    "name en",
    "name_en",
    "english name",
  ]);
  const idxPhone = findHeaderIndex(headers, [
    "رقم الهاتف",
    "الهاتف",
    "الجوال",
    "التلفون",
    "phone",
    "phone_raw",
    "mobile",
    "tel",
  ]);
  const idxAddress = findHeaderIndex(headers, [
    "العنوان",
    "العنوان المدينة",
    "المدينة",
    "address",
    "city",
    "location",
  ]);
  const idxCredit = findHeaderIndex(headers, [
    "حد الائتمان",
    "سقف الائتمان",
    "الحد الائتماني",
    "credit limit",
    "credit_limit",
  ]);
  const idxBalance = findHeaderIndex(headers, [
    "الرصيد الافتتاحي",
    "الرصيد الحالي",
    "الرصيد",
    "opening balance",
    "opening_balance",
    "balance",
    "current_balance",
  ]);
  const idxCode = findHeaderIndex(headers, [
    "كود العميل",
    "الرمز",
    "الكود",
    "customer code",
    "customer_code",
    "code",
  ]);
  const idxRisk = findHeaderIndex(headers, ["التصنيف", "المخاطر", "risk", "risk_grade", "grade"]);
  const idxDays = findHeaderIndex(headers, ["أيام التأخير", "ايام التاخير", "days overdue", "days_overdue"]);

  const hasArabicHeaders = headers.some((h) => /[\u0600-\u06FF]/.test(h));
  const hasEnglishHeaders = headers.some((h) => /[a-z]/.test(h));
  const detectedFormat: "MOTHER_AR" | "TEMPLATE_EN" | "MIXED" =
    hasArabicHeaders && hasEnglishHeaders
      ? "MIXED"
      : hasArabicHeaders
      ? "MOTHER_AR"
      : "TEMPLATE_EN";

  const colNameAr = idxNameAr >= 0 ? idxNameAr : 0;
  const colNameEn = idxNameEn >= 0 ? idxNameEn : 1;
  const colPhone = idxPhone >= 0 ? idxPhone : 2;
  const colAddress = idxAddress >= 0 ? idxAddress : 3;
  const colCredit = idxCredit >= 0 ? idxCredit : 4;
  const colBalance = idxBalance >= 0 ? idxBalance : 5;

  const existingNames = new Set(existingCustomers.map((c) => normalizeArabicKey(c.name_ar)));
  const existingPhones = new Set(
    existingCustomers.map((c) => c.phone_normalized).filter(Boolean) as string[]
  );
  const existingCodes = new Set(
    existingCustomers.map((c) => String(c.customer_code || "").trim().toUpperCase()).filter(Boolean)
  );

  const fileSeenNames = new Set<string>();
  const fileSeenPhones = new Set<string>();
  const fileSeenCodes = new Set<string>();

  const rows: ParsedArCustomerRow[] = [];
  const errors: string[] = [];

  let positiveCount = 0;
  let positiveSum = 0;
  let negativeCount = 0;
  let negativeSum = 0;
  let zeroCount = 0;
  let duplicateRows = 0;
  let missingPhoneRows = 0;
  let missingEnglishNameRows = 0;
  let missingAddressRows = 0;

  for (let i = 1; i < rawMatrix.length; i++) {
    const raw = rawMatrix[i];
    if (!raw || raw.every((cell) => String(cell ?? "").trim() === "")) continue;

    const nameAr = String(raw[colNameAr] ?? "").trim();
    const nameEn = String(raw[colNameEn] ?? "").trim();
    const phoneRaw = convertArabicDigitsToEnglish(raw[colPhone] ?? "").trim();
    const phoneNormalized = normalizeYemeniPhone(phoneRaw);
    const address = String(raw[colAddress] ?? "").trim();
    const creditLimitParsed = parseSignedFinancialNumber(raw[colCredit] ?? 0);
    const openingBalanceParsed = parseSignedFinancialNumber(raw[colBalance] ?? 0);
    const customerCode = idxCode >= 0 ? String(raw[idxCode] ?? "").trim().toUpperCase() : "";
    const riskGrade = idxRisk >= 0 ? parseRiskGrade(raw[idxRisk]) : "UNCLASSIFIED";
    const daysOverdueRaw = idxDays >= 0 ? parseSignedFinancialNumber(raw[idxDays]) : 0;
    const daysOverdue = Number.isFinite(daysOverdueRaw) && daysOverdueRaw > 0 ? Math.floor(daysOverdueRaw) : 0;

    if (!nameAr) {
      errors.push(`السطر ${i + 1}: اسم العميل بالعربي فارغ.`);
      continue;
    }

    const creditLimit = Number.isFinite(creditLimitParsed) && creditLimitParsed >= 0 ? creditLimitParsed : 0;
    if (!Number.isFinite(openingBalanceParsed)) {
      errors.push(`السطر ${i + 1} (${nameAr}): قيمة الرصيد الافتتاحي غير صالحة (${raw[colBalance]}).`);
      continue;
    }

    if (!phoneNormalized) missingPhoneRows += 1;
    if (!nameEn) missingEnglishNameRows += 1;
    if (!address) missingAddressRows += 1;

    const normName = normalizeArabicKey(nameAr);
    let isDuplicate = false;
    let duplicateReason = "";

    if (customerCode && (existingCodes.has(customerCode) || fileSeenCodes.has(customerCode))) {
      isDuplicate = true;
      duplicateReason = `كود مكرر (${customerCode})`;
    } else if (existingNames.has(normName) || fileSeenNames.has(normName)) {
      isDuplicate = true;
      duplicateReason = "اسم عميل مكرر";
    } else if (phoneNormalized && (existingPhones.has(phoneNormalized) || fileSeenPhones.has(phoneNormalized))) {
      isDuplicate = true;
      duplicateReason = `رقم هاتف مكرر (${phoneNormalized})`;
    }

    if (isDuplicate) duplicateRows += 1;

    fileSeenNames.add(normName);
    if (phoneNormalized) fileSeenPhones.add(phoneNormalized);
    if (customerCode) fileSeenCodes.add(customerCode);

    if (openingBalanceParsed > 0) {
      positiveCount += 1;
      positiveSum += openingBalanceParsed;
    } else if (openingBalanceParsed < 0) {
      negativeCount += 1;
      negativeSum += openingBalanceParsed;
    } else {
      zeroCount += 1;
    }

    rows.push({
      rowNumber: i + 1,
      customer_code: customerCode,
      name_ar: nameAr,
      name_en: nameEn,
      phone_raw: phoneRaw,
      phone_normalized: phoneNormalized,
      address,
      credit_limit: creditLimit,
      opening_balance: openingBalanceParsed,
      risk_grade: riskGrade,
      days_overdue: daysOverdue,
      isDuplicate,
      duplicateReason: duplicateReason || undefined,
    });
  }

  const netBalance = Number((positiveSum + negativeSum).toFixed(2));
  return {
    rows,
    report: {
      fileName: file.name,
      detectedFormat,
      totalRows: rows.length,
      validRows: rows.filter((r) => !r.isDuplicate).length,
      duplicateRows,
      missingPhoneRows,
      missingEnglishNameRows,
      missingAddressRows,
      positiveCount,
      positiveSum: Number(positiveSum.toFixed(2)),
      negativeCount,
      negativeSum: Number(negativeSum.toFixed(2)),
      zeroCount,
      netBalance,
      errors,
      benchmarkCheck: {
        matchesExpectedCount1335: rows.length === AR_BENCHMARK.EXPECTED_COUNT,
        matchesExpectedNet15677344: Math.abs(netBalance - AR_BENCHMARK.EXPECTED_NET) <= 0.05,
        matchesExpectedNegative40: negativeCount === AR_BENCHMARK.EXPECTED_NEGATIVE_COUNT,
        expectedCount: AR_BENCHMARK.EXPECTED_COUNT,
        expectedNet: AR_BENCHMARK.EXPECTED_NET,
        expectedNegativeCount: AR_BENCHMARK.EXPECTED_NEGATIVE_COUNT,
      },
    },
  };
}

export function exportArCustomersToCsvBom(
  customers: CustomerArRecord[],
  filename = "medo_ar_customers_backup.csv"
): void {
  const headers = [
    "customer_code",
    "الاسم بالعربي",
    "الاسم بالانجليزي",
    "رقم الهاتف",
    "الهاتف الموحد",
    "العنوان",
    "حد الائتمان",
    "الرصيد الافتتاحي",
    "الرصيد الحالي",
    "risk_grade",
    "days_overdue",
    "is_credit_blocked",
    "branch_id",
  ];
  const escapeCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.map(escapeCsv).join(","),
    ...customers.map((c) =>
      [
        c.customer_code,
        c.name_ar,
        c.name_en,
        c.phone_raw,
        c.phone_normalized || "",
        c.address,
        c.credit_limit,
        c.opening_balance,
        c.current_balance,
        c.risk_grade,
        c.days_overdue,
        c.is_credit_blocked ? "true" : "false",
        c.branch_id || "",
      ]
        .map(escapeCsv)
        .join(",")
    ),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadUnifiedArTemplateCsv(): void {
  const headers = "الاسم بالعربي,الاسم بالانجليزي,رقم الهاتف,العنوان,حد الائتمان,الرصيد الافتتاحي\n";
  const body =
    `"مؤسسة النور التجارية","Al Nour Est.","777123456","صنعاء - شارع حدة","2000000","450000.00"\n` +
    `"بقالة الأمل","","733987654","","500000","-12500.00"\n`;
  const blob = new Blob(["\uFEFF" + headers + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "medo_ar_unified_template_utf8_bom.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportArBackupJson(payload: Record<string, any>, filename = "medo_ar_backup.json"): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const WHATSAPP_TEMPLATES: {
  key: WhatsAppTemplateKey;
  label: string;
  shortLabel: string;
  toneClass: string;
  buildMessage: (customer: CustomerArRecord) => string;
}[] = [
  {
    key: "FIRM_REMINDER",
    label: "1. تذكير حازم بالسداد",
    shortLabel: "تذكير حازم",
    toneClass: "border-amber-500/40 text-amber-200 hover:bg-amber-500/15",
    buildMessage: (c) =>
      `الأخ/ة ${c.name_ar} المحترم/ة، تحية طيبة.\nنود تذكيركم بأن رصيدكم المستحق لدينا (${c.customer_code}) يبلغ ${Number(c.current_balance).toLocaleString("en-US")} ر.ي.\nيرجى المبادرة بالسداد خلال 48 ساعة لتفادي تعليق التسهيلات الائتمانية.\nإدارة التحصيل — ميدو كلاود`,
  },
  {
    key: "CONDITIONAL_SCHEDULE",
    label: "2. جدولة مشروطة",
    shortLabel: "جدولة مشروطة",
    toneClass: "border-sky-500/40 text-sky-200 hover:bg-sky-500/15",
    buildMessage: (c) =>
      `الأخ/ة ${c.name_ar} المحترم/ة،\nتقديراً لتعاملنا المستمر نعرض عليكم جدولة المديونية البالغة ${Number(c.current_balance).toLocaleString("en-US")} ر.ي على دفعات مشروطة بالتزام مواعيد السداد ودفع دفعة حسن نية أولى.\nنرجو التواصل لتأكيد خطة السداد.\nإدارة التحصيل — ميدو كلاود`,
  },
  {
    key: "BARTER_OFFER",
    label: "3. عرض مقايضة عينية",
    shortLabel: "مقايضة عينية",
    toneClass: "border-purple-500/40 text-purple-200 hover:bg-purple-500/15",
    buildMessage: (c) =>
      `الأخ/ة ${c.name_ar} المحترم/ة،\nلتسهيل تسوية رصيدكم المستحق (${Number(c.current_balance).toLocaleString("en-US")} ر.ي)، يمكننا دراسة التسوية عبر مقايضة عينية (مركبة، حصة عقارية، محصول، أو مرتجع مخزون) وفق التقييم العادل وسعر الصرف المعتمد.\nيرجى تزويدنا بتفاصيل الأصل المقترح.`,
  },
  {
    key: "CASH_DISCOUNT",
    label: "4. خصم نقدي للسداد الفوري",
    shortLabel: "خصم نقدي",
    toneClass: "border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/15",
    buildMessage: (c) =>
      `الأخ/ة ${c.name_ar} المحترم/ة،\nفرصة محدودة: في حال السداد النقدي الكامل لرصيدكم (${Number(c.current_balance).toLocaleString("en-US")} ر.ي) خلال 72 ساعة، يمكنكم الاستفادة من خصم تسوية نقدي يصل إلى 15% بعد اعتماد الإدارة المالية.\nيرجى الرد لتأكيد الاستفادة.`,
  },
  {
    key: "FINAL_NOTICE",
    label: "5. إشعار نهائي",
    shortLabel: "إشعار نهائي",
    toneClass: "border-rose-500/50 text-rose-200 hover:bg-rose-500/15",
    buildMessage: (c) =>
      `إشعار نهائي — الأخ/ة ${c.name_ar}\nبالإشارة إلى حسابكم (${c.customer_code}) والرصيد المتأخر (${Number(c.current_balance).toLocaleString("en-US")} ر.ي)، نمهلكم 24 ساعة أخيرة لتسوية المديونية أو التواصل الرسمي قبل إيقاف الحساب نهائياً واتخاذ الإجراءات القانونية والضمانات المعتمدة.`,
  },
];

export interface ShareLinksResult {
  normalizedPhone: string | null;
  isPhoneValid: boolean;
  whatsappUrl: string | null;
  telegramShareUrl: string;
  telegramDirectUrl: string | null;
  smsUrl: string | null;
}

export function buildShareLinks(rawPhone: unknown, message: string): ShareLinksResult {
  const normalizedPhone = normalizePhoneForShareLinks(rawPhone);
  const encodedText = encodeURIComponent(message || "");
  const encodedPhoneOrEmpty = normalizedPhone
    ? encodeURIComponent(`+${normalizedPhone}`)
    : "";

  return {
    normalizedPhone,
    isPhoneValid: Boolean(normalizedPhone),
    whatsappUrl: normalizedPhone
      ? `https://wa.me/${normalizedPhone}?text=${encodedText}`
      : null,
    telegramShareUrl: `https://t.me/share/url?url=${encodedPhoneOrEmpty}&text=${encodedText}`,
    telegramDirectUrl: normalizedPhone ? `https://t.me/+${normalizedPhone}` : null,
    smsUrl: normalizedPhone ? `sms:${normalizedPhone}?body=${encodedText}` : null,
  };
}

export function buildWhatsAppUrl(phoneNormalized: string | null, message: string): string | null {
  return buildShareLinks(phoneNormalized, message).whatsappUrl;
}

export async function fetchCustomersArData(
  activeSlug: string,
  branchId: string | null
): Promise<{
  customers: CustomerArRecord[];
  cases: CollectionCaseRecord[];
  barters: BarterSettlementRecord[];
  ledger: ArRecoveryLedgerRecord[];
  aiBridge: AiIncomeBridgeRecord[];
  errors: string[];
}> {
  const slug = activeSlug.trim().toLowerCase();
  const errors: string[] = [];

  let custQuery = supabase.from("customers_ar").select("*").eq("tenant_slug", slug).order("customer_code", { ascending: true });
  if (branchId) custQuery = custQuery.eq("branch_id", branchId);

  let casesQuery = supabase.from("collection_cases").select("*").eq("tenant_slug", slug).order("updated_at", { ascending: false });
  if (branchId) casesQuery = casesQuery.eq("branch_id", branchId);

  let barterQuery = supabase.from("barter_settlements").select("*").eq("tenant_slug", slug).order("created_at", { ascending: false });
  if (branchId) barterQuery = barterQuery.eq("branch_id", branchId);

  let ledgerQuery = supabase.from("ar_recovery_ledger").select("*").eq("tenant_slug", slug).order("created_at", { ascending: false }).limit(200);
  if (branchId) ledgerQuery = ledgerQuery.eq("branch_id", branchId);

  let aiQuery = supabase.from("ai_income_bridge_allocations").select("*").eq("tenant_slug", slug).order("created_at", { ascending: false }).limit(100);
  if (branchId) aiQuery = aiQuery.eq("branch_id", branchId);

  const [custRes, casesRes, barterRes, ledgerRes, aiRes] = await Promise.all([
    custQuery,
    casesQuery,
    barterQuery,
    ledgerQuery,
    aiQuery,
  ]);

  if (custRes.error) errors.push(formatSupabaseError(custRes.error, "customers_ar"));
  if (casesRes.error) errors.push(formatSupabaseError(casesRes.error, "collection_cases"));
  if (barterRes.error) errors.push(formatSupabaseError(barterRes.error, "barter_settlements"));
  if (ledgerRes.error) errors.push(formatSupabaseError(ledgerRes.error, "ar_recovery_ledger"));
  if (aiRes.error) errors.push(formatSupabaseError(aiRes.error, "ai_income_bridge_allocations"));

  return {
    customers: (custRes.data || []) as CustomerArRecord[],
    cases: (casesRes.data || []) as CollectionCaseRecord[],
    barters: (barterRes.data || []) as BarterSettlementRecord[],
    ledger: (ledgerRes.data || []) as ArRecoveryLedgerRecord[],
    aiBridge: (aiRes.data || []) as AiIncomeBridgeRecord[],
    errors,
  };
}

export async function bulkImportCustomersAr(
  activeSlug: string,
  branchId: string | null,
  rows: ParsedArCustomerRow[],
  skipDuplicates: boolean,
  sourceBatch = "CSV_IMPORT"
): Promise<{ inserted: number; error: string | null }> {
  const slug = activeSlug.trim().toLowerCase();
  const filtered = skipDuplicates ? rows.filter((r) => !r.isDuplicate) : rows;
  if (filtered.length === 0) {
    return { inserted: 0, error: "لا توجد صفوف جديدة صالحة للاستيراد بعد استبعاد المكررات." };
  }

  const chunkSize = 200;
  let inserted = 0;

  for (let i = 0; i < filtered.length; i += chunkSize) {
    const chunk = filtered.slice(i, i + chunkSize).map((r) => ({
      tenant_slug: slug,
      branch_id: branchId || null,
      customer_code: r.customer_code || "",
      name_ar: r.name_ar,
      name_en: r.name_en || "",
      phone_raw: r.phone_raw || "",
      phone_normalized: r.phone_normalized,
      address: r.address || "",
      credit_limit: r.credit_limit,
      opening_balance: r.opening_balance,
      current_balance: r.opening_balance,
      currency: "YER",
      risk_grade: r.risk_grade || "UNCLASSIFIED",
      days_overdue: r.days_overdue || 0,
      source_batch: sourceBatch,
    }));

    const { error, data } = await supabase.from("customers_ar").insert(chunk).select("id");
    if (error) {
      return {
        inserted,
        error: formatSupabaseError(error, `فشل استيراد الدفعة ${i + 1}–${i + chunk.length}`),
      };
    }
    inserted += Array.isArray(data) ? data.length : chunk.length;
  }

  return { inserted, error: null };
}

export async function toggleCustomerArCreditBlock(
  activeSlug: string,
  customerId: string,
  blocked: boolean
): Promise<{ error: string | null }> {
  const slug = activeSlug.trim().toLowerCase();
  const { error } = await supabase
    .from("customers_ar")
    .update({ is_credit_blocked: blocked, updated_at: new Date().toISOString() })
    .eq("tenant_slug", slug)
    .eq("id", customerId);

  return { error: error ? formatSupabaseError(error, "تحديث القفل الائتماني") : null };
}

export async function recordWhatsAppTemplateContact(
  activeSlug: string,
  branchId: string | null,
  customer: CustomerArRecord,
  templateKey: WhatsAppTemplateKey
): Promise<{ error: string | null }> {
  const slug = activeSlug.trim().toLowerCase();
  const { error } = await supabase
    .from("collection_cases")
    .upsert(
      {
        tenant_slug: slug,
        branch_id: branchId || customer.branch_id || null,
        customer_id: customer.id,
        risk_grade: customer.risk_grade,
        days_overdue: customer.days_overdue,
        outstanding_amount: customer.current_balance,
        last_message_template: templateKey,
        last_contact_at: new Date().toISOString(),
        case_status: "OPEN",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_slug,customer_id" }
    );

  return { error: error ? formatSupabaseError(error, "توثيق قالب واتساب") : null };
}

export async function submitArRecoverySettlement(params: {
  activeSlug: string;
  branchId: string | null;
  customerId: string;
  settlementType: ArSettlementType;
  amount: number;
  discountPercent: number;
  currency: ArCurrency;
  exchangeRate: number;
  barterAssetType?: BarterAssetType | null;
  barterDescription?: string | null;
  notes?: string;
  postedBy?: string;
}): Promise<{ data: any; queuedOffline: boolean; error: string | null }> {
  const slug = params.activeSlug.trim().toLowerCase();

  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    return { data: null, queuedOffline: false, error: "مرفوض: لا يُسمح بقيم سالبة أو صفرية في التسوية." };
  }
  if (params.discountPercent < 0 || params.discountPercent > 15) {
    return { data: null, queuedOffline: false, error: "مرفوض: نسبة خصم التسوية يجب أن تكون بين 0% و15% فقط." };
  }
  if (!Number.isFinite(params.exchangeRate) || params.exchangeRate <= 0) {
    return { data: null, queuedOffline: false, error: "مرفوض: سعر الصرف يجب أن يكون أكبر من الصفر." };
  }

  const rpcPayload = {
    p_tenant_slug: slug,
    p_branch_id: params.branchId || null,
    p_customer_id: params.customerId,
    p_settlement_type: params.settlementType,
    p_amount: params.amount,
    p_discount_percent: params.discountPercent,
    p_currency: params.currency,
    p_exchange_rate: params.exchangeRate,
    p_barter_asset_type: params.settlementType === "BARTER" ? params.barterAssetType || null : null,
    p_barter_description: params.settlementType === "BARTER" ? params.barterDescription || "" : null,
    p_notes: params.notes || "",
    p_idempotency_key: generateClientUuid(),
    p_posted_by: params.postedBy || "USER",
  };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const queued = await enqueueArOutboxLocally(slug, params.branchId, rpcPayload);
    return { data: { queuedOffline: true, outboxId: queued.id }, queuedOffline: true, error: null };
  }

  try {
    const { data, error } = await supabase.rpc("post_ar_recovery_settlement", rpcPayload);
    if (error) {
      if (/failed to fetch|networkerror|fetch failed/i.test(String(error.message || ""))) {
        const queued = await enqueueArOutboxLocally(slug, params.branchId, rpcPayload);
        return { data: { queuedOffline: true, outboxId: queued.id }, queuedOffline: true, error: null };
      }
      return {
        data: null,
        queuedOffline: false,
        error: formatSupabaseError(error, "فشل تنفيذ التسوية post_ar_recovery_settlement"),
      };
    }

    if (data && typeof data === "object" && (data as any).queuedOffline) {
      return { data, queuedOffline: true, error: null };
    }
    return { data, queuedOffline: false, error: null };
  } catch (err: any) {
    if (/failed to fetch|network/i.test(String(err?.message || ""))) {
      const queued = await enqueueArOutboxLocally(slug, params.branchId, rpcPayload);
      return { data: { queuedOffline: true, outboxId: queued.id }, queuedOffline: true, error: null };
    }
    return {
      data: null,
      queuedOffline: false,
      error: `خطأ غير متوقع في post_ar_recovery_settlement: ${err?.message || String(err)}`,
    };
  }
}

export async function recordAiIncomeBridgeAllocation(params: {
  activeSlug: string;
  branchId: string | null;
  entryTitle: string;
  grossAmount: number;
  currency: ArCurrency;
  notes?: string;
  createdBy?: string;
}): Promise<{ data: any; error: string | null }> {
  const slug = params.activeSlug.trim().toLowerCase();
  if (!Number.isFinite(params.grossAmount) || params.grossAmount <= 0) {
    return { data: null, error: "مبلغ الدخل يجب أن يكون أكبر من الصفر." };
  }

  const { data, error } = await supabase.rpc("record_ai_income_bridge_entry", {
    p_tenant_slug: slug,
    p_branch_id: params.branchId || null,
    p_entry_title: params.entryTitle.trim() || "دخل جسر الذكاء الاصطناعي",
    p_gross_amount: params.grossAmount,
    p_currency: params.currency,
    p_notes: params.notes || "",
    p_created_by: params.createdBy || "USER",
  });

  if (error) {
    return {
      data: null,
      error: formatSupabaseError(error, "فشل تسجيل توزيع جسر دخل الذكاء الاصطناعي (50/20/20/10)"),
    };
  }
  return { data, error: null };
}
