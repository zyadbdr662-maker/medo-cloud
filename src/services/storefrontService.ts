import { supabase } from "../lib/supabaseClient";

export const DEFAULT_STORE_COMPANY_NAME = "مجموعة بن زياد التجارية المحدودة";
export const DEFAULT_STORE_ACTIVITY =
  "مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية (أسمدة، مبيدات، بيوت محمية، رشاشات، وبذور)";
export const DEFAULT_STORE_ADDRESS = "خمر - الكدوي - عمارة القلمي - دور أرضي";
export const DEFAULT_STORE_PHONES = ["07617143", "773586047", "715779976"];
export const DEFAULT_STORE_WHATSAPP = "967773586047";

export const STORE_CATEGORIES = [
  "الكل",
  "مواد البناء",
  "الكهرباء",
  "السباكة",
  "المستلزمات الزراعية",
] as const;

export type StoreCategoryName = (typeof STORE_CATEGORIES)[number];

export interface StoreSettingsRecord {
  tenant_slug: string;
  company_name: string;
  activity_desc: string;
  address: string;
  phones: string[];
  whatsapp_number: string;
  facebook_url: string;
  instagram_url: string;
  tiktok_url: string;
  x_url: string;
  is_store_active: boolean;
  currency_label: string;
  updated_at?: string;
}

export interface PricingConditionRecord {
  id: string;
  tenant_slug: string;
  product_id: string;
  condition_type: "قائمة" | "جملة" | "مشروع" | string;
  price: number;
  min_quantity: number;
}

export interface StoreUsageTableRow {
  aspect: string;
  detail: string;
}

export interface StoreProductItem {
  id: string;
  tenant_slug: string;
  name: string;
  sku: string;
  unit: string;
  selling_price: number;
  store_price: number | null;
  effective_price: number;
  quantity: number;
  is_published: boolean;
  image_url: string | null;
  category_name: string;
  attributes?: Record<string, string | number | boolean>;
  pricing_conditions?: PricingConditionRecord[];
  ai_description?: string | null;
  ai_features?: string[];
  ai_usage_table?: StoreUsageTableRow[];
  ai_enhanced_image_url?: string | null;
}

export interface StoreCartLine {
  product: StoreProductItem;
  qty: number;
}

export interface StoreOrderItemPayload {
  id: string;
  name: string;
  sku: string;
  unit: string;
  unit_price: number;
  qty: number;
  line_total: number;
}

export interface StoreOrderRecord {
  id: string;
  order_number: string;
  tenant_slug: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  notes: string;
  items_json: StoreOrderItemPayload[];
  total_amount: number;
  currency: string;
  status: "pending" | "confirmed" | "completed" | "cancelled" | string;
  created_at: string;
}

export function normalizeStoreTenantSlug(rawSlug?: string | null): string {
  const clean = (rawSlug || "").trim().toLowerCase();
  return clean || "bin-ziyad";
}

const TENANT_STORE_PRESETS: Record<
  string,
  Partial<Pick<StoreSettingsRecord, "company_name" | "activity_desc" | "address" | "phones" | "whatsapp_number">>
> = {
  "bin-ziyad": {
    company_name: DEFAULT_STORE_COMPANY_NAME,
    activity_desc: DEFAULT_STORE_ACTIVITY,
    address: DEFAULT_STORE_ADDRESS,
    phones: [...DEFAULT_STORE_PHONES],
    whatsapp_number: DEFAULT_STORE_WHATSAPP,
  },
  "al-slam-company": {
    company_name: "السلام كمباني",
    activity_desc: "منصة متكاملة لتوريد مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية",
    address: "اليمن",
    phones: [...DEFAULT_STORE_PHONES],
    whatsapp_number: DEFAULT_STORE_WHATSAPP,
  },
  "badr-ayed-trading": {
    company_name: "شركة بدر عايض التجارية",
    activity_desc: "توريد مواد البناء، الأدوات الكهربائية، مستلزمات السباكة، والقطاع الزراعي",
    address: "اليمن",
    phones: [...DEFAULT_STORE_PHONES],
    whatsapp_number: DEFAULT_STORE_WHATSAPP,
  },
};

export function getDefaultStoreSettings(tenantSlug: string): StoreSettingsRecord {
  const cleanSlug = normalizeStoreTenantSlug(tenantSlug);
  const preset = TENANT_STORE_PRESETS[cleanSlug];
  return {
    tenant_slug: cleanSlug,
    company_name: preset?.company_name || DEFAULT_STORE_COMPANY_NAME,
    activity_desc: preset?.activity_desc || DEFAULT_STORE_ACTIVITY,
    address: preset?.address || DEFAULT_STORE_ADDRESS,
    phones: preset?.phones ? [...preset.phones] : [...DEFAULT_STORE_PHONES],
    whatsapp_number: preset?.whatsapp_number || DEFAULT_STORE_WHATSAPP,
    facebook_url: "",
    instagram_url: "",
    tiktok_url: "",
    x_url: "",
    is_store_active: true,
    currency_label: "ر.ي",
  };
}

