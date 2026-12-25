import React, { useEffect, useRef, useState } from 'react';
import { PRO_TRADER_CONFIG } from '../../config/proTraderPackageConfig';
import { importProTraderBackup } from '../../services/proTraderBackupService';

export interface ProTraderMoreMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onAction: (action: string) => void;
  onShowLogin?: () => void;
  tenantSlug: string;
  branchId: string;
}

export const ProTraderMoreMenu: React.FC<ProTraderMoreMenuProps> = ({
  isOpen,
  onClose,
  onAction,
  onShowLogin,
  tenantSlug,
  branchId,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restoring, setRestoring] = useState<boolean>(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectItem = (action: string) => {
    try {
      onAction(action);
    } catch (err) {
      console.error('[ProTraderMoreMenu] action handler error:', err);
    } finally {
      onClose();
    }
  };

  const handleRestoreFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setRestoring(true);
    setRestoreMsg('جاري استرجاع النسخة...');
    const res = await importProTraderBackup(file, tenantSlug);
    setRestoring(false);
    if (res.success) {
      const count = typeof res.count === 'number' ? res.count : 0;
      setRestoreMsg(`✅ تم استيراد ${count} سجل`);
    } else {
      setRestoreMsg(`❌ ${res.error || 'فشل الاسترجاع'}`);
    }
  };

  return (
    <div
      ref={menuRef}
      dir="rtl"
      role="menu"
      aria-label="قائمة المزيد"
      data-tenant={tenantSlug}
      data-branch={branchId}
      className="fixed top-14 left-4 w-72 max-w-[90vw] max-h-[85vh] overflow-y-auto bg-[#112240] border border-[#C9A227]/30 rounded-lg shadow-xl z-50 font-['Cairo','Tajawal',sans-serif]"
      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
    >
      <div className="px-3.5 py-2.5 bg-[#0A192F] border-b border-[#C9A227]/25 flex items-center justify-between">
        <span className="text-xs font-bold text-[#C9A227]">المزيد من الإجراءات</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق القائمة"
          className="text-slate-300 hover:text-[#C9A227] text-xs px-1.5 py-0.5 rounded cursor-pointer"
        >
          ✕
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".BADR,.badr"
        onChange={(e) => void handleRestoreFileChange(e)}
        className="hidden"
      />

      {restoreMsg && (
        <div className="px-3.5 py-2 bg-[#0A192F] border-b border-[#C9A227]/25 text-[11px] font-bold text-[#C9A227]">
          {restoreMsg}
        </div>
      )}

      <ul className="py-1.5 divide-y divide-slate-700/40">
        {PRO_TRADER_CONFIG.moreMenuItems.map((item) => {
          const isLogout = item.action === 'logout';
          const isRestore = item.action === 'restore_backup';
          return (
            <li key={item.id}>
              <button
                type="button"
                role="menuitem"
                disabled={isRestore && restoring}
                onClick={() => {
                  if (isRestore && fileInputRef.current) {
                    fileInputRef.current.click();
                  } else {
                    handleSelectItem(item.action);
                  }
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-right text-sm font-semibold hover:bg-[#0A192F]/60 transition-colors cursor-pointer disabled:opacity-50 ${
                  isLogout ? 'text-red-300 hover:text-red-200' : 'text-white'
                }`}
              >
                <span className="text-[#C9A227] text-base shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="truncate">
                  {isRestore && restoring ? 'جاري الاسترجاع...' : item.labelAr}
                </span>
              </button>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelectItem('settings')}
            className="w-full min-h-[48px] flex items-center gap-3 px-4 py-2.5 text-right text-sm font-bold text-[#C9A227] hover:bg-[#C9A227]/10 transition-colors cursor-pointer"
          >
            <span className="text-base shrink-0" aria-hidden="true">
              ⚙️
            </span>
            <span className="truncate">الإعدادات</span>
          </button>
        </li>
        {onShowLogin && (
          <li>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                try {
                  localStorage.removeItem('pro_trader_authenticated');
                  localStorage.removeItem('pro_trader_hide_login');
                  sessionStorage.removeItem('pro_trader_authenticated');
                } catch {
                  // ignore storage errors
                }
                onClose();
                onShowLogin();
              }}
              className="w-full min-h-[48px] flex items-center gap-3 px-4 py-2.5 text-right text-sm font-bold text-[#C9A227] hover:bg-[#C9A227]/10 transition-colors cursor-pointer"
            >
              <span className="text-base shrink-0" aria-hidden="true">
                🔐
              </span>
              <span className="truncate">إظهار شاشة الدخول</span>
            </button>
          </li>
        )}
        <li>
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelectItem('lock_screen')}
            className="w-full min-h-[48px] flex items-center gap-3 px-4 py-2.5 text-right text-sm font-bold text-[#C9A227] hover:bg-[#C9A227]/10 transition-colors cursor-pointer"
          >
            <span className="text-base shrink-0" aria-hidden="true">
              🔒
            </span>
            <span className="truncate">قفل الشاشة</span>
          </button>
        </li>
        <li>
          <a
            href="/download"
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            className="w-full min-h-[48px] flex items-center gap-3 px-4 py-2.5 text-right text-sm font-bold text-[#C9A227] hover:bg-[#C9A227]/10 transition-colors cursor-pointer"
          >
            <span className="text-base shrink-0" aria-hidden="true">
              📱
            </span>
            <span className="truncate">تحميل التطبيق</span>
          </a>
        </li>
      </ul>
    </div>
  );
};

export interface ProTraderMoreMenuButtonProps {
  onAction: (action: string) => void;
  onShowLogin?: () => void;
  tenantSlug: string;
  branchId: string;
}

export const ProTraderMoreMenuButton: React.FC<ProTraderMoreMenuButtonProps> = ({
  onAction,
  onShowLogin,
  tenantSlug,
  branchId,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="المزيد"
        aria-expanded={isOpen}
        className="w-9 h-9 rounded-lg bg-[#112240] border border-[#C9A227]/30 hover:border-[#C9A227] text-[#C9A227] flex items-center justify-center text-lg font-bold transition-colors cursor-pointer"
      >
        ⋮
      </button>
      <ProTraderMoreMenu
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onAction={onAction}
        onShowLogin={onShowLogin}
        tenantSlug={tenantSlug}
        branchId={branchId}
      />
    </div>
  );
};

export default ProTraderMoreMenu;
