import React from 'react';

export const SplashScreen: React.FC = () => {
  return (
    <div className="fixed inset-0 z-[999] flex flex-col justify-between items-center bg-[#09132B] overflow-hidden p-6 pointer-events-none" dir="rtl">
      
      {/* تأثير إضاءة خلفية SAP Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vw] h-[80vw] max-w-md max-h-md bg-[#F59E0B]/10 rounded-full blur-[100px]"></div>

      {/* 1. الأعلى: شعار MeDo Tech */}
      <div className="w-full flex justify-center mt-8 z-10 animate-pulse duration-[3000ms]">
        <img
          src="/medo-tech-logo.png"
          alt="MeDo Tech"
          className="w-48 h-auto object-contain drop-shadow-[0_0_30px_rgba(245,158,11,0.3)]"
        />
      </div>

      {/* 2. الوسط: شعار النظام MeDo ERP Cloud */}
      <div className="flex flex-col items-center justify-center z-10 flex-grow">
        <h1 className="text-[#FDE047] text-4xl font-extrabold tracking-widest drop-shadow-lg mb-2">MeDo ERP</h1>
        <h2 className="text-white text-2xl font-bold tracking-widest">Cloud System</h2>
        <div className="w-24 h-1 bg-gradient-to-r from-transparent via-[#F59E0B] to-transparent my-4 rounded-full"></div>
        <p className="text-slate-400 text-sm tracking-widest">GLOBAL TECHNOLOGY & CLOUD</p>
      </div>

      {/* 3. الأسفل: الشعارات والخطوط */}
      <div className="w-full flex justify-between items-end mb-6 z-10 px-4">
        
        {/* أسفل اليسار: شعار MeDo Cloud */}
        <div className="flex flex-col items-center">
            <img
              src="/medo-cloud-logo.png"
              alt="MeDo Cloud"
              className="w-24 h-auto object-contain opacity-90 drop-shadow-md"
            />
        </div>

        {/* أسفل اليمين: الخط الأصفر وحقوق النشر */}
        <div className="flex flex-col items-end">
           <div className="w-32 h-1.5 bg-[#FDE047] rounded-full mb-4 shadow-[0_0_15px_rgba(253,224,71,0.6)]"></div>
           <p className="text-slate-300 text-xs font-medium">جميع الحقوق محفوظة © 2027</p>
           <p className="text-[#F59E0B] text-[10px] mt-1 tracking-widest uppercase">MeDo Tech Global Company</p>
        </div>
      </div>
      
    </div>
  );
};

export default SplashScreen;


