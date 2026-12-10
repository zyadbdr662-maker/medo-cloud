import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Network,
  GitBranch,
  Search,
  Folder,
  FolderOpen,
  FileCode2,
  Printer,
  RefreshCw,
  ShieldAlert,
  ChevronDown,
  ChevronLeft,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  Layers,
  Filter,
  ChevronsDownUp,
  ChevronsUpDown,
  Lock,
} from "lucide-react";
import { universalPrint } from "../utils/printHelper";

export interface TreeFileEntry {
  path: string;
  category: string;
  lines: number;
  ar: string;
  en: string;
  usage: string;
  exports?: string[];
  imports_from?: string[];
  imported_by_count?: number;
  is_protected?: boolean;
}

export type TreeDirectoryNode = {
  [key: string]: TreeDirectoryNode | TreeFileEntry;
};

export interface ProjectTreeData {
  metadata: {
    generated_at: string;
    total_files: number;
    total_edges: number;
    categories: Record<string, number>;
    version: string;
  };
  tree: TreeDirectoryNode;
}

export interface ProjectNetworkNode {
  id: string;
  name: string;
  dir: string;
  category: string;
  lines: number;
  label_ar: string;
  label_en: string;
  usage: string;
  in_degree: number;
  out_degree: number;
  is_protected?: boolean;
}

export interface ProjectNetworkEdge {
  source: string;
  target: string;
  type: string;
  purpose?: string;
}

export interface ProjectNetworkData {
  metadata: {
    generated_at: string;
    total_nodes: number;
    total_edges: number;
    version: string;
  };
  nodes: ProjectNetworkNode[];
  edges: ProjectNetworkEdge[];
}

interface FlatFileItem extends TreeFileEntry {
  name: string;
  folderPath: string;
}

interface FolderBranch {
  folderPath: string;
  folderName: string;
  depth: number;
  files: FlatFileItem[];
}

const isTreeFileEntry = (node: unknown): node is TreeFileEntry => {
  return (
    typeof node === "object" &&
    node !== null &&
    "path" in node &&
    "category" in node &&
    typeof (node as TreeFileEntry).path === "string"
  );
};

const getCategoryBadgeClass = (category: string): string => {
  const normalized = category.trim().toLowerCase();
  if (normalized === "component") {
    return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30";
  }
  if (normalized === "service") {
    return "bg-blue-500/20 text-blue-300 border border-blue-500/30";
  }
  if (normalized === "page") {
    return "bg-purple-500/20 text-purple-300 border border-purple-500/30";
  }
  if (normalized === "util") {
    return "bg-amber-500/20 text-amber-300 border border-amber-500/30";
  }
  if (normalized === "config" || normalized === "style") {
    return "bg-rose-500/20 text-rose-300 border border-rose-500/30";
  }
  if (normalized === "context" || normalized === "hook") {
    return "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30";
  }
  if (normalized === "type" || normalized === "lib") {
    return "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30";
  }
  return "bg-slate-700/60 text-slate-300 border border-slate-600/50";
};

const CATEGORY_FILTER_OPTIONS = [
  { value: "ALL", label: "جميع التصنيفات (All Categories)" },
  { value: "Component", label: "Component (مكونات)" },
  { value: "Page", label: "Page (صفحات)" },
  { value: "Service", label: "Service (خدمات)" },
  { value: "Util", label: "Util (أدوات)" },
  { value: "Config", label: "Config (إعدادات)" },
  { value: "Context", label: "Context (سياقات)" },
  { value: "Hook", label: "Hook (خطافات)" },
  { value: "Type", label: "Type (أنواع)" },
  { value: "Lib", label: "Lib (مكتبات)" },
];

