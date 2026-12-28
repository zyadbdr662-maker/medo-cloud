import React, { useState } from 'react';
import { 
  LayoutDashboard, Users, FileText, Settings, 
  Bell, Search, LogOut, Menu, X, ShieldCheck 
} from 'lucide-react';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  return (
    // الخلفية الرئيسية للنظام (كحلي داكن)
    <div className="flex min-h-screen w-full bg-[#0A192F] overflow-x-hidden overflow-y-auto" style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }} dir="rtl">
      
      {/* 1. الشريط الجانبي (Sidebar) - Dark Mode */}
      <aside className={`bg-[#112240] border-l border-[#1E3A8A]/50 transition-all duration-300 flex flex-col ${isSidebarOpen ? 'w-64' : 'w-20'}`}>
        {/* الشعار */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-[#1E3A8A]/50">
          {isSidebarOpen && <span className="font-bold text-xl text-blue-400">yemen-soft</span>}
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-[#1E3A8A]/40 rounded-lg text-slate-400 transition-colors">
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* روابط التنقل */}
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto" style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}>
          <NavItem icon={<LayoutDashboard size={20} />} label="الرئيسية" active />
          <NavItem icon={<Users size={20} />} label="العملاء والموردين" />
          <NavItem icon={<FileText size={20} />} label="الفواتير والمستندات" />
          <NavItem icon={<ShieldCheck size={20} />} label="الأصول الثابتة" />
          <NavItem icon={<Settings size={20} />} label="الإعدادات" />
        </nav>

        {/* زر الخروج */}
        <div className="p-4 border-t border-[#1E3A8A]/50">
          <button className="flex items-center gap-3 w-full p-3 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
            <LogOut size={20} />
            {isSidebarOpen && <span className="font-semibold">تسجيل الخروج</span>}
          </button>
        </div>
      </aside>

      {/* 2. المنطقة اليمنى (المحتوى) */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* الشريط العلوي النظيف (Header) - Dark Mode */}
        <header className="h-16 bg-[#112240] border-b border-[#1E3A8A]/50 flex items-center justify-between px-6 shrink-0">
          {/* البحث */}
          <div className="relative w-96">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="ابحث عن عميل، فاتورة، أو حساب..." 
              className="w-full pl-4 pr-10 py-2 bg-[#0A192F] border border-[#1E3A8A]/50 text-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm outline-none transition-all placeholder:text-slate-500"
            />
          </div>

          {/* الإشعارات والمستخدم */}
          <div className="flex items-center gap-4">
            <button className="relative p-2 text-slate-400 hover:text-white hover:bg-[#1E3A8A]/40 rounded-full transition-colors">
              <Bell size={20} />
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-[#112240]"></span>
            </button>
            <div className="flex items-center gap-3 border-r border-[#1E3A8A]/50 pr-4">
              <div className="text-left hidden md:block">
                <p className="text-sm font-bold text-slate-200">أ. بدر</p>
                <p className="text-xs text-slate-400">مدير النظام</p>
              </div>
              <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold shadow-lg shadow-blue-900/50">
                ب
              </div>
            </div>
          </div>
        </header>

        {/* محتوى الصفحة (يتم وضع شاشاتك هنا) */}
        <main className="flex-1 overflow-y-auto p-6" style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}>
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

// مكون مساعد لأزرار القائمة الجانبية - Dark Mode
function NavItem({ icon, label, active = false }: { icon: React.ReactNode, label: string, active?: boolean }) {
  return (
    <button className={`flex items-center gap-3 w-full p-3 rounded-lg transition-colors ${
      active 
        ? 'bg-[#1E3A8A]/60 text-blue-400 font-bold border-r-4 border-blue-500' 
        : 'text-slate-400 hover:bg-[#1E3A8A]/30 hover:text-slate-100'
    }`}>
      {icon}
      <span className="text-sm">{label}</span>
    </button>
  );
}
