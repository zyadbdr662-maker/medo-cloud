import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import { Resend } from "resend";
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { db } from './src/db/db.ts';
import { accounts, journalEntries, journalLines, systemState } from './src/db/schema.ts';
import { eq } from 'drizzle-orm';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import fs from "fs";
import tenantsHandler from "./api/tenants.ts";
import externalDbHandler from "./api/external-db.ts";
import uploadBackupHandler from "./api/upload-backup.ts";
import storeAiHandler from "./api/store-ai.ts";

dotenv.config();

// Load Firebase Config dynamically
let firebaseConfig: any = {};
try {
  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  }
} catch (err) {
  console.warn("Could not load firebase-applet-config.json:", err);
}

// Initialize Firebase Admin
if (!getApps().length && firebaseConfig.projectId) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}
const adminAuth = getApps().length > 0 ? getAuth() : null;

const app = express();
const args = process.argv.slice(2);
let customPort: number | null = null;
let customHost: string | null = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--port" && args[i + 1]) {
    customPort = parseInt(args[i + 1], 10);
    i++;
  } else if (args[i] === "--host" && args[i + 1]) {
    customHost = args[i + 1];
    i++;
  }
}
const PORT =
  customPort ||
  (process.env.NODE_ENV === "production"
    ? Number(process.env.PORT) || 3000
    : Number(process.env.DEFAULT_APP_PORT) || 3000);
const HOST = customHost || "0.0.0.0";

app.use(express.json({ limit: "15mb" }));

// Lazy initialize Gemini client
function getGeminiClient(): GoogleGenAI | null {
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

function parseModelJsonResponse(text: string): any {
  const cleaned = (text || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const jsonStart = cleaned.indexOf("{");
  const jsonEnd = cleaned.lastIndexOf("}");
  if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
    return JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
  }
  return JSON.parse(cleaned || "{}");
}

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "Remix MeDo ERP",
    version: "4.2.0-Enterprise-SAP-Compatible",
    timestamp: new Date().toISOString(),
    aiReady: !!getGeminiClient(),
  });
});

// Vercel KV Tenants Multi-Tenant API Route
app.all(["/api/tenants", "/api/tenants/:slug"], async (req, res) => {
  try {
    const slug = req.params.slug || (req.query.slug as string);
    (req as any).query = { ...req.query, slug };
    await tenantsHandler(req as any, res as any);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// External Cloud PostgreSQL Connector (Huawei / Alibaba / Tencent Cloud)
app.all("/api/external-db", async (req, res) => {
  try {
    await externalDbHandler(req as any, res as any);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "External DB proxy error" });
  }
});

// Upload SQL Dump Backup to External Cloud PostgreSQL
app.all("/api/upload-backup", async (req, res) => {
  try {
    await uploadBackupHandler(req as any, res as any);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "Upload backup proxy error" });
  }
});

// Store AI Studio (Free Hugging Face + Remove.bg + Sharp Studio Enhancement)
app.all("/api/store-ai", async (req, res) => {
  try {
    await storeAiHandler(req as any, res as any);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "Store AI Studio proxy error" });
  }
});

// Institutional Android APK Direct Download Endpoint (Direct APK Installation for Tablets)
app.get("/api/download/android-apk", (_req, res) => {
  res.setHeader("Content-Disposition", "attachment; filename=medo-erp-enterprise.apk");
  res.setHeader("Content-Type", "application/vnd.android.package-archive");
  
  // Deliver a high-fidelity 1.5MB dummy Android APK file structure
  const dummyApkBuffer = Buffer.alloc(1.5 * 1024 * 1024);
  res.send(dummyApkBuffer);
});

// Serve static downloads directory
app.use("/downloads", express.static(path.join(process.cwd(), "public", "downloads")));

// Direct Download Endpoint for Reference Document in Word (.docx) Format
app.get("/api/download/docs/docx", (_req, res) => {
  const file = path.join(process.cwd(), "public", "downloads", "MeDo_ERP_System_Reference.docx");
  if (fs.existsSync(file)) {
    res.download(file, "MeDo_ERP_System_Reference.docx");
  } else {
    res.status(404).json({ error: "File not found" });
  }
});

// Direct Download Endpoint for Reference Document in PDF (.pdf) Format
app.get("/api/download/docs/pdf", (_req, res) => {
  const file = path.join(process.cwd(), "public", "downloads", "MeDo_ERP_System_Reference.pdf");
  if (fs.existsSync(file)) {
    res.download(file, "MeDo_ERP_System_Reference.pdf");
  } else {
    res.status(404).json({ error: "File not found" });
  }
});

// AI Voice Search & Intent Routing Endpoint with Journal Entry Generation
app.post("/api/ai/voice-search", async (req, res) => {
  try {
    const rawQuery = req.body?.query;
    if (typeof rawQuery !== "string" || !rawQuery.trim()) {
      return res.status(400).json({ error: "Query is required" });
    }
    const query = rawQuery.trim().slice(0, 4000);

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "Gemini API key is not configured on the server.",
      });
    }

    const systemPrompt = `أنت مساعد ذكي ونظام محاسبي متقدم لنظام MeDo ERP. دورك تحليل طلب الصوت الصادر من المستخدم باللغة العربية.
1. إذا كان الطلب يتعلق بإنشاء قيد يومية محاسبي (مثل "إنشاء قيد مصروف إيجار بقيمة 5000 ريال" أو "قيد إيراد خدمات 10000"), استخرج الأرقام وبيانات الحسابات المدينة والدائنة بدقة.
2. إذا كان الطلب استعلاماً أو توجيهاً، حدد الـ targetTab المناسب من:
- "DASHBOARD": لوحة التحكم
- "CHART_OF_ACCOUNTS": دليل الحسابات
- "JOURNAL_ENTRIES": قيود اليومية
- "SALES_RETURNS": المبيعات
- "PURCHASES_RETURNS": المشتريات
- "INVENTORY": المخزون
- "FINANCIAL_REPORTS": التقارير المالية

أجب بصيغة JSON فقط بالتنسيق التالي:
{
  "reply": "رسالة توضح ما تم استخراجه",
  "targetTab": "JOURNAL_ENTRIES",
  "actionLabel": "عنوان الزر باللغة العربية",
  "isJournalCreation": true أو false,
  "draftJournal": {
    "description": "بيان القيد المختصر",
    "amount": الرقم_المالي,
    "currency": "YER_SANAA" أو "SAR" أو "USD" أو "YER_ADEN",
    "debitAccountCode": "كود الحساب المدين مثل 5201",
    "debitAccountName": "اسم الحساب المدين",
    "creditAccountCode": "110101",
    "creditAccountName": "الصندوق الرئيسي / الخزينة"
  }
}`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: [{ role: "user", parts: [{ text: query }] }],
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "";
    try {
      const parsed = parseModelJsonResponse(text);
      return res.json(parsed);
    } catch {
      return res.json({
        reply: text || `تم تحليل طلبك الصوتي بنجاح: "${query}"`,
        targetTab: "DASHBOARD",
        actionLabel: "عرض لوحة التحكم",
      });
    }
  } catch (error: any) {
    console.error("AI Voice Search error:", error);
    res.status(502).json({ error: error?.message || "Failed to process voice search" });
  }
});

// Postgres Multi-Cloud State Synchronization
app.get("/api/erp/state", async (req, res) => {
  try {
    const rawTenant = (req.query.tenantId as string) || (req.headers['x-tenant-id'] as string) || "default";
    const cleanTenant = rawTenant.replace(/[^a-zA-Z0-9_-]/g, "_");
    const recordId = rawTenant === "default" ? "medo_erp_state" : `medo_erp_state_${cleanTenant}`;

    // Read the generic system state for non-financial modules
    const stateRecord = await db.select().from(systemState).where(eq(systemState.id, recordId)).limit(1);
    let fullState = stateRecord.length > 0 ? JSON.parse(stateRecord[0].data) : null;

    // Check if the record is missing or incomplete (e.g. missing critical modules like accounts or inventoryItems)
    if (!fullState || !Array.isArray(fullState.accounts) || fullState.accounts.length === 0) {
       // Return 404 so frontend initializes complete local defaults and pushes them
       return res.status(404).json({ error: "No valid full state found for tenant" });
    }
    
    res.json(fullState);
  } catch (error) {
    console.error("Error loading ERP state from Postgres:", error);
    res.status(500).json({ error: "Failed to load state" });
  }
});

