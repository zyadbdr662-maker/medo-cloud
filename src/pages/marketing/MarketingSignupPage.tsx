import React, { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MarketingHeader } from "../../components/marketing/MarketingHeader";
import { MarketingFooter } from "../../components/marketing/MarketingFooter";
import { SuiteSignupForm } from "../../components/SuiteSignupForm";
import { IndependentSuiteType } from "../../services/suiteSignupService";

const VALID_SUITES: IndependentSuiteType[] = [
  "tenant",
  "pharmacy",
  "pro_trader",
  "qat_farmer",
  "civil_defense",
];

function resolveSuiteParam(rawSuite: string | null, rawPlan: string | null): IndependentSuiteType {
  const s = (rawSuite || "").trim().toLowerCase();
  if (s === "pro_trader_suite") return "pro_trader";
  if (s === "qat_farming_suite") return "qat_farmer";
  if (s === "civil_defense_suite") return "civil_defense";
  if ((VALID_SUITES as string[]).includes(s)) {
    return s as IndependentSuiteType;
  }

  const p = (rawPlan || "").trim().toLowerCase();
  if (p.startsWith("pharmacy")) return "pharmacy";
  if (p.includes("pro_trader")) return "pro_trader";
  if (p.includes("qat_farm")) return "qat_farmer";
  if (p.includes("civil_defense")) return "civil_defense";

  return "tenant";
}

export const MarketingSignupPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const suiteParam = searchParams.get("suite");
  const planParam = searchParams.get("plan");

  const resolvedSuite = resolveSuiteParam(suiteParam, planParam);
  const initialPlan = planParam ? planParam.trim() : undefined;

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
    }
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.overflow = "";
        document.body.style.touchAction = "";
      }
    };
  }, []);

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full overflow-x-hidden bg-[#0A192F] text-slate-100 font-['Cairo','Tajawal',sans-serif] flex flex-col"
    >
      <MarketingHeader />

      <main className="flex-1 w-full py-6 sm:py-10 px-2 sm:px-4">
        <SuiteSignupForm
          suiteType={resolvedSuite}
          initialPlan={initialPlan}
          onBack={() => navigate("/marketing")}
        />
      </main>

      <MarketingFooter />
    </div>
  );
};

export default MarketingSignupPage;
