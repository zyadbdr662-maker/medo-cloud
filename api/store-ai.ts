import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI, Type } from "@google/genai";

interface UsageTableRow {
  aspect: string;
  detail: string;
}

interface GeneratedCopyPayload {
  ai_description: string;
  ai_features: string[];
  ai_usage_table: UsageTableRow[];
}

interface ParsedInvoiceItemPayload {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

interface ParsedInvoicePayload {
  vendorName: string;
  invoiceNumber: string;
  date: string;
  dueDate?: string;
  taxRate?: number;
  discount?: number;
  currency?: string;
  notes: string;
  items: ParsedInvoiceItemPayload[];
}

function getHfToken(): string | null {
  const raw =
    process.env.HF_TOKEN ||
    process.env.HUGGINGFACE_API_KEY ||
    process.env.HUGGINGFACE_TOKEN ||
    "";
  const clean = raw.trim();
  if (!clean || clean === "MY_HF_TOKEN" || clean.startsWith("hf_xxx")) {
    return null;
  }
  return clean;
}

function getRemoveBgKey(): string | null {
  const raw = (process.env.REMOVE_BG_API_KEY || "").trim();
  return raw || null;
}

function getGeminiFreeClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function stripDataUrlPrefix(base64Input: string): {
  base64: string;
  mimeType: string;
} {
  const match = base64Input.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: "image/jpeg", base64: base64Input };
}

