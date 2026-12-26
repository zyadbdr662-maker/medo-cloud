import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Download,
  ExternalLink,
  File as FileIcon,
  FileAudio,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  Grid3X3,
  HardDrive,
  Home,
  Image as ImageIcon,
  KeyRound,
  LayoutList,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  buildFolderBreadcrumbs,
  buildShareUrlsForVaultFile,
  computeVaultStats,
  createVaultFolder,
  deleteVaultFilePermanently,
  deleteVaultFolder,
  downloadVaultFile,
  filterVaultFiles,
  formatVaultFileSize,
  getFreshSignedUrl,
  isPersonalVaultSlug,
  listVaultFiles,
  listVaultFolders,
  moveVaultFile,
  renameVaultFile,
  renameVaultFolder,
  setTrashVaultFile,
  toggleStarVaultFile,
  updateVaultAccessLinkPin,
  uploadVaultFiles,
  verifyVaultAccessToken,
  type UploadProgressState,
  type VaultAccessLink,
  type VaultCategoryFilter,
  type VaultFile,
  type VaultFolder,
} from "../services/filesVaultService";

type AuthStage = "CHECKING" | "DENIED" | "PIN_REQUIRED" | "AUTHORIZED";
type ViewMode = "grid" | "list";

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}

const FOLDER_COLORS = [
  "#C9A227",
  "#3B82F6",
  "#10B981",
  "#8B5CF6",
  "#F59E0B",
  "#EC4899",
  "#06B6D4",
];

function extractTokenFromLocation(): string {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  return (params.get("token") || params.get("access_token") || "").trim();
}

function formatDateAr(iso: string): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function getFileVisualMeta(fileType: string, fileName: string) {
  const lower = (fileName || "").toLowerCase();
  if (fileType === "images" || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(lower)) {
    return {
      icon: ImageIcon,
      color: "text-sky-400",
      bg: "bg-sky-500/10 border-sky-500/30",
      label: "صورة",
    };
  }
  if (fileType === "spreadsheets" || /\.(xlsx|xls|csv|ods)$/i.test(lower)) {
    return {
      icon: FileSpreadsheet,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10 border-emerald-500/30",
      label: "جدول بيانات",
    };
  }
  if (fileType === "backups" || /\.(sql|json|enc|bak|dmp|zip|gz)$/i.test(lower)) {
    return {
      icon: Archive,
      color: "text-[#C9A227]",
      bg: "bg-[#C9A227]/10 border-[#C9A227]/30",
      label: "نسخة احتياطية",
    };
  }
  if (fileType === "audio" || /\.(mp3|wav|m4a|ogg|aac)$/i.test(lower)) {
    return {
      icon: FileAudio,
      color: "text-violet-400",
      bg: "bg-violet-500/10 border-violet-500/30",
      label: "ملف صوتي",
    };
  }
  if (fileType === "documents" || /\.(pdf|docx?|txt|rtf|md|pptx?)$/i.test(lower)) {
    return {
      icon: FileText,
      color: "text-amber-300",
      bg: "bg-amber-500/10 border-amber-500/30",
      label: "مستند",
    };
  }
  return {
    icon: FileIcon,
    color: "text-slate-300",
    bg: "bg-slate-500/10 border-slate-500/30",
    label: "ملف",
  };
}

