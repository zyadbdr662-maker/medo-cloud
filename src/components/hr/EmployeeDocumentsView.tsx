import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  FolderOpen,
  Search,
  Upload,
  Eye,
  Download,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  FileBadge,
  FileCheck2,
  IdCard,
  Globe,
  GraduationCap,
  Award,
  UserCheck,
  Stethoscope,
  ShieldCheck,
  Camera,
  MailCheck,
  FolderPlus,
  RefreshCw,
  BarChart3,
  Building2,
  Briefcase,
  User,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { useActiveBranch } from "../../hooks/useActiveBranch";
import { HREmployee } from "../../types/erp";
import { WindowModal } from "../ui/WindowModal";

export interface HrDocumentTypeDef {
  type: string;
  labelAr: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const HR_DOCUMENT_TYPES: HrDocumentTypeDef[] = [
  {
    type: "appointment_decision",
    labelAr: "قرار التعيين",
    description: "قرار المباشرة والتعيين الرسمي المعتمد",
    icon: FileCheck2,
  },
  {
    type: "job_description",
    labelAr: "الوصف الوظيفي",
    description: "بطاقة المهام والمسؤوليات الوظيفية",
    icon: Briefcase,
  },
  {
    type: "employment_contract",
    labelAr: "عقد العمل",
    description: "نسخة العقد الموقّعة بين الطرفين",
    icon: FileText,
  },
  {
    type: "acknowledgment_receipt",
    labelAr: "إقرار استلام القرار",
    description: "تعهد واستلام قرار العمل واللوائح",
    icon: FileBadge,
  },
  {
    type: "id_copy",
    labelAr: "صورة الهوية / البطاقة",
    description: "البطاقة الشخصية أو الإقامة سارية المفعول",
    icon: IdCard,
  },
  {
    type: "passport_copy",
    labelAr: "صورة جواز السفر",
    description: "صفحة البيانات الرسمية في الجواز",
    icon: Globe,
  },
  {
    type: "certificates",
    labelAr: "الشهادات الدراسية",
    description: "المؤهلات العلمية والدرجات الأكاديمية",
    icon: GraduationCap,
  },
  {
    type: "experience_certs",
    labelAr: "شهادات الخبرة",
    description: "إثباتات الخبرة من جهات العمل السابقة",
    icon: Award,
  },
  {
    type: "cv",
    labelAr: "السيرة الذاتية",
    description: "الملف المهني والخبرات العملية",
    icon: UserCheck,
  },
  {
    type: "medical_report",
    labelAr: "التقرير الطبي",
    description: "شهادة اللياقة الطبية قبل التوظيف",
    icon: Stethoscope,
  },
  {
    type: "criminal_record",
    labelAr: "صحيفة الحالة الجنائية",
    description: "شهادة خلو السوابق الأمنية",
    icon: ShieldCheck,
  },
  {
    type: "personal_photos",
    labelAr: "الصور الشخصية",
    description: "صور شخصية حديثة بخلفية واضحة",
    icon: Camera,
  },
  {
    type: "recommendation",
    labelAr: "خطاب التوصية",
    description: "توصيات مهنية أو أكاديمية معتمدة",
    icon: MailCheck,
  },
  {
    type: "other",
    labelAr: "مستندات أخرى",
    description: "أي مرفقات إضافية تخص ملف الموظف",
    icon: FolderPlus,
  },
];

export interface HrDocumentRecord {
  id: string;
  tenant_slug: string;
  employee_id: string;
  document_type: string;
  document_name?: string | null;
  file_path: string;
  file_url?: string | null;
  file_size?: number | null;
  mime_type?: string | null;
  notes?: string | null;
  uploaded_by?: string | null;
  branch_id?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

interface NormalizedEmployee {
  id: string;
  code: string;
  name: string;
  jobTitle: string;
  department: string;
  branchId: string | null;
  branchName: string;
}

interface EmployeeDocumentsViewProps {
  employees?: HREmployee[];
}

const BUCKET_NAME = "hr_documents";
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_TYPES = new Set(["application/pdf", "image/jpeg", "image/jpg", "image/png"]);
const ALLOWED_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png"]);

function resolveActiveSlug(): string {
  try {
    const fromSvc =
      TenantIsolationService.resolveActiveTenant?.() ||
      TenantIsolationService.getActiveTenant?.();
    if (fromSvc && fromSvc.trim()) return fromSvc.trim().toLowerCase();
    if (typeof window !== "undefined") {
      const fromLs = localStorage.getItem("medo_active_tenant_slug");
      if (fromLs && fromLs.trim()) return fromLs.trim().toLowerCase();
    }
  } catch {
    // تجاهل أخطاء قراءة السياق
  }
  return "";
}

function resolveUserEmail(): string {
  if (typeof window === "undefined") return "hr@system.local";
  try {
    return (
      localStorage.getItem("mdo_logged_user_email") ||
      localStorage.getItem("medo_user_email") ||
      localStorage.getItem("medo_logged_username") ||
      "إدارة الموارد البشرية"
    ).trim();
  } catch {
    return "إدارة الموارد البشرية";
  }
}

function formatFileSize(bytes?: number | null): string {
  const num = Number(bytes || 0);
  if (!Number.isFinite(num) || num <= 0) return "0 KB";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("ar-YE", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return "—";
  }
}

function getCompletionMeta(percent: number): {
  label: string;
  colorClass: string;
  barColor: string;
  borderClass: string;
  bgClass: string;
} {
  if (percent >= 80) {
    return {
      label: "مكتمل بدرجة ممتازة",
      colorClass: "text-[#10B981]",
      barColor: "#10B981",
      borderClass: "border-[#10B981]/40",
      bgClass: "bg-[#10B981]/10",
    };
  }
  if (percent >= 50) {
    return {
      label: "قيد الاستكمال",
      colorClass: "text-[#F59E0B]",
      barColor: "#F59E0B",
      borderClass: "border-[#F59E0B]/40",
      bgClass: "bg-[#F59E0B]/10",
    };
  }
  return {
    label: "ملف ناقص",
    colorClass: "text-[#EF4444]",
    barColor: "#EF4444",
    borderClass: "border-[#EF4444]/40",
    bgClass: "bg-[#EF4444]/10",
  };
}

export const EmployeeDocumentsView: React.FC<EmployeeDocumentsViewProps> = ({
  employees: propEmployees = [],
}) => {
  const { activeBranchId, isHQ } = useActiveBranch();
  const [activeSlug] = useState<string>(() => resolveActiveSlug());
  const userEmail = useMemo(() => resolveUserEmail(), []);

  // Sub-views: الملف الفردي أو تقرير الاكتمال العام
  const [viewMode, setViewMode] = useState<"EMPLOYEE_FILE" | "COMPLETION_REPORT">("EMPLOYEE_FILE");

  // Data states (default [] and 0)
  const [employees, setEmployees] = useState<NormalizedEmployee[]>([]);
  const [allDocuments, setAllDocuments] = useState<HrDocumentRecord[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState<boolean>(true);
  const [loadingDocs, setLoadingDocs] = useState<boolean>(false);

  // Selection & Filters
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const [employeeSearch, setEmployeeSearch] = useState<string>("");
  const [reportSearch, setReportSearch] = useState<string>("");
  const [reportFilter, setReportFilter] = useState<"ALL" | "HIGH" | "MEDIUM" | "LOW">("ALL");

  // Feedback & Upload states
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [uploadingDocType, setUploadingDocType] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Modals: Preview & Delete confirmation
  const [previewDoc, setPreviewDoc] = useState<{
    doc: HrDocumentRecord;
    url: string;
    title: string;
    isImage: boolean;
    isObjectUrl: boolean;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    doc: HrDocumentRecord;
    labelAr: string;
  } | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // Hidden file input ref
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadTypeRef = useRef<string | null>(null);

  const loadEmployeesAndDocs = useCallback(async () => {
    if (!activeSlug) {
      setFeedback({ type: "error", text: "تعذر تحديد المنشأة النشطة (tenant_slug)." });
      setEmployees([]);
      setAllDocuments([]);
      setLoadingEmployees(false);
      return;
    }

    setLoadingEmployees(true);
    setLoadingDocs(true);

    try {
      const [empRes, branchRes, docsRes] = await Promise.all([
        supabase.from("employees").select("*").eq("tenant_slug", activeSlug),
        supabase.from("branches").select("id, branch_name, branch_code").eq("tenant_slug", activeSlug),
        supabase
          .from("hr_documents")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("created_at", { ascending: false }),
      ]);

      const branchNameMap = new Map<string, string>();
      if (!branchRes.error && Array.isArray(branchRes.data)) {
        branchRes.data.forEach((b: any) => {
          if (b?.id) {
            branchNameMap.set(
              String(b.id),
              String(b.branch_name || b.branch_code || b.id).trim()
            );
          }
        });
      }

      const normalizedMap = new Map<string, NormalizedEmployee>();

      if (!empRes.error && Array.isArray(empRes.data)) {
        empRes.data.forEach((row: any) => {
          const id = String(row.id || "").trim();
          if (!id) return;
          const branchId = row.branch_id ? String(row.branch_id).trim() : null;
          const resolvedBranch =
            (branchId && branchNameMap.get(branchId)) ||
            String(row.branch_name || row.branch || "").trim() ||
            (branchId || "المركز الرئيسي");

          normalizedMap.set(id, {
            id,
            code: String(row.employee_code || row.code || row.emp_code || id.slice(0, 6)).trim(),
            name: String(
              row.name_ar || row.full_name || row.name || row.employee_name || row.name_en || "موظف"
            ).trim(),
            jobTitle: String(row.job_title || row.jobTitle || row.position || "موظف").trim(),
            department: String(row.department || row.dept || "عام").trim(),
            branchId,
            branchName: resolvedBranch,
          });
        });
      } else if (empRes.error) {
        console.warn("[EmployeeDocumentsView] employees query warning:", empRes.error.message);
      }

      // دمج الموظفين من حالة HR المحلية كمساند عند الحاجة دون تكرار المعرّفات
      (Array.isArray(propEmployees) ? propEmployees : []).forEach((pe) => {
        const id = String(pe.id || "").trim();
        if (!id || normalizedMap.has(id)) return;
        const bId = pe.branchId ? String(pe.branchId).trim() : null;
        normalizedMap.set(id, {
          id,
          code: String(pe.code || id.slice(0, 6)).trim(),
          name: String(pe.name || "موظف").trim(),
          jobTitle: String(pe.jobTitle || "موظف").trim(),
          department: String(pe.department || "عام").trim(),
          branchId: bId,
          branchName: (bId && branchNameMap.get(bId)) || pe.branch || "المركز الرئيسي",
        });
      });

      const mergedList = Array.from(normalizedMap.values()).sort((a, b) =>
        a.name.localeCompare(b.name, "ar")
      );
      setEmployees(mergedList);

      if (docsRes.error) {
        setFeedback({
          type: "error",
          text: `تعذر تحميل أرشيف الوثائق من جدول hr_documents: ${docsRes.error.message}`,
        });
        setAllDocuments([]);
      } else {
        setAllDocuments(Array.isArray(docsRes.data) ? (docsRes.data as HrDocumentRecord[]) : []);
      }

      setSelectedEmployeeId((prev) => {
        if (prev && mergedList.some((e) => e.id === prev)) return prev;
        return mergedList[0]?.id || "";
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: `خطأ غير متوقع أثناء تحميل البيانات: ${err?.message || "غير معروف"}`,
      });
      setEmployees([]);
      setAllDocuments([]);
    } finally {
      setLoadingEmployees(false);
      setLoadingDocs(false);
    }
  }, [activeSlug, propEmployees]);

  useEffect(() => {
    void loadEmployeesAndDocs();
  }, [loadEmployeesAndDocs]);

  // تنظيف روابط المعاينة المؤقتة عند الإغلاق
  const closePreviewModal = () => {
    if (previewDoc?.isObjectUrl && previewDoc.url) {
      try {
        URL.revokeObjectURL(previewDoc.url);
      } catch {
        // ignore
      }
    }
    setPreviewDoc(null);
  };

  // تصفية قائمة الموظفين في شريط الاختيار
  const filteredDropdownEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    return employees.filter((emp) => {
      if (!isHQ && activeBranchId && emp.branchId && emp.branchId !== activeBranchId) {
        return false;
      }
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q) ||
        emp.jobTitle.toLowerCase().includes(q) ||
        emp.branchName.toLowerCase().includes(q)
      );
    });
  }, [employees, employeeSearch, isHQ, activeBranchId]);

  // إذا تم مسح الموظف المختار بسبب الفلترة، اختر أول موظف متاح
  useEffect(() => {
    if (
      filteredDropdownEmployees.length > 0 &&
      !filteredDropdownEmployees.some((e) => e.id === selectedEmployeeId)
    ) {
      setSelectedEmployeeId(filteredDropdownEmployees[0].id);
    }
  }, [filteredDropdownEmployees, selectedEmployeeId]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId]
  );

  // وثائق الموظف المختار (أحدث سجل لكل نوع وثيقة)
  const employeeDocsByType = useMemo(() => {
    const map = new Map<string, HrDocumentRecord>();
    if (!selectedEmployeeId) return map;

    allDocuments
      .filter((doc) => String(doc.employee_id) === String(selectedEmployeeId))
      .forEach((doc) => {
        if (!map.has(doc.document_type)) {
          map.set(doc.document_type, doc);
        }
      });

    return map;
  }, [allDocuments, selectedEmployeeId]);

  const uploadedCount = useMemo(() => {
    let count = 0;
    HR_DOCUMENT_TYPES.forEach((t) => {
      if (employeeDocsByType.has(t.type)) count += 1;
    });
    return count;
  }, [employeeDocsByType]);

  const totalRequiredCount = HR_DOCUMENT_TYPES.length; // 14
  const completionPercent = Math.round((uploadedCount / totalRequiredCount) * 100);
  const completionMeta = getCompletionMeta(completionPercent);

  // فتح محدد الملف لنوع وثيقة محدد
  const handleTriggerUpload = (docType: string) => {
    if (!selectedEmployee) {
      setFeedback({ type: "error", text: "يرجى اختيار الموظف أولاً قبل رفع الوثيقة." });
      return;
    }
    setFeedback(null);
    pendingUploadTypeRef.current = docType;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  // تنفيذ الرفع إلى Storage + التسجيل في hr_documents
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const docType = pendingUploadTypeRef.current;
    pendingUploadTypeRef.current = null;
    e.target.value = "";

    if (!file || !docType || !selectedEmployee) return;

    if (!activeSlug) {
      setFeedback({ type: "error", text: "معرّف المنشأة غير متوفر للرفع." });
      return;
    }

    const ext = (file.name.split(".").pop() || "").toLowerCase();
    const mime = (file.type || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIME_TYPES.has(mime)) {
      setFeedback({
        type: "error",
        text: "صيغة الملف غير مدعومة. الصيغ المسموحة هي: PDF, JPG, PNG فقط.",
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFeedback({
        type: "error",
        text: `حجم الملف (${formatFileSize(file.size)}) يتجاوز الحد الأقصى المسموح به (10MB).`,
      });
      return;
    }

    setUploadingDocType(docType);
    setFeedback(null);

    const safeExt = ALLOWED_EXTENSIONS.has(ext)
      ? ext
      : mime.includes("png")
      ? "png"
      : mime.includes("pdf")
      ? "pdf"
      : "jpg";
    const filePath = `${activeSlug}/employees/${selectedEmployee.id}/${docType}_${Date.now()}.${safeExt}`;

    try {
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, file, {
          upsert: true,
          contentType: file.type || undefined,
        });

      if (uploadError) {
        setFeedback({
          type: "error",
          text: `فشل رفع الملف إلى حاوية التخزين (${BUCKET_NAME}): ${uploadError.message}`,
        });
        return;
      }

      const storedPath = uploadData?.path || filePath;

      // محاولة إنشاء رابط موقّع للعرض السريع (اختياري لأن الحاوية خاصة)
      let signedUrl: string | null = null;
      try {
        const { data: signedData } = await supabase.storage
          .from(BUCKET_NAME)
          .createSignedUrl(storedPath, 60 * 60 * 24 * 7);
        if (signedData?.signedUrl) {
          signedUrl = signedData.signedUrl;
        }
      } catch {
        signedUrl = null;
      }

      const docDef = HR_DOCUMENT_TYPES.find((d) => d.type === docType);
      const { data: insertedRow, error: insertError } = await supabase
        .from("hr_documents")
        .insert([
          {
            tenant_slug: activeSlug,
            employee_id: selectedEmployee.id,
            document_type: docType,
            document_name: file.name || docDef?.labelAr || docType,
            file_path: storedPath,
            file_url: signedUrl,
            file_size: file.size,
            mime_type: file.type || null,
            notes: null,
            uploaded_by: userEmail,
            branch_id: activeBranchId || selectedEmployee.branchId || null,
          },
        ])
        .select("*")
        .maybeSingle();

      if (insertError) {
        // تنظيف الملف المرفوع في حال فشل الحفظ في قاعدة البيانات
        try {
          await supabase.storage.from(BUCKET_NAME).remove([storedPath]);
        } catch {
          // ignore
        }
        setFeedback({
          type: "error",
          text: `فشل حفظ سجل الوثيقة في جدول hr_documents: ${insertError.message}`,
        });
        return;
      }

      if (insertedRow) {
        setAllDocuments((prev) => [insertedRow as HrDocumentRecord, ...prev]);
      } else {
        await loadEmployeesAndDocs();
      }

      setFeedback({
        type: "success",
        text: `✅ تم رفع الوثيقة "${docDef?.labelAr || file.name}" وحفظها في أرشيف الموظف.`,
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: `خطأ غير متوقع أثناء رفع الوثيقة: ${err?.message || "غير معروف"}`,
      });
    } finally {
      setUploadingDocType(null);
    }
  };

  // معاينة الوثيقة من الحاوية الخاصة (Signed URL أو Blob)
  const handleViewDocument = async (doc: HrDocumentRecord, labelAr: string) => {
    setBusyActionId(doc.id);
    setFeedback(null);
    try {
      const isImage =
        String(doc.mime_type || "").toLowerCase().startsWith("image/") ||
        /\.(png|jpe?g)$/i.test(doc.file_path || doc.document_name || "");

      // 1. محاولة إنشاء Signed URL صالحة
      if (doc.file_path) {
        const { data: signedData, error: signedErr } = await supabase.storage
          .from(BUCKET_NAME)
          .createSignedUrl(doc.file_path, 300);

        if (!signedErr && signedData?.signedUrl) {
          setPreviewDoc({
            doc,
            url: signedData.signedUrl,
            title: `${labelAr} — ${doc.document_name || ""}`.trim(),
            isImage,
            isObjectUrl: false,
          });
          return;
        }

        // 2. بديل: تنزيل Blob محلي للعرض الآمن داخل النافذة
        const { data: blobData, error: dlErr } = await supabase.storage
          .from(BUCKET_NAME)
          .download(doc.file_path);

        if (!dlErr && blobData) {
          const objUrl = URL.createObjectURL(blobData);
          setPreviewDoc({
            doc,
            url: objUrl,
            title: `${labelAr} — ${doc.document_name || ""}`.trim(),
            isImage,
            isObjectUrl: true,
          });
          return;
        }
      }

      if (doc.file_url) {
        setPreviewDoc({
          doc,
          url: doc.file_url,
          title: `${labelAr} — ${doc.document_name || ""}`.trim(),
          isImage,
          isObjectUrl: false,
        });
        return;
      }

      setFeedback({
        type: "error",
        text: "تعذر فتح الوثيقة: لم يتم العثور على رابط صالح في التخزين.",
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: `فشل عرض الوثيقة: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setBusyActionId(null);
    }
  };

  // تنزيل الوثيقة مباشرة
  const handleDownloadDocument = async (doc: HrDocumentRecord, labelAr: string) => {
    setBusyActionId(doc.id);
    setFeedback(null);
    const filename = doc.document_name || `${labelAr}_${doc.employee_id}`;
    try {
      if (doc.file_path) {
        const { data: blobData, error: dlErr } = await supabase.storage
          .from(BUCKET_NAME)
          .download(doc.file_path);

        if (!dlErr && blobData) {
          const blobUrl = URL.createObjectURL(blobData);
          const link = document.createElement("a");
          link.href = blobUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
          return;
        }

        const { data: signedData } = await supabase.storage
          .from(BUCKET_NAME)
          .createSignedUrl(doc.file_path, 300);

        if (signedData?.signedUrl) {
          const link = document.createElement("a");
          link.href = signedData.signedUrl;
          link.download = filename;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          return;
        }
      }

      if (doc.file_url) {
        const link = document.createElement("a");
        link.href = doc.file_url;
        link.download = filename;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }

      setFeedback({ type: "error", text: "تعذر تنزيل الوثيقة من حاوية التخزين." });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: `فشل تنزيل الوثيقة: ${err?.message || "خطأ غير معروف"}`,
      });
    } finally {
      setBusyActionId(null);
    }
  };

  // تأكيد حذف الوثيقة
  const handleConfirmDelete = async () => {
    if (!deleteTarget || !activeSlug) return;
    const { doc, labelAr } = deleteTarget;
    setDeleting(true);
    setFeedback(null);

    try {
      if (doc.file_path) {
        const { error: storageErr } = await supabase.storage
          .from(BUCKET_NAME)
          .remove([doc.file_path]);
        if (storageErr) {
          console.warn("[EmployeeDocumentsView] Storage remove warning:", storageErr.message);
        }
      }

      const { error: dbErr } = await supabase
        .from("hr_documents")
        .delete()
        .eq("id", doc.id)
        .eq("tenant_slug", activeSlug);

      if (dbErr) {
        setFeedback({
          type: "error",
          text: `فشل حذف سجل الوثيقة من قاعدة البيانات: ${dbErr.message}`,
        });
        return;
      }

      setAllDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      setDeleteTarget(null);
      setFeedback({
        type: "success",
        text: `تم حذف وثيقة "${labelAr}" بنجاح.`,
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: `خطأ غير متوقع أثناء حذف الوثيقة: ${err?.message || "غير معروف"}`,
      });
    } finally {
      setDeleting(false);
    }
  };

  // بيانات تقرير الاكتمال لجميع الموظفين
  const completionReportRows = useMemo(() => {
    const docsMapByEmp = new Map<string, Set<string>>();
    allDocuments.forEach((doc) => {
      const empId = String(doc.employee_id || "").trim();
      if (!empId) return;
      if (!docsMapByEmp.has(empId)) {
        docsMapByEmp.set(empId, new Set<string>());
      }
      docsMapByEmp.get(empId)!.add(doc.document_type);
    });

    const validTypesSet = new Set(HR_DOCUMENT_TYPES.map((t) => t.type));
    const q = reportSearch.trim().toLowerCase();

    return employees
      .filter((emp) => {
        if (!isHQ && activeBranchId && emp.branchId && emp.branchId !== activeBranchId) {
          return false;
        }
        if (!q) return true;
        return (
          emp.name.toLowerCase().includes(q) ||
          emp.code.toLowerCase().includes(q) ||
          emp.jobTitle.toLowerCase().includes(q) ||
          emp.branchName.toLowerCase().includes(q)
        );
      })
      .map((emp) => {
        const typeSet = docsMapByEmp.get(emp.id) || new Set<string>();
        let count = 0;
        typeSet.forEach((t) => {
          if (validTypesSet.has(t)) count += 1;
        });
        const percent = Math.round((count / totalRequiredCount) * 100);
        return {
          employee: emp,
          uploadedCount: count,
          missingCount: Math.max(0, totalRequiredCount - count),
          percent,
          meta: getCompletionMeta(percent),
        };
      })
      .filter((row) => {
        if (reportFilter === "HIGH") return row.percent >= 80;
        if (reportFilter === "MEDIUM") return row.percent >= 50 && row.percent < 80;
        if (reportFilter === "LOW") return row.percent < 50;
        return true;
      })
      .sort((a, b) => a.percent - b.percent);
  }, [employees, allDocuments, reportSearch, reportFilter, isHQ, activeBranchId, totalRequiredCount]);

  return (
    <div className="space-y-6 text-slate-100" dir="rtl">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Top Toolbar: Title + Mode Tabs + Refresh */}
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">أرشفة وثائق الموظفين</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              إدارة الملفات الوظيفية المعتمدة (14 وثيقة إلزامية) مع تخزين سحابي معزول للمنشأة
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#0A192F] border border-[#C9A227]/25 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode("EMPLOYEE_FILE")}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                viewMode === "EMPLOYEE_FILE"
                  ? "bg-[#C9A227] text-[#0A192F]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              ملف الموظف
            </button>
            <button
              type="button"
              onClick={() => setViewMode("COMPLETION_REPORT")}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                viewMode === "COMPLETION_REPORT"
                  ? "bg-[#C9A227] text-[#0A192F]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              تقارير الاكتمال
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadEmployeesAndDocs()}
            disabled={loadingEmployees || loadingDocs}
            className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 text-slate-200 hover:text-[#C9A227] text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingEmployees || loadingDocs ? "animate-spin" : ""}`} />
            تحديث
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]"
              : "bg-[#EF4444]/15 border-[#EF4444]/40 text-[#EF4444]"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-75 hover:opacity-100 whitespace-nowrap shrink-0"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* ==================== VIEW 1: EMPLOYEE DOCUMENTS FILE ==================== */}
      {viewMode === "EMPLOYEE_FILE" && (
        <>
          {/* شريط اختيار الموظف */}
          <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-5 space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">
                  بحث ذكي عن موظف (الاسم أو الرقم الوظيفي)
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#C9A227] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={employeeSearch}
                    onChange={(e) => setEmployeeSearch(e.target.value)}
                    placeholder="اكتب اسم الموظف أو رقمه أو مسماه..."
                    className="w-full bg-[#0A192F] border border-[#C9A227]/30 rounded-xl pr-9 pl-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">
                  اختيار الموظف ({filteredDropdownEmployees.length})
                </label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => {
                    setSelectedEmployeeId(e.target.value);
                    setFeedback(null);
                  }}
                  disabled={loadingEmployees || filteredDropdownEmployees.length === 0}
                  className="w-full bg-[#0A192F] border border-[#C9A227]/30 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#C9A227] disabled:opacity-60"
                >
                  {loadingEmployees ? (
                    <option value="">جاري تحميل قائمة الموظفين...</option>
                  ) : filteredDropdownEmployees.length === 0 ? (
                    <option value="">لا يوجد موظفون مطابقون</option>
                  ) : (
                    filteredDropdownEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} — {emp.code} ({emp.jobTitle})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* بيانات الموظف المختار */}
            {selectedEmployee && (
              <div className="pt-4 border-t border-[#C9A227]/20 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/25 flex items-center justify-center text-[#C9A227] shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block">اسم الموظف</span>
                    <span className="text-sm font-black text-white truncate block">
                      {selectedEmployee.name}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/25 flex items-center justify-center text-[#C9A227] shrink-0">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block">المسمى الوظيفي</span>
                    <span className="text-sm font-bold text-slate-200 truncate block">
                      {selectedEmployee.jobTitle || "—"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/25 flex items-center justify-center text-[#C9A227] shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-400 block">الفرع</span>
                    <span className="text-sm font-bold text-slate-200 truncate block">
                      {selectedEmployee.branchName || "المركز الرئيسي"}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Empty state when no employees */}
          {!loadingEmployees && !selectedEmployee && (
            <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-10 text-center space-y-2">
              <FolderOpen className="w-10 h-10 text-[#C9A227]/60 mx-auto" />
              <p className="text-sm font-bold text-white">لا توجد بيانات موظفين لعرض أرشيف الوثائق</p>
              <p className="text-xs text-slate-400">
                أضف موظفاً أولاً من تبويب إدارة شؤون الموظفين لتتمكن من رفع وثائقه وأرشفتها.
              </p>
            </div>
          )}

          {selectedEmployee && (
            <>
              {/* لوحة اكتمال الملف */}
              <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-white">لوحة اكتمال الملف الوظيفي</h4>
                    <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                      {uploadedCount} / {totalRequiredCount} وثيقة مرفوعة
                      <span className="mx-2 text-slate-600">·</span>
                      الصيغ المدعومة: PDF، JPG، PNG بحد أقصى 10MB
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap ${completionMeta.bgClass} ${completionMeta.borderClass} ${completionMeta.colorClass}`}
                    >
                      {completionPercent >= 80 ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : completionPercent >= 50 ? (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{completionMeta.label}</span>
                      <span className="font-mono tabular-nums">({completionPercent}%)</span>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-3 rounded-full bg-[#0A192F] border border-[#C9A227]/20 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${completionPercent}%`,
                      backgroundColor: completionMeta.barColor,
                    }}
                  />
                </div>
              </div>

              {/* شبكة الوثائق (14 بطاقة) */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {HR_DOCUMENT_TYPES.map((docDef, index) => {
                  const IconComp = docDef.icon;
                  const uploadedDoc = employeeDocsByType.get(docDef.type);
                  const isUploaded = Boolean(uploadedDoc);
                  const isUploadingThis = uploadingDocType === docDef.type;
                  const isBusyThis = uploadedDoc && busyActionId === uploadedDoc.id;

                  return (
                    <div
                      key={docDef.type}
                      className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4 flex flex-col justify-between gap-4 transition-colors hover:border-[#C9A227]/60"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                                isUploaded
                                  ? "bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]"
                                  : "bg-[#0A192F] border-[#C9A227]/25 text-[#C9A227]"
                              }`}
                            >
                              <IconComp className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h5 className="text-sm font-black text-white leading-snug">
                                <span className="font-mono text-xs text-[#C9A227] ml-1.5 tabular-nums">
                                  {String(index + 1).padStart(2, "0")}.
                                </span>
                                {docDef.labelAr}
                              </h5>
                              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                                {docDef.description}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 text-xs font-black whitespace-nowrap shrink-0 ${
                              isUploaded ? "text-[#10B981]" : "text-[#EF4444]"
                            }`}
                          >
                            {isUploaded ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                مرفوع ✓
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" />
                                مفقود ✗
                              </>
                            )}
                          </span>
                        </div>

                        {/* Metadata strip (unboxed typographic style) */}
                        {isUploaded && uploadedDoc ? (
                          <div className="pt-2.5 border-t border-[#C9A227]/15 text-[11px] text-slate-400 space-y-1">
                            <div className="text-slate-200 font-bold truncate" title={uploadedDoc.document_name || ""}>
                              {uploadedDoc.document_name || docDef.labelAr}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                              <span>{formatFileSize(uploadedDoc.file_size)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatDateShort(uploadedDoc.created_at)}</span>
                              {uploadedDoc.uploaded_by && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-sans truncate max-w-[140px]">
                                    {uploadedDoc.uploaded_by}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="pt-2.5 border-t border-[#C9A227]/15 text-[11px] text-slate-500">
                            لم يتم رفع هذه الوثيقة لهذا الموظف بعد
                          </div>
                        )}
                      </div>

                      {/* Card Actions */}
                      <div className="pt-2 flex items-center gap-2">
                        {isUploaded && uploadedDoc ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleViewDocument(uploadedDoc, docDef.labelAr)}
                              disabled={Boolean(isBusyThis)}
                              className="flex-1 py-2 px-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#C9A227]/30 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              {isBusyThis ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9A227]" />
                              ) : (
                                <Eye className="w-3.5 h-3.5 text-[#C9A227]" />
                              )}
                              عرض
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleDownloadDocument(uploadedDoc, docDef.labelAr)}
                              disabled={Boolean(isBusyThis)}
                              className="flex-1 py-2 px-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#C9A227]/30 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                              <Download className="w-3.5 h-3.5 text-[#10B981]" />
                              تنزيل
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ doc: uploadedDoc, labelAr: docDef.labelAr })
                              }
                              disabled={Boolean(isBusyThis)}
                              className="py-2 px-3 rounded-xl bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 text-[#EF4444] text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleTriggerUpload(docDef.type)}
                            disabled={Boolean(uploadingDocType)}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] text-xs font-black transition-colors whitespace-nowrap flex items-center justify-center gap-2 disabled:opacity-50"
                          >
                            {isUploadingThis ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                جاري الرفع...
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4" />
                                رفع
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {/* ==================== VIEW 2: COMPLETION REPORTS TAB ==================== */}
      {viewMode === "COMPLETION_REPORT" && (
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#C9A227]/20 pb-4">
            <div>
              <h4 className="text-sm font-black text-white">
                تقرير اكتمال وثائق الموظفين ({completionReportRows.length})
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                متابعة سريعة لنسب اكتمال الملفات الوظيفية وتحديد الموظفين ذوي النواقص
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#C9A227] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  placeholder="بحث في التقرير..."
                  className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl pr-8 pl-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#0A192F] border border-[#C9A227]/25 rounded-xl">
                {[
                  { id: "ALL", label: "الكل" },
                  { id: "LOW", label: "ناقص < 50%" },
                  { id: "MEDIUM", label: "متوسط 50-79%" },
                  { id: "HIGH", label: "مكتمل ≥ 80%" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReportFilter(opt.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                      reportFilter === opt.id
                        ? "bg-[#C9A227] text-[#0A192F]"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#0A192F] text-slate-300 text-xs border-b border-[#C9A227]/25">
                  <th className="p-3 font-bold">الموظف</th>
                  <th className="p-3 font-bold">المسمى الوظيفي</th>
                  <th className="p-3 font-bold">الفرع</th>
                  <th className="p-3 font-bold text-center">المرفوع</th>
                  <th className="p-3 font-bold text-center">الناقص</th>
                  <th className="p-3 font-bold">نسبة الاكتمال</th>
                  <th className="p-3 font-bold">الحالة</th>
                  <th className="p-3 font-bold text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C9A227]/15 text-xs">
                {loadingEmployees ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      جاري تحميل تقرير الاكتمال...
                    </td>
                  </tr>
                ) : completionReportRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      لا توجد سجلات مطابقة لمعايير البحث الحالية.
                    </td>
                  </tr>
                ) : (
                  completionReportRows.map((row) => (
                    <tr key={row.employee.id} className="hover:bg-[#0A192F]/60 transition-colors">
                      <td className="p-3">
                        <div className="font-bold text-white">{row.employee.name}</div>
                        <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                          {row.employee.code}
                        </div>
                      </td>
                      <td className="p-3 text-slate-300">{row.employee.jobTitle || "—"}</td>
                      <td className="p-3 text-slate-300">{row.employee.branchName || "—"}</td>
                      <td className="p-3 text-center font-mono font-bold text-[#10B981] tabular-nums">
                        {row.uploadedCount} / {totalRequiredCount}
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-[#EF4444] tabular-nums">
                        {row.missingCount}
                      </td>
                      <td className="p-3 min-w-[160px]">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 rounded-full bg-[#0A192F] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${row.percent}%`,
                                backgroundColor: row.meta.barColor,
                              }}
                            />
                          </div>
                          <span
                            className={`font-mono font-black tabular-nums ${row.meta.colorClass}`}
                          >
                            {row.percent}%
                          </span>
                        </div>
                      </td>
                      <td className={`p-3 font-bold whitespace-nowrap ${row.meta.colorClass}`}>
                        {row.meta.label}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEmployeeId(row.employee.id);
                            setViewMode("EMPLOYEE_FILE");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] text-[11px] font-black transition-colors whitespace-nowrap"
                        >
                          فتح الملف
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== MODAL: DOCUMENT PREVIEW ==================== */}
      {previewDoc && (
        <WindowModal
          isOpen={true}
          onClose={closePreviewModal}
          title={previewDoc.title || "معاينة الوثيقة"}
          subtitle={previewDoc.doc.document_name || undefined}
          icon={<Eye className="w-4 h-4 text-[#C9A227]" />}
          maxWidthClass="max-w-3xl"
          bodyClassName="space-y-4 text-right"
        >
          <div className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl overflow-hidden flex items-center justify-center min-h-[420px]">
            {previewDoc.isImage ? (
              <img
                src={previewDoc.url}
                alt={previewDoc.title}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-auto object-contain mx-auto"
              />
            ) : (
              <iframe
                src={previewDoc.url}
                title={previewDoc.title}
                className="w-full h-[70vh] bg-white"
              />
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#C9A227]/20">
            <a
              href={previewDoc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#112240] text-xs font-bold flex items-center gap-2 whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              فتح في نافذة مستقلة
            </a>

            <button
              type="button"
              onClick={closePreviewModal}
              className="px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] text-xs font-black whitespace-nowrap"
            >
              إغلاق
            </button>
          </div>
        </WindowModal>
      )}

      {/* ==================== MODAL: DELETE CONFIRMATION ==================== */}
      {deleteTarget && (
        <WindowModal
          isOpen={true}
          onClose={() => !deleting && setDeleteTarget(null)}
          title="تأكيد حذف الوثيقة"
          icon={<Trash2 className="w-4 h-4 text-[#EF4444]" />}
          maxWidthClass="max-w-md"
          bodyClassName="space-y-4 text-right"
        >
          <p className="text-xs text-slate-200 leading-relaxed">
            هل أنت متأكد من حذف وثيقة{" "}
            <span className="font-black text-[#C9A227]">"{deleteTarget.labelAr}"</span>
            {deleteTarget.doc.document_name ? ` (${deleteTarget.doc.document_name})` : ""} من ملف
            الموظف نهائياً؟
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#C9A227]/20">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 text-slate-200 text-xs font-bold hover:bg-[#112240] disabled:opacity-50"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmDelete()}
              disabled={deleting}
              className="px-4 py-2 rounded-xl bg-[#EF4444] hover:bg-red-600 text-white text-xs font-black flex items-center gap-2 disabled:opacity-50"
            >
              {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              تأكيد الحذف
            </button>
          </div>
        </WindowModal>
      )}
    </div>
  );
};

export default EmployeeDocumentsView;