async function tryRemoveBgFreeApi(
  imageBuffer: Buffer,
  apiKey: string
): Promise<Buffer | null> {
  try {
    const formData = new FormData();
    formData.append(
      "image_file",
      new Blob([new Uint8Array(imageBuffer)], { type: "image/jpeg" }),
      "product.jpg"
    );
    formData.append("size", "auto");

    const response = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
      },
      body: formData,
    });

    if (!response.ok) return null;
    const arrayBuf = await response.arrayBuffer();
    return Buffer.from(arrayBuf);
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function tryHuggingFaceRemoveBg(
  imageBuffer: Buffer,
  hfToken: string
): Promise<{ buffer: Buffer; modelUsed: string } | null> {
  const models = ["Xenova/modnet", "briaai/RMBG-1.4"];

  for (let attempt = 1; attempt <= 3; attempt++) {
    for (const model of models) {
      try {
        const response = await fetch(
          `https://router.huggingface.co/hf-inference/models/${model}`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${hfToken}`,
              "Content-Type": "application/octet-stream",
            },
            body: new Uint8Array(imageBuffer),
          }
        );

        if (response.ok) {
          const contentType = response.headers.get("content-type") || "";
          if (contentType.startsWith("image/")) {
            const arrayBuf = await response.arrayBuffer();
            return { buffer: Buffer.from(arrayBuf), modelUsed: model };
          }
        }
      } catch {
        // متابعة للمحاولة التالية
      }
    }

    if (attempt < 3) {
      await sleep(3000);
    }
  }

  return null;
}

async function enhanceProductImageStudio(
  rawBase64: string,
  removeBgRequested: boolean
): Promise<{
  enhancedImageBase64: string;
  provider: string;
  backgroundRemoved: boolean;
}> {
  const { base64, mimeType } = stripDataUrlPrefix(rawBase64);
  const inputBuffer = Buffer.from(base64, "base64");

  if (!removeBgRequested) {
    return {
      enhancedImageBase64: `data:${mimeType};base64,${base64}`,
      provider: "original-image",
      backgroundRemoved: false,
    };
  }

  const removeBgKey = getRemoveBgKey();
  const hfToken = getHfToken();

  if (removeBgKey) {
    const cut = await tryRemoveBgFreeApi(inputBuffer, removeBgKey);
    if (cut) {
      return {
        enhancedImageBase64: `data:image/png;base64,${cut.toString("base64")}`,
        provider: "removebg-free",
        backgroundRemoved: true,
      };
    }
  }

  if (hfToken) {
    const result = await tryHuggingFaceRemoveBg(inputBuffer, hfToken);
    if (result) {
      return {
        enhancedImageBase64: `data:image/png;base64,${result.buffer.toString("base64")}`,
        provider: `huggingface:${result.modelUsed}`,
        backgroundRemoved: true,
      };
    }
  }

  if (!removeBgKey && !hfToken) {
    throw new Error(
      "يرجى إضافة مفتاح HF_TOKEN المجاني (من Hugging Face) أو REMOVE_BG_API_KEY في متغيرات البيئة لتشغيل تحسين وعزل خلفية الصورة."
    );
  }

  throw new Error(
    "تعذر الوصول إلى خدمة تحسين الصور المجانية حالياً بعد 3 محاولات. يمكنك تفعيل خيار \"تخطي إزالة الخلفية\" لاستخدام الصورة الأصلية مباشرة."
  );
}

function sanitizeCopyPayload(raw: any, productName: string): GeneratedCopyPayload {
  const ai_description =
    typeof raw?.ai_description === "string" && raw.ai_description.trim()
      ? raw.ai_description.trim()
      : `${productName} منتج عالي الجودة معتمد للمشاريع والاستخدام التجاري والمهني، يتميز بالموثوقية والأداء المستقر.`;

  const ai_features = Array.isArray(raw?.ai_features)
    ? raw.ai_features
        .map((f: any) => String(f || "").trim())
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const ai_usage_table: UsageTableRow[] = Array.isArray(raw?.ai_usage_table)
    ? raw.ai_usage_table
        .map((row: any) => ({
          aspect: String(row?.aspect || row?.title || row?.key || "").trim(),
          detail: String(row?.detail || row?.value || row?.description || "").trim(),
        }))
        .filter((row: UsageTableRow) => row.aspect && row.detail)
        .slice(0, 8)
    : [];

  return {
    ai_description,
    ai_features:
      ai_features.length > 0
        ? ai_features
        : [
            "جودة تصنيع عالية مطابقة للمواصفات القياسية",
            "متانة ممتازة تتحمل ظروف العمل الشاقة",
            "جاهز للتوريد الفوري من المخزون",
          ],
    ai_usage_table:
      ai_usage_table.length > 0
        ? ai_usage_table
        : [
            { aspect: "مجال الاستخدام", detail: "الاستخدام التجاري والمهني والمشاريع" },
            { aspect: "التخزين", detail: "يُحفظ في مكان جاف وبعيد عن الرطوبة المباشرة" },
            { aspect: "التوافق", detail: "متوافق مع المعايير المعتمدة في السوق المحلي" },
          ],
  };
}

function extractJsonObject(text: string): any {
  const cleaned = text
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("لم يتمكن النموذج من إرجاع JSON صالح.");
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function generateCopyWithHuggingFace(params: {
  hfToken: string;
  productName: string;
  categoryName: string;
  sku?: string;
  unit?: string;
}): Promise<{ data: GeneratedCopyPayload; provider: string }> {
  const modelsToTry = [
    process.env.HF_TEXT_MODEL || "Qwen/Qwen2.5-72B-Instruct",
    "meta-llama/Llama-3.1-8B-Instruct",
    "mistralai/Mistral-7B-Instruct-v0.3",
  ];

  const prompt = `أنت خبير تسويق إلكتروني ومواصفات منتجات باللغة العربية لمنشأة تجارية تبيع مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية.
بيانات الصنف:
- اسم الصنف: ${params.productName}
- التصنيف: ${params.categoryName || "عام"}
- الوحدة: ${params.unit || "حبة"}
- الرمز/الباركود: ${params.sku || "غير محدد"}

المطلوب إرجاع كائن JSON صريح فقط بدون أي نص خارجي يحتوي على الحقول التالية:
{
  "ai_description": "وصف تسويقي احترافي ومقنع من جملتين إلى ثلاث جمل بالعربية",
  "ai_features": ["ميزة 1", "ميزة 2", "ميزة 3", "ميزة 4"],
  "ai_usage_table": [
    { "aspect": "مجال الاستخدام", "detail": "..." },
    { "aspect": "طريقة التركيب / التشغيل", "detail": "..." },
    { "aspect": "المواصفات الأساسية", "detail": "..." },
    { "aspect": "التخزين والسلامة", "detail": "..." }
  ]
}`;

  let lastError = "";
  for (const model of modelsToTry) {
    try {
      const response = await fetch("https://router.huggingface.co/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.hfToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content:
                "أجب بصيغة JSON صالحة فقط باللغة العربية بدون أي شرح أو علامات إضافية.",
            },
            { role: "user", content: prompt },
          ],
          temperature: 0.4,
          max_tokens: 700,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        lastError = `HF (${model}) HTTP ${response.status}: ${errText.slice(0, 180)}`;
        continue;
      }

      const json: any = await response.json();
      const content = json?.choices?.[0]?.message?.content || "";
      const parsed = extractJsonObject(content);
      return {
        data: sanitizeCopyPayload(parsed, params.productName),
        provider: `huggingface:${model}`,
      };
    } catch (err: any) {
      lastError = err?.message || "Hugging Face request failed";
    }
  }

  throw new Error(lastError || "تعذر توليد الوصف عبر Hugging Face API.");
}

async function generateCopyWithGeminiFreeText(params: {
  ai: GoogleGenAI;
  productName: string;
  categoryName: string;
  sku?: string;
  unit?: string;
}): Promise<{ data: GeneratedCopyPayload; provider: string }> {
  const response = await params.ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `اكتب محتوى تسويقياً احترافياً باللغة العربية للمنتج: "${params.productName}" (التصنيف: ${params.categoryName || "عام"}، الوحدة: ${params.unit || "حبة"}، الرمز: ${params.sku || "غير محدد"}).
أرجع JSON فقط بالبنية:
{
  "ai_description": "وصف تسويقي من 2-3 جمل",
  "ai_features": ["ميزة 1", "ميزة 2", "ميزة 3", "ميزة 4"],
  "ai_usage_table": [
    { "aspect": "مجال الاستخدام", "detail": "..." },
    { "aspect": "طريقة الاستخدام أو التركيب", "detail": "..." },
    { "aspect": "التخزين والسلامة", "detail": "..." }
  ]
}`,
    config: {
      responseMimeType: "application/json",
    },
  });

  const parsed = extractJsonObject(response.text || "{}");
  return {
    data: sanitizeCopyPayload(parsed, params.productName),
    provider: "gemini-4-hydrogen",
  };
}

function sanitizeParsedInvoicePayload(raw: any): ParsedInvoicePayload {
  const vendorName = String(raw?.vendorName || raw?.supplierName || raw?.vendor || "").trim();
  const invoiceNumber = String(raw?.invoiceNumber || raw?.invoiceNo || raw?.number || "").trim();
  const rawDate = String(raw?.date || "").trim();
  const isoDateMatch = rawDate.match(/\d{4}-\d{2}-\d{2}/);
  const date = isoDateMatch ? isoDateMatch[0] : new Date().toISOString().split("T")[0];

  const rawDueDate = String(raw?.dueDate || "").trim();
  const dueDateMatch = rawDueDate.match(/\d{4}-\d{2}-\d{2}/);
  const dueDate = dueDateMatch ? dueDateMatch[0] : undefined;

  const taxRateNum = Number(raw?.taxRate);
  const discountNum = Number(raw?.discount);
  const currencyRaw = String(raw?.currency || "").trim().toUpperCase();
  const notes = String(raw?.notes || "").trim();

  const rawItems = Array.isArray(raw?.items) ? raw.items : [];
  const items: ParsedInvoiceItemPayload[] = rawItems
    .map((it: any) => {
      const description = String(it?.description || it?.name || it?.itemName || "").trim();
      const quantity = Math.max(0.01, Number(it?.quantity ?? it?.qty) || 1);
      const unitPriceRaw = Number(it?.unitPrice ?? it?.price);
      const totalRaw = Number(it?.total ?? it?.lineTotal);
      const unitPrice =
        Number.isFinite(unitPriceRaw) && unitPriceRaw >= 0
          ? unitPriceRaw
          : Number.isFinite(totalRaw) && totalRaw > 0
          ? Number((totalRaw / quantity).toFixed(2))
          : 0;
      const total =
        Number.isFinite(totalRaw) && totalRaw > 0
          ? Number(totalRaw.toFixed(2))
          : Number((quantity * unitPrice).toFixed(2));
      return {
        description: description || "صنف مشتريات",
        quantity,
        unitPrice,
        total,
      };
    })
    .filter((it: ParsedInvoiceItemPayload) => Boolean(it.description));

  return {
    vendorName: vendorName || "مورد عام",
    invoiceNumber: invoiceNumber || `INV-${Date.now().toString().slice(-6)}`,
    date,
    ...(dueDate ? { dueDate } : {}),
    ...(Number.isFinite(taxRateNum) && taxRateNum >= 0 ? { taxRate: taxRateNum } : {}),
    ...(Number.isFinite(discountNum) && discountNum >= 0 ? { discount: discountNum } : {}),
    ...(currencyRaw ? { currency: currencyRaw } : {}),
    notes,
    items:
      items.length > 0
        ? items
        : [{ description: "صنف مشتريات", quantity: 1, unitPrice: 0, total: 0 }],
  };
}

async function parseInvoiceWithGemini(params: {
  ai: GoogleGenAI;
  base64: string;
  mimeType: string;
}): Promise<{ invoice: ParsedInvoicePayload; provider: string }> {
  const prompt = `أنت نظام محاسبي دقيق لاستخراج بيانات فواتير المشتريات (OCR) من الصور باللغتين العربية والإنجليزية.
اقرأ صورة الفاتورة المرفقة واستخرج الحقول التالية بدقة بصيغة JSON صالحة فقط:
- vendorName: اسم المورد أو الشركة البائعة.
- invoiceNumber: رقم الفاتورة.
- date: تاريخ الفاتورة بصيغة YYYY-MM-DD (إن لم يتضح اتركه فارغاً).
- dueDate: تاريخ الاستحقاق بصيغة YYYY-MM-DD إن وجد.
- taxRate: نسبة الضريبة المئوية رقمياً (مثلاً 15 لـ 15%) أو 0.
- discount: مبلغ الخصم الإجمالي رقمياً أو 0.
- currency: رمز العملة (مثل SAR, YER, USD) إن وجد.
- notes: أي ملاحظات أو شروط دفع مختصرة في الفاتورة.
- items: مصفوفة الأصناف المشتراة، وكل عنصر يحتوي على description (اسم/وصف الصنف)، quantity (الكمية رقمياً)، unitPrice (سعر الوحدة رقمياً)، total (الإجمالي رقمياً).`;

  const response = await params.ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.base64,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          vendorName: { type: Type.STRING },
          invoiceNumber: { type: Type.STRING },
          date: { type: Type.STRING },
          dueDate: { type: Type.STRING },
          taxRate: { type: Type.NUMBER },
          discount: { type: Type.NUMBER },
          currency: { type: Type.STRING },
          notes: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                description: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                unitPrice: { type: Type.NUMBER },
                total: { type: Type.NUMBER },
              },
            },
          },
        },
      },
    },
  });

  const parsed = extractJsonObject(response.text || "{}");
  return {
    invoice: sanitizeParsedInvoicePayload(parsed),
    provider: "gemini-4-hydrogen",
  };
}

async function parseInvoiceWithHuggingFace(params: {
  hfToken: string;
  dataUrl: string;
}): Promise<{ invoice: ParsedInvoicePayload; provider: string }> {
  const visionTargets: Array<{ endpoint: string; model: string }> = [
    {
      endpoint:
        process.env.HF_VISION_ENDPOINT ||
        "https://router.huggingface.co/novita/v3/openai/chat/completions",
      model: process.env.HF_VISION_MODEL || "qwen/qwen2.5-vl-72b-instruct",
    },
    {
      endpoint: "https://router.huggingface.co/novita/v3/openai/chat/completions",
      model: "qwen/qwen2.5-vl-7b-instruct",
    },
    {
      endpoint: "https://router.huggingface.co/v1/chat/completions",
      model: "Qwen/Qwen2.5-VL-72B-Instruct:novita",
    },
    {
      endpoint: "https://router.huggingface.co/v1/chat/completions",
      model: "Qwen/Qwen2.5-VL-7B-Instruct:novita",
    },
  ];

  const prompt = `اقرأ صورة فاتورة المشتريات واستخرج البيانات ككائن JSON صريح فقط بدون أي نص خارجي:
{
  "vendorName": "اسم المورد",
  "invoiceNumber": "رقم الفاتورة",
  "date": "YYYY-MM-DD",
  "dueDate": "",
  "taxRate": 0,
  "discount": 0,
  "currency": "",
  "notes": "",
  "items": [
    { "description": "اسم الصنف", "quantity": 1, "unitPrice": 0, "total": 0 }
  ]
}`;

  let lastError = "";
  for (const target of visionTargets) {
    try {
      const response = await fetch(target.endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.hfToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: target.model,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: params.dataUrl } },
              ],
            },
          ],
          temperature: 0.1,
          max_tokens: 1200,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        lastError = `Vision (${target.model}) HTTP ${response.status}: ${errText.slice(0, 180)}`;
        continue;
      }

      const json: any = await response.json();
      const content = json?.choices?.[0]?.message?.content || "";
      const parsed = extractJsonObject(content);
      return {
        invoice: sanitizeParsedInvoicePayload(parsed),
        provider: `novita:${target.model}`,
      };
    } catch (err: any) {
      lastError = err?.message || "فشل الاتصال بخدمة قراءة الفاتورة (OCR)";
    }
  }

  throw new Error(
    `تعذر قراءة بيانات الفاتورة من الصورة (${lastError || "فشل الاستجابة من مزود الذكاء الاصطناعي"}). يرجى التأكد من وضوح الصورة أو المحاولة مرة أخرى.`
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method Not Allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const action = String(body.action || "");

    if (action === "enhance-image") {
      const imageBase64 = String(body.imageBase64 || "").trim();
      if (!imageBase64) {
        return res
          .status(400)
          .json({ success: false, error: "يرجى إرفاق صورة المنتج أولاً." });
      }

      const removeBgRequested = body.removeBackground !== false;
      const enhanced = await enhanceProductImageStudio(imageBase64, removeBgRequested);
      return res.status(200).json({
        success: true,
        ...enhanced,
      });
    }

    if (action === "generate-copy") {
      const productName = String(body.productName || "").trim();
      const categoryName = String(body.categoryName || "مواد البناء").trim();
      const sku = String(body.sku || "").trim();
      const unit = String(body.unit || "حبة").trim();

      if (!productName) {
        return res
          .status(400)
          .json({ success: false, error: "اسم الصنف مطلوب لتوليد الوصف." });
      }

      const hfToken = getHfToken();
      if (hfToken) {
        const result = await generateCopyWithHuggingFace({
          hfToken,
          productName,
          categoryName,
          sku,
          unit,
        });
        return res.status(200).json({
          success: true,
          ...result.data,
          provider: result.provider,
        });
      }

      const geminiFree = getGeminiFreeClient();
      if (geminiFree) {
        const result = await generateCopyWithGeminiFreeText({
          ai: geminiFree,
          productName,
          categoryName,
          sku,
          unit,
        });
        return res.status(200).json({
          success: true,
          ...result.data,
          provider: result.provider,
        });
      }

      return res.status(503).json({
        success: false,
        error:
          "لم يتم ضبط مفتاح GEMINI_API_KEY أو HF_TOKEN على الخادم لتوليد المحتوى.",
      });
    }

    if (action === "parse-invoice") {
      const imageBase64 = String(body.imageBase64 || "").trim();
      if (!imageBase64) {
        return res
          .status(400)
          .json({ success: false, error: "يرجى إرفاق صورة الفاتورة أولاً." });
      }

      const stripped = stripDataUrlPrefix(imageBase64);
      const requestedMime = String(body.mimeType || "").trim();
      const mimeType = requestedMime.startsWith("image/") ? requestedMime : stripped.mimeType;
      const dataUrl = imageBase64.startsWith("data:")
        ? imageBase64
        : `data:${mimeType};base64,${stripped.base64}`;

      const geminiClient = getGeminiFreeClient();
      const hfToken = getHfToken();
      let geminiErrMsg = "";

      if (geminiClient) {
        try {
          const result = await parseInvoiceWithGemini({
            ai: geminiClient,
            base64: stripped.base64,
            mimeType,
          });
          return res.status(200).json({
            success: true,
            invoice: result.invoice,
            provider: result.provider,
          });
        } catch (err: any) {
          geminiErrMsg = err?.message || "Gemini OCR failed";
          if (!hfToken) {
            throw err;
          }
        }
      }

      if (hfToken) {
        const result = await parseInvoiceWithHuggingFace({
          hfToken,
          dataUrl,
        });
        return res.status(200).json({
          success: true,
          invoice: result.invoice,
          provider: result.provider,
        });
      }

      return res.status(503).json({
        success: false,
        error:
          geminiErrMsg ||
          "لم يتم ضبط مفتاح GEMINI_API_KEY أو HF_TOKEN على الخادم لتشغيل قراءة الفواتير بالذكاء الاصطناعي.",
      });
    }

    return res.status(400).json({
      success: false,
      error: "إجراء غير مدعوم. استخدم enhance-image أو generate-copy أو parse-invoice.",
    });
  } catch (err: any) {
    console.error("[/api/store-ai] Error:", err);
    return res.status(500).json({
      success: false,
      error: err?.message || "حدث خطأ غير متوقع في استوديو الذكاء الاصطناعي.",
    });
  }
}
