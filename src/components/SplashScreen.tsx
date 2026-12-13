import React from "react";

export const SplashScreen: React.FC = () => {
  return (
    <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-[#0A192F] animate-fadeIn" dir="rtl">
      <div className="flex flex-col items-center animate-pulse duration-1000">
        {/* شعار الشركة الأم MeDo Tech */}
        <img
          src="/medo-tech-logo.png"
          alt="MeDo Tech"
          className="w-32 h-32 object-contain mb-6 drop-shadow-[0_0_15px_rgba(201,162,39,0.5)]"
        />

        {/* شعار MeDo Cloud */}
        <img
          src="/medo-cloud-logo.png"
          alt="MeDo Cloud"
          className="w-48 h-auto object-contain mb-4"
        />

        <h2 className="text-[#C9A227] text-xl font-bold tracking-widest mt-2">MeDo Cloud Badr</h2>
        <p className="text-slate-400 text-sm mt-1">SAP Fiori Integrated</p>
      </div>

      {/* حقوق النشر */}
      <div className="absolute bottom-8 text-center w-full">
        <p className="text-slate-500 text-xs">جميع الحقوق محفوظة © 2027</p>
        <p className="text-slate-600 text-[10px] mt-1">MeDo Tech Global Company</p>
      </div>
    </div>
  );
};

export default SplashScreen;