export function inferStoreCategory(name: string, rawCategory?: string | null): string {
  const existing = (rawCategory || "").trim();
  const normalizedExisting = existing.toLowerCase();

  if (
    existing === "مواد البناء" ||
    existing === "الكهرباء" ||
    existing === "السباكة" ||
    existing === "المستلزمات الزراعية"
  ) {
    return existing;
  }

  if (normalizedExisting) {
    if (/(زراع|agri|farm|fertilizer|seed|pesticide)/i.test(normalizedExisting)) {
      return "المستلزمات الزراعية";
    }
    if (/(كهرب|elec|cable|wire|light|power)/i.test(normalizedExisting)) {
      return "الكهرباء";
    }
    if (/(سباك|plumb|pipe|water|ppr|valve)/i.test(normalizedExisting)) {
      return "السباكة";
    }
    if (/(بناء|إنشاء|build|construct|cement|steel|hardware)/i.test(normalizedExisting)) {
      return "مواد البناء";
    }
  }

  const text = `${existing} ${name}`.toLowerCase();
  if (
    /(سماد|أسمدة|مبيد|مبيدات|بذور|بذر|زراع|رشاش|محمية|بيوت محمية|تنقيط|شتل|تربة|نبات)/i.test(
      text
    )
  ) {
    return "المستلزمات الزراعية";
  }
  if (
    /(سلك|كابل|كيبل|قاطع|قواطع|كهرب|لمبة|ليد|led|إضاءة|انارة|فيش|مفتاح كهرب|محول|طاقة شمسية)/i.test(
      text
    )
  ) {
    return "الكهرباء";
  }
  if (
    /(سباك|ماسورة|مواسير|أنبوب|انابيب|ppr|محبس|حنفية|خلاط|خزان|صرف|بلف|كوع|جلبة|مضخة مياه)/i.test(
      text
    )
  ) {
    return "السباكة";
  }
  return "مواد البناء";
}

export interface StoreSettingsResolution {
  exists: boolean;
  settings: StoreSettingsRecord;
}

async function withQueryTimeout<T>(
  promise: PromiseLike<T>,
  timeoutMs = 3500,
  timeoutMessage = "تعذر تحميل المتجر، يرجى المحاولة لاحقاً"
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function resolveStoreSettingsAndExistence(
  tenantSlug: string
): Promise<StoreSettingsResolution> {
  const rawClean = (tenantSlug || "").trim().toLowerCase();
  if (!rawClean) {
    return { exists: false, settings: getDefaultStoreSettings("bin-ziyad") };
  }

  const activeSlug = normalizeStoreTenantSlug(rawClean);
  const fallback = getDefaultStoreSettings(activeSlug);

  const [storeRes, tenantRes, subRes, invRes, pharmRes] = await Promise.all([
    withQueryTimeout(
      supabase
        .from("store_settings")
        .select("*")
        .eq("tenant_slug", activeSlug)
        .maybeSingle()
    ).catch((err) => ({ data: null, error: err })),
    withQueryTimeout(
      supabase
        .from("tenants")
        .select("tenant_slug, name_ar, name_en, phone")
        .eq("tenant_slug", activeSlug)
        .maybeSingle()
    ).catch((err) => ({ data: null, error: err })),
    withQueryTimeout(
      supabase
        .from("subscriptions")
        .select("tenant_slug, status")
        .eq("tenant_slug", activeSlug)
        .maybeSingle()
    ).catch((err) => ({ data: null, error: err })),
    withQueryTimeout(
      supabase
        .from("inventory")
        .select("id")
        .eq("tenant_slug", activeSlug)
        .limit(1)
    ).catch((err) => ({ data: null, error: err })),
    withQueryTimeout(
      supabase
        .from("pharmacy_medicines")
        .select("id")
        .eq("tenant_slug", activeSlug)
        .limit(1)
    ).catch((err) => ({ data: null, error: err })),
  ]);

  const storeData: any = !storeRes.error ? storeRes.data : null;
  const tenantData: any = !tenantRes.error ? tenantRes.data : null;
  const subData: any = !subRes.error ? subRes.data : null;
  const invData: any[] = !invRes.error && Array.isArray(invRes.data) ? invRes.data : [];
  const pharmData: any[] = !pharmRes.error && Array.isArray(pharmRes.data) ? pharmRes.data : [];

  const foundInDb = Boolean(
    storeData || tenantData || subData || invData.length > 0 || pharmData.length > 0
  );
  const anyQuerySucceeded =
    !storeRes.error ||
    !tenantRes.error ||
    !subRes.error ||
    !invRes.error ||
    !pharmRes.error;

  if (!foundInDb) {
    if (!anyQuerySucceeded) {
      throw new Error("تعذر الاتصال بقاعدة البيانات حالياً. يرجى المحاولة لاحقاً.");
    }
    return { exists: false, settings: fallback };
  }

  const tenantPhones =
    typeof tenantData?.phone === "string" && tenantData.phone.trim()
      ? tenantData.phone
          .split(/[-،,/]/)
          .map((p: string) => p.trim())
          .filter(Boolean)
      : [];

  return {
    exists: true,
    settings: {
      tenant_slug: activeSlug,
      company_name:
        storeData?.company_name ||
        tenantData?.name_ar ||
        tenantData?.name_en ||
        fallback.company_name,
      activity_desc: storeData?.activity_desc || fallback.activity_desc,
      address: storeData?.address || fallback.address,
      phones:
        Array.isArray(storeData?.phones) && storeData.phones.length > 0
          ? storeData.phones
          : tenantPhones.length > 0
          ? tenantPhones
          : fallback.phones,
      whatsapp_number: storeData?.whatsapp_number || fallback.whatsapp_number,
      facebook_url: storeData?.facebook_url || "",
      instagram_url: storeData?.instagram_url || "",
      tiktok_url: storeData?.tiktok_url || "",
      x_url: storeData?.x_url || "",
      is_store_active: storeData ? storeData.is_store_active !== false : true,
      currency_label: storeData?.currency_label || fallback.currency_label,
      updated_at: storeData?.updated_at,
    },
  };
}

export async function fetchStoreSettings(
  tenantSlug: string
): Promise<StoreSettingsRecord> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const fallback = getDefaultStoreSettings(activeSlug);

  try {
    const res = await resolveStoreSettingsAndExistence(activeSlug);
    return res.settings;
  } catch {
    return fallback;
  }
}

