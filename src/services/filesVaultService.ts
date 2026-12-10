import { supabase } from "../lib/supabaseClient";
import { generateSecureToken, isValidSecureToken } from "../utils/secureToken";
import { ensureHashedPassword, verifyPassword } from "../utils/encryption";

export const VAULT_BUCKET_NAME = "medo-files-vault";
export const PERSONAL_VAULT_SLUG = "personal_vault";

export function isPersonalVaultSlug(slug?: string | null): boolean {
  return (slug || "").trim().toLowerCase() === PERSONAL_VAULT_SLUG;
}

export type VaultFileType =
  | "documents"
  | "images"
  | "spreadsheets"
  | "backups"
  | "audio"
  | "other";

export type VaultCategoryFilter =
  | "ALL"
  | "DOCUMENTS"
  | "IMAGES"
  | "SPREADSHEETS"
  | "BACKUPS"
  | "AUDIO"
  | "STARRED"
  | "TRASH";

export interface VaultFolder {
  id: string;
  tenant_slug: string;
  parent_id: string | null;
  name: string;
  color: string;
  icon: string;
  created_at: string;
  updated_at?: string;
}

export interface VaultFile {
  id: string;
  tenant_slug: string;
  folder_id: string | null;
  file_name: string;
  file_type: VaultFileType | string;
  file_size: number;
  storage_path: string;
  public_or_signed_url: string | null;
  tags: string[];
  is_starred: boolean;
  is_trashed: boolean;
  created_at: string;
  updated_at?: string;
}

export interface VaultAccessLink {
  id: string;
  tenant_slug: string;
  access_token: string;
  label: string;
  pin_code_hash: string | null;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export interface VaultStats {
  totalFiles: number;
  totalFolders: number;
  totalSizeBytes: number;
  starredCount: number;
  trashedCount: number;
  byType: Record<VaultFileType, { count: number; bytes: number }>;
}

export interface UploadProgressState {
  currentIndex: number;
  totalFiles: number;
  currentFileName: string;
  percent: number;
}

export interface VerifyVaultTokenResult {
  valid: boolean;
  requiresPin?: boolean;
  pinError?: string;
  reason?: string;
  link?: VaultAccessLink;
}

function normalizeTenantSlug(slug?: string | null): string {
  const clean = (slug || "").trim().toLowerCase();
  return clean || "global";
}

function sanitizeStorageFileName(fileName: string): string {
  const trimmed = (fileName || "file").trim();
  const dotIdx = trimmed.lastIndexOf(".");
  const base = dotIdx > 0 ? trimmed.slice(0, dotIdx) : trimmed;
  const ext = dotIdx > 0 ? trimmed.slice(dotIdx).toLowerCase().replace(/[^a-z0-9.]/g, "") : "";
  const safeBase = base
    .replace(/[^\w\u0600-\u06FF.-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80) || "file";
  // Storage object keys are safest with ASCII; encode non-ASCII cleanly if needed
  const asciiSafeBase = safeBase.replace(/[^a-zA-Z0-9._-]/g, "_") || "doc";
  return `${asciiSafeBase}${ext}`;
}

export function classifyVaultFileType(fileName: string, mimeType?: string): VaultFileType {
  const lowerName = (fileName || "").toLowerCase();
  const lowerMime = (mimeType || "").toLowerCase();

  if (
    lowerMime.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|svg|bmp|heic|ico)$/i.test(lowerName)
  ) {
    return "images";
  }

  if (
    /\.(xlsx|xls|csv|ods|tsv)$/i.test(lowerName) ||
    lowerMime.includes("spreadsheet") ||
    lowerMime.includes("excel") ||
    lowerMime.includes("csv")
  ) {
    return "spreadsheets";
  }

  if (/\.(sql|json|enc|bak|dmp|zip|gz|tar)$/i.test(lowerName)) {
    return "backups";
  }

  if (
    lowerMime.startsWith("audio/") ||
    /\.(mp3|wav|m4a|ogg|aac|flac|opus)$/i.test(lowerName)
  ) {
    return "audio";
  }

  if (
    lowerMime.includes("pdf") ||
    lowerMime.includes("word") ||
    lowerMime.includes("text") ||
    /\.(pdf|docx?|txt|rtf|md|pptx?|odt)$/i.test(lowerName)
  ) {
    return "documents";
  }

  return "other";
}

export function formatVaultFileSize(bytes: number): string {
  const safe = Number(bytes) || 0;
  if (safe < 1024) return `${safe} B`;
  const kb = safe / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

// ============================================================================
// 1. إدارة الروابط المعزولة والتحقق من access_token
// ============================================================================

export function buildFilesVaultUrl(token: string, origin?: string): string {
  const baseOrigin =
    origin ||
    (typeof window !== "undefined" ? window.location.origin : "https://medo-erp-cloud.vercel.app");
  return `${baseOrigin}/files-vault?token=${encodeURIComponent(token.trim())}`;
}

export async function createVaultAccessLink(params: {
  tenantSlug: string;
  label?: string;
  pinCode?: string;
  expiresInDays?: number | null;
}): Promise<{ link: VaultAccessLink; vaultUrl: string }> {
  const cleanSlug = normalizeTenantSlug(params.tenantSlug);
  const cleanPin = (params.pinCode || "").trim();
  if (isPersonalVaultSlug(cleanSlug) && cleanPin.length < 4) {
    throw new Error("الدفتر الشخصي يتطلب تعيين رمز PIN لا يقل عن 4 خانات.");
  }
  if (cleanPin && cleanPin.length < 4) {
    throw new Error("رمز PIN يجب أن يتكون من 4 خانات على الأقل.");
  }

  const token = generateSecureToken(32);
  const cleanLabel = (
    params.label ||
    (isPersonalVaultSlug(cleanSlug) ? "الدفتر الشخصي للمدير العام" : `دفتر ملفات ${cleanSlug}`)
  ).trim();
  const pinHash = cleanPin ? ensureHashedPassword(cleanPin) : null;

  const expiresAt =
    params.expiresInDays && params.expiresInDays > 0
      ? new Date(Date.now() + params.expiresInDays * 86400000).toISOString()
      : null;

  const { data, error } = await supabase
    .from("vault_access_links")
    .insert([
      {
        tenant_slug: cleanSlug,
        access_token: token,
        label: cleanLabel,
        pin_code_hash: pinHash,
        is_active: true,
        expires_at: expiresAt,
      },
    ])
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذر إنشاء رابط دفتر الملفات المعزول.");
  }

  return {
    link: data as VaultAccessLink,
    vaultUrl: buildFilesVaultUrl(token),
  };
}

export async function listVaultAccessLinks(
  tenantSlug?: string
): Promise<VaultAccessLink[]> {
  let query = supabase
    .from("vault_access_links")
    .select("*")
    .order("created_at", { ascending: false });

  if (tenantSlug && tenantSlug !== "ALL") {
    query = query.eq("tenant_slug", normalizeTenantSlug(tenantSlug));
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || "تعذر جلب روابط دفتر الملفات.");
  }
  return (data || []) as VaultAccessLink[];
}

