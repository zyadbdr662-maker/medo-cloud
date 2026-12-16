import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import { UserPlus, Users, Mail, Shield, X, AlertCircle, CheckCircle2 } from "lucide-react";
import { deductPoints, FUE_POINTS_COST, INSUFFICIENT_POINTS_MESSAGE } from "../services/fuePointsService";
import { UnifiedUsersRolesView } from "../components/UnifiedUsersRolesView";

export const TeamManagementView: React.FC = () => {
  return <UnifiedUsersRolesView initialTab="USERS" />;
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // حالة النافذة المنبثقة
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // حقول الموظف الجديد
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("ACCOUNTANT");

  const currentTenant = new URLSearchParams(window.location.search).get("tenant") || localStorage.getItem("medo_active_tenant_slug") || "medo-tech";

  const fetchUsers = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("tenant_users")
      .select("*")
      .eq("tenant_slug", currentTenant);
      
    if (data) setUsers(data);
    setIsLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, [currentTenant]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const canDeduct = await deductPoints(currentTenant, FUE_POINTS_COST.ADD_EMPLOYEE, "إضافة موظف");
      if (!canDeduct) {
        setErrorMsg(INSUFFICIENT_POINTS_MESSAGE);
        setIsSubmitting(false);
        return;
      }

      const { data, error } = await supabase.functions.invoke('add-team-member', {
        body: {
          tenant_slug: currentTenant,
          name: newName,
          email: newEmail.trim().toLowerCase(),
          password: newPassword,
          role: newRole
        }
      });

      if (error) {
        const errorContext = await error.context?.json();
        throw new Error(errorContext?.error || error.message);
      }
      if (data?.error) throw new Error(data.error);

      setSuccessMsg("تم إضافة الموظف بنجاح!");
      setNewName(""); setNewEmail(""); setNewPassword("");
      
      // تحديث الجدول وإغلاق النافذة بعد ثانيتين
      fetchUsers();
      setTimeout(() => {
        setIsModalOpen(false);
        setSuccessMsg("");
      }, 2000);

    } catch (err: any) {
      setErrorMsg(err.message || "حدث خطأ أثناء إضافة الموظف");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-6 relative" dir="rtl">
      
      {/* الترويسة */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-400" />
            إدارة فريق المنشأة
          </h2>
          <p className="text-sm text-slate-400 mt-1">الشركة الحالية: <span className="font-mono text-amber-400">{currentTenant}</span></p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition-colors cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          إضافة موظف جديد
        </button>
      </div>

      {/* قائمة الموظفين */}
      {isLoading ? (
        <div className="text-center text-slate-400 py-10">جاري تحميل بيانات الفريق...</div>
      ) : users.length === 0 ? (
        <div className="text-center text-slate-400 py-10 bg-slate-950 rounded-xl border border-slate-800">
          لا يوجد موظفون مسجلون في هذه المنشأة حتى الآن.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {users.map((user) => (
            <div key={user.id} className="bg-slate-950 border border-slate-800 p-4 rounded-xl flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div className="space-y-1 w-full overflow-hidden">
                <h3 className="font-bold text-white truncate">{user.name || "مستخدم بدون اسم"}</h3>
                <p className="text-xs text-slate-400 flex items-center gap-1.5 truncate">
                  <Mail className="w-3.5 h-3.5" />
                  {user.email}
                </p>
                <span className="inline-block mt-2 px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-bold rounded">
                  {user.role}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* النافذة المنبثقة (Modal) لإضافة موظف */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3 mb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                إضافة موظف جديد
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-start gap-2 text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
              {successMsg && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-start gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label className="font-bold text-slate-300 block mb-1">اسم الموظف</label>
                <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} required className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-emerald-500" />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">البريد الإلكتروني</label>
                <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required dir="ltr" className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-emerald-500 font-mono" />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">كلمة المرور المؤقتة</label>
                <input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required dir="ltr" minLength={6} className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-emerald-500 font-mono" />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">الدور الوظيفي</label>
                <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-emerald-500">
                  <option value="TENANT_ADMIN">مدير المنشأة</option>
                  <option value="ACCOUNTANT">محاسب</option>
                  <option value="CASHIER">كاشير / مبيعات</option>
                  <option value="DATA_ENTRY">مدخل بيانات / مشتريات</option>
                  <option value="AUDITOR">مراجع مالي</option>
                </select>
              </div>

              <div className="pt-3 flex gap-2">
                <button type="submit" disabled={isSubmitting} className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg transition disabled:opacity-50">
                  {isSubmitting ? "جاري الإضافة..." : "إضافة الموظف"}
                </button>
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition">
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
