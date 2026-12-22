import * as XLSX from "xlsx";
import { CurrencyCode, Customer, InventoryItem } from "../types/erp";

function generateSafeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Download formatted Excel (.xlsx) or CSV (.csv) template for Inventory Items
 */
export function downloadInventoryTemplate(format: "xlsx" | "csv" = "xlsx"): void {
  const rows = [
    {
      "كود الصنف (SKU)*": "INV-2001",
      "اسم الصنف بالعربي*": "بطارية طاقة جل 200Ah",
      "الفئة": "بطاريات وخلايا",
      "الوحدة الأساسية": "حبة",
      "الكمية الافتتاحية": 15,
      "الحد الأدنى للطلب": 5,
      "سعر التكلفة": 180000,
      "سعر البيع": 225000,
      "المستودع / الرف": "مستودع صنعاء الرئيسي",
      "الباركود": "693847292001",
      "الوصف": "بطارية جل عالية الكفاءة",
    },
    {
      "كود الصنف (SKU)*": "INV-2002",
      "اسم الصنف بالعربي*": "لوح شمسي 600W",
      "الفئة": "ألواح شمسية",
      "الوحدة الأساسية": "لوح",
      "الكمية الافتتاحية": 24,
      "الحد الأدنى للطلب": 6,
      "سعر التكلفة": 95000,
      "سعر البيع": 125000,
      "المستودع / الرف": "مستودع عدن",
      "الباركود": "693847292002",
      "الوصف": "أحدث جيل 2026",
    },
  ];

  if (format === "csv") {
    const csvHeader =
      "Code,NameAr,Category,Unit,QuantityOnHand,MinStockThreshold,CostPrice,SellingPrice,WarehouseLocation,Barcode,Description\n";
    const csvBody = [
      "INV-2001,بطارية طاقة جل 200Ah,بطاريات وخلايا,حبة,15,5,180000,225000,مستودع صنعاء الرئيسي,693847292001,بطارية جل عالية الكفاءة",
      "INV-2002,لوح شمسي 600W,ألواح شمسية,لوح,24,6,95000,125000,مستودع عدن,693847292002,أحدث جيل 2026",
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csvHeader + csvBody], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "نموذج_استيراد_الأصناف_MeDo.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "الأصناف");
  XLSX.writeFile(wb, "قالب_استيراد_الأصناف_MeDo.xlsx");
}

/**
 * Parse and validate Excel (.xlsx / .xls) or CSV (.csv) Inventory file
 */
export async function parseInventoryImportFile(
  file: File,
  defaultCurrency: CurrencyCode
): Promise<{ items: InventoryItem[]; errors: string[] }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { items: [], errors: ["الملف لا يحتوي على أي ورقة عمل صالحة."] };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

  if (rawRows.length <= 1) {
    return { items: [], errors: ["الملف فارغ أو يحتوي على صف العناوين فقط بدون بيانات."] };
  }

  const items: InventoryItem[] = [];
  const errors: string[] = [];
  const seenCodes = new Set<string>();

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((cell) => String(cell ?? "").trim() === "")) continue;

    const code = String(row[0] ?? "").trim() || `SKU-${Date.now()}-${i}`;
    const nameAr = String(row[1] ?? "").trim();
    const category = String(row[2] ?? "").trim() || "عام";
    const unit = String(row[3] ?? "").trim() || "حبة";
    const quantityOnHand = Number(row[4]);
    const minStockThreshold = Number(row[5]);
    const costPrice = Number(row[6]);
    const sellingPrice = Number(row[7]);
    const warehouseLocation = String(row[8] ?? "").trim() || "المستودع الرئيسي";
    const barcode = String(row[9] ?? "").trim();
    const description = String(row[10] ?? "").trim();

    if (!nameAr) {
      errors.push(`السطر ${i + 1}: اسم الصنف بالعربي مفقود.`);
      continue;
    }
    if (seenCodes.has(code)) {
      errors.push(`السطر ${i + 1}: كود الصنف (${code}) مكرر داخل الملف.`);
      continue;
    }
    if (Number.isNaN(costPrice) || costPrice < 0 || Number.isNaN(sellingPrice) || sellingPrice < 0) {
      errors.push(`السطر ${i + 1} (${nameAr}): قيمة التكلفة أو سعر البيع غير صالحة.`);
      continue;
    }

    seenCodes.add(code);
    const importedItemId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === "x" ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });
    items.push({
      id: importedItemId,
      code,
      nameAr,
      category,
      unit,
      quantityOnHand: Number.isNaN(quantityOnHand) ? 0 : quantityOnHand,
      minStockThreshold: Number.isNaN(minStockThreshold) ? 5 : minStockThreshold,
      costPrice: Number.isNaN(costPrice) ? 0 : costPrice,
      sellingPrice: Number.isNaN(sellingPrice) ? 0 : sellingPrice,
      currency: defaultCurrency,
      warehouseLocation,
      totalSalesQty: 0,
      totalReturnsQty: 0,
      barcode,
      description,
      createdAt: new Date().toISOString().slice(0, 10),
    });
  }

  return { items, errors };
}

/**
 * Download formatted Excel (.xlsx) or CSV (.csv) template for Customers
 */