export async function toggleVaultAccessLink(
  linkId: string,
  isActive: boolean
): Promise<void> {
  const { error } = await supabase
    .from("vault_access_links")
    .update({ is_active: isActive })
    .eq("id", linkId);
  if (error) {
    throw new Error(error.message || "تعذر تحديث حالة الرابط.");
  }
}

export async function deleteVaultAccessLink(linkId: string): Promise<void> {
  const { error } = await supabase
    .from("vault_access_links")
    .delete()
    .eq("id", linkId);
  if (error) {
    throw new Error(error.message || "تعذر حذف الرابط.");
  }
}

export async function updateVaultAccessLinkPin(params: {
  linkId: string;
  currentPin?: string;
  newPin: string;
  bypassCurrentPinCheck?: boolean;
}): Promise<VaultAccessLink> {
  const cleanNewPin = (params.newPin || "").trim();
  if (cleanNewPin.length < 4) {
    throw new Error("رمز PIN الجديد يجب أن يتكون من 4 خانات على الأقل.");
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("vault_access_links")
    .select("*")
    .eq("id", params.linkId)
    .maybeSingle();

  if (fetchErr || !existing) {
    throw new Error(fetchErr?.message || "تعذر العثور على رابط الدفتر المطلوب.");
  }

  const existingLink = existing as VaultAccessLink;
  if (!params.bypassCurrentPinCheck && existingLink.pin_code_hash) {
    const cleanCurrent = (params.currentPin || "").trim();
    if (!cleanCurrent || !verifyPassword(cleanCurrent, existingLink.pin_code_hash)) {
      throw new Error("رمز PIN الحالي غير صحيح.");
    }
  }

  const newPinHash = ensureHashedPassword(cleanNewPin);
  const { data: updated, error: updateErr } = await supabase
    .from("vault_access_links")
    .update({ pin_code_hash: newPinHash })
    .eq("id", params.linkId)
    .select()
    .single();

  if (updateErr || !updated) {
    throw new Error(updateErr?.message || "تعذر تحديث رمز PIN.");
  }

  return updated as VaultAccessLink;
}

export async function verifyVaultAccessToken(
  rawToken: string,
  pinCodeInput?: string
): Promise<VerifyVaultTokenResult> {
  const token = (rawToken || "").trim();
  if (!isValidSecureToken(token)) {
    return { valid: false, reason: "صيغة رمز الوصول غير صالحة." };
  }

  const { data, error } = await supabase
    .from("vault_access_links")
    .select("*")
    .eq("access_token", token)
    .maybeSingle();

  if (error || !data) {
    return { valid: false, reason: "رابط دفتر الملفات غير موجود أو تم حذفه." };
  }

  const link = data as VaultAccessLink;
  if (!link.is_active) {
    return { valid: false, reason: "تم تعطيل هذا الرابط من قبل مدير المنصة." };
  }

  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
    return { valid: false, reason: "انتهت صلاحية هذا الرابط المعزول." };
  }

  if (link.pin_code_hash) {
    const cleanPin = (pinCodeInput || "").trim();
    if (!cleanPin) {
      return { valid: true, requiresPin: true, link };
    }
    const ok = verifyPassword(cleanPin, link.pin_code_hash);
    if (!ok) {
      return {
        valid: true,
        requiresPin: true,
        pinError: "رمز PIN غير صحيح. يرجى المحاولة مرة أخرى.",
        link,
      };
    }
  }

  return { valid: true, requiresPin: false, link };
}

