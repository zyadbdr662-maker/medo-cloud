import React, { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  supabase as sharedSupabaseClient,
  isSupabaseConfigured,
  supabaseConfigError,
} from "../lib/supabaseClient";
import {
  Database, Cloud, ShieldCheck, Download, Lock, KeyRound,
  LayoutDashboard, CloudUpload, CheckCircle2, AlertTriangle, RefreshCw,
  FileCode2, Upload
} from "lucide-react";
import { SystemSettings } from "../types/erp";
import { ERPFullState, exportERPDataAsJSON, saveERPState } from "../services/erpStorage";
import { encryptBackupData, generateSecureRandomKey } from "../services/cryptoBackup";
import { exportTenantDataAsSQL } from "../services/sqlDumpService";
import { strToU8, unzipSync, zipSync } from "fflate";
import { decode, encode } from "@msgpack/msgpack";
import { BackButton } from "./common/BackButton";

const supabase: SupabaseClient | null = isSupabaseConfigured
  ? sharedSupabaseClient
  : null;

interface ScheduledBackupViewProps {
  systemSettings: SystemSettings;
  onUpdateSystemSettings: (newSettings: SystemSettings) => void;
  fullState: ERPFullState;
  onRestoreBackupJson?: (payload: any) => Promise<void> | void;
  onNotify?: (type: "success" | "error", text: string) => void;
}

type TabType = "OVERVIEW" | "CLOUDS" | "SECURITY" | "EXPORT";