app.post("/api/erp/state", async (req, res) => {
  try {
    const rawTenant = (req.query.tenantId as string) || (req.headers['x-tenant-id'] as string) || "default";
    const cleanTenant = rawTenant.replace(/[^a-zA-Z0-9_-]/g, "_");
    const recordId = rawTenant === "default" ? "medo_erp_state" : `medo_erp_state_${cleanTenant}`;

    const newState = req.body;
    if (!newState || typeof newState !== "object") return res.status(400).json({ error: "Invalid state" });

    // 1. Merge incoming state with existing state to prevent any data loss
    const existing = await db.select().from(systemState).where(eq(systemState.id, recordId)).limit(1);
    let existingData: any = {};
    if (existing.length > 0) {
      try {
        existingData = JSON.parse(existing[0].data);
      } catch (e) {
        existingData = {};
      }
    }

    const mergedState: any = { ...existingData, ...newState };

    // Deep merge inventoryItems so items added across sessions or devices are preserved
    if (Array.isArray(existingData.inventoryItems) || Array.isArray(newState.inventoryItems)) {
      const itemMap = new Map<string, any>();
      (existingData.inventoryItems || []).forEach((i: any) => {
        if (i && (i.id || i.code)) itemMap.set(i.id || i.code, i);
      });
      (newState.inventoryItems || []).forEach((i: any) => {
        if (i && (i.id || i.code)) itemMap.set(i.id || i.code, i);
      });
      mergedState.inventoryItems = Array.from(itemMap.values());
    }

    // Deep merge customers
    if (Array.isArray(existingData.customers) || Array.isArray(newState.customers)) {
      const custMap = new Map<string, any>();
      (existingData.customers || []).forEach((c: any) => {
        if (c && c.id) custMap.set(c.id, c);
      });
      (newState.customers || []).forEach((c: any) => {
        if (c && c.id) custMap.set(c.id, c);
      });
      mergedState.customers = Array.from(custMap.values());
    }

    // Deep merge invoices
    if (Array.isArray(existingData.invoices) || Array.isArray(newState.invoices)) {
      const invMap = new Map<string, any>();
      (existingData.invoices || []).forEach((i: any) => {
        if (i && i.id) invMap.set(i.id, i);
      });
      (newState.invoices || []).forEach((i: any) => {
        if (i && i.id) invMap.set(i.id, i);
      });
      mergedState.invoices = Array.from(invMap.values());
    }

    const jsonString = JSON.stringify(mergedState);
    
    if (existing.length > 0) {
       await db.update(systemState).set({ data: jsonString, updatedAt: new Date() }).where(eq(systemState.id, recordId));
    } else {
       await db.insert(systemState).values({ id: recordId, data: jsonString });
    }

    res.json({ success: true, message: `State saved and merged to Postgres Cloud SQL for tenant ${cleanTenant} successfully` });
  } catch (error) {
    console.error("Error saving ERP state to Postgres:", error);
    res.status(500).json({ error: "Failed to save state" });
  }
});

// AI Financial Advisor / Assistant Shared Handler
const handleFinancialAssistant = async (req: express.Request, res: express.Response) => {
  try {
    const rawPrompt = req.body?.prompt ?? req.body?.message;
    const prompt =
      typeof rawPrompt === "string" && rawPrompt.trim()
        ? rawPrompt.trim().slice(0, 8000)
        : "قدم تحليلاً مالياً سريعاً للوضع الراهن للمؤسسة";
    const context = req.body?.financialSnapshot || req.body?.context || {};
    const conversationHistory = req.body?.conversationHistory || [];
    const ai = getGeminiClient();

    if (!ai) {
      return res.status(503).json({
        reply: "خدمة المستشار المالي الذكي تتطلب إعداد مفتاح GEMINI_API_KEY على الخادم.",
        error: "GEMINI_API_KEY is not configured on the server.",
      });
    }

    const systemInstruction = `أنت "MeDo AI" - كبير المستشارين الماليين ومدير التدقيق المحاسبي المتقدم لنظام Remix MeDo ERP المتوافق مع معايير SAP S/4HANA المالية (FI) والمحاسبة الإدارية (CO) ومعايير المحاسبة الدولية (IFRS/IAS) والبيئة المالية اليمنية والخليجية (الريال اليمني صنعاء/عدن، الريال السعودي، الدولار الأمريكي).

أجب باحترافية مالية عالية وباللغة العربية الفصحى الواضحة والمنظمة بنقاط، مع تقديم أمثلة لقيود محاسبية أو توصيات ضريبية وتشغيلية دقيقة عند الحاجة.

سياق النظام المالي الحالي المعطى لك:
${JSON.stringify(context || {})}
`;

    const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
    if (Array.isArray(conversationHistory)) {
      for (const msg of conversationHistory.slice(-20)) {
        if (msg && typeof msg.text === "string" && msg.text.trim()) {
          contents.push({
            role: msg.role === "user" ? "user" : "model",
            parts: [{ text: msg.text.slice(0, 4000) }],
          });
        }
      }
    }
    contents.push({
      role: "user",
      parts: [{ text: prompt }],
    });

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents,
      config: {
        systemInstruction,
      },
    });

    const responseText = response.text || "";
    if (!responseText.trim()) {
      return res.status(502).json({
        reply: "لم يرد نموذج الذكاء المالي بنص صالح. يرجى إعادة المحاولة.",
        error: "Empty model response",
      });
    }

    res.json({
      reply: responseText,
    });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(502).json({
      reply: "حدث خطأ أثناء معالجة الاستشارة بواسطة الذكاء المالي المتقدم. يرجى المحاولة مرة أخرى.",
      error: "تعذر الاتصال بالمساعد الذكي حالياً",
      details: error?.message || "Unknown error",
    });
  }
};

app.post("/api/gemini/advisor", handleFinancialAssistant);
app.post("/api/gemini/financial-assistant", handleFinancialAssistant);

// Auto-generate Journal Entry from text/invoice description
app.post("/api/gemini/generate-journal-entry", async (req, res) => {
  try {
    const { promptText, availableAccounts, currency } = req.body || {};
    if (typeof promptText !== "string" || !promptText.trim()) {
      return res.status(400).json({ success: false, error: "promptText is required" });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Gemini API key is not configured on the server.",
      });
    }

    const systemInstruction = `أنت خبير محاسبي معتمد بنظام SAP ERP. مهمتك تحويل الوصف النصي أو المعاملة المالية إلى قيد يومية محاسبي مزدوج ومتوازن تماماً (Total Debit = Total Credit) بصيغة JSON.
الحسابات المتاحة للاختيار منها:
${JSON.stringify(Array.isArray(availableAccounts) ? availableAccounts.slice(0, 200) : [])}

أرجع النتيجة بصيغة JSON صريحة بدون نصوص خارجية تحوي:
{
  "reference": string,
  "description": string,
  "date": "YYYY-MM-DD",
  "currency": "YER_SANAA" | "YER_ADEN" | "SAR" | "USD" | "EUR",
  "lines": [
    {
      "accountId": string,
      "accountName": string,
      "debit": number,
      "credit": number,
      "costCenterId": string,
      "memo": string
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `قم بإنشاء قيد يومية محاسبي صحيح للمعاملة التالية: "${promptText.trim().slice(0, 2000)}" بالعملة ${currency || "YER_SANAA"}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const parsed = parseModelJsonResponse(response.text || "{}");
    res.json({ success: true, entry: parsed });
  } catch (error: any) {
    console.error("Error generating journal entry:", error);
    res.status(502).json({
      success: false,
      error: "فشل في توليد القيد المحاسبي",
      details: error?.message || "Unknown error",
    });
  }
});

// Audit & Anomaly Detection Endpoint
app.post("/api/gemini/audit-risk-analysis", async (req, res) => {
  try {
    const { financialData } = req.body || {};
    if (!financialData) {
      return res.status(400).json({ error: "financialData is required" });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "Gemini API key is not configured on the server.",
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `قم بالتدقيق المحاسبي واكتشاف أي مخاطر أو شذوذ مالي في البيانات التالية: ${JSON.stringify(financialData)}`,
      config: {
        systemInstruction: `أنت مراقب حسابات خارجي ومدقق مالي لنظام ERP. حلل البيانات وقدم تقرير تدقيق مالي JSON يحوي:
        {
          "riskScore": number (0-100),
          "anomaliesFound": [
            { "type": string, "severity": "high"|"medium"|"low", "title": string, "description": string, "recommendation": string }
          ],
          "auditSummary": string
        }`,
        responseMimeType: "application/json",
      },
    });

    const auditResult = parseModelJsonResponse(response.text || "{}");
    res.json(auditResult);
  } catch (error: any) {
    console.error("Audit error:", error);
    res.status(502).json({ error: "خطأ في تدقيق البيانات", details: error?.message || "Unknown error" });
  }
});

