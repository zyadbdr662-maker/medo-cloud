import React from 'react';

export const SplashScreen: React.FC = () => {
  return (
    <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-[#0A192F] overflow-hidden" dir="rtl">
      
      {/* تأثير إضاءة خلفية (SAP Style Glow) */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#C9A227]/10 rounded-full blur-[100px]"></div>

      <div className="flex flex-col items-center animate-pulse duration-[3000ms] z-10">
        
        {/* شعار الشركة الأم MeDo Tech (مكبر) */}
        <div className="bg-[#112240]/80 backdrop-blur-md p-4 rounded-3xl border border-[#C9A227]/30 shadow-[0_0_30px_rgba(201,162,39,0.2)] mb-8">
            <img 
              src="/medo-tech-logo.png" 
              alt="MeDo Tech" 
              className="w-40 h-40 object-contain drop-shadow-[0_0_20px_rgba(201,162,39,0.6)]" 
            />
        </div>
        
        {/* شعار MeDo Cloud (مكبر) */}
        <img 
          src="/medo-cloud-logo.png" 
          alt="MeDo Cloud" 
          className="w-64 h-auto object-contain mb-6 drop-shadow-[0_0_25px_rgba(201,162,39,0.4)]" 
        />
        
        <h2 className="text-[#C9A227] text-3xl font-extrabold tracking-widest mt-2 drop-shadow-md">MeDo Cloud Badr</h2>
        <div className="w-24 h-1 bg-gradient-to-r from-transparent via-[#C9A227] to-transparent my-4 rounded-full"></div>
        <p className="text-slate-300 text-lg font-semibold tracking-wide">SAP Fiori Integrated</p>
      </div>

      {/* حقوق النشر */}
      <div className="absolute bottom-10 text-center w-full z-10">
        <p className="text-slate-400 text-sm font-medium">جميع الحقوق محفوظة © 2027</p>
        <p className="text-[#C9A227]/70 text-xs mt-2 tracking-widest uppercase">MeDo Tech Global Company</p>
      </div>
    </div>
  );
};

export default SplashScreen;