export const ScheduledBackupView: React.FC<ScheduledBackupViewProps> = ({
  fullState,
  onRestoreBackupJson,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>("OVERVIEW");
  const [cloudStatus, setCloudStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  
  const [encryptionEnabled, setEncryptionEnabled] = useState(false);
  const [encryptionKey, setEncryptionKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  
  const [isUploading, setIsUploading] = useState(false);
  const [isExportingSql, setIsExportingSql] = useState(false);
  const [selectedJsonFile, setSelectedJsonFile] = useState<File | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [restoreProgress, setRestoreProgress] = useState<number>(0);
  const [processedRecords, setProcessedRecords] = useState<number>(0);
  const [totalRecords, setTotalRecords] = useState<number>(0);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [isExportingBadr, setIsExportingBadr] = useState<boolean>(false);
  const [isSavingBadrVault, setIsSavingBadrVault] = useState<boolean>(false);
  const [showBadrSaveModal, setShowBadrSaveModal] = useState<boolean>(false);
  const [isImportingBadr, setIsImportingBadr] = useState<boolean>(false);
  const [isDraggingBadr, setIsDraggingBadr] = useState<boolean>(false);
  const [pendingBadrFile, setPendingBadrFile] = useState<File | null>(null);
  const [badrProgress, setBadrProgress] = useState<number>(0);
  const [badrStatusText, setBadrStatusText] = useState<string>("");
  const [badrError, setBadrError] = useState<string | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string>("");

  const activeSlug = localStorage.getItem("medo_active_tenant_slug") || "medo-tech";

  const handleGenerateKey = () => {
    const newKey = generateSecureRandomKey();
    setEncryptionKey(newKey);
    setEncryptionEnabled(true);
    setShowKey(true);
  };

  const prepareData = async () => {
    let payload: any = fullState;
    let isEncrypted = false;

    if (encryptionEnabled && encryptionKey.trim()) {
      payload = await encryptBackupData(fullState, encryptionKey.trim());
      isEncrypted = true;
    }

    return { payload, isEncrypted, sizeBytes: new Blob([JSON.stringify(payload)]).size };
  };

  const handleSaveToSupabase = async () => {
    if (encryptionEnabled && !encryptionKey) {
      setCloudStatus({ type: "error", text: "يرجى توليد مفتاح التشفير أولاً." });
      return;
    }

    setIsUploading(true);
    setCloudStatus(null);

    try {
      if (!supabase) {
        throw new Error(
          supabaseConfigError ||
            "إعدادات Supabase مفقودة: يرجى ضبط VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY (أو NEXT_PUBLIC_SUPABASE_*)."
        );
      }

      const { payload, isEncrypted, sizeBytes } = await prepareData();
      const timestamp = new Date().toISOString();
      const fileName = `general_system_${activeSlug}_${timestamp.slice(0, 10)}.${isEncrypted ? 'enc' : 'json'}`;

      const { error } = await supabase.from("cloud_backups").insert([{
        tenant_slug: activeSlug,
        file_name: fileName,
        backup_data: payload,
        is_encrypted: isEncrypted,
        size_bytes: sizeBytes,
        notes: `نسخة النظام العام (القيود المحاسبية) - ${new Date().toLocaleString("ar-YE")}`,
        created_at: timestamp
      }]);

      if (error) throw new Error(error.message);

      setLastBackupAt(timestamp);
      setCloudStatus({ type: "success", text: `تم حفظ نسخة النظام العام (القيود) في Supabase بنجاح.` });
    } catch (err: any) {
      setCloudStatus({ type: "error", text: err.message || "فشل الحفظ في Supabase." });
    } finally {
      setIsUploading(false);
    }
  };

  const handleExportSql = async () => {
    setIsExportingSql(true);
    setCloudStatus(null);
    try {
      const summary = await exportTenantDataAsSQL(activeSlug, fullState);
      setCloudStatus({ type: "success", text: `✅ تم تصدير ملف SQL Dump بنجاح (${summary.totalRows} سجل).` });
    } catch (err: any) {
      setCloudStatus({ type: "error", text: err.message || "فشل تصدير ملف SQL." });
    } finally {
      setIsExportingSql(false);
    }
  };

  // 1. دالة صوت الجرس (Web Audio API)
  const playBellSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.5);
      osc.start();
      osc.stop(ctx.currentTime + 1.5);
    } catch (e) {
      console.error("Audio error", e);
    }
  };

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const isValidUuid = (val: unknown): boolean =>
    typeof val === "string" && UUID_REGEX.test(val.trim());

  const generateSafeUuid = (): string => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  };

  const validateChunkUuids = (
    chunk: Record<string, any>[],
    idMap?: Map<string, string>
  ): Record<string, any>[] => {
    const fkUuidCols = [
      "journal_id",
      "invoice_id",
      "sale_id",
      "purchase_order_id",
      "goods_receipt_id",
    ];
    return chunk.map((record) => {
      let updated: Record<string, any> | null = null;

      if (record.id !== undefined && record.id !== null && typeof record.id !== "number") {
        const rawId = String(record.id).trim();
        if (rawId && !UUID_REGEX.test(rawId)) {
          let newUuid = idMap?.get(rawId);
          if (!newUuid) {
            newUuid = generateSafeUuid();
            idMap?.set(rawId, newUuid);
          }
          updated = { ...record, id: newUuid };
        }
      }

      for (const fk of fkUuidCols) {
        const fkVal = record[fk];
        if (fkVal !== undefined && fkVal !== null && typeof fkVal !== "number") {
          const rawFk = String(fkVal).trim();
          if (rawFk && !UUID_REGEX.test(rawFk)) {
            let mappedFk = idMap?.get(rawFk);
            if (!mappedFk) {
              mappedFk = generateSafeUuid();
              idMap?.set(rawFk, mappedFk);
            }
            updated = { ...(updated || record), [fk]: mappedFk };
          }
        }
      }

      return updated || record;
    });
  };

  const extractMissingColumnName = (err: { message?: string; details?: string; hint?: string } | null): string | null => {
    if (!err) return null;
    const text = `${err.message || ""} ${err.details || ""} ${err.hint || ""}`;
    const pgrstMatch = text.match(/Could not find the ['"]([a-zA-Z0-9_]+)['"] column/i);
    if (pgrstMatch?.[1]) return pgrstMatch[1];

    const pgMatch = text.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+(?:of relation\s+["']?[^"']+["']?\s+)?does not exist/i);
    if (pgMatch?.[1]) return pgMatch[1];

    const genericColMatch = text.match(/['"]([a-zA-Z0-9_]+)['"]\s+column/i);
    if (genericColMatch?.[1]) return genericColMatch[1];

    return null;
  };

  const filterRowsToColumns = (
    rows: Record<string, any>[],
    validColumns: string[] | null,
    removedColumns: Set<string>
  ): Record<string, any>[] => {
    const allowedSet = validColumns ? new Set(validColumns) : null;
    return rows.map((row) => {
      const filtered: Record<string, any> = {};
      for (const [key, value] of Object.entries(row)) {
        if (removedColumns.has(key)) continue;
        if (allowedSet && !allowedSet.has(key)) continue;
        filtered[key] = value;
      }
      return filtered;
    });
  };

  const upsertChunkWithSchemaFiltering = async (params: {
    client: SupabaseClient;
    tableName: string;
    rows: Record<string, any>[];
    conflictTarget?: string;
    allowInsertFallback?: boolean;
    validColumnsCache: Map<string, string[] | null>;
    removedColumnsCache: Map<string, Set<string>>;
  }): Promise<{ error: any | null }> => {
    const {
      client,
      tableName,
      rows,
      conflictTarget,
      allowInsertFallback = false,
      validColumnsCache,
      removedColumnsCache,
    } = params;

    if (rows.length === 0) return { error: null };

    const sanitizedRows = rows.map((record) => {
      const next: Record<string, any> = { ...record };
      const shouldEnsureId = conflictTarget !== "tenant_slug" || "id" in next;

      // حفظ المعرف القديم كـ code قبل استبداله بـ UUID صالح إن لزم
      if (
        tableName === "customers" &&
        next.id !== undefined &&
        next.id !== null &&
        typeof next.id === "string" &&
        next.id.trim() !== "" &&
        !UUID_REGEX.test(next.id.trim()) &&
        !next.code
      ) {
        next.code = next.id.trim();
      }

      // توليد UUID نظيف إذا كان المعرف مفقوداً أو غير صالح
      if (
        shouldEnsureId &&
        (!next.id ||
          typeof next.id !== "string" ||
          next.id.trim() === "" ||
          !UUID_REGEX.test(next.id.trim()))
      ) {
        next.id =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : generateSafeUuid();
      }

      // تعقيم خاص بجدول العملاء (customers) لضمان الحقول الإجبارية
      if (tableName === "customers") {
        // 1. ضبط loyalty_points الإجباري على 0 إذا كان فارغاً أو غير موجود
        const rawLoyalty = next.loyalty_points ?? next.loyaltyPoints;
        const parsedLoyalty = Number(rawLoyalty);
        next.loyalty_points =
          rawLoyalty === undefined ||
          rawLoyalty === null ||
          rawLoyalty === "" ||
          Number.isNaN(parsedLoyalty)
            ? 0
            : parsedLoyalty;

        // 2. التأكد من وجود tenant_slug الخاص بالمنشأة النشطة
        if (
          !next.tenant_slug ||
          typeof next.tenant_slug !== "string" ||
          next.tenant_slug.trim() === ""
        ) {
          next.tenant_slug = activeSlug;
        }
      }

      // معالجة الأسماء الفارغة
      const hasEmptyName =
        !next.name || typeof next.name !== "string" || next.name.trim() === "";
      if (hasEmptyName) {
        const fallbackName =
          typeof next.name_ar === "string" && next.name_ar.trim() !== ""
            ? next.name_ar.trim()
            : typeof next.nameAr === "string" && next.nameAr.trim() !== ""
            ? next.nameAr.trim()
            : typeof next.nameEn === "string" && next.nameEn.trim() !== ""
            ? next.nameEn.trim()
            : "";

        if (tableName === "customers") {
          next.name = fallbackName || "عميل مستورد";
        } else if (tableName === "suppliers") {
          next.name = fallbackName || "مورد مستورد";
        } else if (tableName === "products" || tableName === "inventory") {
          next.name = fallbackName || "صنف مستورد";
        }
      }

      return next;
    });

    if (!validColumnsCache.has(tableName)) {
      try {
        let sampleQuery = client.from(tableName).select("*");
        if (sanitizedRows[0] && "tenant_slug" in sanitizedRows[0]) {
          sampleQuery = sampleQuery.eq("tenant_slug", activeSlug);
        }
        const { data: sample, error: sampleErr } = await sampleQuery.limit(1);
        if (!sampleErr && Array.isArray(sample) && sample.length > 0) {
          validColumnsCache.set(tableName, Object.keys(sample[0]));
        } else {
          validColumnsCache.set(tableName, null);
        }
      } catch {
        validColumnsCache.set(tableName, null);
      }
    }

    const validColumns = validColumnsCache.get(tableName) ?? null;
    if (!removedColumnsCache.has(tableName)) {
      removedColumnsCache.set(tableName, new Set<string>());
    }
    const removedColumns = removedColumnsCache.get(tableName)!;

    const maxAttempts = Math.max(25, Object.keys(sanitizedRows[0] || {}).length + 5);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const filteredChunk = filterRowsToColumns(sanitizedRows, validColumns, removedColumns);
      const hasValidRows = filteredChunk.some((r) => Object.keys(r).length > 0);
      if (!hasValidRows) {
        return { error: null };
      }

      const canUpsert =
        Boolean(conflictTarget) &&
        filteredChunk.every(
          (r) =>
            r[conflictTarget!] !== undefined &&
            r[conflictTarget!] !== null &&
            r[conflictTarget!] !== ""
        );

      let result;
      if (canUpsert) {
        result = await client
          .from(tableName)
          .upsert(filteredChunk, { onConflict: conflictTarget! });
      } else if (allowInsertFallback) {
        result = await client.from(tableName).insert(filteredChunk);
      } else {
        result = await client.from(tableName).upsert(filteredChunk);
      }

      if (!result.error) {
        return { error: null };
      }

      const badCol = extractMissingColumnName(result.error);
      if (badCol && !removedColumns.has(badCol)) {
        console.warn(`[Restore Schema Filter] Dropping unknown column "${badCol}" from table "${tableName}".`);
        removedColumns.add(badCol);
        continue;
      }

      return { error: result.error };
    }

    return { error: new Error(`تعذر تصفية جميع الأعمدة غير المتوافقة في جدول ${tableName}.`) };
  };

  const toDeterministicUuid = (seed: string): string => {
    if (isValidUuid(seed)) return seed.toLowerCase();
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < seed.length; i++) {
      const ch = seed.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    const p1 = ((h1 >>> 0) ^ (h2 >>> 0)).toString(16).padStart(8, "0").slice(0, 8);
    const p2 = ((h1 >>> 16) & 0xffff).toString(16).padStart(4, "0");
    const p3 = (0x4000 | ((h2 >>> 16) & 0x0fff)).toString(16).padStart(4, "0");
    const p4 = (0x8000 | ((h1 ^ h2) & 0x3fff)).toString(16).padStart(4, "0");
    let tail = "";
    for (let i = 0; i < seed.length && tail.length < 12; i++) {
      tail += seed.charCodeAt(i).toString(16).padStart(2, "0");
    }
    const p5 = (tail + p1 + p2).slice(0, 12).padEnd(12, "0");
    return `${p1}-${p2}-${p3}-${p4}-${p5}`;
  };

  const readJsonFileWithFileReader = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result;
        if (typeof content === "string") {
          resolve(content);
        } else {
          reject(new Error("تعذر قراءة محتوى ملف JSON."));
        }
      };
      reader.onerror = () => reject(new Error("حدث خطأ أثناء قراءة الملف عبر FileReader."));
      reader.readAsText(file);
    });

  const handleSelectRestoreFile = (file: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".json")) {
      const msg = "يرجى اختيار ملف بصيغة .json فقط.";
      setRestoreError(msg);
      setCloudStatus({ type: "error", text: msg });
      return;
    }
    setSelectedJsonFile(file);
    setRestoreError(null);
    setCloudStatus(null);
    setRestoreProgress(0);
    setProcessedRecords(0);
    setTotalRecords(0);
  };

  // 2. دالة الاستعادة على دفعات (100 سجل لكل دفعة) عبر FileReader و Supabase
  const handleStartChunkedRestore = async () => {
    if (!selectedJsonFile || isRestoring) return;

    setIsRestoring(true);
    setRestoreError(null);
    setCloudStatus(null);
    setRestoreProgress(0);
    setProcessedRecords(0);
    setTotalRecords(0);

    try {
      if (!supabase) {
        throw new Error(
          supabaseConfigError ||
            "إعدادات Supabase مفقودة: يرجى ضبط VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY (أو NEXT_PUBLIC_SUPABASE_*)."
        );
      }

      const rawText = await readJsonFileWithFileReader(selectedJsonFile);
      let parsed: any;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new Error("ملف JSON غير صالح أو تالف ولا يمكن تحليله.");
      }

      type TableBatch = {
        tableName: string;
        conflictTarget?: string;
        rows: Record<string, any>[];
      };

      const batches: TableBatch[] = [];
      let erpLocalPayload: Record<string, any> | null = null;

      if (Array.isArray(parsed)) {
        if (parsed.length === 0) {
          throw new Error("ملف JSON فارغ ولا يحتوي على أي سجلات.");
        }
        const sample = parsed[0] || {};
        let targetTable = "customers";
        if ("entry_number" in sample) targetTable = "journal_entries";
        else if ("invoice_number" in sample) targetTable = "invoices";
        else if ("voucher_number" in sample) targetTable = "vouchers";
        else if ("sku" in sample || "selling_price" in sample) targetTable = "inventory";

        const normalizedRows = parsed.map((row: Record<string, any>) => {
          const item: Record<string, any> = { ...row, tenant_slug: activeSlug };
          if (targetTable === "customers" || targetTable === "invoices" || targetTable === "journal_entries") {
            if (item.id !== undefined && !isValidUuid(item.id)) {
              if (targetTable === "customers" && !item.code) item.code = String(item.id);
              delete item.id;
            }
          }
          if (targetTable === "customers") {
            if (!item.id) {
              item.id =
                typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                  ? crypto.randomUUID()
                  : generateSafeUuid();
            }
            if (!item.name || typeof item.name !== "string" || item.name.trim() === "") {
              item.name = String(item.name_ar || item.nameAr || item.nameEn || "").trim() || "عميل مستورد";
            }
            const rawLoyalty = item.loyalty_points ?? item.loyaltyPoints;
            const parsedLoyalty = Number(rawLoyalty);
            item.loyalty_points =
              rawLoyalty === undefined ||
              rawLoyalty === null ||
              rawLoyalty === "" ||
              Number.isNaN(parsedLoyalty)
                ? 0
                : parsedLoyalty;
          }
          return item;
        });
        batches.push({ tableName: targetTable, conflictTarget: "id", rows: normalizedRows });
      } else if (parsed && typeof parsed === "object" && typeof parsed.table === "string" && Array.isArray(parsed.rows)) {
        if (parsed.rows.length === 0) {
          throw new Error("قائمة السجلات داخل الملف فارغة.");
        }
        batches.push({
          tableName: parsed.table,
          conflictTarget: "id",
          rows: parsed.rows.map((r: Record<string, any>) => ({ ...r, tenant_slug: activeSlug })),
        });
      } else if (parsed && typeof parsed === "object") {
        const erp =
          parsed.schema === "MeDoERP.TenantBackup.v2" && parsed.erpState
            ? parsed.erpState
            : parsed;
        erpLocalPayload = erp;

        if (Array.isArray(erp.branches) && erp.branches.length > 0) {
          batches.push({
            tableName: "branches",
            conflictTarget: "id",
            rows: erp.branches.map((b: any) => ({
              id: String(b.id),
              tenant_slug: activeSlug,
              branch_name: b.nameAr || b.nameEn || b.code || "فرع",
              branch_code: b.code || String(b.id),
              address: b.address || b.city || null,
              phone: b.phone || null,
              is_active: b.status !== "INACTIVE",
            })),
          });
        }

        if (Array.isArray(erp.inventoryItems) && erp.inventoryItems.length > 0) {
          batches.push({
            tableName: "inventory",
            conflictTarget: "id",
            rows: erp.inventoryItems.map((item: any) => ({
              id: String(item.id),
              tenant_slug: activeSlug,
              name: item.nameAr || item.name || item.nameEn || item.code || "صنف",
              sku: item.sku || item.code || null,
              unit: item.unit || null,
              selling_price: Number(item.sellingPrice ?? item.salePrice ?? 0),
              cost_price: Number(item.costPrice ?? item.unitCost ?? 0),
              quantity: Number(item.quantityOnHand ?? 0),
            })),
          });
        }

        if (Array.isArray(erp.customers) && erp.customers.length > 0) {
          batches.push({
            tableName: "customers",
            conflictTarget: "id",
            rows: erp.customers.map((c: any) => {
              const hasUuid = isValidUuid(c.id);
              const resolvedName =
                String(c.name || c.nameAr || c.nameEn || "").trim() || "عميل مستورد";
              const rawLoyalty = c.loyalty_points ?? c.loyaltyPoints;
              const parsedLoyalty = Number(rawLoyalty);
              const loyaltyPoints =
                rawLoyalty === undefined ||
                rawLoyalty === null ||
                rawLoyalty === "" ||
                Number.isNaN(parsedLoyalty)
                  ? 0
                  : parsedLoyalty;

              return {
                id: hasUuid
                  ? c.id
                  : typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                  ? crypto.randomUUID()
                  : generateSafeUuid(),
                tenant_slug: activeSlug,
                name: resolvedName,
                name_ar: c.nameAr || c.name || resolvedName,
                name_en: c.nameEn || null,
                code: c.code || (!hasUuid && c.id ? String(c.id) : null),
                phone: c.phone || null,
                city: c.city || null,
                address: c.address || null,
                loyalty_points: loyaltyPoints,
                credit_limit: Number(c.creditLimit ?? 0),
                opening_balance: Number(c.openingBalance ?? 0),
                current_balance: Number(c.currentBalance ?? 0),
                gl_account_id: c.glAccountId || null,
                status: c.status || "ACTIVE",
                currency: c.currency || "YER_SANAA",
              };
            }),
          });
        }

        if (Array.isArray(erp.vendors) && erp.vendors.length > 0) {
          batches.push({
            tableName: "vendors",
            conflictTarget: "id",
            rows: erp.vendors.map((v: any) => ({
              id: isValidUuid(v.id) ? v.id : toDeterministicUuid(String(v.id || v.code || v.nameAr || "vendor")),
              tenant_slug: activeSlug,
              name: v.nameAr || v.name || v.nameEn || "",
              code: v.code || null,
              phone: v.phone || null,
              address: v.address || v.city || null,
              balance: Number(v.currentBalance ?? 0),
            })),
          });
        }

        if (Array.isArray(erp.invoices) && erp.invoices.length > 0) {
          batches.push({
            tableName: "invoices",
            conflictTarget: "id",
            rows: erp.invoices.map((inv: any) => {
              const row: Record<string, any> = {
                tenant_slug: activeSlug,
                branch_id: inv.branchId || null,
                invoice_number: inv.invoiceNumber || null,
                customer_id: isValidUuid(inv.customerId) ? inv.customerId : null,
                customer_name: inv.customerName || inv.partyName || null,
                vendor_id: inv.vendorId || null,
                type: inv.type || "SALES",
                invoice_type: inv.type || "SALES",
                date: inv.date || null,
                invoice_date: inv.billingDate || inv.date || null,
                total_amount: Number(inv.totalAmount ?? inv.grandTotal ?? 0),
                paid_amount: Number(inv.paidAmount ?? 0),
                remaining_amount: Number(inv.remainingAmount ?? 0),
                status: inv.status || "UNPAID",
                currency: inv.currency || "YER_SANAA",
                notes: inv.notes || null,
                reason: inv.returnReason || null,
              };
              if (isValidUuid(inv.id)) row.id = inv.id;
              return row;
            }),
          });
        }

        if (Array.isArray(erp.vouchers) && erp.vouchers.length > 0) {
          batches.push({
            tableName: "vouchers",
            conflictTarget: "id",
            rows: erp.vouchers.map((v: any) => ({
              id: String(v.id),
              tenant_slug: activeSlug,
              branch_id: v.branchId || null,
              voucher_number: v.voucherNumber || null,
              customer_id: v.customerId || null,
              vendor_id: v.vendorId || null,
              type: v.type || null,
              date: v.date || null,
              amount: Number(v.amount ?? 0),
              currency: v.currency || "YER_SANAA",
              payment_method: v.paymentMethod || null,
              notes: v.notes || v.description || null,
              allocations: Array.isArray(v.allocations) ? v.allocations : [],
            })),
          });
        }

        if (Array.isArray(erp.journalEntries) && erp.journalEntries.length > 0) {
          const jeRows: Record<string, any>[] = [];
          const lineRows: Record<string, any>[] = [];
          erp.journalEntries.forEach((je: any, jeIdx: number) => {
            const jeId = toDeterministicUuid(String(je.id || je.entryNumber || `je-${jeIdx}`));
            jeRows.push({
              id: jeId,
              tenant_slug: activeSlug,
              branch_id: je.branchId || null,
              entry_number: je.entryNumber || `JE-${jeIdx + 1}`,
              date: je.date || "",
              description: je.description || null,
              total_debit: Number(je.totalDebit ?? 0),
              total_credit: Number(je.totalCredit ?? 0),
              status: String(je.status || "posted").toLowerCase(),
              reference: je.reference || null,
              currency: je.currency || "YER_SANAA",
            });
            if (Array.isArray(je.lines)) {
              je.lines.forEach((ln: any, lnIdx: number) => {
                lineRows.push({
                  id: toDeterministicUuid(String(ln.id || `${jeId}-line-${lnIdx}`)),
                  journal_id: jeId,
                  account_code: ln.accountCode || ln.accountId || null,
                  account_name: ln.accountNameAr || ln.accountName || null,
                  debit: Number(ln.debit ?? 0),
                  credit: Number(ln.credit ?? 0),
                  description: ln.memo || ln.description || null,
                });
              });
            }
          });
          batches.push({ tableName: "journal_entries", conflictTarget: "id", rows: jeRows });
          if (lineRows.length > 0) {
            batches.push({ tableName: "journal_lines", conflictTarget: "id", rows: lineRows });
          }
        }

        if (Array.isArray(erp.expenses) && erp.expenses.length > 0) {
          batches.push({
            tableName: "expenses",
            conflictTarget: "id",
            rows: erp.expenses.map((ex: any) => ({ ...ex, tenant_slug: activeSlug })),
          });
        }

        if (Array.isArray(erp.revenues) && erp.revenues.length > 0) {
          batches.push({
            tableName: "revenues",
            conflictTarget: "id",
            rows: erp.revenues.map((rv: any) => ({ ...rv, tenant_slug: activeSlug })),
          });
        }

        if (batches.length > 0 || erp.accounts || erp.systemSettings) {
          batches.push({
            tableName: "tenant_states",
            conflictTarget: "tenant_slug",
            rows: [
              {
                tenant_slug: activeSlug,
                state_data: erp,
                updated_at: new Date().toISOString(),
              },
            ],
          });
        }
      }

      const totalCount = batches.reduce((acc, b) => acc + b.rows.length, 0);
      if (totalCount === 0) {
        throw new Error("ملف JSON لا يحتوي على سجلات أو جداول مدعومة للاستعادة.");
      }

      setTotalRecords(totalCount);

      const CHUNK_SIZE = 100;
      let processedSoFar = 0;
      const jsonRestoreIdMap = new Map<string, string>();
      const validColumnsCache = new Map<string, string[] | null>();
      const removedColumnsCache = new Map<string, Set<string>>();

      for (const batch of batches) {
        for (let i = 0; i < batch.rows.length; i += CHUNK_SIZE) {
          const chunk = batch.rows.slice(i, i + CHUNK_SIZE);
          const validatedChunk = validateChunkUuids(chunk, jsonRestoreIdMap);
          const startRecordNumber = processedSoFar + 1;

          const { error } = await upsertChunkWithSchemaFiltering({
            client: supabase,
            tableName: batch.tableName,
            rows: validatedChunk,
            conflictTarget: batch.conflictTarget,
            allowInsertFallback: true,
            validColumnsCache,
            removedColumnsCache,
          });

          if (error) {
            const detailsPart = error.details ? ` — ${error.details}` : "";
            throw new Error(
              `فشل في السجل رقم ${startRecordNumber} (جدول ${batch.tableName}): ${error.message || "خطأ غير معروف"}${detailsPart}`
            );
          }

          processedSoFar += chunk.length;
          setProcessedRecords(processedSoFar);
          const pct = Math.min(100, Math.round((processedSoFar / totalCount) * 100));
          setRestoreProgress(pct);
        }
      }

      if (erpLocalPayload) {
        if (onRestoreBackupJson) {
          await onRestoreBackupJson(erpLocalPayload);
        } else {
          saveERPState(erpLocalPayload, activeSlug);
          window.dispatchEvent(new Event("storage")); // تحديث الواجهة
        }
      }

      setRestoreProgress(100);
      setProcessedRecords(totalCount);
      playBellSound();

      const successMsg = `✅ تمت استعادة ${totalCount} سجل على دفعات بنجاح.`;
      setCloudStatus({ type: "success", text: successMsg });
      if (onNotify) onNotify("success", successMsg);
      setSelectedJsonFile(null);
    } catch (err: any) {
      const errMsg = err?.message || "حدث خطأ غير متوقع أثناء الاستعادة.";
      setRestoreError(errMsg);
      setCloudStatus({ type: "error", text: errMsg });
      if (onNotify) onNotify("error", errMsg);
    } finally {
      setIsRestoring(false);
    }
  };

  // =========================================================================
  // 3. النسخة الاحتياطية الشاملة لكامل النظام بصيغة .BADR (MessagePack + ZIP)
  // =========================================================================
  const BADR_TENANT_TABLES: Array<{
    table: string;
    onConflict: string;
    hasTenantSlug: boolean;
    parentTable?: string;
    parentFk?: string;
  }> = [
    // جداول المنشأة الأساسية
    { table: "branches", onConflict: "id", hasTenantSlug: true },
    { table: "warehouses", onConflict: "id", hasTenantSlug: true },
    { table: "tenant_users", onConflict: "id", hasTenantSlug: true },
    // جداول المحاسبة
    { table: "chart_of_accounts", onConflict: "id", hasTenantSlug: true },
    { table: "fiscal_years", onConflict: "id", hasTenantSlug: true },
    { table: "fiscal_opening_balances", onConflict: "id", hasTenantSlug: true },
    { table: "fiscal_year_closings", onConflict: "id", hasTenantSlug: true },
    { table: "fiscal_closing_entries", onConflict: "id", hasTenantSlug: true },
    { table: "journal_entries", onConflict: "id", hasTenantSlug: true },
    { table: "journal_lines", onConflict: "id", hasTenantSlug: false, parentTable: "journal_entries", parentFk: "journal_id" },
    { table: "journal_entry_lines", onConflict: "id", hasTenantSlug: true },
    { table: "pricing_conditions", onConflict: "id", hasTenantSlug: true },
    { table: "customers", onConflict: "id", hasTenantSlug: true },
    { table: "vendors", onConflict: "id", hasTenantSlug: true },
    { table: "suppliers", onConflict: "id", hasTenantSlug: true },
    { table: "employees", onConflict: "id", hasTenantSlug: true },
    { table: "wallets", onConflict: "id", hasTenantSlug: true },
    { table: "tenant_wallets", onConflict: "id", hasTenantSlug: true },
    { table: "invoices", onConflict: "id", hasTenantSlug: true },
    { table: "invoice_items", onConflict: "id", hasTenantSlug: false, parentTable: "invoices", parentFk: "invoice_id" },
    { table: "vouchers", onConflict: "id", hasTenantSlug: true },
    { table: "receipts", onConflict: "id", hasTenantSlug: true },
    { table: "expenses", onConflict: "id", hasTenantSlug: true },
    { table: "revenues", onConflict: "id", hasTenantSlug: true },
    // جداول المخزون والمشتريات ونقاط البيع والمنشأة/الصيدلية
    { table: "products", onConflict: "id", hasTenantSlug: true },
    { table: "inventory", onConflict: "id", hasTenantSlug: true },
    { table: "inventory_documents", onConflict: "id", hasTenantSlug: true },
    { table: "purchase_requests", onConflict: "id", hasTenantSlug: true },
    { table: "purchase_orders", onConflict: "id", hasTenantSlug: true },
    { table: "purchase_order_items", onConflict: "id", hasTenantSlug: false, parentTable: "purchase_orders", parentFk: "purchase_order_id" },
    { table: "goods_receipts", onConflict: "id", hasTenantSlug: true },
    { table: "goods_receipt_items", onConflict: "id", hasTenantSlug: false, parentTable: "goods_receipts", parentFk: "goods_receipt_id" },
    { table: "purchases", onConflict: "id", hasTenantSlug: true },
    { table: "purchase_items", onConflict: "id", hasTenantSlug: true },
    { table: "pos_shifts", onConflict: "id", hasTenantSlug: true },
    { table: "pos_sales", onConflict: "id", hasTenantSlug: true },
    { table: "pos_sale_items", onConflict: "id", hasTenantSlug: true },
    { table: "pharmacy_settings", onConflict: "tenant_slug", hasTenantSlug: true },
    { table: "pharmacy_medicines", onConflict: "id", hasTenantSlug: true },
    { table: "pharmacy_customers", onConflict: "id", hasTenantSlug: true },
    { table: "pharmacy_suppliers", onConflict: "id", hasTenantSlug: true },
    { table: "pharmacy_vouchers", onConflict: "id", hasTenantSlug: true },
    { table: "pharmacy_sales", onConflict: "id", hasTenantSlug: true },
    { table: "pharmacy_sale_items", onConflict: "id", hasTenantSlug: false, parentTable: "pharmacy_sales", parentFk: "sale_id" },
    { table: "pharmacy_audit_logs", onConflict: "id", hasTenantSlug: true },
    // المتجر والأرشفة وسجلات التدقيق وحالة المنشأة
    { table: "store_settings", onConflict: "tenant_slug", hasTenantSlug: true },
    { table: "store_orders", onConflict: "id", hasTenantSlug: true },
    { table: "vault_folders", onConflict: "id", hasTenantSlug: true },
    { table: "vault_files", onConflict: "id", hasTenantSlug: true },
    { table: "audit_logs", onConflict: "id", hasTenantSlug: true },
    { table: "tenant_modules", onConflict: "id", hasTenantSlug: true },
    { table: "tenant_states", onConflict: "tenant_slug", hasTenantSlug: true },
  ];

  const generateBadrBackupArtifact = async (): Promise<{
    blob: Blob;
    fileName: string;
    tableCount: number;
    totalFetchedRows: number;
  }> => {
    if (!supabase) {
      throw new Error(
        supabaseConfigError ||
          "إعدادات Supabase مفقودة: يرجى ضبط VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY (أو NEXT_PUBLIC_SUPABASE_*)."
      );
    }

    const tablesData: Record<string, Record<string, any>[]> = {};
    let totalFetchedRows = 0;

    for (const cfg of BADR_TENANT_TABLES) {
      try {
        const collected: Record<string, any>[] = [];

        if (cfg.hasTenantSlug) {
          const pageSize = 1000;
          let from = 0;
          while (true) {
            const { data, error } = await supabase
              .from(cfg.table)
              .select("*")
              .eq("tenant_slug", activeSlug)
              .range(from, from + pageSize - 1);

            if (error) break;
            const batch = Array.isArray(data) ? data : [];
            collected.push(...batch);
            if (batch.length < pageSize) break;
            from += pageSize;
          }
        } else if (cfg.parentTable && cfg.parentFk) {
          const parentRows = tablesData[cfg.parentTable] || [];
          const parentIds = parentRows.map((r) => String(r.id)).filter(Boolean);
          for (let i = 0; i < parentIds.length; i += 150) {
            const idChunk = parentIds.slice(i, i + 150);
            const { data, error } = await supabase
              .from(cfg.table)
              .select("*")
              .in(cfg.parentFk, idChunk);
            if (!error && Array.isArray(data)) {
              collected.push(...data);
            }
          }
        }

        if (collected.length > 0) {
          tablesData[cfg.table] = collected;
          totalFetchedRows += collected.length;
        }
      } catch {
        // تجاهل الجداول غير المنشأة في قاعدة البيانات بصمت
      }
    }

    // تضمين الحالة المحلية الكاملة (المحاسبة + الصيدلية/المحافظ إن وجدت)
    let localWallets: any[] = [];
    let pharmacySnapshot: any = null;
    try {
      const rawWallets = localStorage.getItem(`medo_tenant_wallets_${activeSlug}`);
      if (rawWallets) localWallets = JSON.parse(rawWallets);
    } catch {
      // ignore
    }
    try {
      const rawPharm = localStorage.getItem(`medo_pharmacy_fallback_snap_v1_${activeSlug}`);
      if (rawPharm) pharmacySnapshot = JSON.parse(rawPharm);
    } catch {
      // ignore
    }

    const payload = {
      format: "MEDO_BADR_ARCHIVE_V1",
      tenant_slug: activeSlug,
      exported_at: new Date().toISOString(),
      total_rows: totalFetchedRows,
      tables: tablesData,
      localSnapshot: {
        erpState: fullState,
        tenantWallets: localWallets,
        pharmacySnapshot,
      },
    };

    // التحويل إلى MessagePack ثم الضغط بصيغة ZIP داخل ملف .BADR
    const encodedMsgPack = encode(payload);
    const manifest = {
      format: "MEDO_BADR_ARCHIVE_V1",
      tenant_slug: activeSlug,
      exported_at: payload.exported_at,
      tables: Object.keys(tablesData),
      total_rows: totalFetchedRows,
    };
    const zippedArchive = zipSync({
      "backup.msgpack": encodedMsgPack,
      "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
    });

    const now = new Date();
    const pad2 = (n: number) => String(n).padStart(2, "0");
    const timestampPart = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}_${pad2(now.getHours())}-${pad2(now.getMinutes())}`;
    const safeSlug = activeSlug.replace(/[^a-zA-Z0-9_-]/g, "_");
    const fileName = `MeDo_Cloud_Badr_BACKUP_${safeSlug}_${timestampPart}.BADR`;

    const blob = new Blob([new Uint8Array(zippedArchive)], { type: "application/x-badr" });
    return {
      blob,
      fileName,
      tableCount: Object.keys(tablesData).length,
      totalFetchedRows,
    };
  };

  const handleExportBadr = async () => {
    if (isExportingBadr || isSavingBadrVault) return;
    setShowBadrSaveModal(false);
    setIsExportingBadr(true);
    setBadrError(null);
    setCloudStatus(null);

    try {
      const { blob, fileName, tableCount, totalFetchedRows } = await generateBadrBackupArtifact();

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      const msg = `✅ تم تصدير النسخة الاحتياطية الشاملة (${fileName}) بنجاح (${tableCount} جدول · ${totalFetchedRows} سجل).`;
      setCloudStatus({ type: "success", text: msg });
      if (onNotify) onNotify("success", msg);
    } catch (err: any) {
      const errMsg = err?.message || "تعذر إنشاء النسخة الاحتياطية الشاملة (.BADR).";
      setBadrError(errMsg);
      setCloudStatus({ type: "error", text: errMsg });
      if (onNotify) onNotify("error", errMsg);
    } finally {
      setIsExportingBadr(false);
    }
  };

  // حفظ النسخة الاحتياطية (.BADR) مباشرة في خزنة بدر (Supabase Storage)
  const handleExportToVault = async () => {
    if (isSavingBadrVault || isExportingBadr) return;
    setShowBadrSaveModal(false);
    setIsSavingBadrVault(true);
    setBadrError(null);
    setCloudStatus(null);

    try {
      if (!supabase) {
        throw new Error("Supabase client unavailable");
      }

      const { blob, fileName } = await generateBadrBackupArtifact();

      const { data, error } = await supabase.storage
        .from("badr_vault")
        .upload(`backups/${fileName}`, blob, { upsert: true });

      if (error || !data) {
        throw new Error(error?.message || "Storage upload failed");
      }

      const successMsg = "✅ تم حفظ النسخة بأمان في خزنة بدر";
      setCloudStatus({ type: "success", text: successMsg });
      if (onNotify) onNotify("success", successMsg);
    } catch (err) {
      console.error("Vault upload error:", err);
      const errMsg = "❌ فشل الحفظ في الخزنة، تأكد من إعدادات التخزين";
      setBadrError(errMsg);
      setCloudStatus({ type: "error", text: errMsg });
      if (onNotify) onNotify("error", errMsg);
    } finally {
      setIsSavingBadrVault(false);
    }
  };

  const handleSelectBadrFile = (file: File | null) => {
    if (!file) return;
    if (!file.name.endsWith(".BADR")) {
      const msg = "يرجى اختيار ملف بامتداد .BADR (بحروف كبيرة) فقط.";
      setBadrError(msg);
      setCloudStatus({ type: "error", text: msg });
      return;
    }
    setBadrError(null);
    setCloudStatus(null);
    setBadrProgress(0);
    setBadrStatusText("");
    setPendingBadrFile(file);
  };

  const handleImportBadr = async (file: File) => {
    if (!file.name.endsWith(".BADR")) {
      const msg = "يرجى اختيار ملف بامتداد .BADR (بحروف كبيرة) فقط.";
      setBadrError(msg);
      setCloudStatus({ type: "error", text: msg });
      return;
    }

    setPendingBadrFile(null);
    setIsImportingBadr(true);
    setBadrError(null);
    setCloudStatus(null);
    setBadrProgress(0);
    setBadrStatusText("جاري فك ضغط وقراءة أرشيف .BADR...");

    try {
      if (!supabase) {
        throw new Error(
          supabaseConfigError ||
            "إعدادات Supabase مفقودة: يرجى ضبط VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY (أو NEXT_PUBLIC_SUPABASE_*)."
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const unzipped = unzipSync(new Uint8Array(arrayBuffer));
      const msgPackEntry =
        unzipped["backup.msgpack"] ||
        Object.entries(unzipped).find(([name]) => name.endsWith(".msgpack"))?.[1];

      if (!msgPackEntry) {
        throw new Error("ملف .BADR لا يحتوي على بيانات backup.msgpack صالحة.");
      }

      const decoded = decode(msgPackEntry) as Record<string, any>;
      const tablesMap: Record<string, any[]> =
        decoded?.tables && typeof decoded.tables === "object" ? decoded.tables : {};

      const orderedTableNames = [
        ...BADR_TENANT_TABLES.map((t) => t.table).filter(
          (name) => Array.isArray(tablesMap[name]) && tablesMap[name].length > 0
        ),
        ...Object.keys(tablesMap).filter(
          (name) =>
            !BADR_TENANT_TABLES.some((t) => t.table === name) &&
            Array.isArray(tablesMap[name]) &&
            tablesMap[name].length > 0
        ),
      ];

      const totalRows = orderedTableNames.reduce(
        (sum, tbl) => sum + (tablesMap[tbl]?.length || 0),
        0
      );

      let processedRows = 0;

      if (totalRows > 0) {
        const CHUNK_SIZE = 100;
        const badrIdMap = new Map<string, string>();
        const validColumnsCache = new Map<string, string[] | null>();
        const removedColumnsCache = new Map<string, Set<string>>();

        for (const tableName of orderedTableNames) {
          const cfg = BADR_TENANT_TABLES.find((t) => t.table === tableName);
          const hasTenantSlug = cfg ? cfg.hasTenantSlug : true;
          const onConflict = cfg?.onConflict || "id";
          const rawRows = tablesMap[tableName] || [];

          const preparedRows = rawRows.map((row: Record<string, any>) =>
            hasTenantSlug ? { ...row, tenant_slug: activeSlug } : { ...row }
          );

          for (let i = 0; i < preparedRows.length; i += CHUNK_SIZE) {
            const chunk = preparedRows.slice(i, i + CHUNK_SIZE);
            const validatedChunk = validateChunkUuids(chunk, badrIdMap);

            const { error } = await upsertChunkWithSchemaFiltering({
              client: supabase,
              tableName,
              rows: validatedChunk,
              conflictTarget: onConflict,
              allowInsertFallback: false,
              validColumnsCache,
              removedColumnsCache,
            });

            if (error) {
              const detailsPart = error.details ? ` — ${error.details}` : "";
              throw new Error(
                `فشل استيراد جدول (${tableName}) عند السجل ${processedRows + 1}: ${error.message || "خطأ غير معروف"}${detailsPart}`
              );
            }

            processedRows += chunk.length;
            const pct = Math.min(100, Math.round((processedRows / totalRows) * 100));
            setBadrProgress(pct);
            setBadrStatusText(
              `جاري استعادة ${processedRows} من ${totalRows} سجل عبر ${orderedTableNames.length} جدول...`
            );
          }
        }
      }

      // استعادة الحالة المحلية للمحاسبة والصيدلية إن وجدت في الأرشيف
      if (decoded?.localSnapshot) {
        if (decoded.localSnapshot.erpState) {
          if (onRestoreBackupJson) {
            await onRestoreBackupJson(decoded.localSnapshot.erpState);
          } else {
            saveERPState(decoded.localSnapshot.erpState, activeSlug);
          }
        }
        if (Array.isArray(decoded.localSnapshot.tenantWallets)) {
          try {
            localStorage.setItem(
              `medo_tenant_wallets_${activeSlug}`,
              JSON.stringify(decoded.localSnapshot.tenantWallets)
            );
          } catch {
            // ignore storage quota
          }
        }
        if (decoded.localSnapshot.pharmacySnapshot) {
          try {
            localStorage.setItem(
              `medo_pharmacy_fallback_snap_v1_${activeSlug}`,
              JSON.stringify(decoded.localSnapshot.pharmacySnapshot)
            );
          } catch {
            // ignore storage quota
          }
        }
        window.dispatchEvent(new Event("storage"));
      }

      setBadrProgress(100);
      setBadrStatusText(`تمت الاستعادة الشاملة بنجاح (${processedRows} سجل).`);
      playBellSound();

      const msg = `✅ تمت استعادة النسخة الشاملة (.BADR) بنجاح: ${processedRows} سجل عبر ${orderedTableNames.length} جدول.`;
      setCloudStatus({ type: "success", text: msg });
      if (onNotify) onNotify("success", msg);
    } catch (err: any) {
      const errMsg = err?.message || "فشل استيراد ملف .BADR.";
      setBadrError(errMsg);
      setCloudStatus({ type: "error", text: errMsg });
      if (onNotify) onNotify("error", errMsg);
    } finally {
      setIsImportingBadr(false);
    }
  };

  const tabs = [
    { id: "OVERVIEW", label: "نظرة عامة", icon: LayoutDashboard },
    { id: "CLOUDS", label: "السحابة", icon: Cloud },
    { id: "SECURITY", label: "التشفير والأمان", icon: ShieldCheck },
    { id: "EXPORT", label: "التصدير والاستيراد", icon: Download },
  ] as const;

  return (
    <div className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl overflow-hidden text-slate-100" dir="rtl">
      {/* Header */}
      <div className="bg-[#112240] border-b border-[#1E3A8A]/70 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center text-[#C9A227]">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">النسخ الاحتياطي للنظام العام (القيود المحاسبية)</h3>
            <p className="text-xs text-slate-400">حفظ واستعادة دليل الحسابات، القيود اليومية، والفواتير</p>
          </div>
        </div>
        <BackButton variant="close" />
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-[#1E3A8A]/50 bg-[#112240]/50 px-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-colors ${
              activeTab === tab.id ? "border-[#C9A227] text-[#C9A227]" : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {cloudStatus && (
          <div className={`rounded-lg border p-3 text-xs flex items-start gap-2 ${
            cloudStatus.type === "success" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200" : "bg-red-500/10 border-red-500/30 text-red-200"
          }`}>
            {cloudStatus.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{cloudStatus.text}</span>
          </div>
        )}

        {activeTab === "OVERVIEW" && (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
             <div className="grid grid-cols-2 gap-3">
               <div className="bg-[#0A192F] p-3 rounded-lg border border-[#1E3A8A]/50">
                 <span className="text-xs text-slate-400 block mb-1">دليل الحسابات</span>
                 <span className="text-lg font-bold text-white">{fullState.accounts?.length || 0} حساب</span>
               </div>
               <div className="bg-[#0A192F] p-3 rounded-lg border border-[#1E3A8A]/50">
                 <span className="text-xs text-slate-400 block mb-1">القيود اليومية</span>
                 <span className="text-lg font-bold text-white">{fullState.journalEntries?.length || 0} قيد</span>
               </div>
             </div>
             <div className="text-xs text-slate-400 mt-2">
               آخر نسخة احتياطية: {lastBackupAt ? new Date(lastBackupAt).toLocaleString("ar-YE") : "لم يتم النسخ في هذه الجلسة"}
             </div>
          </div>
        )}

        {activeTab === "CLOUDS" && (
          <div className="bg-[#112240] border border-emerald-500/30 rounded-lg p-4 space-y-3">
            <h4 className="text-sm font-bold text-emerald-400">حفظ في Supabase</h4>
            <p className="text-xs text-slate-400">سيتم حفظ القيود والحسابات في جدول cloud_backups بأمان.</p>
            <button
              onClick={handleSaveToSupabase}
              disabled={isUploading}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" /> {isUploading ? "جاري الحفظ..." : "حفظ في Supabase"}
            </button>
          </div>
        )}

        {activeTab === "SECURITY" && (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
              <span className="text-sm font-bold text-white">تشفير البيانات (AES-256)</span>
              <button
                onClick={() => setEncryptionEnabled(!encryptionEnabled)}
                className={`w-11 h-6 rounded-full transition-colors relative ${encryptionEnabled ? 'bg-[#C9A227]' : 'bg-slate-700'}`}
              >
                <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-transform ${encryptionEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type={showKey ? "text" : "password"}
                value={encryptionKey}
                readOnly
                placeholder="لم يتم التوليد"
                className="flex-1 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-[#C9A227]"
              />
              <button onClick={handleGenerateKey} className="px-4 py-2 bg-[#C9A227] text-[#0A192F] text-xs font-bold rounded-lg flex items-center gap-1">
                <KeyRound className="w-4 h-4" /> توليد
              </button>
            </div>
          </div>
        )}

        {activeTab === "EXPORT" && (
          <div className="space-y-4">
            {/* بطاقة النسخة الاحتياطية الشاملة بصيغة .BADR بتصميم SAP Fiori */}
            <div className="bg-[#112240] border border-[#C9A227]/50 rounded-lg p-6 shadow-lg space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm sm:text-base font-bold text-[#C9A227]">
                  النسخة الاحتياطية الشاملة لكامل النظام (.BADR)
                </h4>
                <p className="text-xs text-slate-300">
                  أرشيف واحد مضغوط (ZIP + MessagePack) يشمل بيانات المحاسبة، الصيدلية، المخزون، المبيعات، وكافة جداول المنشأة ({activeSlug}).
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowBadrSaveModal(true)}
                disabled={isExportingBadr || isSavingBadrVault || isImportingBadr}
                className="w-full bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold rounded-md py-3 px-4 text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {isExportingBadr
                    ? "جاري تجميع وتنزيل ملف .BADR..."
                    : isSavingBadrVault
                      ? "جاري الرفع إلى خزنة بدر..."
                      : "📦 تصدير نسخة احتياطية شاملة (.BADR)"}
                </span>
              </button>

              {/* نافذة منبثقة (Modal) لاختيار وجهة حفظ نسخة .BADR */}
              {showBadrSaveModal && (
                <div
                  className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
                  onClick={() => setShowBadrSaveModal(false)}
                >
                  <div
                    className="w-full max-w-md bg-[#112240] border-2 border-[#C9A227] rounded-xl p-6 shadow-2xl space-y-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between border-b border-[#C9A227]/30 pb-3">
                      <h4 className="text-sm sm:text-base font-bold text-[#C9A227]">
                        اختر وجهة حفظ النسخة الشاملة (.BADR)
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowBadrSaveModal(false)}
                        className="px-2.5 py-1 rounded text-xs font-bold text-slate-300 hover:bg-[#0A192F] hover:text-white cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={handleExportBadr}
                        className="w-full py-3 px-4 rounded-lg border border-[#C9A227]/50 bg-transparent text-[#C9A227] hover:bg-[#0A192F] font-bold text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>📱 حفظ في مدير الملفات (تنزيل)</span>
                        <Download className="w-4 h-4 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={handleExportToVault}
                        className="w-full py-3 px-4 rounded-lg border border-[#C9A227]/50 bg-transparent text-[#C9A227] hover:bg-[#0A192F] font-bold text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>🔐 حفظ في خزنة بدر</span>
                        <Lock className="w-4 h-4 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowBadrSaveModal(false);
                          const msg = "قريباً: الربط المباشر لحفظ ملفات .BADR في Google Drive.";
                          setCloudStatus({ type: "success", text: msg });
                          if (onNotify) onNotify("success", msg);
                        }}
                        className="w-full py-3 px-4 rounded-lg border border-[#C9A227]/40 bg-transparent text-[#C9A227] hover:bg-[#0A192F] font-bold text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer opacity-80"
                      >
                        <span>☁️ حفظ في Google Drive</span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[#0A192F] border border-[#C9A227]/40">
                          قريباً
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowBadrSaveModal(false);
                          const msg = "قريباً: الإرسال المباشر لملفات .BADR إلى Telegram.";
                          setCloudStatus({ type: "success", text: msg });
                          if (onNotify) onNotify("success", msg);
                        }}
                        className="w-full py-3 px-4 rounded-lg border border-[#C9A227]/40 bg-transparent text-[#C9A227] hover:bg-[#0A192F] font-bold text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer opacity-80"
                      >
                        <span>✈️ إرسال إلى Telegram</span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[#0A192F] border border-[#C9A227]/40">
                          قريباً
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* منطقة Dropzone لاستيراد .BADR */}
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isImportingBadr) setIsDraggingBadr(true);
                }}
                onDragLeave={() => setIsDraggingBadr(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingBadr(false);
                  if (isImportingBadr) return;
                  const dropped = e.dataTransfer.files?.[0] || null;
                  handleSelectBadrFile(dropped);
                }}
                className={`w-full rounded-lg border-2 border-dashed p-5 flex flex-col items-center justify-center text-center gap-2 transition-all ${
                  isImportingBadr
                    ? "bg-[#112240]/60 border-slate-700 text-slate-500 cursor-not-allowed"
                    : isDraggingBadr
                      ? "bg-[#C9A227]/15 border-[#C9A227] text-[#C9A227] cursor-pointer"
                      : "bg-[#112240] border-[#C9A227]/50 hover:border-[#C9A227] text-slate-100 cursor-pointer"
                }`}
              >
                <Upload className="w-5 h-5 text-[#C9A227]" />
                <span className="text-xs sm:text-sm font-bold text-white">
                  اسحب ملف .BADR هنا أو اضغط للاختيار
                </span>
                <span className="text-[11px] text-slate-400">
                  يقبل الملفات بامتداد .BADR فقط
                </span>
                <input
                  type="file"
                  accept=".BADR"
                  disabled={isImportingBadr}
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = "";
                    handleSelectBadrFile(file);
                  }}
                  className="hidden"
                />
              </label>

              {/* نافذة تأكيد الاستبدال الشامل */}
              {pendingBadrFile && !isImportingBadr && (
                <div className="bg-[#0A192F] border border-[#C9A227]/70 rounded-lg p-4 space-y-3">
                  <div className="flex items-start gap-2 text-xs sm:text-sm font-bold text-[#C9A227]">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div>⚠️ سيتم استبدال كامل بيانات المنشأة. هل أنت متأكد؟</div>
                      <div className="text-[11px] font-normal text-slate-300">
                        الملف المحدد: {pendingBadrFile.name} ({(pendingBadrFile.size / 1024).toFixed(1)} KB)
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleImportBadr(pendingBadrFile)}
                      className="flex-1 bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold rounded-md py-2.5 px-4 text-xs cursor-pointer transition-colors"
                    >
                      تأكيد وبدء استعادة .BADR
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingBadrFile(null)}
                      className="px-4 py-2.5 rounded-md bg-[#112240] border border-[#1E3A8A] text-slate-300 hover:text-white text-xs font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}

              {/* شريط تقدم استيراد .BADR */}
              {isImportingBadr && (
                <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-200">{badrStatusText || "جاري الاستعادة..."}</span>
                    <span className="text-[#C9A227] tabular-nums">{badrProgress}%</span>
                  </div>
                  <div className="w-full bg-[#0A192F] rounded-full h-4 overflow-hidden border border-[#1E3A8A]">
                    <div
                      className="bg-[#C9A227] h-4 transition-all duration-200 ease-out"
                      style={{ width: `${badrProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* خطأ استيراد/تصدير .BADR */}
              {badrError && (
                <div className="w-full rounded-lg border border-red-500/50 bg-red-950/60 p-3 text-xs text-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span className="font-bold">{badrError}</span>
                </div>
              )}
            </div>

            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
              <h4 className="text-sm font-bold text-[#C9A227] border-b border-[#1E3A8A]/50 pb-2">تصدير البيانات (JSON / SQL)</h4>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => exportERPDataAsJSON(fullState)}
                className="w-full py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" /> تصدير ملف JSON (محلي)
              </button>
              
              <button
                onClick={handleExportSql}
                disabled={isExportingSql}
                className="w-full py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
              >
                <FileCode2 className="w-4 h-4" /> {isExportingSql ? "جاري التصدير..." : "تصدير SQL Dump"}
              </button>
            </div>

            <h4 className="text-sm font-bold text-[#C9A227] border-b border-[#1E3A8A]/50 pb-2 mt-4">استعادة النسخة الاحتياطية (JSON)</h4>
            <div className="flex flex-col gap-3">
              {/* منطقة إسقاط واحدة أنيقة */}
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isRestoring) setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(false);
                  if (isRestoring) return;
                  const dropped = e.dataTransfer.files?.[0] || null;
                  handleSelectRestoreFile(dropped);
                }}
                className={`w-full rounded-xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center gap-2 transition-all ${
                  isRestoring
                    ? "bg-[#0A192F]/60 border-slate-700 text-slate-500 cursor-not-allowed"
                    : isDraggingOver
                      ? "bg-[#C9A227]/15 border-[#C9A227] text-[#C9A227] cursor-pointer"
                      : "bg-[#0A192F] border-[#1E3A8A] hover:border-[#C9A227]/70 text-slate-200 cursor-pointer"
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-[#112240] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227]">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-xs sm:text-sm font-bold text-white">
                  اسحب ملف النسخة الاحتياطية هنا أو اضغط للاختيار
                </div>
                <div className="text-[11px] text-slate-400">
                  {selectedJsonFile
                    ? `الملف المختار: ${selectedJsonFile.name} (${(selectedJsonFile.size / 1024).toFixed(1)} KB)`
                    : "يقبل ملفات النسخ الاحتياطية بصيغة .json فقط"}
                </div>
                <input
                  type="file"
                  accept=".json"
                  disabled={isRestoring}
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = "";
                    handleSelectRestoreFile(file);
                  }}
                  className="hidden"
                />
              </label>

              {/* زر بدء الاستعادة الكبير يظهر عند اختيار الملف ويختفي أثناء المعالجة */}
              {selectedJsonFile && !isRestoring && (
                <button
                  type="button"
                  onClick={handleStartChunkedRestore}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>بدء الاستعادة</span>
                </button>
              )}

              {/* شريط التقدم الحقيقي بالدفعات */}
              {isRestoring && (
                <div className="w-full bg-[#0A192F] rounded-xl p-4 border border-[#1E3A8A] space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-200">
                      {totalRecords > 0
                        ? `جاري استعادة ${processedRecords} من ${totalRecords} سجل...`
                        : "جاري قراءة وتجهيز ملف النسخة الاحتياطية..."}
                    </span>
                    <span className="text-[#C9A227] tabular-nums">{restoreProgress}%</span>
                  </div>
                  <div className="w-full bg-[#112240] rounded-full h-2.5 overflow-hidden border border-[#1E3A8A]/60">
                    <div
                      className="bg-[#C9A227] h-full transition-all duration-200 ease-out"
                      style={{ width: `${restoreProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* رسالة خطأ حمراء واضحة عند فشل أي دفعة */}
              {restoreError && (
                <div className="w-full rounded-xl border border-red-500/50 bg-red-950/60 p-3.5 text-xs text-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span className="font-bold">{restoreError}</span>
                </div>
              )}
            </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