export const ProjectMapViewer: React.FC = () => {
  const [treeData, setTreeData] = useState<ProjectTreeData | null>(null);
  const [networkData, setNetworkData] = useState<ProjectNetworkData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [protectedOnly, setProtectedOnly] = useState<boolean>(false);
  const [visibleLimit, setVisibleLimit] = useState<number>(100);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    src: true,
    "src/components": true,
    "src/pages": true,
    "src/services": true,
  });

  // مودال عرض الشبكة والروابط
  const [isNetworkModalOpen, setIsNetworkModalOpen] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [networkSearch, setNetworkSearch] = useState<string>("");

  const loadMapData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let parsedTree: ProjectTreeData | null = null;
      let parsedNetwork: ProjectNetworkData | null = null;

      // 1) محاولة الجلب الكسول عبر المسار العام /docs/*.json
      try {
        const [treeRes, netRes] = await Promise.all([
          fetch("/docs/project-tree.json", { cache: "no-cache" }),
          fetch("/docs/project-network.json", { cache: "no-cache" }),
        ]);

        if (treeRes.ok && netRes.ok) {
          const [tJson, nJson] = await Promise.all([treeRes.json(), netRes.json()]);
          if (tJson?.tree && nJson?.nodes) {
            parsedTree = tJson as ProjectTreeData;
            parsedNetwork = nJson as ProjectNetworkData;
          }
        }
      } catch {
        // المتابعة للتحميل الاحتياطي المباشر للوحدة عند عدم توفر المسار الثابت في الإنتاج
      }

      // 2) تحميل احتياطي ديناميكي كحزمة كسولة لضمان العمل في بيئة الإنتاج (dist)
      if (!parsedTree || !parsedNetwork) {
        const [treeModule, netModule] = await Promise.all([
          import("../../docs/project-tree.json"),
          import("../../docs/project-network.json"),
        ]);
        parsedTree = (treeModule.default || treeModule) as unknown as ProjectTreeData;
        parsedNetwork = (netModule.default || netModule) as unknown as ProjectNetworkData;
      }

      if (!parsedTree?.tree || !parsedNetwork?.nodes) {
        throw new Error("Invalid map structure");
      }

      setTreeData(parsedTree);
      setNetworkData(parsedNetwork);

      if (parsedNetwork.nodes.length > 0) {
        const topHub = [...parsedNetwork.nodes].sort((a, b) => b.in_degree - a.in_degree)[0];
        setSelectedNodeId((prev) => prev || topHub?.id || parsedNetwork!.nodes[0].id);
      }
    } catch {
      setError("الخريطة قيد الإنشاء، يرجى المحاولة لاحقاً");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMapData();
  }, [loadMapData]);

  // استخلاص كافة الملفات والمجلدات من الشجرة الهرمية
  const allFiles = useMemo<FlatFileItem[]>(() => {
    if (!treeData?.tree) return [];
    const collected: FlatFileItem[] = [];

    const walk = (node: TreeDirectoryNode, currentPath: string) => {
      const entries = Object.entries(node).sort(([aKey, aVal], [bKey, bVal]) => {
        const aIsFile = isTreeFileEntry(aVal);
        const bIsFile = isTreeFileEntry(bVal);
        if (aIsFile !== bIsFile) return aIsFile ? 1 : -1;
        return aKey.localeCompare(bKey);
      });

      for (const [key, value] of entries) {
        if (isTreeFileEntry(value)) {
          collected.push({
            ...value,
            name: key,
            folderPath: currentPath || "src",
          });
        } else if (value && typeof value === "object") {
          const nextPath = currentPath ? `${currentPath}/${key}` : key;
          walk(value as TreeDirectoryNode, nextPath);
        }
      }
    };

    walk(treeData.tree, "");
    return collected;
  }, [treeData]);

  // إعادة ضبط حد العرض عند تغير البحث أو الفلتر
  useEffect(() => {
    setVisibleLimit(100);
  }, [searchQuery, categoryFilter, protectedOnly]);

  // تطبيق البحث والفلتر على الملفات
  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allFiles.filter((file) => {
      if (categoryFilter !== "ALL" && file.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (protectedOnly && !file.is_protected) {
        return false;
      }
      if (!q) return true;
      return (
        file.path.toLowerCase().includes(q) ||
        file.name.toLowerCase().includes(q) ||
        file.ar.toLowerCase().includes(q) ||
        file.en.toLowerCase().includes(q) ||
        file.usage.toLowerCase().includes(q)
      );
    });
  }, [allFiles, searchQuery, categoryFilter, protectedOnly]);

  // شريحة الملفات المعروضة حالياً لتحسين الأداء (أول 100 ملف + تحميل المزيد)
  const paginatedFiles = useMemo(() => {
    return filteredFiles.slice(0, visibleLimit);
  }, [filteredFiles, visibleLimit]);

  const hasMoreFiles = filteredFiles.length > visibleLimit;

  // تجميع الملفات المعروضة في شجرة مجلدات
  const folderBranches = useMemo<FolderBranch[]>(() => {
    const map = new Map<string, FlatFileItem[]>();
    for (const file of paginatedFiles) {
      const existing = map.get(file.folderPath) || [];
      existing.push(file);
      map.set(file.folderPath, existing);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([folderPath, files]) => {
        const parts = folderPath.split("/");
        return {
          folderPath,
          folderName: folderPath,
          depth: Math.max(0, parts.length - 1),
          files,
        };
      });
  }, [paginatedFiles]);

  const isFiltering = Boolean(searchQuery.trim() || categoryFilter !== "ALL" || protectedOnly);

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders((prev) => ({
      ...prev,
      [folderPath]: !prev[folderPath],
    }));
  };

  const expandAllFolders = () => {
    const next: Record<string, boolean> = {};
    for (const branch of folderBranches) {
      next[branch.folderPath] = true;
    }
    setExpandedFolders(next);
  };

  const collapseAllFolders = () => {
    setExpandedFolders({});
  };

  // خرائط البحث السريع للشبكة والروابط
  const nodeById = useMemo(() => {
    const map = new Map<string, ProjectNetworkNode>();
    if (networkData?.nodes) {
      for (const n of networkData.nodes) {
        map.set(n.id, n);
      }
    }
    return map;
  }, [networkData]);

  // أعلى الملفات المحورية (Hub Files)
  const hubNodes = useMemo(() => {
    if (!networkData?.nodes) return [];
    const q = networkSearch.trim().toLowerCase();
    return [...networkData.nodes]
      .filter((n) => {
        if (!q) return true;
        return (
          n.id.toLowerCase().includes(q) ||
          n.name.toLowerCase().includes(q) ||
          n.label_ar.toLowerCase().includes(q) ||
          n.label_en.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.in_degree - a.in_degree);
  }, [networkData, networkSearch]);

  const selectedNode = selectedNodeId ? nodeById.get(selectedNodeId) || null : null;

  const selectedNodeEdges = useMemo(() => {
    if (!networkData?.edges || !selectedNodeId) {
      return { importsFrom: [] as ProjectNetworkEdge[], importedBy: [] as ProjectNetworkEdge[] };
    }
    const importsFrom = networkData.edges.filter((e) => e.source === selectedNodeId);
    const importedBy = networkData.edges.filter((e) => e.target === selectedNodeId);
    return { importsFrom, importedBy };
  }, [networkData, selectedNodeId]);

  const openNetworkForFile = (filePath: string) => {
    setSelectedNodeId(filePath);
    setIsNetworkModalOpen(true);
  };

  const handlePrintMap = () => {
    universalPrint("project-map-printable");
  };

  if (loading) {
    return (
      <div className="bg-[#0A192F] min-h-[420px] rounded-2xl border border-[#1E3A8A]/50 p-10 flex flex-col items-center justify-center gap-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#112240] border border-[#C9A227]/40 flex items-center justify-center">
          <Network className="w-6 h-6 text-[#C9A227] animate-pulse" />
        </div>
        <div>
          <p className="text-base font-black text-white">جاري تحميل الخريطة المستندية للنظام...</p>
          <p className="text-xs text-slate-400 mt-1">
            Loading System Documentary Tree &amp; Dependency Network
          </p>
        </div>
      </div>
    );
  }

  if (error || !treeData) {
    return (
      <div className="bg-[#0A192F] min-h-[360px] rounded-2xl border border-[#1E3A8A]/50 p-10 flex flex-col items-center justify-center gap-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-[#C9A227]" />
        </div>
        <div className="space-y-1">
          <p className="text-base font-black text-white">
            {error || "الخريطة قيد الإنشاء، يرجى المحاولة لاحقاً"}
          </p>
          <p className="text-xs text-slate-400">
            تعذر قراءة ملفات التوثيق في المسار /docs/. يمكنك إعادة المحاولة الآن.
          </p>
        </div>
        <button
          type="button"
          onClick={loadMapData}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] font-black text-sm hover:brightness-110 transition cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>إعادة المحاولة</span>
        </button>
      </div>
    );
  }

  const cats = treeData.metadata.categories || {};

  return (
    <div id="project-map-printable" dir="rtl" className="bg-[#0A192F] text-slate-100 rounded-2xl p-4 sm:p-6 border border-[#1E3A8A]/50 space-y-6 shadow-2xl">
      {/* الترويسة الرئيسية */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center shrink-0 shadow-lg">
            <GitBranch className="w-6 h-6 text-[#C9A227]" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2 flex-wrap">
              <span>🗺️ خريطة النظام المستندية | System Documentary Map</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-3">
              <span>توثيق هيكلي وشبكي كامل لملفات src/ باللغتين العربية والإنجليزية</span>
              <span className="text-[#C9A227] font-mono text-[11px]">
                v{treeData.metadata.version} • {treeData.metadata.generated_at.slice(0, 10)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print-hide">
          <button
            type="button"
            onClick={() => setIsNetworkModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] font-black text-xs sm:text-sm hover:brightness-110 transition cursor-pointer shadow-md"
          >
            <Network className="w-4 h-4" />
            <span>عرض الروابط</span>
          </button>

          <button
            type="button"
            onClick={handlePrintMap}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:text-white hover:border-[#C9A227]/50 font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#C9A227]" />
            <span>طباعة الخريطة</span>
          </button>

          <button
            type="button"
            onClick={loadMapData}
            className="p-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-[#C9A227] transition cursor-pointer"
            title="تحديث الخريطة"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* شريط المؤشرات الإحصائية العلوي (KPI Summary Bar) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4">
          <p className="text-[11px] font-bold text-slate-400">إجمالي الملفات</p>
          <p className="text-2xl font-black text-white tabular-nums mt-1">
            {treeData.metadata.total_files}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Total Files</p>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4">
          <p className="text-[11px] font-bold text-emerald-300">المكونات (Components)</p>
          <p className="text-2xl font-black text-emerald-400 tabular-nums mt-1">
            {cats.Component || 0}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">UI Modules</p>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4">
          <p className="text-[11px] font-bold text-purple-300">الصفحات (Pages)</p>
          <p className="text-2xl font-black text-purple-400 tabular-nums mt-1">
            {cats.Page || 0}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Routed Views</p>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4">
          <p className="text-[11px] font-bold text-blue-300">الخدمات (Services)</p>
          <p className="text-2xl font-black text-blue-400 tabular-nums mt-1">
            {cats.Service || 0}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Core &amp; APIs</p>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4">
          <p className="text-[11px] font-bold text-amber-300">الأدوات والإعدادات</p>
          <p className="text-2xl font-black text-amber-400 tabular-nums mt-1">
            {(cats.Util || 0) + (cats.Config || 0)}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Utils &amp; Config</p>
        </div>

        <div className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-4">
          <p className="text-[11px] font-bold text-[#C9A227]">إجمالي الروابط الشبكية</p>
          <p className="text-2xl font-black text-[#C9A227] tabular-nums mt-1">
            {treeData.metadata.total_edges}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">Import / Export Edges</p>
        </div>
      </div>

      {/* شريط البحث والفلترة */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center gap-3 print-hide">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الملف أو المسار أو الوصف العربي / الإنجليزي..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#C9A227]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Filter className="w-4 h-4 text-[#C9A227] absolute right-3 pointer-events-none" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="pr-9 pl-4 py-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-xs sm:text-sm font-bold text-slate-200 focus:outline-none focus:border-[#C9A227] cursor-pointer"
            >
              {CATEGORY_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setProtectedOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              protectedOnly
                ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>الملفات المحمية</span>
          </button>

          <button
            type="button"
            onClick={expandAllFolders}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-white text-xs font-bold transition cursor-pointer"
            title="فتح جميع المجلدات"
          >
            <ChevronsUpDown className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>فتح الكل</span>
          </button>

          <button
            type="button"
            onClick={collapseAllFolders}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-white text-xs font-bold transition cursor-pointer"
            title="طي جميع المجلدات"
          >
            <ChevronsDownUp className="w-3.5 h-3.5 text-slate-400" />
            <span>طي الكل</span>
          </button>
        </div>
      </div>

      {/* ملخص نتائج الفلترة */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1">
        <span>
          عرض <strong className="text-white tabular-nums">{paginatedFiles.length}</strong> من أصل{" "}
          <strong className="text-[#C9A227] tabular-nums">{filteredFiles.length}</strong> ملف مطابق
          {isFiltering && ` (الإجمالي الكلي: ${allFiles.length})`}
        </span>
        <span>
          عدد المجلدات المعروضة:{" "}
          <strong className="text-slate-200 tabular-nums">{folderBranches.length}</strong>
        </span>
      </div>

      {/* الشجرة التفاعلية للمجلدات والملفات */}
      {folderBranches.length === 0 ? (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-10 text-center space-y-2">
          <Layers className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-bold text-slate-300">لا توجد ملفات مطابقة لمعايير البحث الحالية</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setCategoryFilter("ALL");
              setProtectedOnly(false);
            }}
            className="px-4 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] text-xs font-black cursor-pointer"
          >
            إعادة ضبط الفلاتر
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {folderBranches.map((branch) => {
            const isOpen = isFiltering ? true : Boolean(expandedFolders[branch.folderPath]);
            return (
              <div
                key={branch.folderPath}
                className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleFolder(branch.folderPath)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-[#112240] hover:bg-[#1E3A8A]/30 transition cursor-pointer text-right"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-[#C9A227] shrink-0" />
                    ) : (
                      <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    {isOpen ? (
                      <FolderOpen className="w-4 h-4 text-[#C9A227] shrink-0" />
                    ) : (
                      <Folder className="w-4 h-4 text-blue-300 shrink-0" />
                    )}
                    <span dir="ltr" className="font-mono text-xs sm:text-sm font-bold text-white truncate">
                      {branch.folderName}/
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[11px] font-bold text-slate-300 tabular-nums shrink-0">
                    {branch.files.length} ملف
                  </span>
                </button>

                {isOpen && (
                  <div className="divide-y divide-[#1E3A8A]/40 border-t border-[#1E3A8A]/40">
                    {branch.files.map((file) => {
                      const importsCount = file.imports_from?.length || 0;
                      const importedByCount = file.imported_by_count || 0;
                      return (
                        <div
                          key={file.path}
                          onClick={() => openNetworkForFile(file.path)}
                          className="px-4 py-3 text-slate-200 hover:bg-[#1E3A8A]/30 transition cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <FileCode2 className="w-4 h-4 text-[#C9A227] shrink-0" />
                              <span dir="ltr" className="font-mono text-xs sm:text-sm font-black text-white">
                                {file.name}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-black ${getCategoryBadgeClass(
                                  file.category
                                )}`}
                              >
                                {file.category}
                              </span>
                              {file.is_protected && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                                  <Lock className="w-3 h-3" />
                                  <span>محمي</span>
                                </span>
                              )}
                              <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                                {file.lines} lines
                              </span>
                            </div>

                            <p className="text-xs text-slate-200 leading-relaxed">{file.ar}</p>
                            <p dir="ltr" className="text-[11px] text-slate-400 text-right sm:text-left leading-relaxed">
                              {file.en}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
                            <span
                              className="px-2.5 py-1 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[11px] font-bold text-slate-300 tabular-nums"
                              title="عدد الملفات المستوردة"
                            >
                              Imports: {importsCount}
                            </span>
                            <span
                              className="px-2.5 py-1 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[11px] font-bold text-[#C9A227] tabular-nums"
                              title="عدد الملفات المعتمدة على هذا الملف"
                            >
                              Refs: {importedByCount}
                            </span>
                            <span className="print-hide inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] text-[11px] font-bold">
                              <Network className="w-3.5 h-3.5" />
                              <span>روابط</span>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* زر تحميل المزيد لتحسين الأداء */}
      {hasMoreFiles && (
        <div className="flex justify-center pt-2 print-hide">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + 100)}
            className="px-6 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] font-black text-xs sm:text-sm hover:brightness-110 transition cursor-pointer shadow-lg"
          >
            تحميل المزيد ({filteredFiles.length - paginatedFiles.length} ملف متبقي)
          </button>
        </div>
      )}

      {/* نافذة عرض الشبكة والروابط (Network View Modal) */}
      {isNetworkModalOpen && networkData && (
        <div className="fixed inset-0 z-[90] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 print-hide">
          <div className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            {/* ترويسة النافذة */}
            <div className="bg-[#112240] border-b border-[#1E3A8A]/60 px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Network className="w-5 h-5 text-[#C9A227]" />
                <div>
                  <h3 className="text-base font-black text-white">
                    شبكة الاعتماديات والملفات المحورية (Dependency Network)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {networkData.metadata.total_nodes} عقدة • {networkData.metadata.total_edges} رابط استيراد/تصدير داخلي
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsNetworkModalOpen(false)}
                className="p-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* جسم النافذة: عمود الملفات المحورية + عمود تفاصيل الروابط */}
            <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
              {/* العمود الأيمن: قائمة Hub Files */}
              <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-l border-[#1E3A8A]/50 flex flex-col min-h-0 bg-[#0A192F]">
                <div className="p-3.5 border-b border-[#1E3A8A]/40 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#C9A227]">
                      الملفات المحورية (Hub Files)
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      أعلى {Math.min(hubNodes.length, 60)} من {hubNodes.length}
                    </span>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={networkSearch}
                      onChange={(e) => setNetworkSearch(e.target.value)}
                      placeholder="تصفية الملفات في الشبكة..."
                      className="w-full pr-8 pl-3 py-2 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[36vh] lg:max-h-none">
                  {hubNodes.slice(0, 60).map((node, idx) => {
                    const isHub = idx < 12 || node.in_degree >= 10;
                    const isSelected = selectedNodeId === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedNodeId(node.id)}
                        className={`w-full text-right p-3 rounded-xl transition cursor-pointer ${
                          isSelected
                            ? "bg-[#C9A227] text-[#0A192F] font-bold shadow-md"
                            : isHub
                            ? "bg-[#C9A227]/10 border border-[#C9A227]/50 text-slate-100 hover:bg-[#C9A227]/20"
                            : "bg-[#112240] border border-[#1E3A8A]/40 text-slate-200 hover:bg-[#1E3A8A]/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span dir="ltr" className="font-mono text-xs font-black truncate">
                            {node.name}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-md tabular-nums shrink-0 ${
                              isSelected
                                ? "bg-[#0A192F] text-[#C9A227]"
                                : "bg-[#0A192F]/80 text-[#C9A227]"
                            }`}
                          >
                            {node.in_degree} وارد • {node.out_degree} صادر
                          </span>
                        </div>
                        <p
                          dir="ltr"
                          className={`text-[10px] font-mono truncate mt-0.5 ${
                            isSelected ? "text-[#0A192F]/80" : "text-slate-400"
                          }`}
                        >
                          {node.id}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* العمود الأيسر: تفاصيل Imports From و Imported By */}
              <div className="lg:col-span-7 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#0A192F]">
                {selectedNode ? (
                  <>
                    <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileCode2 className="w-5 h-5 text-[#C9A227] shrink-0" />
                          <span dir="ltr" className="font-mono text-sm font-black text-white truncate">
                            {selectedNode.id}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[11px] font-black ${getCategoryBadgeClass(
                            selectedNode.category
                          )}`}
                        >
                          {selectedNode.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">{selectedNode.label_ar}</p>
                      <p dir="ltr" className="text-[11px] text-slate-400 text-right sm:text-left">
                        {selectedNode.label_en}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-300">
                        <span>الاستخدام: {selectedNode.usage}</span>
                        <span className="font-mono text-[#C9A227]">{selectedNode.lines} سطر</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* يستورد من (Imports From) */}
                      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-blue-300 flex items-center gap-1.5">
                            <ArrowUpRight className="w-4 h-4" />
                            <span>يستورد من (Imports From)</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#0A192F] text-xs font-black text-blue-300 tabular-nums">
                            {selectedNodeEdges.importsFrom.length}
                          </span>
                        </div>
                        {selectedNodeEdges.importsFrom.length === 0 ? (
                          <p className="text-xs text-slate-500 py-4 text-center">
                            لا يعتمد على ملفات داخلية أخرى.
                          </p>
                        ) : (
                          <div className="space-y-1.5 max-h-64 overflow-y-auto">
                            {selectedNodeEdges.importsFrom.map((edge, index) => {
                              const targetNode = nodeById.get(edge.target);
                              return (
                                <button
                                  key={`${edge.target}-${index}`}
                                  type="button"
                                  onClick={() => setSelectedNodeId(edge.target)}
                                  className="w-full text-right p-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 text-slate-200 hover:bg-[#1E3A8A]/30 transition cursor-pointer"
                                >
                                  <p dir="ltr" className="font-mono text-xs font-bold text-white truncate">
                                    {targetNode?.name || edge.target}
                                  </p>
                                  <p dir="ltr" className="font-mono text-[10px] text-slate-400 truncate">
                                    {edge.target}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* مُستورد بواسطة (Imported By) */}
                      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                            <ArrowDownLeft className="w-4 h-4" />
                            <span>مُستورد بواسطة (Imported By)</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#0A192F] text-xs font-black text-emerald-300 tabular-nums">
                            {selectedNodeEdges.importedBy.length}
                          </span>
                        </div>
                        {selectedNodeEdges.importedBy.length === 0 ? (
                          <p className="text-xs text-slate-500 py-4 text-center">
                            ملف طرفي غير مستورد في ملفات أخرى.
                          </p>
                        ) : (
                          <div className="space-y-1.5 max-h-64 overflow-y-auto">
                            {selectedNodeEdges.importedBy.map((edge, index) => {
                              const sourceNode = nodeById.get(edge.source);
                              return (
                                <button
                                  key={`${edge.source}-${index}`}
                                  type="button"
                                  onClick={() => setSelectedNodeId(edge.source)}
                                  className="w-full text-right p-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 text-slate-200 hover:bg-[#1E3A8A]/30 transition cursor-pointer"
                                >
                                  <p dir="ltr" className="font-mono text-xs font-bold text-white truncate">
                                    {sourceNode?.name || edge.source}
                                  </p>
                                  <p dir="ltr" className="font-mono text-[10px] text-slate-400 truncate">
                                    {edge.source}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-400 text-center py-10">
                    اختر ملفاً من القائمة لعرض ارتباطاته الشبكية.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectMapViewer;