export function downloadCustomerTemplate(format: "xlsx" | "csv" = "xlsx"): void {
  const rows = [
    {
      "اسم العميل بالعربي*": "شركة الفا للتجارة العامة",
      "الاسم بالانجليزي": "Alpha Trading Co.",
      "رقم الهاتف": "777123456",
      "العنوان / المدينة": "صنعاء - شارع حدة",
      "سقف الائتمان": 5000000,
      "الرصيد الافتتاحي": 0,
    },
    {
      "اسم العميل بالعربي*": "مؤسسة النور التجارية",
      "الاسم بالانجليزي": "Al Nour Est.",
      "رقم الهاتف": "733987654",
      "العنوان / المدينة": "عدن - المنصورة",
      "سقف الائتمان": 2000000,
      "الرصيد الافتتاحي": 150000,
    },
  ];

  if (format === "csv") {
    const headers = "الاسم بالعربي,الاسم بالانجليزي,رقم الهاتف,العنوان,حد الائتمان,الرصيد الافتتاحي\n";
    const sampleRows =
      `"شركة الفا للتجارة العامة","Alpha Trading Co.","777123456","صنعاء - شارع حدة","5000000","0"\n` +
      `"مؤسسة النور التجارية","Al Nour Est.","733987654","عدن - المنصورة","2000000","150000"\n`;
    const blob = new Blob(["\uFEFF" + headers + sampleRows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "نموذج_استيراد_العملاء_MeDo.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "العملاء");
  XLSX.writeFile(wb, "قالب_استيراد_العملاء_MeDo.xlsx");
}

/**
 * Parse and validate Excel (.xlsx / .xls) or CSV (.csv) Customer file
 */
export async function parseCustomerImportFile(
  file: File,
  defaultCurrency: CurrencyCode
): Promise<{ customers: Customer[]; errors: string[] }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { customers: [], errors: ["الملف لا يحتوي على أي ورقة عمل صالحة."] };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

  if (rawRows.length <= 1) {
    return { customers: [], errors: ["الملف فارغ أو لا يحتوي على صفوف عملاء."] };
  }

  const rawHeaders = (rawRows[0] || []).map((h) =>
    String(h ?? "")
      .replace(/^\uFEFF/, "")
      .replace(/[*]/g, "")
      .replace(/[\s_\-\/]+/g, " ")
      .trim()
      .toLowerCase()
  );

  const findCol = (aliases: string[], fallbackIdx: number): number => {
    for (const alias of aliases) {
      const norm = alias.replace(/[\s_\-\/]+/g, " ").trim().toLowerCase();
      const idx = rawHeaders.findIndex((h) => h === norm || (h.length > 1 && h.includes(norm)));
      if (idx >= 0) return idx;
    }
    return fallbackIdx;
  };

  const toAsciiDigits = (val: unknown): string =>
    String(val ?? "")
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

  const parseSignedAmount = (val: unknown): number => {
    if (typeof val === "number") return Number.isFinite(val) ? val : NaN;
    let s = toAsciiDigits(val).replace(/\u00A0|\u200F|\u200E/g, "").trim();
    if (!s) return 0;
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
    if (s.endsWith("-")) { neg = true; s = s.slice(0, -1).trim(); }
    if (s.startsWith("-") || s.startsWith("−")) { neg = true; s = s.slice(1).trim(); }
    s = s.replace(/[،,\s]/g, "").replace(/٫/g, ".").replace(/[^\d.]/g, "");
    const n = Number(s);
    if (!Number.isFinite(n)) return NaN;
    return neg ? -Math.abs(n) : n;
  };

  const colNameAr = findCol(["الاسم بالعربي", "اسم العميل بالعربي", "اسم العميل", "name ar", "name_ar"], 0);
  const colNameEn = findCol(["الاسم بالانجليزي", "الاسم بالإنجليزي", "name en", "name_en"], 1);
  const colPhone = findCol(["رقم الهاتف", "الهاتف", "الجوال", "phone", "phone_raw"], 2);
  const colAddress = findCol(["العنوان", "العنوان المدينة", "المدينة", "address", "city"], 3);
  const colCredit = findCol(["حد الائتمان", "سقف الائتمان", "credit limit", "credit_limit"], 4);
  const colOpening = findCol(["الرصيد الافتتاحي", "الرصيد", "opening balance", "opening_balance", "balance"], 5);

  const customers: Customer[] = [];
  const errors: string[] = [];

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((cell) => String(cell ?? "").trim() === "")) continue;

    const nameAr = String(row[colNameAr] ?? "").trim();
    const nameEn = String(row[colNameEn] ?? "").trim();
    const phone = toAsciiDigits(row[colPhone] ?? "").trim();
    const address = String(row[colAddress] ?? "").trim();
    const creditLimit = parseSignedAmount(row[colCredit] ?? 0);
    const openingBalance = parseSignedAmount(row[colOpening] ?? 0);

    if (!nameAr) {
      errors.push(`السطر ${i + 1}: اسم العميل بالعربي مطلوب.`);
      continue;
    }
    if (Number.isNaN(creditLimit) || creditLimit < 0) {
      errors.push(`السطر ${i + 1} (${nameAr}): سقف الائتمان غير صالح.`);
      continue;
    }
    if (Number.isNaN(openingBalance)) {
      errors.push(`السطر ${i + 1} (${nameAr}): الرصيد الافتتاحي غير صالح.`);
      continue;
    }

    customers.push({
      id: generateSafeUuid(),
      code: `MEDO-AR-${String(i).padStart(4, "0")}`,
      nameAr,
      nameEn,
      phone,
      address,
      creditLimit,
      openingBalance,
      currentBalance: openingBalance,
      status: "ACTIVE",
      currency: defaultCurrency,
    } as Customer);
  }

  return { customers, errors };
}
