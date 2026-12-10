import React, { useState } from "react";
import {
  Printer, X, FileText, ShieldCheck, Users, Building, Coins,
  Scale, Handshake, Landmark, FileSignature, Briefcase, CheckCircle2
} from "lucide-react";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { Partner } from "../../types/erp";

interface PartnershipDocumentsProps {
  isOpen: boolean;
  onClose: () => void;
  partners: Partner[];
}

export const PartnershipDocuments: React.FC<PartnershipDocumentsProps> = ({
  isOpen, onClose, partners = [],
}) => {
  const [activeDoc, setActiveDoc] = useState<"ARTICLES" | "SHAREHOLDERS_AGREEMENT" | "MANAGER_RESOLUTION" | "LEASE" | "PARTNER_REGISTER">("ARTICLES");

  if (!isOpen) return null;

  const tenant = TenantIsolationService.getActiveTenantDetails();
  const companyName = tenant?.nameAr || "مجموعة بن زياد التجارية المحدودة";
  const today = new Date().toLocaleDateString("ar-SA");

  // البيانات المحدثة: سليم 4م، يونس 4م، عوض 5م، إلخ.
  const partnersData = [
    { num: 1, name: "بدر عايض محمد زياد", role: "شريك مدير", capital: 1666667, share: 20.99, effort: 8.58, type: "نقدي" },
    { num: 2, name: "صالح يحيى عايض محمد زياد", role: "شريك صامت", capital: 1666667, share: 12.94, effort: 0, type: "نقدي" },
    { num: 3, name: "علي سعد علي الهباء", role: "شريك صامت", capital: 1666666, share: 12.94, effort: 0, type: "نقدي" },
    { num: 4, name: "يونس أحمد عبد الله الدعوس", role: "شريك صامت", capital: 4000000, share: 15.63, effort: 0, type: "نقدي" },
    { num: 5, name: "عوض يحيى ناشر الهباء", role: "شريك صامت", capital: 5000000, share: 15.63, effort: 0, type: "نقدي" },
    { num: 6, name: "سليم علي محمد القلمي", role: "شريك صامت", capital: 4000000, share: 12.50, effort: 0, type: "عيني (عقاري)" },
    { num: 7, name: "بكر خالد راشد العسودي", role: "شريك صامت", capital: 5000000, share: 7.81, effort: 0, type: "نقدي" },
    { num: 8, name: "عثمان عايض صالح زياد", role: "شريك صامت", capital: 2500000, share: 7.81, effort: 0, type: "نقدي" },
    { num: 9, name: "عائشة سعد علي الهباء", role: "شريك صامت", capital: 2500000, share: 7.81, effort: 0, type: "نقدي" },
  ];

  const documents = [
    { id: "ARTICLES", label: "عقد التأسيس (Articles of Association)", icon: FileText },
    { id: "SHAREHOLDERS_AGREEMENT", label: "اتفاقية الشركاء (Shareholders Agreement)", icon: Handshake },
    { id: "MANAGER_RESOLUTION", label: "قرار تعيين المدير (Manager Resolution)", icon: Briefcase },
    { id: "LEASE", label: "عقد إيجار المحل والشقة (Lease Agreement)", icon: Building },
    { id: "PARTNER_REGISTER", label: "سجل الشركاء (Partner Register)", icon: Users },
  ];

  const handlePrint = () => { window.print(); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      <div className="bg-white text-slate-900 w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden my-8 flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 text-blue-300 rounded-xl">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold">حزمة الوثائق القانونية للشراكة</h2>
              <p className="text-xs text-slate-300">العقود والمستندات الرسمية للشركاء - {companyName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto flex flex-col md:flex-row">
          
          {/* Sidebar */}
          <div className="w-full md:w-64 bg-slate-50 border-b md:border-b-0 md:border-l border-slate-200 p-3 print:hidden">
            <p className="text-xs font-bold text-slate-500 mb-2 px-2">اختر الوثيقة للطباعة:</p>
            <div className="space-y-1">
              {documents.map((doc) => (
                <button
                  key={doc.id}
                  onClick={() => setActiveDoc(doc.id as any)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-all text-right ${
                    activeDoc === doc.id
                      ? "bg-blue-100 text-blue-700 border border-blue-300"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <doc.icon className="w-4 h-4" />
                  <span>{doc.label}</span>
                </button>
              ))}
            </div>

            <div className="mt-6 p-3 bg-amber-50 border border-amber-200 rounded-xl">
              <p className="text-[11px] text-amber-800 font-bold mb-1 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> ملاحظة هامة:
              </p>
              <p className="text-[10px] text-amber-700 leading-relaxed">
                هذه الوثائق نماذج استرشادية. يُنصح بمراجعتها من مستشار قانوني معتمد قبل التوقيع النهائي.
              </p>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 p-8 overflow-y-auto bg-white" id="printable-partnership-docs">
            
            {/* === 1. عقد التأسيس === */}
            {activeDoc === "ARTICLES" && (
              <div className="space-y-6 text-right" dir="rtl">
                <div className="text-center border-b-2 border-slate-900 pb-4">
                  <h1 className="text-xl font-black">{companyName}</h1>
                  <h2 className="text-base font-bold mt-2 text-blue-900">عقد التأسيس (Articles of Association)</h2>
                  <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                </div>

                <div className="space-y-4 text-sm leading-relaxed">
                  <h3 className="font-bold text-base text-blue-900">البند الأول: تأسيس الشركة</h3>
                  <p>تأسست شركة <strong>{companyName}</strong> كشركة ذات مسؤولية محدودة بموجب أحكام القانون التجاري اليمني.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الثاني: اسم الشركة ومركزها</h3>
                  <p>اسم الشركة: <strong>{companyName}</strong>، ومركزها الرئيسي في صنعاء - الجمهورية اليمنية.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الثالث: غرض الشركة</h3>
                  <p>مزاولة كافة الأنشطة التجارية والمحاسبية والاستثمارية، بما في ذلك التجارة العامة، مواد البناء، الأنظمة المحاسبية، والتجارة الإلكترونية.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الرابع: رأس المال</h3>
                  <p>رأس المال المكتتب للشركة هو <strong>32,000,000 ريال يمني</strong> (اثنان وثلاثون مليون ريال يمني)، موزع على 9 شركاء حسب الجدول المرفق، وقد تمثل في:</p>
                  <ul className="list-disc list-inside mr-4 space-y-1 text-xs">
                    <li><strong>رأس مال نقدي تأسيسي:</strong> 5,000,000 ريال (الشركاء المؤسسون الأوائل).</li>
                    <li><strong>مساهمات نقدية للشركاء الجدد:</strong> 18,000,000 ريال (شامل 4م من يونس).</li>
                    <li><strong>مساهمة عينية (صاحب العمارة - سليم علي):</strong> 4,000,000 ريال (حق انتفاع / إيجار المحل).</li>
                  </ul>

                  <h3 className="font-bold text-base text-blue-900">البند الخامس: الأرباح والاحتياطي</h3>
                  <p>توزع الأرباح الصافية بعد خصم الاحتياطي القانوني (10%) على الشركاء بنسبة حصصهم في رأس المال.</p>

                  <h3 className="font-bold text-base text-blue-900">البند السادس: الإدارة والتوقيع</h3>
                  <p>يُدار الشركة بواسطة <strong>الشريك المدير / بدر عايض محمد زياد</strong>، وله حق التوقيع والإدارة اليومية، ويتقاضى أجراً إدارياً شهرياً قدره <strong>300,000 ريال يمني</strong>.</p>

                  <h3 className="font-bold text-base text-blue-900">البند السابع: حصة الجهد</h3>
                  <p>نظراً للجهود الاستثنائية التي بذلها الشريك المدير، يُمنح حصة جهد إضافية قدرها <strong>8.58%</strong> تُضاف إلى حصته المالية، لتصبح حصته الإجمالية <strong>20.99%</strong>.</p>
                </div>

                <div className="pt-8 flex justify-between items-center text-center text-xs">
                  <div>
                    <p className="text-slate-600 mb-8">عن الجمعية العمومية</p>
                    <p className="border-t border-slate-400 pt-1">................................</p>
                  </div>
                  <div>
                    <p className="text-slate-600 mb-8">الشريك المدير</p>
                    <p className="border-t border-slate-400 pt-1">بدر عايض محمد زياد</p>
                  </div>
                </div>
              </div>
            )}

            {/* === 2. اتفاقية الشركاء === */}
            {activeDoc === "SHAREHOLDERS_AGREEMENT" && (
              <div className="space-y-6 text-right" dir="rtl">
                <div className="text-center border-b-2 border-slate-900 pb-4">
                  <h1 className="text-xl font-black">{companyName}</h1>
                  <h2 className="text-base font-bold mt-2 text-blue-900">اتفاقية الشركاء (Shareholders Agreement)</h2>
                  <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                </div>

                <div className="space-y-4 text-sm leading-relaxed">
                  <h3 className="font-bold text-base text-blue-900">البند الأول: أطراف الاتفاقية</h3>
                  <p>أُبرمت هذه الاتفاقية بين جميع الشركاء الموقعة أسماؤهم أدناه، وهم:</p>
                  <ul className="list-disc list-inside mr-4 space-y-0.5 text-xs">
                    {partnersData.map((p) => (
                      <li key={p.num}>
                        {p.name} - حصة {p.share}% - مساهمة {p.capital.toLocaleString()} ريال ({p.type})
                      </li>
                    ))}
                  </ul>

                  <h3 className="font-bold text-base text-blue-900">البند الثاني: الصلاحيات الإدارية</h3>
                  <p>يُعيَّن <strong>بدر عايض محمد زياد</strong> شريكاً مديراً للشركة، وله كافة الصلاحيات الإدارية والتوقيع باسم الشركة.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الثالث: أجر الإدارة</h3>
                  <p>يتقاضى الشريك المدير أجراً إدارياً شهرياً قدره <strong>300,000 ريال يمني</strong>، يُسجل كمصروف قبل حساب صافي الأرباح.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الرابع: المسحوبات الشخصية</h3>
                  <p>يجوز لكل شريك سحب مبالغ شخصية تُسجل في حساب "جاري الشريك" وتُخصم من حصته عند التوزيع.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الخامس: توزيع الأرباح</h3>
                  <p>تُوزع الأرباح الصافية سنوياً بعد خصم: (الاحتياطي القانوني + أجر إدارة الشريك المدير + المسحوبات الشخصية).</p>

                  <h3 className="font-bold text-base text-blue-900">البند السادس: بيع الحصص</h3>
                  <p>لا يجوز لأي شريك بيع حصته لطرف خارجي إلا بعد موافقة الجمعية العمومية مع منح باقي الشركاء "حق الأولوية".</p>

                  <h3 className="font-bold text-base text-blue-900">البند السابع: حل النزاعات</h3>
                  <p>تُحل النزاعات ودياً، وإلا تُحال إلى محاكم صنعاء التجارية المختصة.</p>
                </div>

                <div className="pt-8 grid grid-cols-2 gap-4 text-center text-xs">
                  {partnersData.slice(0, 5).map((p) => (
                    <div key={p.num}>
                      <p className="text-slate-600 mb-8">{p.name}</p>
                      <p className="border-t border-slate-400 pt-1">................................</p>
                    </div>
                  ))}
                </div>
                <div className="pt-4 grid grid-cols-2 gap-4 text-center text-xs">
                  {partnersData.slice(5, 9).map((p) => (
                    <div key={p.num}>
                      <p className="text-slate-600 mb-8">{p.name}</p>
                      <p className="border-t border-slate-400 pt-1">................................</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* === 3. قرار تعيين المدير === */}
            {activeDoc === "MANAGER_RESOLUTION" && (
              <div className="space-y-6 text-right" dir="rtl">
                <div className="text-center border-b-2 border-slate-900 pb-4">
                  <h1 className="text-xl font-black">{companyName}</h1>
                  <h2 className="text-base font-bold mt-2 text-blue-900">قرار الجمعية العمومية بتعيين المدير</h2>
                  <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                </div>

                <div className="space-y-4 text-sm leading-relaxed">
                  <p>بناءً على اجتماع الجمعية العمومية للشركاء، قرر الشركاء بالإجماع ما يلي:</p>

                  <h3 className="font-bold text-base text-blue-900">أولاً: تعيين المدير</h3>
                  <p>تعيين <strong>الأستاذ/ بدر عايض محمد زياد</strong> مديراً تنفيذياً للشركة لمدة 5 سنوات قابلة للتجديد.</p>

                  <h3 className="font-bold text-base text-blue-900">ثانياً: تحديد أجر الإدارة</h3>
                  <p>تحديد أجر إداري شهري للشريك المدير قدره <strong>300,000 ريال يمني</strong>.</p>

                  <h3 className="font-bold text-base text-blue-900">ثالثاً: تحديد صلاحيات الصرف</h3>
                  <p>يمتلك المدير صلاحية الصرف حتى مبلغ [1,000,000] ريال يمني دون الرجوع للشركاء.</p>

                  <h3 className="font-bold text-base text-blue-900">رابعاً: تحديد حصة الجهد</h3>
                  <p>قرر الشركاء منحه <strong>حصة جهد إضافية 8.58%</strong> تُضاف إلى حصته المالية، ليصبح إجمالي حصته <strong>20.99%</strong>.</p>
                </div>

                <div className="pt-8 flex justify-between items-center text-center text-xs">
                  <div>
                    <p className="text-slate-600 mb-8">الشريك المدير المعيَّن</p>
                    <p className="border-t border-slate-400 pt-1">بدر عايض محمد زياد</p>
                  </div>
                  <div>
                    <p className="text-slate-600 mb-8">عن الجمعية العمومية</p>
                    <p className="border-t border-slate-400 pt-1">................................</p>
                  </div>
                </div>
              </div>
            )}

            {/* === 4. عقد إيجار المحل والشقة === */}
            {activeDoc === "LEASE" && (
              <div className="space-y-6 text-right" dir="rtl">
                <div className="text-center border-b-2 border-slate-900 pb-4">
                  <h1 className="text-xl font-black">عقد إيجار محل تجاري وشقة سكنية</h1>
                  <h2 className="text-base font-bold mt-2 text-blue-900">Lease Agreement</h2>
                  <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                </div>

                <div className="space-y-4 text-sm leading-relaxed">
                  <h3 className="font-bold text-base text-blue-900">الطرف الأول (المالك):</h3>
                  <p>الأستاذ/ <strong>سليم علي محمد القلمي</strong> - ويُسمى في هذا العقد "المالك".</p>

                  <h3 className="font-bold text-base text-blue-900">الطرف الثاني (المستأجر):</h3>
                  <p>شركة <strong>{companyName}</strong> - ممثلة في مديرها التنفيذي الأستاذ/ بدر عايض محمد زياد.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الأول: العين المؤجرة</h3>
                  <p>يؤجر المالك للمستأجر المحل التجاري الكائن في [العنوان الكامل]، والشقة السكنية الملحقة به.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الثاني: قيمة الإيجار</h3>
                  <p>قيمة الإيجار السنوي المتفق عليها هي <strong>400,000 ريال يمني</strong>، تُدفع حسب الاتفاق.</p>

                  <h3 className="font-bold text-base text-blue-900">البند الثالث: مدة العقد</h3>
                  <p>مدة الإيجار 5 سنوات قابلة للتجديد.</p>

                  <h3 className="font-bold text-base text-blue-900">البند السادس: حق المشاركة</h3>
                  <p>يوافق المالك على أن تُسجل قيمة <strong>[4,000,000]</strong> ريال يمني من قيمة العقار كمساهمة عينية له في رأس مال الشركة، مقابل حصة <strong>12.50%</strong> في الشركة.</p>
                </div>

                <div className="pt-8 flex justify-between items-center text-center text-xs">
                  <div>
                    <p className="text-slate-600 mb-8">الطرف الأول (المالك)</p>
                    <p className="border-t border-slate-400 pt-1">سليم علي محمد القلمي</p>
                  </div>
                  <div>
                    <p className="text-slate-600 mb-8">الطرف الثاني (المستأجر)</p>
                    <p className="border-t border-slate-400 pt-1">بدر عايض محمد زياد</p>
                  </div>
                </div>
              </div>
            )}

            {/* === 5. سجل الشركاء === */}
            {activeDoc === "PARTNER_REGISTER" && (
              <div className="space-y-6 text-right" dir="rtl">
                <div className="text-center border-b-2 border-slate-900 pb-4">
                  <h1 className="text-xl font-black">{companyName}</h1>
                  <h2 className="text-base font-bold mt-2 text-blue-900">سجل الشركاء (Partner Register)</h2>
                  <p className="text-xs text-slate-600 mt-1">تاريخ الإصدار: {today}</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead className="bg-slate-200">
                      <tr>
                        <th className="border border-slate-300 p-2">#</th>
                        <th className="border border-slate-300 p-2">اسم الشريك</th>
                        <th className="border border-slate-300 p-2">نوع المساهمة</th>
                        <th className="border border-slate-300 p-2">رأس المال المدفوع (ريال)</th>
                        <th className="border border-slate-300 p-2">حصة الجهد %</th>
                        <th className="border border-slate-300 p-2">نسبة الحصة %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {partnersData.map((p) => (
                        <tr key={p.num} className="hover:bg-slate-50">
                          <td className="border border-slate-300 p-2 text-center">{p.num}</td>
                          <td className="border border-slate-300 p-2 font-bold">{p.name}</td>
                          <td className="border border-slate-300 p-2 text-center">{p.type}</td>
                          <td className="border border-slate-300 p-2 text-center font-mono">{p.capital.toLocaleString()}</td>
                          <td className="border border-slate-300 p-2 text-center font-mono">{p.effort > 0 ? `${p.effort}%` : "-"}</td>
                          <td className="border border-slate-300 p-2 text-center font-mono font-bold">{p.share}%</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-100 font-bold">
                        <td colSpan={3} className="border border-slate-300 p-2 text-center">الإجمالي</td>
                        <td className="border border-slate-300 p-2 text-center font-mono">{partnersData.reduce((s, p) => s + p.capital, 0).toLocaleString()}</td>
                        <td className="border border-slate-300 p-2 text-center font-mono">8.58%</td>
                        <td className="border border-slate-300 p-2 text-center font-mono">{partnersData.reduce((s, p) => s + p.share, 0).toFixed(2)}%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="pt-6 text-xs text-slate-600 border-t border-slate-200">
                  <p>ملاحظة: جميع المساهمات موثقة في دفاتر الشركة، ويُعتبر هذا السجل مرجعاً رسمياً لتوزيع الأرباح.</p>
                </div>

                <div className="pt-8 flex justify-between items-center text-center text-xs">
                  <div>
                    <p className="text-slate-600 mb-8">إعداد المحاسب</p>
                    <p className="border-t border-slate-400 pt-1">................................</p>
                  </div>
                  <div>
                    <p className="text-slate-600 mb-8">اعتماد المدير</p>
                    <p className="border-t border-slate-400 pt-1">بدر عايض محمد زياد</p>
                  </div>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="mt-8 pt-4 border-t border-slate-300 text-center text-[10px] text-slate-500 font-mono">
              🏢 {companyName} | 📅 {today} | 🔒 وثيقة قانونية موثقة - جميع الحقوق محفوظة
            </div>
          </div>
        </div>

        {/* Footer Action */}
        <div className="px-6 py-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between print:hidden">
          <p className="text-xs text-slate-500">
            يمكنك اختيار الوثيقة من القائمة ثم الضغط على "طباعة" لطباعتها أو حفظها PDF.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition"
            >
              إغلاق
            </button>
            <button
              onClick={handlePrint}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-md transition flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الوثيقة الحالية</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