export async function saveStoreSettings(
  tenantSlug: string,
  settings: Partial<StoreSettingsRecord>
): Promise<StoreSettingsRecord> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const base = getDefaultStoreSettings(activeSlug);
  const payload = {
    tenant_slug: activeSlug,
    company_name: (settings.company_name || base.company_name).trim(),
    activity_desc: (settings.activity_desc || base.activity_desc).trim(),
    address: (settings.address || base.address).trim(),
    phones:
      Array.isArray(settings.phones) && settings.phones.length > 0
        ? settings.phones.map((p) => p.trim()).filter(Boolean)
        : base.phones,
    whatsapp_number: (settings.whatsapp_number || base.whatsapp_number)
      .replace(/[^\d]/g, "")
      .trim() || DEFAULT_STORE_WHATSAPP,
    facebook_url: (settings.facebook_url || "").trim(),
    instagram_url: (settings.instagram_url || "").trim(),
    tiktok_url: (settings.tiktok_url || "").trim(),
    x_url: (settings.x_url || "").trim(),
    is_store_active: settings.is_store_active !== false,
    currency_label: (settings.currency_label || base.currency_label).trim(),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await withQueryTimeout(
    supabase
      .from("store_settings")
      .upsert([payload], { onConflict: "tenant_slug" })
      .eq("tenant_slug", activeSlug)
      .select()
      .single()
  );

  if (error || !data) {
    throw new Error(error?.message || "تعذر حفظ إعدادات المتجر الإلكتروني.");
  }

  return data as StoreSettingsRecord;
}

function parseProductAttributes(
  raw: unknown
): Record<string, string | number | boolean> | undefined {
  if (!raw) return undefined;
  if (typeof raw === "object" && !Array.isArray(raw)) {
    const entries = Object.entries(raw as Record<string, unknown>).filter(
      ([k, v]) => k.trim() !== "" && v !== null && v !== undefined && String(v).trim() !== ""
    );
    if (entries.length === 0) return undefined;
    return Object.fromEntries(entries) as Record<string, string | number | boolean>;
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parseProductAttributes(parsed);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function resolveUnitPriceForQuantity(
  product: StoreProductItem,
  qty: number
): { price: number; conditionLabel?: string } {
  const basePrice = Number(product.effective_price) || 0;
  const conditions = product.pricing_conditions;
  if (!conditions || conditions.length === 0) {
    return { price: basePrice };
  }

  const eligible = conditions
    .filter((c) => Number(qty) >= Number(c.min_quantity || 1) && Number(c.price) > 0)
    .sort((a, b) => Number(b.min_quantity || 1) - Number(a.min_quantity || 1));

  if (eligible.length > 0) {
    return {
      price: Number(eligible[0].price),
      conditionLabel: eligible[0].condition_type,
    };
  }

  return { price: basePrice };
}

export async function fetchPricingConditionsForTenant(
  tenantSlug: string
): Promise<Record<string, PricingConditionRecord[]>> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const grouped: Record<string, PricingConditionRecord[]> = {};
  try {
    const { data, error } = await withQueryTimeout(
      supabase
        .from("pricing_conditions")
        .select("id, tenant_slug, product_id, condition_type, price, min_quantity")
        .eq("tenant_slug", activeSlug)
        .order("min_quantity", { ascending: true }),
      3500
    );

    if (error || !Array.isArray(data)) {
      return grouped;
    }

    for (const row of data as any[]) {
      const pid = String(row.product_id || "").trim();
      if (!pid) continue;
      if (!grouped[pid]) grouped[pid] = [];
      grouped[pid].push({
        id: String(row.id),
        tenant_slug: activeSlug,
        product_id: pid,
        condition_type: String(row.condition_type || "قائمة"),
        price: Number(row.price ?? 0),
        min_quantity: Number(row.min_quantity ?? 1),
      });
    }
  } catch {
    // تجاهل آمن إذا لم يُنشأ جدول pricing_conditions بعد
  }
  return grouped;
}

function parseAiFeatures(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item || "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    try {
      return parseAiFeatures(JSON.parse(raw));
    } catch {
      return raw
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function parseAiUsageTable(raw: unknown): StoreUsageTableRow[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item: any) => ({
        aspect: String(item?.aspect || item?.title || item?.key || "").trim(),
        detail: String(item?.detail || item?.value || item?.description || "").trim(),
      }))
      .filter((r) => r.aspect && r.detail);
  }
  if (typeof raw === "string") {
    try {
      return parseAiUsageTable(JSON.parse(raw));
    } catch {
      return [];
    }
  }
  return [];
}

function mapRawToStoreProduct(
  row: any,
  activeSlug: string,
  conditionsMap?: Record<string, PricingConditionRecord[]>
): StoreProductItem {
  const sellingPrice = Number(row.selling_price ?? 0);
  const storePrice =
    row.store_price !== null && row.store_price !== undefined && Number(row.store_price) > 0
      ? Number(row.store_price)
      : null;
  const effectivePrice = storePrice ?? sellingPrice;
  const productId = String(row.id);

  return {
    id: productId,
    tenant_slug: activeSlug,
    name: String(row.name || "صنف"),
    sku: String(row.sku || row.barcode || ""),
    unit: String(row.unit || "حبة"),
    selling_price: sellingPrice,
    store_price: storePrice,
    effective_price: effectivePrice,
    quantity: Number(row.quantity ?? 0),
    is_published: row.is_published !== undefined ? Boolean(row.is_published) : true,
    image_url: row.image_url ? String(row.image_url) : null,
    category_name: inferStoreCategory(
      String(row.name || ""),
      row.category_name || row.category
    ),
    attributes: parseProductAttributes(row.attributes),
    pricing_conditions: conditionsMap?.[productId] || [],
    ai_description: row.ai_description ? String(row.ai_description) : null,
    ai_features: parseAiFeatures(row.ai_features),
    ai_usage_table: parseAiUsageTable(row.ai_usage_table),
    ai_enhanced_image_url: row.ai_enhanced_image_url
      ? String(row.ai_enhanced_image_url)
      : null,
  };
}

function isMissingSchemaColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("column") ||
    msg.includes("schema cache")
  );
}

async function fetchPaginatedPublishedFromPharmacyMedicines(
  activeSlug: string
): Promise<any[]> {
  const pageSize = 1000;
  const allRows: any[] = [];
  const extendedColumns =
    "id, tenant_slug, name, barcode, category, selling_price, store_price, quantity, is_published, image_url, unit, attributes, ai_description, ai_features, ai_usage_table, ai_enhanced_image_url";
  const coreColumns =
    "id, tenant_slug, name, barcode, category, selling_price, quantity, is_published";
  const legacyColumns =
    "id, tenant_slug, name, barcode, category, selling_price, quantity";

  let mode: "extended" | "core" | "legacy" = "extended";
  let from = 0;

  while (true) {
    const selectCols =
      mode === "extended"
        ? extendedColumns
        : mode === "core"
        ? coreColumns
        : legacyColumns;

    let query = supabase
      .from("pharmacy_medicines")
      .select(selectCols)
      .eq("tenant_slug", activeSlug);

    if (mode !== "legacy") {
      query = query.eq("is_published", true);
    }

    const res: { data: any[] | null; error: any } = await withQueryTimeout(
      query
        .order("name", { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + pageSize - 1),
      8000
    );

    if (res.error) {
      if (isMissingSchemaColumnError(res.error)) {
        if (mode === "extended") {
          mode = "core";
          continue;
        }
        if (mode === "core") {
          mode = "legacy";
          continue;
        }
      }
      break;
    }

    const batch = Array.isArray(res.data) ? res.data : [];
    if (batch.length === 0) break;
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return allRows;
}

async function fetchPaginatedFromTableOrView(
  tableOrView: "store_public_products" | "inventory",
  activeSlug: string,
  filterPublished: boolean
): Promise<any[]> {
  const pageSize = 1000;
  const allRows: any[] = [];
  const sapColumns =
    "id, tenant_slug, name, sku, unit, selling_price, store_price, quantity, is_published, image_url, category_name, attributes, ai_description, ai_features, ai_usage_table, ai_enhanced_image_url";
  const legacyColumns =
    "id, tenant_slug, name, sku, unit, selling_price, store_price, quantity, is_published, image_url, category_name";
  const basicColumns = "id, tenant_slug, name, sku, unit, selling_price, quantity";

  let mode: "sap" | "legacy" | "basic" = "sap";
  let from = 0;

  while (true) {
    const selectCols =
      mode === "sap" ? sapColumns : mode === "legacy" ? legacyColumns : basicColumns;

    let query = supabase
      .from(tableOrView)
      .select(selectCols)
      .eq("tenant_slug", activeSlug);

    if (filterPublished && mode !== "basic") {
      query = query.eq("is_published", true);
    }

    const res: { data: any[] | null; error: any } = await withQueryTimeout(
      query
        .order("name", { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + pageSize - 1),
      8000
    );

    if (res.error) {
      if (isMissingSchemaColumnError(res.error)) {
        if (mode === "sap") {
          mode = "legacy";
          continue;
        }
        if (mode === "legacy") {
          mode = "basic";
          continue;
        }
      }
      break;
    }

    const batch = Array.isArray(res.data) ? res.data : [];
    if (batch.length === 0) break;
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return allRows;
}

// جلب الأصناف المنشورة للزوار من جدول pharmacy_medicines مباشرة (مع دعم الترقيم لكامل 4847+ صنف وبدون طلب cost_price)
export async function fetchPublishedStoreProducts(
  tenantSlug: string
): Promise<StoreProductItem[]> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const conditionsPromise = fetchPricingConditionsForTenant(activeSlug);

  // 1) المصدر الموحد الأساسي: جدول pharmacy_medicines مباشرة (tenant_slug + is_published = true)
  try {
    const pharmRows = await fetchPaginatedPublishedFromPharmacyMedicines(activeSlug);
    if (pharmRows.length > 0) {
      const conditionsMap = await conditionsPromise;
      return pharmRows.map((r) => mapRawToStoreProduct(r, activeSlug, conditionsMap));
    }
  } catch {
    // متابعة للمسار الاحتياطي عند تعذر الاتصال
  }

  // 2) مسار بديل: العرض الآمن store_public_products (بأعمدة SAP المرنة)
  try {
    const viewRows = await fetchPaginatedFromTableOrView(
      "store_public_products",
      activeSlug,
      false
    );
    if (viewRows.length > 0) {
      const conditionsMap = await conditionsPromise;
      return viewRows.map((r) => mapRawToStoreProduct(r, activeSlug, conditionsMap));
    }
  } catch {
    // متابعة للمسار البديل
  }

  // 3) مسار بديل من جدول inventory مباشرة مع شرط is_published = true (بدون cost_price)
  try {
    const invRows = await fetchPaginatedFromTableOrView("inventory", activeSlug, true);
    if (invRows.length > 0) {
      const conditionsMap = await conditionsPromise;
      return invRows.map((r) => mapRawToStoreProduct(r, activeSlug, conditionsMap));
    }
  } catch {
    // تجاهل آمن (Fail-Safe)
  }

  return [];
}

// جلب كافة أصناف المنشأة لإدارتها في لوحة المالك وإعدادات المتجر (معزولة بـ tenant_slug)
export async function fetchManageableInventoryForStore(
  tenantSlug: string
): Promise<StoreProductItem[]> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const pageSize = 1000;

  // 1) محاولة الجلب من pharmacy_medicines مع الترقيم لكامل الأصناف
  try {
    const pharmRows: any[] = [];
    let from = 0;
    let cols =
      "id, tenant_slug, name, barcode, category, selling_price, store_price, quantity, is_published, image_url, unit, ai_description, ai_features, ai_usage_table, ai_enhanced_image_url";
    let fallbackTried = false;

    while (true) {
      const { data, error } = await supabase
        .from("pharmacy_medicines")
        .select(cols)
        .eq("tenant_slug", activeSlug)
        .order("name", { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + pageSize - 1);

      if (error) {
        if (!fallbackTried && isMissingSchemaColumnError(error)) {
          fallbackTried = true;
          cols = "id, tenant_slug, name, barcode, category, selling_price, quantity, is_published";
          continue;
        }
        break;
      }

      const batch = Array.isArray(data) ? data : [];
      if (batch.length === 0) break;
      pharmRows.push(...batch);
      if (batch.length < pageSize) break;
      from += pageSize;
    }

    if (pharmRows.length > 0) {
      return pharmRows.map((r) => mapRawToStoreProduct(r, activeSlug));
    }
  } catch {
    // متابعة لجدول inventory
  }

  // 2) مسار بديل من جدول inventory مع الترقيم حتى 10,000 صنف
  const maxRows = 10000;
  const aiInventoryColumns =
    "id, tenant_slug, name, sku, unit, selling_price, store_price, quantity, is_published, image_url, category_name, ai_description, ai_features, ai_usage_table, ai_enhanced_image_url";
  const safeColumns =
    "id, tenant_slug, name, sku, unit, selling_price, store_price, quantity, is_published, image_url, category_name";

  const invRows: any[] = [];
  let invFrom = 0;
  let invCols = aiInventoryColumns;
  let invFallbackTried = false;

  while (invRows.length < maxRows) {
    const invTo = Math.min(invFrom + pageSize - 1, maxRows - 1);
    const { data, error } = await supabase
      .from("inventory")
      .select(invCols)
      .eq("tenant_slug", activeSlug)
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(invFrom, invTo);

    if (error) {
      if (!invFallbackTried && isMissingSchemaColumnError(error)) {
        invFallbackTried = true;
        invCols = safeColumns;
        continue;
      }
      if (invRows.length === 0) {
        throw new Error(error.message || "تعذر جلب قائمة أصناف المنشأة.");
      }
      break;
    }

    const batch = Array.isArray(data) ? data : [];
    if (batch.length === 0) break;
    invRows.push(...batch);
    if (batch.length < pageSize) break;
    invFrom += pageSize;
  }

  return invRows.slice(0, maxRows).map((r) => mapRawToStoreProduct(r, activeSlug));
}

export async function upsertInventoryStorePublishState(
  tenantSlug: string,
  item: {
    id: string;
    name: string;
    sku?: string;
    unit?: string;
    selling_price?: number;
    quantity?: number;
    is_published: boolean;
    store_price?: number | null;
    category_name?: string;
    image_url?: string | null;
  }
): Promise<void> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const resolvedCategory = inferStoreCategory(item.name, item.category_name);
  const resolvedStorePrice =
    item.store_price !== undefined && item.store_price !== null && Number(item.store_price) > 0
      ? Number(item.store_price)
      : null;

  // محاولة التحديث في pharmacy_medicines أولاً إذا كان الصنف موجوداً فيه
  const pharmCheck = await supabase
    .from("pharmacy_medicines")
    .select("id")
    .eq("id", item.id)
    .eq("tenant_slug", activeSlug)
    .maybeSingle();

  if (!pharmCheck.error && pharmCheck.data) {
    const pharmUpdate: Record<string, any> = {
      name: item.name,
      barcode: item.sku || "",
      selling_price: Number(item.selling_price ?? 0),
      quantity: Number(item.quantity ?? 0),
      is_published: Boolean(item.is_published),
      category: resolvedCategory,
      ...(resolvedStorePrice !== null ? { store_price: resolvedStorePrice } : {}),
      ...(item.image_url ? { image_url: item.image_url.trim() } : {}),
    };

    let { error: pharmErr } = await supabase
      .from("pharmacy_medicines")
      .update(pharmUpdate)
      .eq("id", item.id)
      .eq("tenant_slug", activeSlug);

    if (pharmErr && isMissingSchemaColumnError(pharmErr)) {
      const retryRes = await supabase
        .from("pharmacy_medicines")
        .update({
          name: item.name,
          barcode: item.sku || "",
          selling_price: Number(item.selling_price ?? 0),
          quantity: Number(item.quantity ?? 0),
          is_published: Boolean(item.is_published),
          category: resolvedCategory,
        })
        .eq("id", item.id)
        .eq("tenant_slug", activeSlug);
      pharmErr = retryRes.error;
    }

    if (!pharmErr) return;
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const safeInventoryId =
    typeof item.id === "string" && uuidRegex.test(item.id.trim())
      ? item.id.trim()
      : typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0;
          const v = c === "x" ? r : (r & 0x3) | 0x8;
          return v.toString(16);
        });

  const updatePayload = {
    id: safeInventoryId,
    tenant_slug: activeSlug,
    name: item.name,
    sku: item.sku || "",
    unit: item.unit || "حبة",
    selling_price: Number(item.selling_price ?? 0),
    quantity: Number(item.quantity ?? 0),
    is_published: Boolean(item.is_published),
    store_price: resolvedStorePrice,
    category_name: resolvedCategory,
    image_url: item.image_url ? item.image_url.trim() : null,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("inventory")
    .upsert([updatePayload], { onConflict: "id" })
    .eq("tenant_slug", activeSlug);

  if (error) {
    throw new Error(error.message || "تعذر تحديث حالة نشر الصنف في المتجر.");
  }
}

export async function uploadAiEnhancedImageToStorage(
  tenantSlug: string,
  productId: string,
  imageInput: string
): Promise<string> {
  const trimmed = (imageInput || "").trim();
  if (!trimmed) return "";
  if (!trimmed.startsWith("data:image/")) {
    return trimmed;
  }

  try {
    const activeSlug = normalizeStoreTenantSlug(tenantSlug);
    const match = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
    if (!match) return trimmed;

    const mimeType = match[1];
    const ext = mimeType.includes("png") ? "png" : "jpg";
    const base64Clean = match[2];
    const byteChars = atob(base64Clean);
    const byteNumbers = new Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
      byteNumbers[i] = byteChars.charCodeAt(i);
    }
    const blob = new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
    const filePath = `${activeSlug}/ai-${productId}-${Date.now()}.${ext}`;

    const uploadRes = await supabase.storage
      .from("store-images")
      .upload(filePath, blob, { upsert: true, contentType: mimeType });

    if (!uploadRes.error) {
      const publicUrlRes = supabase.storage
        .from("store-images")
        .getPublicUrl(filePath);
      if (publicUrlRes?.data?.publicUrl) {
        return publicUrlRes.data.publicUrl;
      }
    }
  } catch {
    // Fallback to optimized JPEG data URL if storage bucket is not provisioned
  }

  return trimmed;
}

export async function saveProductAiStudioContent(
  tenantSlug: string,
  payload: {
    id: string;
    name: string;
    sku?: string;
    unit?: string;
    selling_price?: number;
    quantity?: number;
    is_published?: boolean;
    category_name?: string;
    ai_description: string;
    ai_features: string[];
    ai_usage_table: StoreUsageTableRow[];
    ai_enhanced_image_url: string | null;
  }
): Promise<{ savedImageUrl: string | null }> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const resolvedImageUrl = payload.ai_enhanced_image_url
    ? await uploadAiEnhancedImageToStorage(
        activeSlug,
        payload.id,
        payload.ai_enhanced_image_url
      )
    : null;

  const aiFields = {
    ai_description: payload.ai_description.trim() || null,
    ai_features: payload.ai_features.map((f) => f.trim()).filter(Boolean),
    ai_usage_table: payload.ai_usage_table.filter(
      (r) => r.aspect.trim() && r.detail.trim()
    ),
    ai_enhanced_image_url: resolvedImageUrl,
  };

  // 1) التحقق هل الصنف موجود في pharmacy_medicines
  const pharmCheck = await supabase
    .from("pharmacy_medicines")
    .select("id")
    .eq("id", payload.id)
    .eq("tenant_slug", activeSlug)
    .maybeSingle();

  if (!pharmCheck.error && pharmCheck.data) {
    const { error: pharmErr } = await supabase
      .from("pharmacy_medicines")
      .update(aiFields)
      .eq("id", payload.id)
      .eq("tenant_slug", activeSlug);

    if (pharmErr) {
      if (isMissingSchemaColumnError(pharmErr)) {
        throw new Error(
          "يرجى تنفيذ كود SQL الخاص بأعمدة الذكاء الاصطناعي (ai_description, ai_features, ai_usage_table, ai_enhanced_image_url) في Supabase أولاً."
        );
      }
      throw new Error(pharmErr.message || "تعذر حفظ بيانات الذكاء الاصطناعي في pharmacy_medicines.");
    }
    return { savedImageUrl: resolvedImageUrl };
  }

  // 2) الحفظ أو التحديث في جدول inventory للمنشأة
  const invCheck = await supabase
    .from("inventory")
    .select("id")
    .eq("id", payload.id)
    .eq("tenant_slug", activeSlug)
    .maybeSingle();

  if (!invCheck.error && invCheck.data) {
    const { error: invUpdateErr } = await supabase
      .from("inventory")
      .update({
        ...aiFields,
        updated_at: new Date().toISOString(),
      })
      .eq("id", payload.id)
      .eq("tenant_slug", activeSlug);

    if (invUpdateErr) {
      if (isMissingSchemaColumnError(invUpdateErr)) {
        throw new Error(
          "يرجى تنفيذ كود SQL الخاص بأعمدة الذكاء الاصطناعي (ai_description, ai_features, ai_usage_table, ai_enhanced_image_url) في جدول inventory أولاً."
        );
      }
      throw new Error(invUpdateErr.message || "تعذر حفظ بيانات الذكاء الاصطناعي في inventory.");
    }
    return { savedImageUrl: resolvedImageUrl };
  }

  const { error: invUpsertErr } = await supabase
    .from("inventory")
    .upsert(
      [
        {
          id: payload.id,
          tenant_slug: activeSlug,
          name: payload.name,
          sku: payload.sku || "",
          unit: payload.unit || "حبة",
          selling_price: Number(payload.selling_price ?? 0),
          quantity: Number(payload.quantity ?? 0),
          is_published: payload.is_published !== false,
          category_name: inferStoreCategory(payload.name, payload.category_name),
          ...aiFields,
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: "id" }
    )
    .eq("tenant_slug", activeSlug);

  if (invUpsertErr) {
    if (isMissingSchemaColumnError(invUpsertErr)) {
      throw new Error(
        "يرجى تنفيذ كود SQL لإضافة أعمدة (ai_description, ai_features, ai_usage_table, ai_enhanced_image_url) في Supabase أولاً."
      );
    }
    throw new Error(invUpsertErr.message || "تعذر حفظ محتوى الذكاء الاصطناعي.");
  }

  return { savedImageUrl: resolvedImageUrl };
}

export function generateStoreOrderNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BZ-${y}${m}${d}-${rand}`;
}

export function buildOrderWhatsAppUrl(params: {
  whatsappNumber: string;
  companyName: string;
  address: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes?: string;
  currency: string;
  items: StoreOrderItemPayload[];
  totalAmount: number;
}): string {
  const cleanPhone =
    (params.whatsappNumber || DEFAULT_STORE_WHATSAPP).replace(/[^\d]/g, "") ||
    DEFAULT_STORE_WHATSAPP;

  const lines = [
    `*طلب جديد من المتجر الإلكتروني*`,
    `*المنشأة:* ${params.companyName || DEFAULT_STORE_COMPANY_NAME}`,
    `*العنوان:* ${params.address || DEFAULT_STORE_ADDRESS}`,
    `*رقم الطلب:* ${params.orderNumber}`,
    `--------------------------------`,
    `*العميل:* ${params.customerName}`,
    `*رقم التواصل:* ${params.customerPhone}`,
    params.customerAddress ? `*عنوان التوصيل:* ${params.customerAddress}` : "",
    params.notes ? `*ملاحظات:* ${params.notes}` : "",
    `--------------------------------`,
    `*الأصناف المطلوبة:*`,
    ...params.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.qty} ${item.unit}) × ${item.unit_price.toLocaleString("en-US")} = ${item.line_total.toLocaleString("en-US")} ${params.currency}`
    ),
    `--------------------------------`,
    `*الإجمالي الكلي:* ${params.totalAmount.toLocaleString("en-US")} ${params.currency}`,
  ]
    .filter(Boolean)
    .join("\n");

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines)}`;
}

export async function submitStoreOrder(params: {
  tenantSlug: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes?: string;
  currency: string;
  cart: StoreCartLine[];
  settings: StoreSettingsRecord;
}): Promise<{ orderNumber: string; whatsappUrl: string; totalAmount: number }> {
  const activeSlug = normalizeStoreTenantSlug(params.tenantSlug);
  const cleanName = (params.customerName || "").trim();
  const cleanPhone = (params.customerPhone || "").trim();

  if (!cleanName || !cleanPhone) {
    throw new Error("يرجى إدخال اسم العميل ورقم الهاتف لإتمام الطلب.");
  }
  if (!params.cart || params.cart.length === 0) {
    throw new Error("سلة المشتريات فارغة.");
  }

  const orderNumber = generateStoreOrderNumber();
  const itemsPayload: StoreOrderItemPayload[] = params.cart.map((line) => {
    const qty = Math.max(1, Number(line.qty) || 1);
    const unitPrice = resolveUnitPriceForQuantity(line.product, qty).price;
    return {
      id: line.product.id,
      name: line.product.name,
      sku: line.product.sku,
      unit: line.product.unit,
      unit_price: unitPrice,
      qty,
      line_total: Number((qty * unitPrice).toFixed(2)),
    };
  });

  const totalAmount = itemsPayload.reduce((sum, item) => sum + item.line_total, 0);

  const { error } = await supabase.from("store_orders").insert([
    {
      order_number: orderNumber,
      tenant_slug: activeSlug,
      customer_name: cleanName,
      customer_phone: cleanPhone,
      customer_address: (params.customerAddress || "").trim(),
      notes: (params.notes || "").trim(),
      items_json: itemsPayload,
      total_amount: totalAmount,
      currency: params.currency || "ر.ي",
      status: "pending",
    },
  ]);

  if (error) {
    throw new Error(error.message || "تعذر إرسال الطلب إلى قاعدة البيانات.");
  }

  const whatsappUrl = buildOrderWhatsAppUrl({
    whatsappNumber: params.settings.whatsapp_number,
    companyName: params.settings.company_name,
    address: params.settings.address,
    orderNumber,
    customerName: cleanName,
    customerPhone: cleanPhone,
    customerAddress: (params.customerAddress || "").trim(),
    notes: (params.notes || "").trim(),
    currency: params.currency || "ر.ي",
    items: itemsPayload,
    totalAmount,
  });

  return { orderNumber, whatsappUrl, totalAmount };
}

export async function fetchTenantStoreOrders(
  tenantSlug: string
): Promise<StoreOrderRecord[]> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);

  // استدعاء آمن عبر RPC معزولة بـ tenant_slug أولاً
  const rpcRes = await supabase.rpc("get_tenant_store_orders", {
    p_tenant_slug: activeSlug,
  });

  if (!rpcRes.error && Array.isArray(rpcRes.data)) {
    return rpcRes.data as StoreOrderRecord[];
  }

  const directRes = await supabase
    .from("store_orders")
    .select("*")
    .eq("tenant_slug", activeSlug)
    .order("created_at", { ascending: false })
    .limit(200);

  if (directRes.error) {
    return [];
  }

  return (directRes.data || []) as StoreOrderRecord[];
}

export async function updateTenantStoreOrderStatus(
  tenantSlug: string,
  orderId: string,
  status: string
): Promise<void> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);

  const rpcRes = await supabase.rpc("update_tenant_store_order_status", {
    p_tenant_slug: activeSlug,
    p_order_id: orderId,
    p_status: status,
  });

  if (!rpcRes.error) {
    return;
  }

  const { error } = await supabase
    .from("store_orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("tenant_slug", activeSlug);

  if (error) {
    throw new Error(error.message || "تعذر تحديث حالة الطلب.");
  }
}

export function buildProductShareLinks(params: {
  product: StoreProductItem;
  companyName: string;
  storeUrl: string;
  currency: string;
}) {
  const shareText = `${params.product.name} - ${params.companyName}\nالسعر: ${params.product.effective_price.toLocaleString("en-US")} ${params.currency}\n${params.storeUrl}`;
  return {
    whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(shareText)}`,
    telegramShareUrl: `https://t.me/share/url?url=${encodeURIComponent(params.storeUrl)}&text=${encodeURIComponent(params.product.name)}`,
  };
}