// ============================================================================
// 2. إدارة المجلدات والتنقل (Breadcrumbs)
// ============================================================================

export async function listVaultFolders(tenantSlug: string): Promise<VaultFolder[]> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  const { data, error } = await supabase
    .from("vault_folders")
    .select("*")
    .eq("tenant_slug", cleanSlug)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message || "تعذر تحميل المجلدات.");
  }
  return (data || []) as VaultFolder[];
}

export function buildFolderBreadcrumbs(
  folders: VaultFolder[],
  currentFolderId: string | null
): VaultFolder[] {
  if (!currentFolderId) return [];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain: VaultFolder[] = [];
  const visited = new Set<string>();
  let cursor: string | null = currentFolderId;

  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const folder = byId.get(cursor);
    if (!folder) break;
    chain.unshift(folder);
    cursor = folder.parent_id;
  }
  return chain;
}

export async function createVaultFolder(params: {
  tenantSlug: string;
  parentId: string | null;
  name: string;
  color?: string;
  icon?: string;
}): Promise<VaultFolder> {
  const cleanSlug = normalizeTenantSlug(params.tenantSlug);
  const cleanName = (params.name || "").trim();
  if (!cleanName) {
    throw new Error("يرجى إدخال اسم المجلد.");
  }

  const { data, error } = await supabase
    .from("vault_folders")
    .insert([
      {
        tenant_slug: cleanSlug,
        parent_id: params.parentId || null,
        name: cleanName,
        color: params.color || "#C9A227",
        icon: params.icon || "folder",
      },
    ])
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذر إنشاء المجلد.");
  }
  return data as VaultFolder;
}

export async function renameVaultFolder(
  tenantSlug: string,
  folderId: string,
  newName: string
): Promise<VaultFolder> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  const cleanName = (newName || "").trim();
  if (!cleanName) throw new Error("اسم المجلد لا يمكن أن يكون فارغاً.");

  const { data, error } = await supabase
    .from("vault_folders")
    .update({ name: cleanName, updated_at: new Date().toISOString() })
    .eq("id", folderId)
    .eq("tenant_slug", cleanSlug)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذر إعادة تسمية المجلد.");
  }
  return data as VaultFolder;
}

export async function deleteVaultFolder(
  tenantSlug: string,
  folderId: string
): Promise<void> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  const { error } = await supabase
    .from("vault_folders")
    .delete()
    .eq("id", folderId)
    .eq("tenant_slug", cleanSlug);

  if (error) {
    throw new Error(error.message || "تعذر حذف المجلد.");
  }
}

// ============================================================================
// 3. إدارة الملفات (الرفع، البحث، الفلترة، المفضلة، السلة، المشاركة)
// ============================================================================

export async function listVaultFiles(tenantSlug: string): Promise<VaultFile[]> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  const pageSize = 1000;
  let from = 0;
  const allRows: VaultFile[] = [];

  while (true) {
    const { data, error } = await supabase
      .from("vault_files")
      .select("*")
      .eq("tenant_slug", cleanSlug)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(error.message || "تعذر تحميل قائمة الملفات.");
    }

    const batch = (data || []) as VaultFile[];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return allRows;
}

