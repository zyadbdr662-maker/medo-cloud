import React, { useState, useRef } from "react";
import { CreditCard, CheckCircle2, ShieldCheck, Clock, Building2, UploadCloud, Image as ImageIcon, Smartphone, Wallet, Globe, Rocket, Crown, Building, Store } from "lucide-react";
import { supabase } from "../lib/supabaseClient";

interface ClientSubscriptionViewProps {
  tenantSlug: string;
  companyName: string;
  currentPlan: string;
  expiresAt: string;
}

export const ClientSubscriptionView: React.FC<ClientSubscriptionViewProps> = ({
  tenantSlug,
  companyName,
  currentPlan,
  expiresAt
}) => {
  const [selectedPlan, setSelectedPlan] = useState<string>("PRO");
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  
  // حالات بيانات التحويل
  const [transferNumber, setTransferNumber] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 🟢 الباقات الأربع (تشمل باقة السوق اليمني)
  const plans = [
    { id: "SHOP", name: "باقة المحل", icon: Store, priceMonthly: 5, priceYearly: 50, features: ["مستخدم واحد فقط", "1,000 نقطة FUE", "نقطة بيع (POS) ومخزون", "تقارير مبيعات يومية"] },
    { id: "STARTER", name: "الباقة التأسيسية", icon: Rocket, priceMonthly: 29, priceYearly: 290, features: ["3 مستخدمين", "5,000 نقطة FUE", "المبيعات والمخزون", "دعم فني واتساب"] },
    { id: "PRO", name: "الباقة الاحترافية", icon: Crown, priceMonthly: 79, priceYearly: 790, features: ["10 مستخدمين", "25,000 نقطة FUE", "التقارير المالية والرواتب", "دعم فني أولوية"] },
    { id: "ENTERPRISE", name: "الباقة المؤسسية", icon: Building, priceMonthly: 199, priceYearly: 1990, features: ["مستخدمين غير محدود", "100,000 نقطة FUE", "الفروع المتعددة والأصول", "مدير حساب VIP"] }
  ];

  const convertToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  const handleRenewRequest = async () => {
    if (!transferNumber.trim()) {
      alert("يرجى إدخال رقم الحوالة أو العملية.");
      return;
    }

    setIsSubmitting(true);
    try {
      let base64Image = null;

      if (receiptFile) {
        if (receiptFile.size > 2 * 1024 * 1024) {
          alert("حجم الصورة كبير جداً. يرجى اختيار صورة أقل من 2 ميجابايت.");
          setIsSubmitting(false);
          return;
        }
        base64Image = await convertToBase64(receiptFile);
      }

      const selectedPlanData = plans.find(p => p.id === selectedPlan);
      const amount = billingCycle === "YEARLY" ? selectedPlanData?.priceYearly : selectedPlanData?.priceMonthly;

      const { error } = await supabase.from("payments").insert([{
        tenant_slug: tenantSlug,
        invoice_number: `REQ-${Date.now()}`,
        amount: amount,
        currency: "USD",
        plan_type: selectedPlan,
        billing_cycle: billingCycle,
        status: "PENDING",
        valid_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        transfer_reference: transferNumber, 
        receipt_url: base64Image 
      }]);

      if (error) throw error;
      setSuccess(true);
    } catch (err) {
      console.error(err);
      alert("حدث خطأ أثناء إرسال الطلب. يرجى المحاولة لاحقاً.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center p-6 animate-fadeIn" dir="rtl">
        <CheckCircle2 className="w-24 h-24 text-emerald-500 mb-6" />
        <h2 className="text-2xl font-black text-white mb-2">تم إرسال طلب التجديد بنجاح!</h2>
        <p className="text-slate-400 max-w-md">تم استلام بيانات الحوالة، وسيقوم فريق الدعم بمراجعتها وتفعيل اشتراكك في أقرب وقت.</p>
        <div className="mt-8 p-6 bg-[#112240] border border-[#1E3A5F] rounded-2xl w-full max-w-sm text-right">
          <h4 className="text-sm font-bold text-[#C9A227] mb-3">بيانات التحويل المعتمدة:</h4>
          <p className="text-white text-sm font-mono mb-1">بنك التضامن الإسلامي</p>
          <p className="text-slate-300 text-lg font-mono font-bold mb-1">1234-5678-9012-3456</p>
          <p className="text-slate-400 text-xs">باسم: شركة ميدو تك للأنظمة</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 animate-fadeIn" dir="rtl">
      <div className="text-center">
        <h1 className="text-3xl font-black text-white mb-2">إدارة اشتراكك</h1>
        <p className="text-slate-400">تحكم في باقة منشأتك ({companyName}) وقم بالتجديد بسهولة.</p>
      </div>

      {/* معلومات الباقة الحالية */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-500/20 rounded-xl flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <p className="text-sm text-slate-400">الباقة الحالية</p>
            <h3 className="text-lg font-bold text-white">{currentPlan}</h3>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-amber-500/20 rounded-xl flex items-center justify-center">
            <Clock className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <p className="text-sm text-slate-400">تاريخ الانتهاء</p>
            <h3 className="text-lg font-bold text-white font-mono">{new Date(expiresAt).toLocaleDateString('ar-YE')}</h3>
          </div>
        </div>
      </div>

      {/* اختيار دورة الفوترة */}
      <div className="flex justify-center mb-4">
        <div className="bg-[#112240] border border-[#1E3A5F] p-1 rounded-xl flex gap-1">
          <button
            onClick={() => setBillingCycle("MONTHLY")}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition ${billingCycle === "MONTHLY" ? "bg-[#C9A227] text-slate-950" : "text-slate-400 hover:text-white"}`}
          >
            اشتراك شهري
          </button>
          <button
            onClick={() => setBillingCycle("YEARLY")}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 ${billingCycle === "YEARLY" ? "bg-[#C9A227] text-slate-950" : "text-slate-400 hover:text-white"}`}
          >
            اشتراك سنوي 
            <span className="bg-emerald-500 text-white text-[10px] px-2 py-0.5 rounded-full">وفر 17%</span>
          </button>
        </div>
      </div>

      {/* شبكة الباقات الأربع */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans.map((plan) => {
          const Icon = plan.icon;
          const price = billingCycle === "YEARLY" ? plan.priceYearly : plan.priceMonthly;
          return (
            <div 
              key={plan.id}
              onClick={() => setSelectedPlan(plan.id)}
              className={`cursor-pointer rounded-2xl p-6 border-2 transition-all relative flex flex-col ${
                selectedPlan === plan.id 
                  ? "bg-[#112240] border-[#C9A227] shadow-[0_0_20px_rgba(201,162,39,0.15)] transform scale-105 z-10" 
                  : "bg-[#0A192F] border-[#1E3A5F] hover:border-slate-600"
              }`}
            >
              {selectedPlan === plan.id && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-[#C9A227] text-slate-950 text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
                  محددة
                </div>
              )}
              <div className="flex items-center gap-3 mb-4">
                <div className={`p-2 rounded-lg ${selectedPlan === plan.id ? "bg-[#C9A227]/20 text-[#C9A227]" : "bg-slate-800 text-slate-400"}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white leading-tight">{plan.name}</h3>
              </div>
              
              <div className="mb-6">
                <span className="text-4xl font-black text-[#C9A227]">${price}</span>
                <span className="text-slate-400 text-sm"> / {billingCycle === "YEARLY" ? "سنوياً" : "شهرياً"}</span>
              </div>

              <ul className="space-y-3 mb-6 flex-1">
                {plan.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" /> 
                    <span className="leading-tight">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* 🟢 قسم بيانات التحويل وطرق الدفع */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 space-y-4">
        <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-[#1E3A5F] pb-3">
          <Building2 className="w-5 h-5 text-[#C9A227]" />
          بيانات التحويل وطرق الدفع
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 text-center flex flex-col items-center justify-center">
            <Smartphone className="w-6 h-6 text-[#C9A227] mb-2" />
            <p className="text-sm font-bold text-white mb-1">حساب جوال</p>
            <p className="text-[#C9A227] font-mono text-sm font-bold" dir="ltr">+967 773 586 047</p>
          </div>
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 text-center flex flex-col items-center justify-center">
            <Wallet className="w-6 h-6 text-[#C9A227] mb-2" />
            <p className="text-sm font-bold text-white mb-1">موبايل موني</p>
            <p className="text-[#C9A227] font-mono text-sm font-bold" dir="ltr">+967 773 586 047</p>
          </div>
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 text-center flex flex-col items-center justify-center">
            <Globe className="w-6 h-6 text-[#C9A227] mb-2" />
            <p className="text-sm font-bold text-white mb-1">باي بال (PayPal)</p>
            <p className="text-[#C9A227] font-mono text-sm font-bold" dir="ltr">+967 773 586 047</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-300">رقم الحوالة / مرجع العملية (إجباري)</label>
            <input 
              type="text" 
              placeholder="مثال: 123456789"
              value={transferNumber}
              onChange={(e) => setTransferNumber(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] text-white rounded-xl px-4 py-3 focus:border-[#C9A227] outline-none"
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-300">صورة إشعار التحويل (اختياري)</label>
            <input 
              type="file" 
              accept="image/*"
              ref={fileInputRef}
              onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-full bg-[#0A192F] border border-dashed border-[#1E3A5F] hover:border-[#C9A227] text-slate-400 rounded-xl px-4 py-3 flex items-center justify-center gap-2 cursor-pointer transition h-[50px]"
            >
              {receiptFile ? (
                <span className="text-emerald-400 font-bold flex items-center gap-2">
                  <ImageIcon className="w-5 h-5" /> {receiptFile.name}
                </span>
              ) : (
                <>
                  <UploadCloud className="w-5 h-5" />
                  اضغط لرفع صورة الإشعار
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="text-center pt-4">
        <button 
          onClick={handleRenewRequest}
          disabled={isSubmitting}
          className="px-10 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-lg rounded-2xl shadow-lg transition flex items-center justify-center gap-3 mx-auto disabled:opacity-50"
        >
          <CreditCard className="w-6 h-6" />
          {isSubmitting ? "جاري إرسال الطلب..." : "تأكيد التجديد وإرسال إشعار الدفع"}
        </button>
      </div>
    </div>
  );
};