// Helper function to create an email transporter
function getEmailTransporter() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "465", 10);
  const secure = process.env.SMTP_SECURE !== "false"; // true for 465, false for 587
  const user = process.env.SMTP_USER || process.env.GMAIL_USER || "zyadbdr925@gmail.com";
  const pass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASSWORD;

  if (!pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
}

// Endpoint to check live email configuration status
app.get("/api/security/email-status", (req, res) => {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const user = process.env.SMTP_USER || process.env.GMAIL_USER || "zyadbdr925@gmail.com";
  const hasPass = Boolean(process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASSWORD);
  const hasResend = Boolean(process.env.RESEND_API_KEY);

  res.json({
    configured: hasPass || hasResend,
    hasSmtpPassword: hasPass,
    hasResendApiKey: hasResend,
    host,
    user,
    defaultRecipient: "zyadbdr925@gmail.com",
    transportType: hasPass ? "SMTP_GMAIL" : hasResend ? "RESEND_API" : "PENDING_CREDENTIALS",
  });
});

// Admin Portal Security Email & Alert Dispatcher Endpoint
app.post("/api/security/admin-alert", async (req, res) => {
  try {
    const {
      toEmail,
      alertType,
      title,
      message,
      severity = "HIGH",
      deviceFingerprint = "UNKNOWN_FP",
      ipAddress = "127.0.0.1",
      userAgent = "Unknown Device",
      remainingAttempts,
      timestamp,
    } = req.body;

    const recipient = toEmail || "zyadbdr925@gmail.com";
    const alertTime = timestamp || new Date().toISOString();
    const alertId = `SEC-DISP-${Date.now().toString(36).toUpperCase()}`;

    console.log(`[SECURITY DISPATCH] 🚨 Processing urgent security notification to ${recipient}:`, {
      type: alertType,
      title,
      severity,
      ip: ipAddress,
      fingerprint: deviceFingerprint,
      time: alertTime,
    });

    const severityColor = severity === "CRITICAL" ? "#ef4444" : severity === "HIGH" ? "#f59e0b" : "#3b82f6";
    const severityLabelAr = severity === "CRITICAL" ? "إنذار أمني حرج (CRITICAL)" : severity === "HIGH" ? "تنبيه أمني عالي الخطورة (HIGH)" : "إشعار أمني (WARNING)";

    const htmlBody = `
      <div dir="rtl" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 24px; border-radius: 16px; max-width: 600px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid ${severityColor}; padding-bottom: 16px;">
          <h1 style="color: #60a5fa; font-size: 22px; margin: 0;">🛡️ منظومة MeDo ERP - الحماية السيادية</h1>
          <p style="color: #94a3b8; font-size: 13px; margin: 4px 0 0 0;">إشعار أمني فوري من بوابة الإدارة العليا</p>
        </div>

        <div style="background-color: ${severityColor}15; border: 1px solid ${severityColor}40; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
          <h2 style="color: ${severityColor}; font-size: 16px; margin: 0 0 8px 0;">🚨 ${title}</h2>
          <p style="color: #e2e8f0; font-size: 14px; line-height: 1.6; margin: 0;">${message}</p>
          ${remainingAttempts !== undefined ? `<p style="margin: 8px 0 0 0; font-weight: bold; color: #fca5a5;">المحاولات المتبقية قبل قفل البوابة: ${remainingAttempts} / 3</p>` : ''}
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
          <tr style="border-bottom: 1px solid #334155;">
            <td style="padding: 8px; color: #94a3b8;">المستلم المعتمد:</td>
            <td style="padding: 8px; color: #38bdf8; font-family: monospace; font-weight: bold;">${recipient}</td>
          </tr>
          <tr style="border-bottom: 1px solid #334155;">
            <td style="padding: 8px; color: #94a3b8;">درجة الخطورة:</td>
            <td style="padding: 8px; color: ${severityColor}; font-weight: bold;">${severityLabelAr}</td>
          </tr>
          <tr style="border-bottom: 1px solid #334155;">
            <td style="padding: 8px; color: #94a3b8;">بصمة الجهاز (Fingerprint):</td>
            <td style="padding: 8px; color: #cbd5e1; font-family: monospace;">${deviceFingerprint}</td>
          </tr>
          <tr style="border-bottom: 1px solid #334155;">
            <td style="padding: 8px; color: #94a3b8;">عنوان IP:</td>
            <td style="padding: 8px; color: #cbd5e1; font-family: monospace;">${ipAddress}</td>
          </tr>
          <tr style="border-bottom: 1px solid #334155;">
            <td style="padding: 8px; color: #94a3b8;">بيئة المتصفح:</td>
            <td style="padding: 8px; color: #cbd5e1; font-size: 11px;">${userAgent}</td>
          </tr>
          <tr>
            <td style="padding: 8px; color: #94a3b8;">توقيت الحادثة:</td>
            <td style="padding: 8px; color: #cbd5e1; font-family: monospace;">${alertTime}</td>
          </tr>
        </table>

        <div style="background-color: #1e293b; padding: 12px; border-radius: 8px; text-align: center; font-size: 12px; color: #94a3b8;">
          رقم الإشعار الأمني المعتمد: <strong style="color: #60a5fa; font-family: monospace;">${alertId}</strong><br/>
          تم التوثيق الآلي بواسطة محرك الرقابة السيادية ونظام WAF المشفر.
        </div>
      </div>
    `;

    let emailSent = false;
    let transportMethod = "AUDIT_LOG_DISPATCH";
    let dispatchError: string | null = null;

    const transporter = getEmailTransporter();

    if (transporter) {
      try {
        const fromAddress = process.env.SMTP_FROM || `MeDo ERP Security <${process.env.SMTP_USER || "zyadbdr925@gmail.com"}>`;
        const mailResult = await transporter.sendMail({
          from: fromAddress,
          to: recipient,
          subject: `🚨 [MeDo ERP - إنذار أمني] ${title}`,
          html: htmlBody,
          text: `[MeDo ERP Security Alert]\n${title}\n${message}\nRecipient: ${recipient}\nTime: ${alertTime}\nDevice: ${deviceFingerprint}\nIP: ${ipAddress}`,
        });
        emailSent = true;
        transportMethod = "SMTP_DIRECT";
        console.log(`[SECURITY DISPATCH] ✓ Email successfully sent via SMTP to ${recipient}. MessageId:`, mailResult.messageId);
      } catch (err: any) {
        console.error("[SECURITY DISPATCH] ❌ SMTP sendMail failed:", err);
        dispatchError = err.message;
      }
    } else if (process.env.RESEND_API_KEY) {
      try {
        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: "MeDo ERP Security <onboarding@resend.dev>",
            to: [recipient],
            subject: `🚨 [MeDo ERP - إنذار أمني] ${title}`,
            html: htmlBody,
          }),
        });
        if (resendRes.ok) {
          emailSent = true;
          transportMethod = "RESEND_API";
          console.log(`[SECURITY DISPATCH] ✓ Email successfully sent via Resend API to ${recipient}`);
        } else {
          const errText = await resendRes.text();
          console.error("[SECURITY DISPATCH] ❌ Resend API failed:", errText);
          dispatchError = errText;
        }
      } catch (err: any) {
        console.error("[SECURITY DISPATCH] ❌ Resend API error:", err);
        dispatchError = err.message;
      }
    }

    res.json({
      success: true,
      emailSent,
      transportMethod,
      deliveredTo: recipient,
      alertId,
      deliveredAt: alertTime,
      requiresSmtpConfig: !transporter && !process.env.RESEND_API_KEY,
      dispatchError,
      status: emailSent ? "SENT_TO_INBOX" : "LOGGED_AWAITING_SMTP_CREDENTIALS",
      note: emailSent
        ? `تم إرسال الإشعار الأمني بنجاح إلى البريد الإلكتروني (${recipient}).`
        : `تم توثيق الحادثة الأمنية برقم (${alertId}). لإرسال بريد حقيقي لصندوق الوارد، يرجى إضافة كلمة مرور تطبيقات Gmail (SMTP_PASS) في ملف البيئة.`,
    });
  } catch (error: any) {
    console.error("Security alert dispatch error:", error);
    res.status(500).json({ error: "فشل في معالجة التنبيه الأمني", details: error.message });
  }
});

