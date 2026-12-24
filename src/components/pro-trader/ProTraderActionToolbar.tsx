import React from 'react';

export interface ProTraderActionToolbarProps {
  onAdd: () => void;
  onEdit: () => void;
  onPrint: () => void;
  onDelete: () => void;
  hasSelection: boolean;
  disableAdd?: boolean;
  disableEdit?: boolean;
  disableDelete?: boolean;
  busy?: boolean;
}

export const ProTraderActionToolbar: React.FC<ProTraderActionToolbarProps> = ({
  onAdd,
  onEdit,
  onPrint,
  onDelete,
  hasSelection,
  disableAdd = false,
  disableEdit = false,
  disableDelete = false,
  busy = false,
}) => {
  return (
    <div
      className="flex flex-wrap items-center gap-2 mb-3 bg-[#112240] border border-[#C9A227]/30 rounded-xl p-2.5"
      dir="rtl"
    >
      <button
        type="button"
        disabled={disableAdd || busy}
        onClick={() => onAdd()}
        className="flex-1 min-w-[78px] px-3 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 disabled:opacity-45 font-bold text-xs cursor-pointer transition-colors"
      >
        ➕ إضافة
      </button>
      <button
        type="button"
        disabled={disableEdit || busy}
        onClick={() => onEdit()}
        className={`flex-1 min-w-[78px] px-3 py-2 rounded-lg border font-bold text-xs cursor-pointer transition-colors disabled:opacity-45 ${
          hasSelection
            ? 'bg-[#0A192F] border-[#C9A227] text-[#C9A227] hover:bg-[#C9A227]/15'
            : 'bg-[#0A192F]/70 border-[#C9A227]/35 text-slate-300 hover:border-[#C9A227]/60'
        }`}
      >
        ✏️ تعديل
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onPrint()}
        className="flex-1 min-w-[78px] px-3 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-white hover:border-[#C9A227] disabled:opacity-45 font-bold text-xs cursor-pointer transition-colors"
      >
        🖨️ طباعة
      </button>
      <button
        type="button"
        disabled={disableDelete || busy}
        onClick={() => onDelete()}
        className={`flex-1 min-w-[78px] px-3 py-2 rounded-lg border font-bold text-xs cursor-pointer transition-colors disabled:opacity-45 ${
          hasSelection
            ? 'bg-red-950/70 border-red-400/70 text-red-200 hover:bg-red-900/70'
            : 'bg-[#0A192F]/70 border-red-400/30 text-red-300/80 hover:border-red-400/60'
        }`}
      >
        🗑️ حذف
      </button>
    </div>
  );
};

export interface ProTraderDeleteConfirmBarProps {
  label: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ProTraderDeleteConfirmBar: React.FC<ProTraderDeleteConfirmBarProps> = ({
  label,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <div
      dir="rtl"
      className="mb-3 bg-red-950/80 border border-red-400/60 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
    >
      <p className="text-red-100 font-semibold">
        تأكيد حذف السجل المحدد: <span className="text-[#C9A227]">{label}</span>
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => onConfirm()}
          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold cursor-pointer disabled:opacity-50"
        >
          {busy ? 'جاري الحذف...' : 'تأكيد الحذف'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onCancel()}
          className="px-3 py-1.5 rounded-lg bg-[#112240] border border-slate-500/50 text-slate-200 hover:bg-[#0A192F] font-semibold cursor-pointer"
        >
          إلغاء
        </button>
      </div>
    </div>
  );
};

export interface ProTraderParentModalProps {
  isOpen: boolean;
  title: string;
  tenantSlug: string;
  branchId?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const ProTraderParentModal: React.FC<ProTraderParentModalProps> = ({
  isOpen,
  title,
  tenantSlug,
  branchId,
  onClose,
  children,
}) => {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A192F] flex flex-col font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
      data-tenant-slug={tenantSlug}
      data-branch-id={branchId || ''}
      data-app-mode="1"
    >
      <div className="shrink-0 bg-[#112240] border-b border-[#C9A227]/40 px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-[#C9A227] truncate">
            {title}
          </h2>
          <p className="text-[10px] text-slate-300 font-mono truncate" dir="ltr">
            tenant={tenantSlug || '-'}
            {branchId ? ` • branch=${branchId}` : ''}
            {' • app_mode=1'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onClose()}
          className="shrink-0 px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 text-xs font-bold cursor-pointer"
        >
          ✕ إغلاق وتحديث
        </button>
      </div>
      <div
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-[#0A192F] p-2 sm:p-4"
        style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
      >
        {children}
      </div>
    </div>
  );
};