export function computeVaultStats(
  files: VaultFile[],
  folders: VaultFolder[]
): VaultStats {
  const byType: Record<VaultFileType, { count: number; bytes: number }> = {
    documents: { count: 0, bytes: 0 },
    images: { count: 0, bytes: 0 },
    spreadsheets: { count: 0, bytes: 0 },
    backups: { count: 0, bytes: 0 },
    audio: { count: 0, bytes: 0 },
    other: { count: 0, bytes: 0 },
  };

  let totalFiles = 0;
  let totalSizeBytes = 0;
  let starredCount = 0;
  let trashedCount = 0;

  for (const file of files) {
    const size = Number(file.file_size) || 0;
    if (file.is_trashed) {
      trashedCount++;
      continue;
    }

    totalFiles++;
    totalSizeBytes += size;
    if (file.is_starred) starredCount++;

    const cat = (
      byType[file.file_type as VaultFileType] ? file.file_type : "other"
    ) as VaultFileType;
    byType[cat].count++;
    byType[cat].bytes += size;
  }

  return {
    totalFiles,
    totalFolders: folders.length,
    totalSizeBytes,
    starredCount,
    trashedCount,
    byType,
  };
}

export function filterVaultFiles(
  files: VaultFile[],
  options: {
    category: VaultCategoryFilter;
    folderId: string | null;
    searchQuery: string;
  }
): VaultFile[] {
  const query = (options.searchQuery || "").trim().toLowerCase();

  return files.filter((file) => {
    if (options.category === "TRASH") {
      if (!file.is_trashed) return false;
    } else {
      if (file.is_trashed) return false;
    }

    if (options.category === "STARRED" && !file.is_starred) return false;
    if (options.category === "DOCUMENTS" && file.file_type !== "documents") return false;
    if (options.category === "IMAGES" && file.file_type !== "images") return false;
    if (options.category === "SPREADSHEETS" && file.file_type !== "spreadsheets") return false;
    if (options.category === "BACKUPS" && file.file_type !== "backups") return false;
    if (options.category === "AUDIO" && file.file_type !== "audio") return false;

    // في عرض "الكل" بدون بحث نصي نتقيد بالمجلد الحالي
    if (options.category === "ALL" && !query) {
      if ((file.folder_id || null) !== (options.folderId || null)) {
        return false;
      }
    }

    if (query) {
      const nameMatch = (file.file_name || "").toLowerCase().includes(query);
      const tagMatch = Array.isArray(file.tags)
        ? file.tags.some((t) => t.toLowerCase().includes(query))
        : false;
      if (!nameMatch && !tagMatch) return false;
    }

    return true;
  });
}

export async function getFreshSignedUrl(
  storagePath: string,
  expiresInSeconds: number = 3600
): Promise<string | null> {
  if (!storagePath) return null;
  const { data, error } = await supabase.storage
    .from(VAULT_BUCKET_NAME)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export async function uploadVaultFiles(params: {
  tenantSlug: string;
  folderId: string | null;
  files: File[];
  tags?: string[];
  onProgress?: (state: UploadProgressState) => void;
}): Promise<{ uploaded: VaultFile[]; failed: Array<{ fileName: string; reason: string }> }> {
  const cleanSlug = normalizeTenantSlug(params.tenantSlug);
  const uploaded: VaultFile[] = [];
  const failed: Array<{ fileName: string; reason: string }> = [];
  const total = params.files.length;

  for (let i = 0; i < total; i++) {
    const file = params.files[i];
    params.onProgress?.({
      currentIndex: i + 1,
      totalFiles: total,
      currentFileName: file.name,
      percent: Math.round((i / Math.max(1, total)) * 100),
    });

    try {
      const safeName = sanitizeStorageFileName(file.name);
      const folderSegment = params.folderId ? params.folderId : "root";
      const uniquePrefix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const storagePath = `${cleanSlug}/${folderSegment}/${uniquePrefix}_${safeName}`;

      const { error: uploadErr } = await supabase.storage
        .from(VAULT_BUCKET_NAME)
        .upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type || undefined,
        });

      if (uploadErr) {
        failed.push({ fileName: file.name, reason: uploadErr.message });
        continue;
      }

      const signedUrl = await getFreshSignedUrl(storagePath, 60 * 60 * 24 * 7);
      const fileType = classifyVaultFileType(file.name, file.type);

      const { data: insertedRow, error: dbErr } = await supabase
        .from("vault_files")
        .insert([
          {
            tenant_slug: cleanSlug,
            folder_id: params.folderId || null,
            file_name: file.name,
            file_type: fileType,
            file_size: file.size || 0,
            storage_path: storagePath,
            public_or_signed_url: signedUrl,
            tags: params.tags || [],
            is_starred: false,
            is_trashed: false,
          },
        ])
        .select()
        .single();

      if (dbErr || !insertedRow) {
        failed.push({ fileName: file.name, reason: dbErr?.message || "فشل حفظ بيانات الملف" });
        continue;
      }

      uploaded.push(insertedRow as VaultFile);
    } catch (err: any) {
      failed.push({ fileName: file.name, reason: err?.message || "خطأ أثناء الرفع" });
    }

    params.onProgress?.({
      currentIndex: i + 1,
      totalFiles: total,
      currentFileName: file.name,
      percent: Math.round(((i + 1) / Math.max(1, total)) * 100),
    });
  }

  return { uploaded, failed };
}