export interface StorePublishRequestRecord {
  id: string;
  tenant_slug: string;
  store_name?: string | null;
  company_name?: string | null;
  owner_name?: string | null;
  phone?: string | null;
  status: "pending" | "approved" | "rejected" | string;
  monthly_fee?: number | null;
  rejection_reason?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at?: string | null;
  reviewed_at?: string | null;
}

export async function fetchLatestStorePublishRequest(
  tenantSlug: string
): Promise<StorePublishRequestRecord | null> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  try {
    const { data, error } = await withQueryTimeout(
      supabase
        .from("store_publish_requests")
        .select("*")
        .eq("tenant_slug", activeSlug)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      5000
    );

    if (error || !data) {
      return null;
    }

    return data as StorePublishRequestRecord;
  } catch {
    return null;
  }
}

export async function submitStorePublishRequest(params: {
  tenantSlug: string;
  storeName: string;
  notes?: string;
}): Promise<StorePublishRequestRecord> {
  const activeSlug = normalizeStoreTenantSlug(params.tenantSlug);
  const cleanName = (params.storeName || activeSlug).trim();

  // التحقق من عدم وجود طلب قيد المراجعة حالياً لنفس المنشأة
  const existing = await fetchLatestStorePublishRequest(activeSlug);
  if (existing?.status === "pending") {
    return existing;
  }
  if (existing?.status === "approved") {
    return existing;
  }

  const fullPayload = {
    tenant_slug: activeSlug,
    store_name: cleanName,
    company_name: cleanName,
    status: "pending",
    monthly_fee: 10,
    notes: (params.notes || "طلب نشر المتجر الإلكتروني (10$ / شهر)").trim(),
  };

  let res = await withQueryTimeout(
    supabase
      .from("store_publish_requests")
      .insert([fullPayload])
      .select()
      .single(),
    6000
  );

  if (res.error && isMissingSchemaColumnError(res.error)) {
    const minimalPayload = {
      tenant_slug: activeSlug,
      status: "pending",
    };
    res = await withQueryTimeout(
      supabase
        .from("store_publish_requests")
        .insert([minimalPayload])
        .select()
        .single(),
      6000
    );
  }

  if (res.error || !res.data) {
    throw new Error(
      res.error?.message || "تعذر إرسال طلب نشر المتجر إلى قاعدة البيانات."
    );
  }

  return res.data as StorePublishRequestRecord;
}

