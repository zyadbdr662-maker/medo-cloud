import React, { useState } from "react";
import { KeyRound, Lock, LogIn, Pill, ShieldCheck, User, UserPlus } from "lucide-react";
import { hashPassword, isHashedPassword, verifyPassword } from "../../utils/encryption";

export interface PharmacyUserAccount {
  id: string;
  username: string;
  password: string;
  displayName: string;
  role: "ADMIN" | "PHARMACIST";
}

interface PharmacyAuthGateProps {
  activeSlug: string;
  pharmacyName: string;
  children: (authContext: {
    currentUser: PharmacyUserAccount;
    users: PharmacyUserAccount[];
    logout: () => void;
    saveUsers: (nextUsers: PharmacyUserAccount[]) => void;
  }) => React.ReactNode;
}

const DEFAULT_USERS: PharmacyUserAccount[] = [
  {
    id: "admin-1",
    username: "admin",
    password: "1234",
    displayName: "مدير المنشأة",
    role: "ADMIN",
  },
];

export function getPharmacyUsersStorageKey(activeSlug: string) {
  return `medo_pharmacy_users_${activeSlug}`;
}

export function getPharmacySessionStorageKey(activeSlug: string) {
  return `medo_pharmacy_session_${activeSlug}`;
}

export const PharmacyAuthGate: React.FC<PharmacyAuthGateProps> = ({
  activeSlug,
  pharmacyName,
  children,
}) => {
  const usersKey = getPharmacyUsersStorageKey(activeSlug);
  const sessionKey = getPharmacySessionStorageKey(activeSlug);

  const [users, setUsers] = useState<PharmacyUserAccount[]>(() => {
    if (typeof window === "undefined") return DEFAULT_USERS;
    try {
      const raw = localStorage.getItem(usersKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      localStorage.setItem(usersKey, JSON.stringify(DEFAULT_USERS));
      return DEFAULT_USERS;
    } catch {
      return DEFAULT_USERS;
    }
  });

  const [currentUser, setCurrentUser] = useState<PharmacyUserAccount | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem(sessionKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showRegisterStaff, setShowRegisterStaff] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const saveUsers = (nextUsers: PharmacyUserAccount[]) => {
    setUsers(nextUsers);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(usersKey, JSON.stringify(nextUsers));
      } catch {
        // Ignore quota errors
      }
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const cleanUser = username.trim().toLowerCase();
    const matched = users.find(
      (u) => u.username.trim().toLowerCase() === cleanUser && verifyPassword(password, u.password)
    );

    if (!matched) {
      setLoginError("اسم المستخدم أو كلمة المرور غير صحيحة.");
      return;
    }

    let effectiveUser = matched;
    if (!isHashedPassword(matched.password)) {
      const upgradedHash = hashPassword(password);
      effectiveUser = { ...matched, password: upgradedHash };
      saveUsers(users.map((u) => (u.id === matched.id ? effectiveUser : u)));
    }

    setCurrentUser(effectiveUser);
    setPassword("");
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(sessionKey, JSON.stringify(effectiveUser));
      } catch {
        // Ignore session errors
      }
    }
  };

  const handleAddFirstStaff = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const uName = newUsername.trim();
    const dName = newDisplayName.trim() || uName;
    if (!uName || !newPassword) {
      setLoginError("يرجى إدخال اسم المستخدم وكلمة المرور.");
      return;
    }
    if (users.some((u) => u.username.toLowerCase() === uName.toLowerCase())) {
      setLoginError("اسم المستخدم موجود مسبقاً.");
      return;
    }
    const created: PharmacyUserAccount = {
      id: `user-${Date.now()}`,
      username: uName,
      password: hashPassword(newPassword),
      displayName: dName,
      role: "PHARMACIST",
    };
    const next = [...users, created];
    saveUsers(next);
    setCurrentUser(created);
    setShowRegisterStaff(false);
    setNewDisplayName("");
    setNewUsername("");
    setNewPassword("");
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(sessionKey, JSON.stringify(created));
      } catch {
        // Ignore
      }
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setPassword("");
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(sessionKey);
      } catch {
        // Ignore
      }
    }
  };

  if (currentUser) {
    return <>{children({ currentUser, users, logout: handleLogout, saveUsers })}</>;
  }

  return (
    <div
      dir="rtl"
      className="h-dvh w-full overflow-y-auto overflow-x-hidden touch-pan-y [-webkit-overflow-scrolling:touch] bg-[#0A192F] text-slate-100 flex flex-col p-4"
    >
      <div className="w-full max-w-md bg-[#112240] border border-[#1E3A8A]/80 rounded-2xl p-6 md:p-8 shadow-2xl space-y-6 my-auto mx-auto">
        {/* Welcome Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-[#0A192F] border border-[#C9A227]/60 flex items-center justify-center mx-auto">
            <Pill className="w-8 h-8 text-[#C9A227]" />
          </div>
          <div>
            <span className="inline-block text-[11px] font-mono px-2.5 py-0.5 rounded bg-[#0A192F] border border-[#1E3A8A] text-[#C9A227] mb-2">
              {activeSlug}
            </span>
            <h1 className="text-xl md:text-2xl font-bold text-white">
              مرحباً بكم في {pharmacyName}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              بوابة الدخول الآمنة لنظام إدارة المنشأة ونقطة البيع السحابية
            </p>
          </div>
        </div>

        {loginError && (
          <div className="bg-red-500/15 border border-red-500/50 rounded-lg px-3.5 py-2.5 text-xs text-red-200 font-medium text-center">
            {loginError}
          </div>
        )}

        {!showRegisterStaff ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">اسم المستخدم</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">كلمة المرور</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-3 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>دخول إلى نظام المنشأة</span>
            </button>

            <div className="bg-[#0A192F]/80 border border-[#1E3A8A]/50 rounded-lg p-3 text-[11px] text-slate-300 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-200">بيانات الدخول الافتراضية للمدير:</p>
                <p className="font-mono text-[#C9A227] mt-0.5">
                  المستخدم: admin | كلمة المرور: 1234
                </p>
                <p className="text-slate-400 mt-0.5">يمكنك تغيير كلمة المرور أو إضافة موظفين من تبويب الإعدادات.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setLoginError(null);
                setShowRegisterStaff(true);
              }}
              className="w-full py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>إنشاء حساب مستخدم جديد</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleAddFirstStaff} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">الاسم الكامل للمستخدم</label>
              <input
                type="text"
                required
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="أ. محمد المدير"
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">اسم المستخدم للدخول</label>
              <input
                type="text"
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="pharmacist1"
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">كلمة المرور</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs"
              >
                حفظ ودخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginError(null);
                  setShowRegisterStaff(false);
                }}
                className="px-4 py-2.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
              >
                رجوع
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default PharmacyAuthGate;
