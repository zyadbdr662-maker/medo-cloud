import React, { useState, useEffect } from "react";
import CryptoJS from "crypto-js";
import { Lock, Eye, EyeOff, ShieldCheck, AlertTriangle, CheckCircle2, RefreshCw, ArrowRight } from "lucide-react";
import { AdminPortalSecurityService } from "../services/adminPortalSecurityService";
import { soundService } from "../services/notificationSoundService";

interface SovereignAdminGuardViewProps {
  onUnlockSuccess: () => void;
  onBackToHome?: () => void;
  initialMode?: "RESTRICTED" | "SOVEREIGN_LOGIN";
  onOpenSaaSRegistration?: () => void;
}

const LOCKOUT_KEY = "medo_sovereign_lockout_until";
const FAILED_ATTEMPTS_KEY = "medo_sovereign_failed_attempts";
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 دقيقة قفل

export const SovereignAdminGuardView: React.FC<SovereignAdminGuardViewProps> = ({
  onUnlockSuccess,
  onBackToHome,
}) => {
  const [adminEmail, setAdminEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [lockoutRemainingSeconds, setLockoutRemainingSeconds] = useState<number>(0);

  const checkLockout = () => {
    try {
      const lockoutUntil = parseInt(localStorage.getItem(LOCKOUT_KEY) || "0", 10);
      const now = Date.now();
      if (lockoutUntil > now) {
        setLockoutRemainingSeconds(Math.ceil((lockoutUntil - now) / 1000));
        return true;
      } else {
        setLockoutRemainingSeconds(0);
        return false;
      }
    } catch {
      return false;
    }
  };

  useEffect(() => {
    checkLockout();
    const interval = setInterval(checkLockout, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || lockoutRemainingSeconds > 0) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (!adminEmail.trim() || !password.trim()) {
      setErrorMessage("يرجى إدخال بيانات الدخول السيادية.");
      return;
    }

    setIsSubmitting(true);

    try {
      // تشفير كلمة المرور للتدقيق
      const passwordHash = CryptoJS.SHA256(password.trim()).toString();
      
      const result = await AdminPortalSecurityService.verifyMasterPassword(password.trim());

      if (result.success) {
        localStorage.removeItem(FAILED_ATTEMPTS_KEY);
        localStorage.removeItem(LOCKOUT_KEY);
        setSuccessMessage("✅ تم التحقق السيادي. أهلاً بك أ. بدر عايض محمد.");
        soundService.playSound("ROYAL_BANK_CHIME");
        setTimeout(onUnlockSuccess, 700);
      } else {
        let currentFails = parseInt(localStorage.getItem(FAILED_ATTEMPTS_KEY) || "0", 10) + 1;
        localStorage.setItem(FAILED_ATTEMPTS_KEY, currentFails.toString());

        if (currentFails >= 3) {
          localStorage.setItem(LOCKOUT_KEY, (Date.now() + LOCKOUT_DURATION_MS).toString());
          setErrorMessage("🚨 تم تعطيل البوابة لمدة 15 دقيقة.");
        } else {
          setErrorMessage("بيانات الدخول غير صحيحة.");
        }
      }
    } catch (err: any) {
      setErrorMessage("خطأ أمني.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLockedOut = lockoutRemainingSeconds > 0;

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-100 flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-md bg-[#0B192C] border border-[#1E3A5F] rounded-3xl p-8 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between pb-6 border-b border-[#1E3A5F] mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0A6ED1] to-[#0854A0] flex items-center justify-center">
              <ShieldCheck className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">بوابة الإدارة السيادية</h2>
              <p className="text-xs text-slate-400">Master Console - MeDo ERP</p>
            </div>
          </div>
          {onBackToHome && (
            <button type="button" onClick={onBackToHome} className="p-2 rounded-xl bg-[#112240] text-slate-400 hover:text-white">
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {errorMessage && <div className="mb-5 p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs">{errorMessage}</div>}
        
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <input
            type="text"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="اسم المستخدم السيادي"
            className="w-full bg-[#112240] border border-[#1E3A5F] rounded-xl px-4 py-3 text-sm outline-none"
            required
          />
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور السيادية"
              className="w-full bg-[#112240] border border-[#1E3A5F] rounded-xl px-4 py-3 text-sm outline-none"
              required
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute left-3 top-3.5 text-slate-400">
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <button type="submit" disabled={isSubmitting || isLockedOut} className="w-full py-3 bg-[#0A6ED1] hover:bg-[#0854A0] rounded-xl font-bold text-sm transition-all disabled:opacity-50">
            {isSubmitting ? "جاري التحقق..." : "دخول سيادي"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#1E3A5F] text-center text-[10px] text-slate-500">
          حصري للمالك (أ. بدر عايض محمد)
        </div>
      </div>
    </div>
  );
};