export async function fetchPendingStorePublishRequests(): Promise<
  StorePublishRequestRecord[]
> {
  try {
    const { data, error } = await withQueryTimeout(
      supabase
        .from("store_publish_requests")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
      6000
    );

    if (error || !Array.isArray(data)) {
      return [];
    }

    return data as StorePublishRequestRecord[];
  } catch {
    return [];
  }
}

export async function approveStorePublishRequest(
  requestId: string,
  tenantSlug: string
): Promise<void> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const nowIso = new Date().toISOString();

  let res = await supabase
    .from("store_publish_requests")
    .update({
      status: "approved",
      rejection_reason: null,
      reviewed_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", requestId)
    .eq("tenant_slug", activeSlug);

  if (res.error && isMissingSchemaColumnError(res.error)) {
    res = await supabase
      .from("store_publish_requests")
      .update({ status: "approved" })
      .eq("id", requestId)
      .eq("tenant_slug", activeSlug);
  }

  if (res.error) {
    throw new Error(res.error.message || "تعذر اعتماد طلب نشر المتجر.");
  }

  // تفعيل المتجر في store_settings إن كان مسجلاً
  try {
    await supabase
      .from("store_settings")
      .update({ is_store_active: true, updated_at: nowIso })
      .eq("tenant_slug", activeSlug);
  } catch {
    // ignore if store_settings row doesn't exist yet
  }
}

export async function rejectStorePublishRequest(
  requestId: string,
  tenantSlug: string,
  reason: string
): Promise<void> {
  const activeSlug = normalizeStoreTenantSlug(tenantSlug);
  const cleanReason = reason.trim();
  if (!cleanReason) {
    throw new Error("يرجى إدخال سبب رفض طلب النشر.");
  }

  const nowIso = new Date().toISOString();
  let res = await supabase
    .from("store_publish_requests")
    .update({
      status: "rejected",
      rejection_reason: cleanReason,
      reviewed_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", requestId)
    .eq("tenant_slug", activeSlug);

  if (res.error && isMissingSchemaColumnError(res.error)) {
    res = await supabase
      .from("store_publish_requests")
      .update({
        status: "rejected",
        rejection_reason: cleanReason,
      })
      .eq("id", requestId)
      .eq("tenant_slug", activeSlug);
  }

  if (res.error) {
    throw new Error(res.error.message || "تعذر رفض طلب نشر المتجر.");
  }
}
