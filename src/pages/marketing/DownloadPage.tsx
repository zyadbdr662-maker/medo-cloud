import React from "react";
import { MarketingHeader } from "../../components/marketing/MarketingHeader";
import { MarketingFooter } from "../../components/marketing/MarketingFooter";
import { DownloadAppSection } from "../../components/marketing/DownloadAppSection";

export const DownloadPage: React.FC = () => {
  return (
    <div
      dir="rtl"
      className="h-dvh w-full overflow-y-auto overflow-x-hidden touch-pan-y min-h-screen bg-[#0A192F] text-slate-100 font-sans selection:bg-[#C9A227] selection:text-[#0A192F] flex flex-col"
    >
      <MarketingHeader />
      <main className="flex-1">
        <DownloadAppSection />
      </main>
      <MarketingFooter />
    </div>
  );
};

export default DownloadPage;