export async function renameVaultFile(
  tenantSlug: string,
  fileId: string,
  newName: string
): Promise<VaultFile> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  const cleanName = (newName || "").trim();
  if (!cleanName) throw new Error("اسم الملف مطلوب.");

  const { data, error } = await supabase
    .from("vault_files")
    .update({ file_name: cleanName, updated_at: new Date().toISOString() })
    .eq("id", fileId)
    .eq("tenant_slug", cleanSlug)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذر إعادة تسمية الملف.");
  }
  return data as VaultFile;
}

export async function moveVaultFile(
  tenantSlug: string,
  fileId: string,
  targetFolderId: string | null
): Promise<VaultFile> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  const { data, error } = await supabase
    .from("vault_files")
    .update({ folder_id: targetFolderId || null, updated_at: new Date().toISOString() })
    .eq("id", fileId)
    .eq("tenant_slug", cleanSlug)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذر نقل الملف.");
  }
  return data as VaultFile;
}

export async function toggleStarVaultFile(
  tenantSlug: string,
  fileId: string,
  isStarred: boolean
): Promise<VaultFile> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  const { data, error } = await supabase
    .from("vault_files")
    .update({ is_starred: isStarred, updated_at: new Date().toISOString() })
    .eq("id", fileId)
    .eq("tenant_slug", cleanSlug)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذر تحديث المفضلة.");
  }
  return data as VaultFile;
}

export async function setTrashVaultFile(
  tenantSlug: string,
  fileId: string,
  isTrashed: boolean
): Promise<VaultFile> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  const { data, error } = await supabase
    .from("vault_files")
    .update({ is_trashed: isTrashed, updated_at: new Date().toISOString() })
    .eq("id", fileId)
    .eq("tenant_slug", cleanSlug)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذر تحديث حالة الملف.");
  }
  return data as VaultFile;
}

export async function deleteVaultFilePermanently(
  tenantSlug: string,
  file: VaultFile
): Promise<void> {
  const cleanSlug = normalizeTenantSlug(tenantSlug);
  if (file.storage_path) {
    await supabase.storage.from(VAULT_BUCKET_NAME).remove([file.storage_path]);
  }
  const { error } = await supabase
    .from("vault_files")
    .delete()
    .eq("id", file.id)
    .eq("tenant_slug", cleanSlug);

  if (error) {
    throw new Error(error.message || "تعذر الحذف النهائي للملف.");
  }
}

export async function downloadVaultFile(file: VaultFile): Promise<void> {
  const { data, error } = await supabase.storage
    .from(VAULT_BUCKET_NAME)
    .download(file.storage_path);

  if (!error && data) {
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.file_name || "download";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return;
  }

  const signed = (await getFreshSignedUrl(file.storage_path, 300)) || file.public_or_signed_url;
  if (!signed) {
    throw new Error("تعذر تنزيل الملف من حاوية التخزين.");
  }
  const link = document.createElement("a");
  link.href = signed;
  link.download = file.file_name || "download";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function buildShareUrlsForVaultFile(
  file: VaultFile
): Promise<{ signedUrl: string; whatsappUrl: string; telegramUrl: string }> {
  const signedUrl =
    (await getFreshSignedUrl(file.storage_path, 60 * 60 * 24)) ||
    file.public_or_signed_url ||
    "";
  if (!signedUrl) {
    throw new Error("تعذر إنشاء رابط مشاركة مؤقت للملف.");
  }

  const shareText = `📁 ملف مشارك من MeDo Files Vault:\n${file.file_name}\n🔗 ${signedUrl}`;
  return {
    signedUrl,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(shareText)}`,
    telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(signedUrl)}&text=${encodeURIComponent(file.file_name)}`,
  };
}