export const FilesVaultPage: React.FC = () => {
  const [authStage, setAuthStage] = useState<AuthStage>("CHECKING");
  const [authError, setAuthError] = useState<string>("");
  const [pinInput, setPinInput] = useState<string>("");
  const [pinSubmitting, setPinSubmitting] = useState<boolean>(false);
  const [activeLink, setActiveLink] = useState<VaultAccessLink | null>(null);

  const [folders, setFolders] = useState<VaultFolder[]>([]);
  const [files, setFiles] = useState<VaultFile[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [category, setCategory] = useState<VaultCategoryFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);

  const [uploadProgress, setUploadProgress] = useState<UploadProgressState | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Modals State
  const [showNewFolderModal, setShowNewFolderModal] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>("");
  const [newFolderColor, setNewFolderColor] = useState<string>(FOLDER_COLORS[0]);
  const [folderActionLoading, setFolderActionLoading] = useState<boolean>(false);

  const [renameTarget, setRenameTarget] = useState<
    | { kind: "file"; item: VaultFile; value: string }
    | { kind: "folder"; item: VaultFolder; value: string }
    | null
  >(null);

  const [moveFileTarget, setMoveFileTarget] = useState<VaultFile | null>(null);
  const [moveDestinationId, setMoveDestinationId] = useState<string | null>(null);

  const [previewState, setPreviewState] = useState<{
    file: VaultFile;
    signedUrl: string | null;
    loading: boolean;
  } | null>(null);

  const [shareState, setShareState] = useState<{
    file: VaultFile;
    signedUrl: string;
    whatsappUrl: string;
    telegramUrl: string;
    loading: boolean;
  } | null>(null);

  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<
    | { kind: "file"; item: VaultFile }
    | { kind: "folder"; item: VaultFolder }
    | null
  >(null);

  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [currentPinInput, setCurrentPinInput] = useState<string>("");
  const [newPinInput, setNewPinInput] = useState<string>("");
  const [confirmPinInput, setConfirmPinInput] = useState<string>("");
  const [pinUpdateSaving, setPinUpdateSaving] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback(
    (type: ToastMessage["type"], text: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const loadVaultContents = useCallback(
    async (tenantSlug: string) => {
      setLoadingData(true);
      try {
        const [loadedFolders, loadedFiles] = await Promise.all([
          listVaultFolders(tenantSlug),
          listVaultFiles(tenantSlug),
        ]);
        setFolders(loadedFolders);
        setFiles(loadedFiles);
      } catch (err: any) {
        showToast("error", err?.message || "تعذر تحميل بيانات دفتر الملفات.");
      } finally {
        setLoadingData(false);
      }
    },
    [showToast]
  );

  // Initial Token Verification
  useEffect(() => {
    let cancelled = false;

    async function verifyInitial() {
      const token = extractTokenFromLocation();
      if (!token) {
        if (!cancelled) {
          setAuthStage("DENIED");
          setAuthError("رابط الوصول مفقود. يرجى فتح الدفتر عبر الرابط المعزول الصادر من لوحة المالك.");
        }
        return;
      }

      setAuthStage("CHECKING");
      try {
        const res = await verifyVaultAccessToken(token);
        if (cancelled) return;

        if (!res.valid || !res.link) {
          setAuthStage("DENIED");
          setAuthError(res.reason || "الرابط غير صالح أو منتهي الصلاحية.");
          return;
        }

        setActiveLink(res.link);

        if (res.requiresPin) {
          setAuthStage("PIN_REQUIRED");
          setAuthError("");
          return;
        }

        setAuthStage("AUTHORIZED");
        await loadVaultContents(res.link.tenant_slug);
      } catch (err: any) {
        if (!cancelled) {
          setAuthStage("DENIED");
          setAuthError(err?.message || "حدث خطأ أثناء التحقق من صلاحية الرابط.");
        }
      }
    }

    verifyInitial();
    return () => {
      cancelled = true;
    };
  }, [loadVaultContents]);

  const handlePinVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = extractTokenFromLocation();
    if (!token || !pinInput.trim()) {
      setAuthError("يرجى إدخال رمز PIN.");
      return;
    }

    setPinSubmitting(true);
    setAuthError("");
    try {
      const res = await verifyVaultAccessToken(token, pinInput);
      if (!res.valid || !res.link) {
        setAuthStage("DENIED");
        setAuthError(res.reason || "الرابط لم يعد صالحاً.");
        return;
      }
      if (res.requiresPin) {
        setAuthError(res.pinError || "رمز PIN غير صحيح.");
        return;
      }
      setActiveLink(res.link);
      setAuthStage("AUTHORIZED");
      await loadVaultContents(res.link.tenant_slug);
    } catch (err: any) {
      setAuthError(err?.message || "تعذر التحقق من رمز PIN.");
    } finally {
      setPinSubmitting(false);
    }
  };

  const tenantSlug = activeLink?.tenant_slug || "global";
  const isPersonalVault = isPersonalVaultSlug(tenantSlug);

  const handleLockVaultNow = () => {
    if (!activeLink) return;
    if (!activeLink.pin_code_hash) {
      setCurrentPinInput("");
      setNewPinInput("");
      setConfirmPinInput("");
      setShowPinModal(true);
      showToast("info", "يرجى تعيين رمز PIN أولاً لتفعيل قفل الدفتر.");
      return;
    }
    setPinInput("");
    setAuthError("");
    setFolders([]);
    setFiles([]);
    setPreviewState(null);
    setShareState(null);
    setAuthStage("PIN_REQUIRED");
  };

  const handleUpdatePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLink) return;
    if (newPinInput.trim().length < 4) {
      showToast("error", "رمز PIN الجديد يجب أن لا يقل عن 4 خانات.");
      return;
    }
    if (newPinInput.trim() !== confirmPinInput.trim()) {
      showToast("error", "تأكيد رمز PIN غير متطابق.");
      return;
    }

    setPinUpdateSaving(true);
    try {
      const updated = await updateVaultAccessLinkPin({
        linkId: activeLink.id,
        currentPin: activeLink.pin_code_hash ? currentPinInput : undefined,
        newPin: newPinInput,
      });
      setActiveLink(updated);
      setShowPinModal(false);
      setCurrentPinInput("");
      setNewPinInput("");
      setConfirmPinInput("");
      showToast("success", "تم تحديث رمز الحماية (PIN) بنجاح.");
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تحديث رمز PIN.");
    } finally {
      setPinUpdateSaving(false);
    }
  };

  const stats = useMemo(() => computeVaultStats(files, folders), [files, folders]);

  const breadcrumbs = useMemo(
    () => buildFolderBreadcrumbs(folders, currentFolderId),
    [folders, currentFolderId]
  );

  const visibleFolders = useMemo(() => {
    if (category !== "ALL" || searchQuery.trim()) return [];
    return folders.filter((f) => (f.parent_id || null) === (currentFolderId || null));
  }, [folders, category, searchQuery, currentFolderId]);

  const visibleFiles = useMemo(
    () =>
      filterVaultFiles(files, {
        category,
        folderId: currentFolderId,
        searchQuery,
      }),
    [files, category, currentFolderId, searchQuery]
  );

  const handleFilesSelected = async (selectedList: FileList | File[]) => {
    const fileArray = Array.from(selectedList || []);
    if (!fileArray.length || !activeLink) return;

    setIsUploading(true);
    setUploadProgress({
      currentIndex: 1,
      totalFiles: fileArray.length,
      currentFileName: fileArray[0].name,
      percent: 0,
    });

    try {
      const targetFolder = category === "ALL" ? currentFolderId : null;
      const { uploaded, failed } = await uploadVaultFiles({
        tenantSlug,
        folderId: targetFolder,
        files: fileArray,
        onProgress: setUploadProgress,
      });

      if (uploaded.length > 0) {
        setFiles((prev) => [...uploaded, ...prev]);
        showToast("success", `تم رفع ${uploaded.length} ملف بنجاح.`);
      }
      if (failed.length > 0) {
        showToast(
          "error",
          `تعذر رفع ${failed.length} ملف (${failed[0].fileName}: ${failed[0].reason})`
        );
      }
    } catch (err: any) {
      showToast("error", err?.message || "حدث خطأ أثناء رفع الملفات.");
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) {
      showToast("error", "يرجى كتابة اسم المجلد.");
      return;
    }

    setFolderActionLoading(true);
    try {
      const created = await createVaultFolder({
        tenantSlug,
        parentId: currentFolderId,
        name: newFolderName,
        color: newFolderColor,
      });
      setFolders((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name, "ar")));
      setNewFolderName("");
      setShowNewFolderModal(false);
      if (category !== "ALL") setCategory("ALL");
      showToast("success", `تم إنشاء المجلد "${created.name}".`);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر إنشاء المجلد.");
    } finally {
      setFolderActionLoading(false);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameTarget.value.trim();
    if (!trimmed) {
      showToast("error", "الاسم الجديد مطلوب.");
      return;
    }

    setFolderActionLoading(true);
    try {
      if (renameTarget.kind === "file") {
        const updated = await renameVaultFile(tenantSlug, renameTarget.item.id, trimmed);
        setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
        showToast("success", "تم تغيير اسم الملف بنجاح.");
      } else {
        const updated = await renameVaultFolder(tenantSlug, renameTarget.item.id, trimmed);
        setFolders((prev) => prev.map((fld) => (fld.id === updated.id ? updated : fld)));
        showToast("success", "تم تغيير اسم المجلد بنجاح.");
      }
      setRenameTarget(null);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تعديل الاسم.");
    } finally {
      setFolderActionLoading(false);
    }
  };

  const handleMoveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveFileTarget) return;
    setFolderActionLoading(true);
    try {
      const updated = await moveVaultFile(tenantSlug, moveFileTarget.id, moveDestinationId);
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setMoveFileTarget(null);
      showToast("success", "تم نقل الملف بنجاح.");
    } catch (err: any) {
      showToast("error", err?.message || "تعذر نقل الملف.");
    } finally {
      setFolderActionLoading(false);
    }
  };

  const handleToggleStar = async (file: VaultFile) => {
    try {
      const updated = await toggleStarVaultFile(tenantSlug, file.id, !file.is_starred);
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      showToast("info", updated.is_starred ? "تمت إضافة الملف إلى المفضلة." : "تمت الإزالة من المفضلة.");
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تحديث المفضلة.");
    }
  };

  const handleTrashOrRestore = async (file: VaultFile, toTrash: boolean) => {
    try {
      const updated = await setTrashVaultFile(tenantSlug, file.id, toTrash);
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      showToast(
        "info",
        toTrash ? "تم نقل الملف إلى سلة المحذوفات." : "تمت استعادة الملف بنجاح."
      );
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تحديث حالة الملف.");
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!confirmDeleteTarget) return;
    setFolderActionLoading(true);
    try {
      if (confirmDeleteTarget.kind === "file") {
        await deleteVaultFilePermanently(tenantSlug, confirmDeleteTarget.item);
        setFiles((prev) => prev.filter((f) => f.id !== confirmDeleteTarget.item.id));
        showToast("success", "تم حذف الملف نهائياً من التخزين.");
      } else {
        await deleteVaultFolder(tenantSlug, confirmDeleteTarget.item.id);
        setFolders((prev) => prev.filter((fld) => fld.id !== confirmDeleteTarget.item.id));
        if (currentFolderId === confirmDeleteTarget.item.id) {
          setCurrentFolderId(confirmDeleteTarget.item.parent_id || null);
        }
        showToast("success", "تم حذف المجلد.");
      }
      setConfirmDeleteTarget(null);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر الحذف النهائي.");
    } finally {
      setFolderActionLoading(false);
    }
  };

  const handleOpenPreview = async (file: VaultFile) => {
    setPreviewState({ file, signedUrl: file.public_or_signed_url, loading: true });
    try {
      const fresh = await getFreshSignedUrl(file.storage_path, 3600);
      setPreviewState({
        file,
        signedUrl: fresh || file.public_or_signed_url,
        loading: false,
      });
    } catch {
      setPreviewState({ file, signedUrl: file.public_or_signed_url, loading: false });
    }
  };

  const handleOpenShare = async (file: VaultFile) => {
    setShareState({
      file,
      signedUrl: "",
      whatsappUrl: "",
      telegramUrl: "",
      loading: true,
    });
    try {
      const urls = await buildShareUrlsForVaultFile(file);
      setShareState({
        file,
        signedUrl: urls.signedUrl,
        whatsappUrl: urls.whatsappUrl,
        telegramUrl: urls.telegramUrl,
        loading: false,
      });
    } catch (err: any) {
      setShareState(null);
      showToast("error", err?.message || "تعذر تجهيز رابط المشاركة.");
    }
  };

  const handleDownload = async (file: VaultFile) => {
    try {
      showToast("info", `جارٍ تحضير "${file.file_name}" للتنزيل...`);
      await downloadVaultFile(file);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تنزيل الملف.");
    }
  };

  const copyText = async (value: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast("success", successMessage);
    } catch {
      showToast("error", "تعذر النسخ التلقائي. يمكنك النسخ يدوياً.");
    }
  };

  // ============================================================================
  // Render Guards: Checking / Denied / PIN Prompt
  // ============================================================================

  if (authStage === "CHECKING") {
    return (
      <div
        dir="rtl"
        className="min-h-screen w-full bg-[#0A192F] text-slate-100 flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center">
            <RefreshCw className="w-7 h-7 text-[#C9A227] animate-spin" />
          </div>
          <h1 className="text-lg font-bold text-white mb-2">MeDo Files Vault</h1>
          <p className="text-sm text-slate-300">جارٍ التحقق من رمز الوصول المعزول وتأمين الجلسة...</p>
        </div>
      </div>
    );
  }

  if (authStage === "DENIED") {
    return (
      <div
        dir="rtl"
        className="min-h-screen w-full bg-[#0A192F] text-slate-100 flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border border-rose-500/40 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-rose-400" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">الوصول مرفوض</h1>
          <p className="text-sm text-slate-300 leading-relaxed mb-6">
            {authError || "رابط دفتر الملفات غير صالح أو تم إيقافه."}
          </p>
          <div className="text-xs text-slate-400 border-t border-[#1E3A8A]/60 pt-4">
            MeDo ERP Cloud — نظام حفظ المستندات المعزول
          </div>
        </div>
      </div>
    );
  }

  if (authStage === "PIN_REQUIRED") {
    return (
      <div
        dir="rtl"
        className="min-h-screen w-full bg-[#0A192F] text-slate-100 flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
      >
        <form
          onSubmit={handlePinVerify}
          className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-7 max-w-md w-full shadow-2xl"
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6 text-[#C9A227]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                {isPersonalVault ? "الدفتر الشخصي المحمي برمز PIN" : "دفتر ملفات محمي برمز PIN"}
              </h1>
              <p className="text-xs text-slate-400">
                {activeLink?.label || (isPersonalVault ? "PERSONAL_VAULT — مالك المنصة" : "MeDo Files Vault")}
              </p>
            </div>
          </div>

          <label className="block text-sm font-medium text-slate-200 mb-2">
            أدخل رمز الحماية (PIN) للمتابعة
          </label>
          <div className="relative mb-4">
            <KeyRound className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl py-3 pr-10 pl-4 text-white text-center tracking-widest text-lg outline-none transition"
            />
          </div>

          {authError && (
            <div className="mb-4 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={pinSubmitting}
            className="w-full py-3 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] font-bold text-sm transition disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {pinSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                جارٍ التحقق...
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                فتح دفتر الملفات
              </>
            )}
          </button>
        </form>
      </div>
    );
  }

  // ============================================================================
  // Authorized Main View (SAP Fiori Dark Mode + Google Files Architecture)
  // ============================================================================

  const categoryCards: Array<{
    key: VaultCategoryFilter;
    title: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }> = [
    {
      key: "DOCUMENTS",
      title: "المستندات",
      count: stats.byType.documents.count,
      icon: FileText,
      accent: "text-amber-300 border-amber-500/30 bg-amber-500/10",
    },
    {
      key: "IMAGES",
      title: "الصور",
      count: stats.byType.images.count,
      icon: ImageIcon,
      accent: "text-sky-400 border-sky-500/30 bg-sky-500/10",
    },
    {
      key: "SPREADSHEETS",
      title: "جداول البيانات",
      count: stats.byType.spreadsheets.count,
      icon: FileSpreadsheet,
      accent: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
    },
    {
      key: "BACKUPS",
      title: "النسخ الاحتياطية",
      count: stats.byType.backups.count,
      icon: Archive,
      accent: "text-[#C9A227] border-[#C9A227]/30 bg-[#C9A227]/10",
    },
    {
      key: "STARRED",
      title: "المفضلة",
      count: stats.starredCount,
      icon: Star,
      accent: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10",
    },
    {
      key: "TRASH",
      title: "سلة المحذوفات",
      count: stats.trashedCount,
      icon: Trash2,
      accent: "text-rose-400 border-rose-500/30 bg-rose-500/10",
    },
  ];

  const isPreviewImage =
    previewState &&
    (previewState.file.file_type === "images" ||
      /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(previewState.file.file_name));
  const isPreviewPdf =
    previewState && /\.pdf$/i.test(previewState.file.file_name);
  const isPreviewAudio =
    previewState &&
    (previewState.file.file_type === "audio" ||
      /\.(mp3|wav|m4a|ogg|aac)$/i.test(previewState.file.file_name));

  return (
    <div
      dir="rtl"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        if (e.dataTransfer.files?.length) {
          handleFilesSelected(e.dataTransfer.files);
        }
      }}
      className="min-h-screen w-full overflow-x-hidden bg-[#0A192F] text-slate-100 font-['Cairo','Tajawal','Noto_Naskh_Arabic',sans-serif] pb-24"
    >
      {/* Hidden Multi-File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleFilesSelected(e.target.files);
          }
        }}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium backdrop-blur-md ${
              toast.type === "success"
                ? "bg-[#112240]/95 border-emerald-500/50 text-emerald-200"
                : toast.type === "error"
                ? "bg-[#112240]/95 border-rose-500/50 text-rose-200"
                : "bg-[#112240]/95 border-[#C9A227]/50 text-amber-100"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : toast.type === "error" ? (
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <HardDrive className="w-4 h-4 text-[#C9A227] shrink-0" />
            )}
            <span className="flex-1">{toast.text}</span>
          </div>
        ))}
      </div>

      {/* Drag & Drop Overlay */}
      {isDraggingOver && (
        <div className="fixed inset-0 z-40 bg-[#0A192F]/85 backdrop-blur-sm border-4 border-dashed border-[#C9A227] flex flex-col items-center justify-center p-6 pointer-events-none">
          <Upload className="w-16 h-16 text-[#C9A227] mb-3 animate-bounce" />
          <p className="text-xl font-bold text-white">أفلت الملفات هنا للرفع الفوري</p>
          <p className="text-sm text-slate-300 mt-1">سيتم حفظها وتشفير روابطها في MeDo Files Vault</p>
        </div>
      )}

      {/* Top Sticky SAP Fiori Header */}
      <header className="sticky top-0 z-30 bg-[#0A192F]/95 backdrop-blur-md border-b border-[#1E3A8A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#C9A227] to-[#9c7b14] text-[#0A192F] flex items-center justify-center shadow-md shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-white truncate">
                  {isPersonalVault ? "الدفتر الشخصي للمالك (MeDo Personal Vault)" : "دفتر حفظ الملفات (MeDo Files)"}
                </h1>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#112240] border border-[#C9A227]/40 text-[#C9A227]">
                  {isPersonalVault
                    ? "PERSONAL_VAULT"
                    : tenantSlug === "global"
                    ? "GLOBAL"
                    : tenantSlug}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                {activeLink?.label || "خزينة المستندات والملفات المعزولة"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => loadVaultContents(tenantSlug)}
              disabled={loadingData}
              title="تحديث القائمة"
              className="p-2.5 rounded-xl bg-[#112240] hover:bg-[#1a335d] border border-[#1E3A8A] text-slate-200 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? "animate-spin text-[#C9A227]" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentPinInput("");
                setNewPinInput("");
                setConfirmPinInput("");
                setShowPinModal(true);
              }}
              title="إعدادات رمز PIN"
              className="px-3 py-2.5 rounded-xl bg-[#112240] hover:bg-[#1a335d] border border-[#1E3A8A] text-amber-300 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition"
            >
              <KeyRound className="w-4 h-4" />
              <span className="hidden sm:inline">{activeLink?.pin_code_hash ? "تغيير PIN" : "تعيين PIN"}</span>
            </button>

            <button
              type="button"
              onClick={handleLockVaultNow}
              title="قفل الدفتر الآن"
              className="px-3 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition"
            >
              <Lock className="w-4 h-4 text-rose-400" />
              <span>قفل الدفتر الآن</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNewFolderName("");
                setShowNewFolderModal(true);
              }}
              className="px-3.5 py-2.5 rounded-xl bg-[#112240] hover:bg-[#1a335d] border border-[#1E3A8A] text-slate-100 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition"
            >
              <FolderPlus className="w-4 h-4 text-[#C9A227]" />
              <span>مجلد جديد</span>
            </button>

            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-lg transition disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>رفع ملف</span>
            </button>
          </div>
        </div>

        {/* Upload Progress Bar */}
        {uploadProgress && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3">
            <div className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-3">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-200 truncate">
                  جارٍ رفع ({uploadProgress.currentIndex}/{uploadProgress.totalFiles}):{" "}
                  <strong className="text-[#C9A227]">{uploadProgress.currentFileName}</strong>
                </span>
                <span className="text-[#C9A227] font-bold">{uploadProgress.percent}%</span>
              </div>
              <div className="w-full h-2 bg-[#0A192F] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#C9A227] transition-all duration-300"
                  style={{ width: `${uploadProgress.percent}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Top KPI Cards (3 Cards) */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 mb-1">المساحة المستخدمة</p>
              <p className="text-2xl font-bold text-white" dir="ltr">
                {formatVaultFileSize(stats.totalSizeBytes)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Supabase Private Storage</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/30 flex items-center justify-center">
              <HardDrive className="w-6 h-6 text-[#C9A227]" />
            </div>
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 mb-1">إجمالي الملفات</p>
              <p className="text-2xl font-bold text-white">{stats.totalFiles}</p>
              <p className="text-[11px] text-amber-300 mt-1">
                {stats.starredCount} ملف في المفضلة
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center">
              <FileText className="w-6 h-6 text-sky-400" />
            </div>
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 mb-1">المجلدات النشطة</p>
              <p className="text-2xl font-bold text-white">{stats.totalFolders}</p>
              <p className="text-[11px] text-slate-400 mt-1">
                {stats.trashedCount} في سلة المحذوفات
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
              <Folder className="w-6 h-6 text-emerald-400" />
            </div>
          </div>
        </section>

        {/* Quick Categories (Google Files Style) */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-200">التصنيفات السريعة</h2>
            <div className="flex items-center gap-2">
              {stats.byType.audio.count > 0 && (
                <button
                  type="button"
                  onClick={() => setCategory(category === "AUDIO" ? "ALL" : "AUDIO")}
                  className={`text-xs px-3 py-1 rounded-lg border transition ${
                    category === "AUDIO"
                      ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-bold"
                      : "bg-[#112240] text-slate-300 border-[#1E3A8A] hover:border-[#C9A227]/60"
                  }`}
                >
                  صوتيات ({stats.byType.audio.count})
                </button>
              )}
              {category !== "ALL" && (
                <button
                  type="button"
                  onClick={() => setCategory("ALL")}
                  className="text-xs px-3 py-1 rounded-lg bg-[#112240] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#1a335d] transition"
                >
                  عرض جميع المجلدات والملفات
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {categoryCards.map((card) => {
              const Icon = card.icon;
              const isSelected = category === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setCategory(isSelected ? "ALL" : card.key)}
                  className={`text-right p-3.5 rounded-2xl border transition flex items-center gap-3 ${
                    isSelected
                      ? "bg-[#1a335d] border-[#C9A227] shadow-lg ring-1 ring-[#C9A227]/50"
                      : "bg-[#112240] border-[#1E3A8A] hover:border-[#C9A227]/50"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${card.accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{card.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{card.count} عنصر</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Search + Breadcrumbs + View Mode */}
        <section className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن اسم ملف أو وسم في الدفتر..."
                className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl py-2.5 pr-10 pl-9 text-sm text-white placeholder-slate-400 outline-none transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 justify-end">
              <div className="inline-flex bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  title="عرض شبكي"
                  className={`p-2 rounded-lg transition ${
                    viewMode === "grid"
                      ? "bg-[#C9A227] text-[#0A192F]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Grid3X3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  title="عرض قائمة"
                  className={`p-2 rounded-lg transition ${
                    viewMode === "list"
                      ? "bg-[#C9A227] text-[#0A192F]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <LayoutList className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Folder Breadcrumbs */}
          {category === "ALL" && !searchQuery.trim() && (
            <div className="flex items-center gap-1.5 flex-wrap text-xs pt-1 border-t border-[#1E3A8A]/60">
              <button
                type="button"
                onClick={() => setCurrentFolderId(null)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition ${
                  currentFolderId === null
                    ? "bg-[#C9A227]/15 text-[#C9A227] font-bold"
                    : "text-slate-300 hover:bg-[#0A192F]"
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>الرئيسية</span>
              </button>

              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb.id}>
                    <ChevronLeft className="w-3.5 h-3.5 text-slate-500" />
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(crumb.id)}
                      className={`px-2.5 py-1 rounded-lg transition ${
                        isLast
                          ? "bg-[#C9A227]/15 text-[#C9A227] font-bold"
                          : "text-slate-300 hover:bg-[#0A192F]"
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </React.Fragment>
                );
              })}

              {currentFolderId && (
                <button
                  type="button"
                  onClick={() => {
                    const current = folders.find((f) => f.id === currentFolderId);
                    setCurrentFolderId(current?.parent_id || null);
                  }}
                  className="mr-auto text-slate-300 hover:text-[#C9A227] flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0A192F] border border-[#1E3A8A]"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>رجوع</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Folders Section */}
        {visibleFolders.length > 0 && (
          <section>
            <h2 className="text-sm font-bold text-slate-200 mb-3">
              المجلدات ({visibleFolders.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {visibleFolders.map((folder) => (
                <div
                  key={folder.id}
                  className="bg-[#112240] border border-[#1E3A8A] hover:border-[#C9A227]/60 rounded-2xl p-3.5 flex items-center justify-between gap-2 transition group"
                >
                  <button
                    type="button"
                    onClick={() => setCurrentFolderId(folder.id)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-right"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-white/10"
                      style={{ backgroundColor: `${folder.color || "#C9A227"}22` }}
                    >
                      <Folder
                        className="w-5 h-5"
                        style={{ color: folder.color || "#C9A227" }}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{folder.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateAr(folder.created_at)}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="إعادة تسمية"
                      onClick={() =>
                        setRenameTarget({ kind: "folder", item: folder, value: folder.name })
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#C9A227] hover:bg-[#0A192F] transition"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="حذف المجلد"
                      onClick={() => setConfirmDeleteTarget({ kind: "folder", item: folder })}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-[#0A192F] transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Files Section */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-200">
              {category === "TRASH"
                ? "الملفات المحذوفة"
                : category === "STARRED"
                ? "الملفات المفضلة"
                : searchQuery.trim()
                ? "نتائج البحث"
                : "الملفات"}{" "}
              ({visibleFiles.length})
            </h2>
          </div>

          {loadingData && visibleFiles.length === 0 ? (
            <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-10 text-center text-slate-400">
              <RefreshCw className="w-8 h-8 mx-auto mb-3 animate-spin text-[#C9A227]" />
              <p className="text-sm">جارٍ تحميل الملفات...</p>
            </div>
          ) : visibleFiles.length === 0 && visibleFolders.length === 0 ? (
            <div className="bg-[#112240] border border-dashed border-[#1E3A8A] rounded-2xl p-10 text-center">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-[#0A192F] border border-[#1E3A8A] flex items-center justify-center">
                <Upload className="w-6 h-6 text-[#C9A227]" />
              </div>
              <h3 className="text-base font-bold text-white mb-1">لا توجد ملفات هنا بعد</h3>
              <p className="text-xs text-slate-400 mb-5">
                {category === "ALL"
                  ? "اسحب وأفلت الملفات هنا أو اضغط على زر «رفع ملف» لبدء الحفظ الآمن."
                  : "لا توجد عناصر مطابقة لهذا التصنيف حالياً."}
              </p>
              {category === "ALL" && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] text-sm font-bold inline-flex items-center gap-2 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>رفع أول ملف</span>
                </button>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {visibleFiles.map((file) => {
                const meta = getFileVisualMeta(file.file_type, file.file_name);
                const Icon = meta.icon;
                return (
                  <div
                    key={file.id}
                    className="bg-[#112240] border border-[#1E3A8A] hover:border-[#C9A227]/60 rounded-2xl p-4 flex flex-col justify-between gap-3 transition"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(file)}
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${meta.bg}`}
                        >
                          <Icon className={`w-5 h-5 ${meta.color}`} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleStar(file)}
                          title={file.is_starred ? "إزالة من المفضلة" : "إضافة للمفضلة"}
                          className={`p-1.5 rounded-lg transition ${
                            file.is_starred
                              ? "text-[#C9A227] bg-[#C9A227]/15"
                              : "text-slate-500 hover:text-[#C9A227]"
                          }`}
                        >
                          <Star
                            className="w-4 h-4"
                            fill={file.is_starred ? "currentColor" : "none"}
                          />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenPreview(file)}
                        className="text-right w-full group"
                      >
                        <h3 className="text-sm font-bold text-white truncate group-hover:text-[#C9A227] transition">
                          {file.file_name}
                        </h3>
                      </button>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5">
                        <span>{meta.label}</span>
                        <span dir="ltr">{formatVaultFileSize(file.file_size)}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatDateAr(file.created_at)}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#1E3A8A]/70 flex items-center justify-between gap-1 flex-wrap">
                      {!file.is_trashed ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDownload(file)}
                            title="تنزيل"
                            className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1a335d] text-slate-200 transition"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenShare(file)}
                            title="مشاركة"
                            className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1a335d] text-sky-300 transition"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMoveFileTarget(file);
                              setMoveDestinationId(file.folder_id || null);
                            }}
                            title="نقل لمجلد"
                            className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1a335d] text-emerald-300 transition"
                          >
                            <FolderInput className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRenameTarget({ kind: "file", item: file, value: file.file_name })
                            }
                            title="إعادة تسمية"
                            className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1a335d] text-amber-300 transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTrashOrRestore(file, true)}
                            title="نقل إلى السلة"
                            className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-rose-500/20 text-rose-400 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTrashOrRestore(file, false)}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>استعادة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTarget({ kind: "file", item: file })}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center justify-center gap-1 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف نهائي</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl overflow-hidden divide-y divide-[#1E3A8A]/60">
              {visibleFiles.map((file) => {
                const meta = getFileVisualMeta(file.file_type, file.file_name);
                const Icon = meta.icon;
                return (
                  <div
                    key={file.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#1a335d]/50 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleOpenPreview(file)}
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.bg}`}
                      >
                        <Icon className={`w-5 h-5 ${meta.color}`} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(file)}
                          className="text-right w-full"
                        >
                          <p className="text-sm font-bold text-white truncate hover:text-[#C9A227] transition">
                            {file.file_name}
                          </p>
                        </button>
                        <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-0.5">
                          <span>{meta.label}</span>
                          <span dir="ltr">{formatVaultFileSize(file.file_size)}</span>
                          <span>{formatDateAr(file.created_at)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 justify-end shrink-0">
                      {!file.is_trashed ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleStar(file)}
                            className={`p-2 rounded-lg transition ${
                              file.is_starred
                                ? "text-[#C9A227] bg-[#C9A227]/15"
                                : "text-slate-400 hover:text-[#C9A227] bg-[#0A192F]"
                            }`}
                          >
                            <Star
                              className="w-4 h-4"
                              fill={file.is_starred ? "currentColor" : "none"}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(file)}
                            className="p-2 rounded-lg bg-[#0A192F] text-slate-200 hover:text-white transition"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenShare(file)}
                            className="p-2 rounded-lg bg-[#0A192F] text-sky-300 transition"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMoveFileTarget(file);
                              setMoveDestinationId(file.folder_id || null);
                            }}
                            className="p-2 rounded-lg bg-[#0A192F] text-emerald-300 transition"
                          >
                            <FolderInput className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRenameTarget({ kind: "file", item: file, value: file.file_name })
                            }
                            className="p-2 rounded-lg bg-[#0A192F] text-amber-300 transition"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTrashOrRestore(file, true)}
                            className="p-2 rounded-lg bg-[#0A192F] text-rose-400 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTrashOrRestore(file, false)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-bold flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            استعادة
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTarget({ kind: "file", item: file })}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-bold flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            حذف نهائي
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Mobile Floating Upload Button */}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        aria-label="رفع ملف"
        className="sm:hidden fixed bottom-5 left-5 z-30 w-14 h-14 rounded-2xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] shadow-2xl flex items-center justify-center border border-amber-200/40"
      >
        <Upload className="w-6 h-6" />
      </button>

      {/* =====================================================================
          Modals
      ===================================================================== */}

      {/* New Folder Modal */}
      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateFolder}
            className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-[#C9A227]" />
                <span>إنشاء مجلد جديد</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                اسم المجلد
              </label>
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="مثال: عقود الموردين 2026"
                className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                لون المجلد
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {FOLDER_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewFolderColor(color)}
                    className={`w-8 h-8 rounded-lg border-2 transition ${
                      newFolderColor === color ? "border-white scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] text-slate-300 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={folderActionLoading}
                className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] text-xs font-bold disabled:opacity-60"
              >
                {folderActionLoading ? "جارٍ الإنشاء..." : "إنشاء المجلد"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {renameTarget.kind === "file" ? "إعادة تسمية الملف" : "إعادة تسمية المجلد"}
              </h3>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              autoFocus
              value={renameTarget.value}
              onChange={(e) =>
                setRenameTarget((prev) => (prev ? { ...prev, value: e.target.value } : null))
              }
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] text-slate-300 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={folderActionLoading}
                className="px-5 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] text-xs font-bold"
              >
                حفظ التعديل
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move File Modal */}
      {moveFileTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleMoveSubmit}
            className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FolderInput className="w-5 h-5 text-[#C9A227]" />
                <span>نقل الملف</span>
              </h3>
              <button
                type="button"
                onClick={() => setMoveFileTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 truncate">
              الملف: <strong className="text-[#C9A227]">{moveFileTarget.file_name}</strong>
            </p>

            <div className="max-h-60 overflow-y-auto space-y-1.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-2">
              <button
                type="button"
                onClick={() => setMoveDestinationId(null)}
                className={`w-full text-right px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
                  moveDestinationId === null
                    ? "bg-[#C9A227] text-[#0A192F]"
                    : "text-slate-200 hover:bg-[#112240]"
                }`}
              >
                <Home className="w-4 h-4" />
                <span>المجلد الرئيسي (Root)</span>
              </button>

              {folders.map((fld) => (
                <button
                  key={fld.id}
                  type="button"
                  onClick={() => setMoveDestinationId(fld.id)}
                  className={`w-full text-right px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
                    moveDestinationId === fld.id
                      ? "bg-[#C9A227] text-[#0A192F]"
                      : "text-slate-200 hover:bg-[#112240]"
                  }`}
                >
                  <Folder className="w-4 h-4" />
                  <span className="truncate">{fld.name}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveFileTarget(null)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] text-slate-300 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={folderActionLoading}
                className="px-5 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] text-xs font-bold"
              >
                نقل الآن
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Share Modal */}
      {shareState && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Share2 className="w-5 h-5 text-[#C9A227]" />
                <span>مشاركة آمنة للملف (24 ساعة)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShareState(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 truncate">{shareState.file.file_name}</p>

            {shareState.loading ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin text-[#C9A227]" />
                جارٍ توليد رابط موقع مؤقت...
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-2">
                  <input
                    type="text"
                    readOnly
                    value={shareState.signedUrl}
                    dir="ltr"
                    className="flex-1 bg-transparent text-xs text-slate-200 outline-none px-2"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(shareState.signedUrl, "تم نسخ رابط المشاركة.")}
                    className="px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold flex items-center gap-1 shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <a
                    href={shareState.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال عبر واتساب</span>
                  </a>
                  <a
                    href={shareState.telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-xs font-bold flex items-center justify-center gap-2 transition"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال عبر تيليجرام</span>
                  </a>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewState && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain" role="dialog" aria-modal="true">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto overscroll-contain flex flex-col shadow-2xl my-auto">
            <div className="px-5 py-3.5 border-b border-[#1E3A8A] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white truncate">
                  {previewState.file.file_name}
                </h3>
                <p className="text-[11px] text-slate-400" dir="ltr">
                  {formatVaultFileSize(previewState.file.file_size)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(previewState.file)}
                  className="px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل</span>
                </button>
                {previewState.signedUrl && (
                  <a
                    href={previewState.signedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg bg-[#0A192F] text-slate-200 hover:text-white"
                    title="فتح في نافذة جديدة"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewState(null)}
                  className="p-2 rounded-lg bg-[#0A192F] text-slate-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 flex-1 overflow-auto bg-[#0A192F] flex items-center justify-center min-h-[300px]">
              {previewState.loading ? (
                <div className="text-center text-slate-400 text-xs">
                  <RefreshCw className="w-7 h-7 mx-auto mb-2 animate-spin text-[#C9A227]" />
                  جارٍ تحميل المعاينة الآمنة...
                </div>
              ) : !previewState.signedUrl ? (
                <div className="text-center text-slate-400 text-sm">
                  تعذر تحميل المعاينة المباشرة. يمكنك تنزيل الملف مباشرة.
                </div>
              ) : isPreviewImage ? (
                <img
                  src={previewState.signedUrl}
                  alt={previewState.file.file_name}
                  className="max-h-[70dvh] max-w-full rounded-xl object-contain"
                />
              ) : isPreviewPdf ? (
                <iframe
                  src={previewState.signedUrl}
                  title={previewState.file.file_name}
                  className="w-full h-[70dvh] rounded-xl border border-[#1E3A8A]"
                />
              ) : isPreviewAudio ? (
                <div className="w-full max-w-md bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 text-center">
                  <FileAudio className="w-12 h-12 mx-auto mb-4 text-violet-400" />
                  <audio controls src={previewState.signedUrl} className="w-full" />
                </div>
              ) : (
                <div className="text-center max-w-md p-6 bg-[#112240] border border-[#1E3A8A] rounded-2xl">
                  <FileText className="w-12 h-12 mx-auto mb-3 text-[#C9A227]" />
                  <p className="text-sm font-bold text-white mb-1">
                    لا تتوفر معاينة مرئية لهذه الصيغة داخل المتصفح
                  </p>
                  <p className="text-xs text-slate-400 mb-4">
                    يمكنك تنزيل الملف إلى جهازك أو فتحه مباشرة بأمان.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleDownload(previewState.file)}
                    className="px-5 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] text-xs font-bold inline-flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>تنزيل الملف الآن</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirm Modal */}
      {confirmDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#112240] border border-rose-500/40 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">تأكيد الحذف النهائي</h3>
                <p className="text-xs text-slate-400">هذا الإجراء لا يمكن التراجع عنه</p>
              </div>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed">
              {confirmDeleteTarget.kind === "file"
                ? `هل أنت متأكد من حذف الملف "${confirmDeleteTarget.item.file_name}" نهائياً من قاعدة البيانات وحاوية التخزين؟`
                : `هل أنت متأكد من حذف المجلد "${confirmDeleteTarget.item.name}"؟`}
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] text-slate-300 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={folderActionLoading}
                onClick={handleConfirmPermanentDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-60"
              >
                {folderActionLoading ? "جارٍ الحذف..." : "تأكيد الحذف"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick PIN Settings Modal */}
      {showPinModal && activeLink && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdatePinSubmit}
            className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#C9A227]" />
                <span>{activeLink.pin_code_hash ? "تغيير رمز الحماية (PIN)" : "تعيين رمز حماية (PIN)"}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeLink.pin_code_hash && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  رمز PIN الحالي
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value)}
                  placeholder="••••"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white text-center tracking-widest outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                رمز PIN الجديد (4 خانات على الأقل)
              </label>
              <input
                type="password"
                inputMode="numeric"
                required
                minLength={4}
                value={newPinInput}
                onChange={(e) => setNewPinInput(e.target.value)}
                placeholder="••••"
                className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white text-center tracking-widest outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                تأكيد رمز PIN الجديد
              </label>
              <input
                type="password"
                inputMode="numeric"
                required
                minLength={4}
                value={confirmPinInput}
                onChange={(e) => setConfirmPinInput(e.target.value)}
                placeholder="••••"
                className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white text-center tracking-widest outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] text-slate-300 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={pinUpdateSaving}
                className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] text-xs font-bold disabled:opacity-60"
              >
                {pinUpdateSaving ? "جارٍ الحفظ..." : "حفظ رمز PIN"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default FilesVaultPage;