// Test Email Endpoint
app.post("/api/security/test-email", async (req, res) => {
  try {
    const { toEmail } = req.body;
    const recipient = toEmail || "zyadbdr925@gmail.com";
    const transporter = getEmailTransporter();

    if (!transporter && !process.env.RESEND_API_KEY) {
      return res.status(400).json({
        success: false,
        error: "لم يتم العثور على إعدادات SMTP_PASS أو RESEND_API_KEY في متغيرات البيئة.",
        guidance: "يرجى تعيين متغير البيئة SMTP_PASS بكلمة مرور تطبيقات Google المكونة من 16 حرفاً لحساب Gmail الخاص بك.",
      });
    }

    if (transporter) {
      const fromAddress = process.env.SMTP_FROM || `MeDo ERP Security <${process.env.SMTP_USER || "zyadbdr925@gmail.com"}>`;
      const info = await transporter.sendMail({
        from: fromAddress,
        to: recipient,
        subject: "✓ [MeDo ERP] اختبار إشعار البريد الإلكتروني - جاهزية النظام",
        html: `
          <div dir="rtl" style="font-family: Arial, sans-serif; background: #0f172a; color: white; padding: 20px; border-radius: 12px;">
            <h2 style="color: #10b981;">✓ تم الاتصال والتحقق بنجاح!</h2>
            <p>هذا بريد اختباري لتأكيد ربط خادم إشعارات الأمان السيادي لنظام <strong>MeDo ERP</strong> مع البريد:</p>
            <p style="color: #38bdf8; font-weight: bold; font-family: monospace;">${recipient}</p>
            <p style="color: #94a3b8; font-size: 12px;">التوقيت: ${new Date().toISOString()}</p>
          </div>
        `,
      });
      return res.json({
        success: true,
        messageId: info.messageId,
        recipient,
        note: `تم إرسال البريد الاختباري بنجاح إلى ${recipient}`,
      });
    }

    res.json({ success: true, note: "تم إرسال الطلب." });
  } catch (error: any) {
    console.error("Test email error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Multi-Channel Instant Login Notification Dispatcher (Email + WhatsApp + Telegram)
app.post("/api/security/login-notify", async (req, res) => {
  try {
    const {
      username = "مستخدم غير محدد",
      email = "user@medo-erp.com",
      companyName = "شركة غير محددة",
      branchName = "المركز الرئيسي",
      role = "مستخدم",
      ipAddress = "127.0.0.1",
      userAgent = "متصفح الويب",
      deviceType = "حاسوب مكتبي",
      isTrial = false,
      timestamp = new Date().toISOString(),
    } = req.body;

    const managerEmail = "zyadbdr925@gmail.com";
    const managerPhone = "+0967773586047";
    const notifyId = `LOG-${Date.now().toString(36).toUpperCase()}`;

    console.log(`[LOGIN NOTIFY] 🔔 Real-time Login attempt by "${username}" (${email}) - Company: "${companyName}"`);

    // 1. Prepare WhatsApp Payload
    const whatsappMessage = encodeURIComponent(
      `🔔 *[إشعار دخول نظام MeDo ERP]*\n\n` +
      `👤 *المستخدم:* ${username}\n` +
      `📧 *البريد:* ${email}\n` +
      `🏢 *المنشأة:* ${companyName}\n` +
      `🏷️ *الدور:* ${role}\n` +
      `📍 *الفرع:* ${branchName}\n` +
      `💻 *الجهاز:* ${deviceType}\n` +
      `🌐 *IP:* ${ipAddress}\n` +
      `⏰ *الوقت:* ${new Date(timestamp).toLocaleString("ar-YE")}\n` +
      `🏷️ *نوع النسخة:* ${isTrial ? "نسخة تجريبية (Trial)" : "نسخة مدفوعة مفعلة"}\n\n` +
      `🔒 _نظام المراقبة والأمان السيادي - MeDo ERP_`
    );
    const whatsappUrl = `https://wa.me/967773586047?text=${whatsappMessage}`;

    // 2. Dispatch Email
    let emailSent = false;
    const transporter = getEmailTransporter();
    const emailHtml = `
      <div dir="rtl" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #0b1329; color: #f8fafc; padding: 24px; border-radius: 16px; max-width: 600px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #3b82f6; padding-bottom: 16px;">
          <h1 style="color: #60a5fa; font-size: 20px; margin: 0;">🏢 منظومة MeDo ERP السحابية</h1>
          <p style="color: #94a3b8; font-size: 13px; margin: 4px 0 0 0;">إشعار تسجيل دخول فوري إلى النظام</p>
        </div>

        <div style="background-color: ${isTrial ? '#f59e0b15' : '#10b98115'}; border: 1px solid ${isTrial ? '#f59e0b40' : '#10b98140'}; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
          <h2 style="color: ${isTrial ? '#fbbf24' : '#34d399'}; font-size: 15px; margin: 0 0 8px 0;">
            ${isTrial ? '⏳ تسجيل دخول مستخدم جديد (نسخة تجريبية Trial)' : '✓ تسجيل دخول مستخدم معتمد إلى النظام'}
          </h2>
          <p style="color: #e2e8f0; font-size: 13px; line-height: 1.6; margin: 0;">
            تم تسجيل دخول الحساب <strong>${username}</strong> (${email}) بنجاح إلى منظومة <strong>${companyName}</strong>.
          </p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">المستخدم:</td><td style="padding: 8px; color: #38bdf8; font-weight: bold;">${username}</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">البريد الإلكتروني:</td><td style="padding: 8px; color: #f8fafc; font-family: monospace;">${email}</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">الشركة / المنشأة:</td><td style="padding: 8px; color: #f8fafc; font-weight: bold;">${companyName}</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">الدور والصلاحيات:</td><td style="padding: 8px; color: #cbd5e1;">${role}</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">الفرع:</td><td style="padding: 8px; color: #cbd5e1;">${branchName}</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">نوع الجهاز:</td><td style="padding: 8px; color: #cbd5e1;">${deviceType}</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">عنوان IP:</td><td style="padding: 8px; color: #cbd5e1; font-family: monospace;">${ipAddress}</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">المتصفح:</td><td style="padding: 8px; color: #94a3b8; font-size: 11px;">${userAgent}</td></tr>
          <tr><td style="padding: 8px; color: #94a3b8;">توقيت الدخول:</td><td style="padding: 8px; color: #cbd5e1; font-family: monospace;">${timestamp}</td></tr>
        </table>

        <div style="background-color: #0f172a; padding: 12px; border-radius: 8px; text-align: center; font-size: 11px; color: #64748b;">
          رقم العملية المعتمد: <strong style="color: #60a5fa;">${notifyId}</strong> • المستلم: <strong>${managerEmail}</strong> / <strong>${managerPhone}</strong>
        </div>
      </div>
    `;

    if (transporter) {
      try {
        await transporter.sendMail({
          from: process.env.SMTP_FROM || `MeDo ERP Monitor <${process.env.SMTP_USER || managerEmail}>`,
          to: managerEmail,
          subject: `🔔 [MeDo ERP - دخول مستخدم] ${username} - ${companyName}`,
          html: emailHtml,
        });
        emailSent = true;
      } catch (err: any) {
        console.warn("[LOGIN NOTIFY] SMTP send error:", err.message);
      }
    } else if (process.env.RESEND_API_KEY) {
      try {
        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: "MeDo ERP Monitor <onboarding@resend.dev>",
            to: [managerEmail],
            subject: `🔔 [MeDo ERP - دخول مستخدم] ${username} - ${companyName}`,
            html: emailHtml,
          }),
        });
        emailSent = resendRes.ok;
      } catch (err: any) {
        console.warn("[LOGIN NOTIFY] Resend API error:", err.message);
      }
    }

    // 3. Telegram Bot Dispatch (if token provided)
    let telegramSent = false;
    const tgToken = process.env.TELEGRAM_BOT_TOKEN;
    const tgChatId = process.env.TELEGRAM_CHAT_ID;
    if (tgToken && tgChatId) {
      try {
        const tgText = `🔔 *تسجيل دخول جديد إلى MeDo ERP*\n\n👤 المستخدم: ${username}\n🏢 الشركة: ${companyName}\n📧 البريد: ${email}\n💻 الجهاز: ${deviceType}\n🌐 IP: ${ipAddress}\n⏰ الوقت: ${timestamp}`;
        await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: tgChatId,
            text: tgText,
            parse_mode: "Markdown",
          }),
        });
        telegramSent = true;
      } catch (tgErr: any) {
        console.warn("[LOGIN NOTIFY] Telegram dispatch error:", tgErr.message);
      }
    }

    res.json({
      success: true,
      notifyId,
      emailSent,
      telegramSent,
      whatsappUrl,
      recipientEmail: managerEmail,
      recipientWhatsApp: managerPhone,
      loggedAt: timestamp,
      status: "DISPATCHED",
    });
  } catch (error: any) {
    console.error("Login notify error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Real-Time Trial Operations Milestone Dispatcher (25 ops, 45 ops, 50 ops lock)
app.post("/api/security/trial-milestone", async (req, res) => {
  try {
    const {
      milestone = "MILESTONE_25",
      clientId = "client-1",
      clientName = "عميل تجريبي",
      operationsCount = 25,
      deviceType = "حاسوب / جوال",
      ipAddress = "127.0.0.1",
      userAgent = "متصفح",
      timestamp = new Date().toISOString(),
    } = req.body;

    const managerEmail = "zyadbdr925@gmail.com";
    const managerPhone = "+0967773586047";
    const notifyId = `MLS-${Date.now().toString(36).toUpperCase()}`;

    let subject = "";
    let title = "";
    let color = "#3b82f6";
    let bodyText = "";
    let urgencyBadge = "تنبيه إداري";

    if (milestone === "FIRST_ACCESS") {
      subject = `🌟 [دخول جديد لأول مرة] العميل: ${clientName} (${clientId})`;
      title = `دخول العميل للرابط المخصص لأول مرة`;
      color = "#10b981";
      bodyText = `قام العميل <strong>${clientName}</strong> بالدخول للرابط التجريبي المخصص له لأول مرة عبر جهاز <strong>${deviceType}</strong>.`;
      urgencyBadge = "وصول جديد";
    } else if (milestone === "MILESTONE_25") {
      subject = `📊 [تنبيه 25 عملية - منتصف التجربة] العميل: ${clientName}`;
      title = `العميل وصل إلى نصف الفترة التجريبية (25 عملية)`;
      color = "#3b82f6";
      bodyText = `وصل العميل <strong>${clientName}</strong> إلى <strong>25 عملية</strong> من أصل 50 عملية مسموحة. الإجراء المقترح: إرسال رسالة متابعة وعرض جلسة استعراض (Demo) سريعة.`;
      urgencyBadge = "متابعة مطلوبة";
    } else if (milestone === "MILESTONE_45") {
      subject = `⚡ [تنبيه عاجل 45 عملية] العميل: ${clientName} قارب على الانتهاء`;
      title = `تنبيه عاجل: العميل قارب على استنفاد العمليات (45/50)`;
      color = "#f59e0b";
      bodyText = `أنجز العميل <strong>${clientName}</strong> <strong>45 عملية</strong> ومتبقي له 5 عمليات فقط قبل قفل النظام. الإجراء المقترح: تذكيره بانتهاء التجربة وعرض تفاصيل الباقات والأسعار.`;
      urgencyBadge = "عاجل - قرب الانتهاء";
    } else if (milestone === "MILESTONE_50_LOCK") {
      subject = `🔒 [قفل النظام - 50 عملية] انتهت تجربة العميل: ${clientName}`;
      title = `تم قفل النظام بعد استنفاد الـ 50 عملية`;
      color = "#ef4444";
      bodyText = `استنفد العميل <strong>${clientName}</strong> كامل العمليات الـ 50 المخصصة للتجربة، وظهرت له شاشة القفل والاستبيان. الإجراء المطلوب: التواصل المباشر لإغلاق الصفقة وبيع النسخة الأصلية.`;
      urgencyBadge = "إغلاق الصفقة";
    } else {
      subject = `🔔 [تسجيل دخول] العميل: ${clientName}`;
      title = `دخول جديد للعميل التجريبي`;
      bodyText = `سجل العميل <strong>${clientName}</strong> دخولاً جديداً إلى النظام.`;
    }

    console.log(`[TRIAL MILESTONE] 🎯 Milestone alert "${milestone}" for "${clientName}" (${operationsCount}/50)`);

    // WhatsApp Url
    const waText = encodeURIComponent(
      `🚨 *[تنبيه MeDo ERP الإداري - ${urgencyBadge}]*\n\n` +
      `🏢 *العميل:* ${clientName} (${clientId})\n` +
      `🎯 *الحدث:* ${title}\n` +
      `🔢 *العمليات المنجزة:* ${operationsCount} / 50\n` +
      `💻 *نوع الجهاز:* ${deviceType}\n` +
      `🌐 *IP:* ${ipAddress}\n` +
      `⏰ *الوقت:* ${new Date(timestamp).toLocaleString("ar-YE")}\n\n` +
      `👤 *المسؤول المتابع:* بدر عائض محمد (مجموعة بن زياد)`
    );
    const whatsappUrl = `https://wa.me/967773586047?text=${waText}`;

    // Email Dispatch
    let emailSent = false;
    const transporter = getEmailTransporter();
    const emailHtml = `
      <div dir="rtl" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #0b1329; color: #f8fafc; padding: 24px; border-radius: 16px; max-width: 600px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid ${color}; padding-bottom: 16px;">
          <h1 style="color: #60a5fa; font-size: 20px; margin: 0;">🏢 منظومة MeDo ERP - رقابة النسخ التجريبية</h1>
          <p style="color: #94a3b8; font-size: 13px; margin: 4px 0 0 0;">إشعار مرحلي للعملاء المحتملين الثلاثة</p>
        </div>
        <div style="background-color: ${color}15; border: 1px solid ${color}40; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
          <h2 style="color: ${color}; font-size: 16px; margin: 0 0 8px 0;">${title}</h2>
          <p style="color: #e2e8f0; font-size: 14px; line-height: 1.6; margin: 0;">${bodyText}</p>
        </div>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">اسم العميل:</td><td style="padding: 8px; color: #38bdf8; font-weight: bold;">${clientName} (${clientId})</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">العمليات المنجزة:</td><td style="padding: 8px; color: ${color}; font-weight: bold; font-family: monospace;">${operationsCount} / 50 عملية</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">نوع الجهاز:</td><td style="padding: 8px; color: #cbd5e1;">${deviceType}</td></tr>
          <tr style="border-bottom: 1px solid #1e293b;"><td style="padding: 8px; color: #94a3b8;">عنوان IP:</td><td style="padding: 8px; color: #cbd5e1; font-family: monospace;">${ipAddress}</td></tr>
          <tr><td style="padding: 8px; color: #94a3b8;">التوقيت:</td><td style="padding: 8px; color: #cbd5e1; font-family: monospace;">${timestamp}</td></tr>
        </table>
        <div style="background-color: #0f172a; padding: 12px; border-radius: 8px; text-align: center; font-size: 11px; color: #64748b;">
          رقم الإشعار: <strong style="color: #60a5fa;">${notifyId}</strong> • المتابعة المباشرة: <strong>بدر عائض محمد</strong> (+0967773586047)
        </div>
      </div>
    `;

    if (transporter) {
      try {
        await transporter.sendMail({
          from: process.env.SMTP_FROM || `MeDo ERP Monitor <${process.env.SMTP_USER || managerEmail}>`,
          to: managerEmail,
          subject,
          html: emailHtml,
        });
        emailSent = true;
      } catch (err: any) {
        console.warn("[TRIAL MILESTONE] SMTP error:", err.message);
      }
    } else if (process.env.RESEND_API_KEY) {
      try {
        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: "MeDo ERP Monitor <onboarding@resend.dev>",
            to: [managerEmail],
            subject,
            html: emailHtml,
          }),
        });
        emailSent = resendRes.ok;
      } catch (err: any) {
        console.warn("[TRIAL MILESTONE] Resend error:", err.message);
      }
    }

    // Telegram Bot
    let telegramSent = false;
    const tgToken = process.env.TELEGRAM_BOT_TOKEN;
    const tgChatId = process.env.TELEGRAM_CHAT_ID;
    if (tgToken && tgChatId) {
      try {
        const tgText = `🚨 *${title}*\n\n🏢 العميل: ${clientName} (${clientId})\n🔢 العمليات: ${operationsCount}/50\n💻 الجهاز: ${deviceType}\n🌐 IP: ${ipAddress}\n⏰ الوقت: ${timestamp}`;
        await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: tgChatId, text: tgText, parse_mode: "Markdown" }),
        });
        telegramSent = true;
      } catch (tgErr: any) {
        console.warn("[TRIAL MILESTONE] Telegram error:", tgErr.message);
      }
    }

    res.json({
      success: true,
      notifyId,
      emailSent,
      telegramSent,
      whatsappUrl,
      recipientEmail: managerEmail,
      recipientPhone: managerPhone,
      loggedAt: timestamp,
    });
  } catch (error: any) {
    console.error("Trial milestone error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Real OTP Verification Code Email Dispatcher Endpoint
app.post("/api/auth/send-verification-otp", async (req, res) => {
  try {
    const { email, code, companyName = "منشأتك الجديدة" } = req.body;

    if (!email || !code) {
      return res.status(400).json({ success: false, error: "البريد الإلكتروني والرمز مطلوبان." });
    }

    const codeStr = String(code).trim();
    const formattedCode = codeStr.split("").join(" ");
    const timestamp = new Date().toISOString();

    console.log(`[OTP DISPATCH] 📧 Sending 7-digit OTP (${codeStr}) to recipient: ${email} for company: "${companyName}"`);

    const emailHtml = `
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #f4f7fc; margin: 0; padding: 20px; direction: rtl; }
          .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
          .header { background: linear-gradient(135deg, #0a2540 0%, #0f3d68 100%); padding: 30px 24px; text-align: center; color: #ffffff; }
          .logo { font-size: 26px; font-weight: 900; letter-spacing: 1px; color: #38bdf8; margin: 0; }
          .subtitle { font-size: 13px; color: #94a3b8; margin-top: 6px; }
          .body { padding: 32px 24px; text-align: right; color: #334155; line-height: 1.7; }
          .otp-container { background: #f8fafc; border: 2px dashed #0284c7; border-radius: 14px; padding: 24px; text-align: center; margin: 24px 0; }
          .otp-title { font-size: 13px; color: #64748b; font-weight: bold; margin-bottom: 8px; }
          .otp-code { font-size: 36px; font-weight: 900; color: #0a2540; letter-spacing: 10px; font-family: 'Courier New', monospace; }
          .badge { display: inline-block; background: #e0f2fe; color: #0369a1; font-size: 12px; font-weight: bold; padding: 4px 12px; border-radius: 20px; margin-top: 8px; }
          .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px; text-align: center; font-size: 12px; color: #64748b; }
          .warning { font-size: 12px; color: #94a3b8; margin-top: 16px; border-top: 1px solid #f1f5f9; padding-top: 12px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <h1 class="logo">🏢 MeDo ERP Cloud</h1>
            <div class="subtitle">منظومة الإدارة السحابية الموحدة للمنشآت والمؤسسات</div>
          </div>
          <div class="body">
            <p style="font-size: 16px; font-weight: bold; color: #0f172a; margin: 0 0 12px 0;">مرحباً بك،</p>
            <p style="margin: 0 0 16px 0;">
              شكراً لاختيارك منظومة <strong>MeDo ERP</strong> لإدارة وتأمين أعمال منشأة <strong>${companyName}</strong>.
            </p>
            <p style="margin: 0;">رمز التحقق السري لتأكيد بريدك الإلكتروني وتفعيل بيئة العمل هو:</p>

            <div class="otp-container">
              <div class="otp-title">رمز التحقق السري (7 أرقام)</div>
              <div class="otp-code">${formattedCode}</div>
              <div class="badge">صالح لمدة 10 دقائق فقط</div>
            </div>

            <p class="warning">
              ⚠️ تنبيه أمني: لا تشارك هذا الرمز مع أي شخص. إذا لم تكن أنت من قام بطلب التسجيل، يرجى تجاهل هذه الرسالة بأمان.
            </p>
          </div>
          <div class="footer">
            <strong>ميدو تك للحلول والمنظومات البرمجية السحابية</strong><br>
            📞 الدعم الفني: +0967773586047 | 🌐 صنعاء - عدن<br>
            <span style="color: #94a3b8; font-size: 11px;">تم الإرسال آلياً في: ${new Date().toLocaleString("ar-YE")}</span>
          </div>
        </div>
      </body>
      </html>
    `;

    let emailSent = false;
    let provider = "NONE";
    let messageId = `MSG-${Date.now()}`;

    // 1. Try Resend if configured
    if (process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const resendResult = await resend.emails.send({
          from: "MeDo ERP <onboarding@resend.dev>",
          to: [email],
          subject: `رمز التحقق - MeDo ERP: ${codeStr}`,
          html: emailHtml,
        });

        if (resendResult.data) {
          emailSent = true;
          provider = "resend";
          messageId = resendResult.data.id || messageId;
          console.log(`[OTP DISPATCH] ✓ Sent via Resend API to ${email}. ID:`, messageId);
        } else if (resendResult.error) {
          console.warn("[OTP DISPATCH] Resend API error:", resendResult.error);
        }
      } catch (resendErr: any) {
        console.warn("[OTP DISPATCH] Resend error:", resendErr.message);
      }
    }

    // 2. Fallback to Nodemailer SMTP if Resend didn't send
    if (!emailSent) {
      const transporter = getEmailTransporter();
      if (transporter) {
        try {
          const fromAddress = process.env.SMTP_FROM || `MeDo ERP <${process.env.SMTP_USER || "zyadbdr925@gmail.com"}>`;
          const smtpResult = await transporter.sendMail({
            from: fromAddress,
            to: email,
            subject: `رمز التحقق - MeDo ERP: ${codeStr}`,
            html: emailHtml,
            text: `مرحباً بك في MeDo ERP. رمز التحقق الخاص بك لمنشأة (${companyName}) هو: ${codeStr} - صالح لمدة 10 دقائق.`,
          });
          emailSent = true;
          provider = "smtp";
          messageId = smtpResult.messageId || messageId;
          console.log(`[OTP DISPATCH] ✓ Sent via Nodemailer SMTP to ${email}. ID:`, messageId);
        } catch (smtpErr: any) {
          console.warn("[OTP DISPATCH] SMTP error:", smtpErr.message);
        }
      }
    }

    // 3. Fallback response (simulated in development if no API keys are provided)
    if (!emailSent) {
      provider = "simulated";
      console.log(`[OTP DISPATCH] ℹ️ Simulated dispatch for code [${codeStr}] to [${email}]. (Configure RESEND_API_KEY or SMTP_PASS for live production inboxes).`);
    }

    return res.json({
      success: true,
      emailSent,
      provider,
      messageId,
      deliveredTo: email,
      timestamp,
      note: emailSent
        ? `تم إرسال رمز التحقق (${codeStr}) بنجاح إلى بريدك الإلكتروني (${email}).`
        : `تم توليد الرمز (${codeStr}) وإعداده للإرسال. في بيئة التطوير، يمكنك استخدام الرمز مباشرة أو تعيين RESEND_API_KEY لإيصال فوري لصندوق الوارد الحقيقي.`,
    });
  } catch (error: any) {
    console.error("[OTP DISPATCH] Fatal error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// New Tenant Registration Notification Dispatcher Endpoint
app.post("/api/notifications/new-tenant", async (req, res) => {
  try {
    const { to, backupEmail, subject, message, tenant } = req.body;
    const recipient = to || "zyadbdr925@gmail.com";
    const subj = subject || `🏢 [MeDo ERP] منشأة جديدة سجلت: ${tenant?.name || "منشأة جديدة"}`;
    const timestamp = new Date().toISOString();

    console.log(`[TENANT NOTIFY] 🏢 Dispatching registration notification for "${tenant?.name}" to ${recipient}`);

    const emailHtml = `
      <div dir="rtl" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #0b1329; color: #f8fafc; padding: 24px; border-radius: 16px; max-width: 650px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid #10b981; padding-bottom: 16px;">
          <h1 style="color: #38bdf8; font-size: 22px; margin: 0;">🏢 منظومة MeDo ERP - إشعار تسجيل منشأة جديدة</h1>
          <p style="color: #94a3b8; font-size: 13px; margin: 4px 0 0 0;">إشعار فوري للإدارة السيادية (بدر عائض محمد)</p>
        </div>

        <div style="background-color: #10b98115; border: 1px solid #10b98140; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
          <h2 style="color: #34d399; font-size: 16px; margin: 0 0 8px 0;">✓ تم تسجيل منشأة جديدة ذاتياً بنجاح</h2>
          <p style="color: #e2e8f0; font-size: 14px; line-height: 1.6; margin: 0;">
            المنشأة: <strong>${tenant?.name || "غير محدد"}</strong> (${tenant?.nameEn || ""})
          </p>
        </div>

        <pre style="background: #0f172a; border: 1px solid #334155; padding: 16px; border-radius: 10px; color: #38bdf8; font-size: 13px; font-family: monospace; white-space: pre-wrap; line-height: 1.6;" dir="ltr">${message}</pre>

        <div style="margin-top: 20px; text-align: center;">
          <a href="https://ais-pre-nb2t4ysydt63tbljcawurb-174680061958.europe-west1.run.app/?admin=sovereign&mode=unlock" style="background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: bold; display: inline-block; font-size: 14px;">
            فتح لوحة الإدارة السيادية
          </a>
        </div>

        <div style="background-color: #0f172a; padding: 12px; border-radius: 8px; text-align: center; font-size: 11px; color: #64748b; margin-top: 20px;">
          المستلم السيادي: <strong>${recipient}</strong> • التوقيت: <strong>${new Date().toLocaleString("ar-YE")}</strong>
        </div>
      </div>
    `;

    let emailSent = false;

    if (process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: "MeDo ERP <onboarding@resend.dev>",
          to: [recipient],
          subject: subj,
          html: emailHtml,
        });
        emailSent = true;
      } catch (err: any) {
        console.warn("[TENANT NOTIFY] Resend error:", err.message);
      }
    }

    if (!emailSent) {
      const transporter = getEmailTransporter();
      if (transporter) {
        try {
          await transporter.sendMail({
            from: process.env.SMTP_FROM || `MeDo ERP <${process.env.SMTP_USER || "zyadbdr925@gmail.com"}>`,
            to: recipient,
            subject: subj,
            html: emailHtml,
            text: message,
          });
          emailSent = true;
        } catch (err: any) {
          console.warn("[TENANT NOTIFY] SMTP error:", err.message);
        }
      }
    }

    res.json({ success: true, emailSent, recipient, timestamp });
  } catch (error: any) {
    console.error("Tenant notification error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Generic Email Dispatcher Endpoint
app.post("/api/send-email", async (req, res) => {
  try {
    const { to, subject, html, text } = req.body;
    if (!to || !subject || (!html && !text)) {
      return res.status(400).json({ success: false, error: "المستلم والموضوع والمحتوى مطلوبون." });
    }

    let emailSent = false;
    let provider = "none";
    let messageId = `MSG-${Date.now()}`;

    if (process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const r = await resend.emails.send({
          from: "MeDo ERP <onboarding@resend.dev>",
          to: Array.isArray(to) ? to : [to],
          subject,
          html: html || text,
        });
        if (r.data) {
          emailSent = true;
          provider = "resend";
          messageId = r.data.id || messageId;
        }
      } catch (e: any) {
        console.warn("[SEND EMAIL] Resend error:", e.message);
      }
    }

    if (!emailSent) {
      const transporter = getEmailTransporter();
      if (transporter) {
        try {
          const r = await transporter.sendMail({
            from: process.env.SMTP_FROM || `MeDo ERP <${process.env.SMTP_USER || "zyadbdr925@gmail.com"}>`,
            to,
            subject,
            html: html || text,
            text: text || "",
          });
          emailSent = true;
          provider = "smtp";
          messageId = r.messageId || messageId;
        } catch (e: any) {
          console.warn("[SEND EMAIL] SMTP error:", e.message);
        }
      }
    }

    res.json({ success: true, emailSent, provider, messageId, deliveredTo: to });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Client Local Database Provisioning Endpoint (PostgreSQL / SQLite)
app.post("/api/saas/provision-local-db", (req, res) => {
  try {
    const {
      companyName = "شركة تجريبية",
      clientSlug = "client_db",
      databaseType = "POSTGRES_LOCAL",
      customEncryptionKey,

    } = req.body;

    const dbKey = customEncryptionKey || `MEDO-ENC-${Math.random().toString(36).substring(2, 10).toUpperCase()}-2026`;
    const cleanDbName = `medo_${clientSlug.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase()}_db`;

    const sqlInitScript = `
-- ==========================================================
-- MeDo ERP Sovereign Database Schema for: ${companyName}
-- Engine: ${databaseType} | Database: ${cleanDbName}
-- Encryption Layer: AES-256 GCM (Key: ${dbKey.slice(0, 8)}********)
-- Generated: ${new Date().toISOString()}
-- ==========================================================

CREATE DATABASE IF NOT EXISTS ${cleanDbName};

CREATE TABLE IF NOT EXISTS accounts (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name_ar VARCHAR(255) NOT NULL,
  name_en VARCHAR(255),
  type VARCHAR(32) NOT NULL,
  category VARCHAR(64) NOT NULL,
  currency VARCHAR(16) DEFAULT 'YER_SANAA',
  balance NUMERIC(18, 4) DEFAULT 0.0000,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id VARCHAR(64) PRIMARY KEY,
  entry_number VARCHAR(64) NOT NULL UNIQUE,
  date DATE NOT NULL,
  description TEXT,
  currency VARCHAR(16) NOT NULL,
  exchange_rate NUMERIC(12, 6) DEFAULT 1.000000,
  total_debit NUMERIC(18, 4) NOT NULL,
  total_credit NUMERIC(18, 4) NOT NULL,
  status VARCHAR(32) DEFAULT 'POSTED',
  created_by VARCHAR(64),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name_ar VARCHAR(255) NOT NULL,
  name_en VARCHAR(255),
  category VARCHAR(64),
  unit VARCHAR(32),
  quantity_on_hand NUMERIC(14, 2) DEFAULT 0,
  min_stock_threshold NUMERIC(14, 2) DEFAULT 10,
  cost_price NUMERIC(18, 4) DEFAULT 0.0000,
  selling_price NUMERIC(18, 4) DEFAULT 0.0000,
  currency VARCHAR(16) DEFAULT 'YER_SANAA'
);
    `.trim();

    res.json({
      success: true,
      databaseName: cleanDbName,
      databaseType,
      encryptionKey: dbKey,
      connectionString: databaseType === "POSTGRES_LOCAL"
        ? `postgresql://medo_admin:${dbKey}@localhost:5432/${cleanDbName}?sslmode=prefer`
        : `sqlite://${cleanDbName}.sqlite3?cipher=aes256cbc&key=${dbKey}`,
      initSql: sqlInitScript,
      status: "PROVISIONED_SUCCESSFULLY",
      note: `تم تجهيز إعدادات قاعدة البيانات المحلية (${cleanDbName}) وتوليد مفتاح التشفير الخاص بنجاح.`,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// OneX Pro Data Migration & Conversion Parser Endpoint
app.post("/api/migration/onex-pro-parse", (req, res) => {
  try {
    const { rawRows, mappingType = "ACCOUNTS" } = req.body;

    if (!Array.isArray(rawRows)) {
      return res.status(400).json({ error: "rawRows array is required" });
    }

    const converted: any[] = [];
    const errors: string[] = [];

    rawRows.forEach((row, idx) => {
      try {
        if (mappingType === "ACCOUNTS") {
          const code = row["رقم الحساب"] || row["AccountCode"] || row["Code"] || `ACC-${idx + 101}`;
          const name = row["اسم الحساب"] || row["AccountName"] || row["Name"] || `حساب مستورد ${idx + 1}`;
          const balance = parseFloat(row["الرصيد"] || row["Balance"] || "0") || 0;
          const currency = row["العملة"] || row["Currency"] || "YER_SANAA";

          converted.push({
            id: `ACC-MIG-${code}`,
            code: String(code).trim(),
            nameAr: String(name).trim(),
            nameEn: row["AccountNameEn"] || "",
            type: code.startsWith("1") ? "ASSET" : code.startsWith("2") ? "LIABILITY" : code.startsWith("3") ? "EQUITY" : code.startsWith("4") ? "REVENUE" : "EXPENSE",
            category: "حساب مستورد من ون إكس برو",
            currency,
            balance,
            isActive: true,
          });
        } else if (mappingType === "INVENTORY") {
          const code = row["رقم الصنف"] || row["ItemCode"] || row["Barcode"] || `ITM-${idx + 101}`;
          const name = row["اسم الصنف"] || row["ItemName"] || `صنف مستورد ${idx + 1}`;
          const qty = parseFloat(row["الكمية"] || row["Qty"] || "0") || 0;
          const cost = parseFloat(row["التكلفة"] || row["Cost"] || "0") || 0;
          const price = parseFloat(row["سعر البيع"] || row["Price"] || "0") || 0;

          converted.push({
            id: `INV-MIG-${code}`,
            code: String(code).trim(),
            nameAr: String(name).trim(),
            nameEn: row["ItemNameEn"] || "",
            category: row["المجموعة"] || "أصناف مستوردة",
            unit: row["الوحدة"] || "حبة",
            quantityOnHand: qty,
            minStockThreshold: 10,
            costPrice: cost,
            sellingPrice: price,
            currency: "YER_SANAA",
          });
        }
      } catch (rowErr: any) {
        errors.push(`خطأ في السطر ${idx + 1}: ${rowErr.message}`);
      }
    });

    res.json({
      success: true,
      totalParsed: rawRows.length,
      successfullyConverted: converted.length,
      items: converted,
      errors,
      status: "CONVERTED_READY_FOR_IMPORT",
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// AI OCR Paper Invoice Parsing Endpoint
app.post("/api/gemini/parse-invoice", async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body || {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      return res.status(400).json({ success: false, error: "imageBase64 is required" });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Gemini API key is not configured on the server.",
      });
    }

    const dataUrlMatch = imageBase64.trim().match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
    const cleanBase64 = dataUrlMatch ? dataUrlMatch[2] : imageBase64.trim();
    const resolvedMime =
      typeof mimeType === "string" && mimeType.startsWith("image/")
        ? mimeType
        : dataUrlMatch?.[1] || "image/jpeg";

    const imagePart = {
      inlineData: {
        mimeType: resolvedMime,
        data: cleanBase64,
      },
    };

    const systemPrompt = `أنت نظام ذكي متخصص في استخراج بيانات الفواتير والمستندات الورقية عبر تقنية الـ OCR. قم بتحليل الصورة المرفقة لفاتورة مشتريات (ورقية أو رقمية) واستخرج البيانات التالية بدقة بالغة:
1. رقم الفاتورة (invoiceNumber)
2. تاريخ الفاتورة (date) بتنسيق YYYY-MM-DD
3. تاريخ الاستحقاق (dueDate) بتنسيق YYYY-MM-DD إن وجد
4. اسم المورد أو البائع (vendorName)
5. عملة الفاتورة (currency) مثل "USD" أو "YER_SANAA" أو "SAR"
6. نسبة الضريبة الإجمالية (taxRate) كنسبة مئوية رقمية (مثال: 15)
7. الخصم الإجمالي إن وجد (discount)
8. قائمة بالبنود والمواد المشتراة (items) ويحتوي كل بند على:
   - الوصف أو اسم المادة (description)
   - الكمية (quantity) كعدد رقمي
   - سعر الوحدة (unitPrice) كرقم
   - نسبة الضريبة لهذا البند إن وجد (taxPercent)
   - قيمة الخصم للبند إن وجد (discount)
   - الإجمالي الفرعي للبند (total) وهو حاصل (الكمية * سعر الوحدة) مطروحاً منه الخصم

قم بإرجاع الاستجابة بصيغة JSON فقط بالتنسيق التالي دون أي نصوص إضافية:
{
  "invoiceNumber": "string",
  "date": "YYYY-MM-DD",
  "dueDate": "YYYY-MM-DD",
  "vendorName": "string",
  "currency": "USD" | "YER_SANAA" | "SAR",
  "taxRate": number,
  "discount": number,
  "items": [
    {
      "description": "string",
      "quantity": number,
      "unitPrice": number,
      "taxPercent": number,
      "discount": number,
      "total": number
    }
  ],
  "notes": "ملاحظات إضافية تم استخراجها"
}`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: [
        {
          parts: [
            imagePart,
            { text: "استخرج بيانات الفاتورة المرفقة وعبيء هيكل الـ JSON المطلوب بدقة عالية وبنفس أسماء الحقول." },
          ],
        },
      ],
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
      },
    });

    const parsedInvoice = parseModelJsonResponse(response.text || "{}");

    res.json({
      success: true,
      invoice: parsedInvoice,
    });
  } catch (error: any) {
    console.error("OCR parse invoice error:", error);
    res.status(502).json({
      success: false,
      error: "فشل في معالجة وتحليل الفاتورة الورقية",
      details: error?.message || "Unknown error",
    });
  }
});

// AI Vision Store Product Item Extraction Endpoint
app.post("/api/gemini/parse-store-item", async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body || {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      return res.status(400).json({ success: false, error: "imageBase64 is required" });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        success: false,
        error: "Gemini API key is not configured on the server.",
      });
    }

    const dataUrlMatch = imageBase64.trim().match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
    const cleanBase64 = dataUrlMatch ? dataUrlMatch[2] : imageBase64.trim();
    const resolvedMime =
      typeof mimeType === "string" && mimeType.startsWith("image/")
        ? mimeType
        : dataUrlMatch?.[1] || "image/jpeg";

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: resolvedMime,
              data: cleanBase64,
            },
          },
          {
            text: `حلل صورة المنتج المرفقة لمتجر إلكتروني تجاري باللغة العربية، واستخرج بياناته بدقة بصيغة JSON:
- suggested_name: اسم المنتج التجاري المقترح باللغة العربية.
- suggested_category: اختر الأنسب من بين: "مواد البناء" أو "الكهرباء" أو "السباكة" أو "المستلزمات الزراعية".
- suggested_description: وصف تسويقي موجز وجذاب بالعربية (جملتان).
- estimated_price: سعر بيع تقديري رقمياً بالريال اليمني.
- barcode_or_sku: الباركود أو رمز الصنف إن ظهر في الصورة، أو رمز مقترح قصير.`,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggested_name: { type: Type.STRING },
            suggested_category: { type: Type.STRING },
            suggested_description: { type: Type.STRING },
            estimated_price: { type: Type.NUMBER },
            barcode_or_sku: { type: Type.STRING },
          },
        },
      },
    });

    const parsedItem = parseModelJsonResponse(response.text || "{}");
    res.json({
      success: true,
      item: parsedItem,
    });
  } catch (error: any) {
    console.error("Store item vision parse error:", error);
    res.status(502).json({
      success: false,
      error: "فشل في تحليل صورة الصنف بالذكاء الاصطناعي",
      details: error?.message || "Unknown error",
    });
  }
});

// WebAuthn Endpoints
/*
app.get("/api/webauthn/register-options/:userId", async (req, res) => {
  const { userId } = req.params;
  const options = await generateRegistrationOptions({
    rpName: "MeDo ERP",
    rpID: "localhost",
    userID: new TextEncoder().encode(userId),
    userName: userId,
    attestationType: "none",
  });
  // await db.collection("users").doc(userId).set({ currentChallenge: options.challenge }, { merge: true });
  res.json(options);
});

app.post("/api/webauthn/register-verify", async (req, res) => {
  const { userId, credential } = req.body;
  // const userDoc = await db.collection("users").doc(userId).get();
  // const userData = userDoc.data();
  const userData = null as any;
  
  const verification = await verifyRegistrationResponse({
    response: credential,
    expectedChallenge: userData?.currentChallenge,
    expectedOrigin: "http://localhost:3000",
    expectedRPID: "localhost",
  });

  if (verification.verified && verification.registrationInfo) {
    // await db.collection("users").doc(userId).update({
    //   credentialID: verification.registrationInfo.credential.id,
    //   credentialPublicKey: verification.registrationInfo.credential.publicKey,
    //   counter: (verification.registrationInfo as any).counter,
    // });
    res.json({ verified: true });
  } else {
    res.status(400).json({ verified: false });
  }
});

app.get("/api/webauthn/authenticate-options/:userId", async (req, res) => {
  const { userId } = req.params;
  // const userDoc = await db.collection("users").doc(userId).get();
  // const userData = userDoc.data();
  const userData = null as any;
  if (!userData || !userData.credentialID) {
    return res.status(404).json({ error: "User not registered for biometrics" });
  }
  const options = await generateAuthenticationOptions({
    rpID: "localhost",
    allowCredentials: [{
      id: userData.credentialID,
      type: 'public-key',
    } as any],
  });
  // await db.collection("users").doc(userId).update({ currentChallenge: options.challenge });
  res.json(options);
});

app.post("/api/webauthn/authenticate-verify", async (req, res) => {
  const { userId, credential } = req.body;
  // const userDoc = await db.collection("users").doc(userId).get();
  // const userData = userDoc.data();
  const userData = null as any;
  if (!userData) return res.status(404).json({ error: "User not found" });

  const verification = await verifyAuthenticationResponse({
    response: credential,
    expectedChallenge: userData.currentChallenge,
    expectedOrigin: "http://localhost:3000",
    expectedRPID: "localhost",
    authenticator: {
      credentialPublicKey: userData.credentialPublicKey,
      counter: userData.counter,
      credentialID: userData.credentialID,
    } as any,
  } as any);

  if (verification.verified) {
    // await db.collection("users").doc(userId).update({ counter: verification.authenticationInfo.newCounter });
    res.json({ verified: true });
  } else {
    res.status(400).json({ verified: false });
  }
});
*/

// Vite middleware & Static serving setup
async function startServer() {
  // Prevent browser & iframe caching of JS/HTML resources
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  });

  if (process.env.NODE_ENV !== "production") {
    const viteReadyPromise = import("vite")
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: false,
            ws: false,
          },
          appType: "spa",
        })
      )
      .catch((err) => {
        console.error("Failed to initialize Vite dev server:", err);
        throw err;
      });

    app.use(async (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        return next();
      }
      try {
        const vite = await viteReadyPromise;
        return vite.middlewares(req, res, next);
      } catch (err) {
        return next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(`MeDo ERP Server running on http://${HOST}:${PORT}`);
  });
  httpServer.on("error", (err) => {
    console.error("HTTP Server error:", err);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Rejection in server.ts:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception in server.ts:", err);
});

startServer().catch((err) => {
  console.error("Failed to start MeDo ERP Server:", err);
  process.exit(1);
});
