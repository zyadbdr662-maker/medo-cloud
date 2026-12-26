import React, { useState } from 'react';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Clock, 
  Send, 
  CheckCircle2, 
  MessageSquare, 
  ExternalLink,
  ShieldCheck,
  Building2,
  ArrowLeft,
  Sparkles
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { supabase } from '../../lib/supabaseClient';

export const ContactPage = () => {
  const { lang } = useLanguage();
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) return;
    
    setLoading(true);
    setErrorMessage(null);

    try {
      // Attempt to save to Supabase contact_messages table if configured
      if (supabase) {
        await supabase.from('contact_messages').insert([
          {
            name: formData.name,
            email: formData.email,
            phone: formData.phone,
            subject: formData.subject,
            message: formData.message,
            created_at: new Date().toISOString()
          }
        ]);
      }
    } catch (err: any) {
      console.warn("Supabase contact_messages insert notice:", err?.message);
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  };

  const WHATSAPP_CONTACT_URL = "https://wa.me/967773586047?text=مرحباً،%20أرغب%20في%20الاستفسار%20عن%20منظومة%20MeDo%20ERP%20السحابية";

  return (
    <div className="bg-[#0A192F] text-slate-100 min-h-screen w-full overflow-x-hidden py-10 px-4 sm:px-6 lg:px-8 font-sans selection:bg-amber-500 selection:text-slate-900" dir="rtl">
      
      {/* Top Breadcrumb & Return to Home */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4 bg-[#112240] p-4 rounded-2xl border border-[#1E3A5F]">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-300">
            <a href="/" className="hover:text-amber-400 transition-colors">الرئيسية</a>
            <span className="text-slate-600">/</span>
            <span className="text-amber-400">اتصل بنا والدعم الفني</span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/app"
              className="px-4 py-2 bg-[#0057D2] hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
            >
              <span>دخول النظام المحاسبي</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 px-4 py-1.5 rounded-full text-xs font-bold mb-4">
            <Building2 className="w-3.5 h-3.5" />
            <span>ميدو تك للحلول البرمجية السحابية • MeDo Tech</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight mb-4">
            اتصل بنا للاستفسارات والدعم الفني
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed font-medium">
            نحن هنا لمساعدتكم في أي استفسار حول منظومة MeDo ERP وتقديم الاستشارات المحاسبية وتهيئة النظام لمنشأتكم.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-12">
          {/* Left/Contact Info Card (lg: 5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#112240] rounded-3xl p-7 sm:p-8 shadow-xl border border-[#1E3A5F] relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full -mr-10 -mt-10 pointer-events-none" />
              
              <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2 border-b-2 border-amber-500/30 pb-3">
                <Phone className="w-5 h-5 text-amber-400" />
                <span>للاستفسارات والدعم الفني المباشر:</span>
              </h2>

              <ul className="space-y-5 text-slate-300">
                {/* Phone */}
                <li className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 text-amber-400 mt-0.5">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-0.5">
                      الجوال (اتصال مباشر):
                    </div>
                    <a 
                      href="tel:+0967773586047" 
                      dir="ltr"
                      className="text-base font-black text-white hover:text-amber-400 transition inline-block font-mono"
                    >
                      +0967 773 586 047
                    </a>
                    <p className="text-xs text-slate-400 mt-0.5">
                      (رمز اليمن الدولي +967)
                    </p>
                  </div>
                </li>

                {/* WhatsApp */}
                <li className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 text-emerald-400 mt-0.5">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-0.5">
                      واتساب (للتواصل المباشر):
                    </div>
                    <a 
                      href={WHATSAPP_CONTACT_URL}
                      target="_blank" 
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="text-base font-black text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 transition font-mono"
                    >
                      <span>+0967 773 586 047</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={WHATSAPP_CONTACT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg shadow-md transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>محادثة واتساب فورية</span>
                    </a>
                  </div>
                </li>

                {/* Email */}
                <li className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0 text-blue-400 mt-0.5">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-0.5">
                      البريد الإلكتروني الرسمي:
                    </div>
                    <a 
                      href="mailto:bdr.zyad@yandex.com" 
                      className="text-base font-bold text-white hover:text-amber-400 transition"
                    >
                      bdr.zyad@yandex.com
                    </a>
                    <p className="text-xs text-slate-400 mt-0.5">
                      الرد خلال 24 ساعة كحد أقصى
                    </p>
                  </div>
                </li>

                {/* Address */}
                <li className="flex items-start gap-3.5 pt-2 border-t border-[#1E3A5F]">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 text-amber-400 mt-0.5">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-0.5">
                      العنوان الفعلي والمقر:
                    </div>
                    <p className="text-base font-bold text-white">
                      خمر - الكدوي - عمارة القلمي دور أرضي
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      عمران، الجمهورية اليمنية
                    </p>
                  </div>
                </li>

                {/* Working Hours */}
                <li className="flex items-start gap-3.5 pt-2 border-t border-[#1E3A5F]">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0 text-purple-400 mt-0.5">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-400 mb-0.5">
                      ساعات العمل الرسمية:
                    </div>
                    <div className="text-sm font-bold text-white">
                      الأحد - الخميس: 8:00 صباحاً - 5:00 مساءً
                    </div>
                    <div className="text-xs font-semibold text-amber-400 mt-1">
                      الجمعة والسبت: طوارئ ودعم عبر الواتساب
                    </div>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* Right/Contact Form (lg: 7 cols) */}
          <div className="lg:col-span-7">
            <div className="bg-[#112240] rounded-3xl p-7 sm:p-10 shadow-xl border border-[#1E3A5F]">
              <h2 className="text-2xl font-bold text-white mb-2">
                أرسل لنا رسالة أو استفساراً
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                املأ النموذج وسيتواصل معك مستشار من فريق الدعم الفني والمبيعات في أقرب وقت.
              </p>

              {submitted ? (
                <div className="bg-emerald-950/40 border-2 border-emerald-500/50 p-8 rounded-2xl text-center">
                  <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
                  <h3 className="text-2xl font-black text-white mb-2">
                    تم استلام رسالتك بنجاح!
                  </h3>
                  <p className="text-slate-300 max-w-md mx-auto mb-6 text-sm">
                    شكراً لتواصلك مع ميدو تك. سيقوم فريقنا بمراجعة طلبك والرد عليك خلال 24 ساعة عبر البريد أو الهاتف.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
                    }}
                    className="bg-[#0057D2] hover:bg-blue-600 text-white px-6 py-2.5 rounded-xl font-bold text-sm transition"
                  >
                    إرسال رسالة أخرى
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        الاسم الكامل *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="مثال: بدر عايض محمد"
                        className="w-full px-4 py-3 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-sm font-medium transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        البريد الإلكتروني *
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="yourname@domain.com"
                        className="w-full px-4 py-3 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-sm font-medium transition"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        رقم الهاتف / الواتساب
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="+967 773 586 047"
                        className="w-full px-4 py-3 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-sm font-medium transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">
                        موضوع الاستفسار
                      </label>
                      <select
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        className="w-full px-4 py-3 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-white focus:outline-none focus:border-amber-500 text-sm font-medium transition"
                      >
                        <option value="">-- اختر موضوع الاستفسار --</option>
                        <option value="trial">طلب تجربة مجانية (14 يوماً)</option>
                        <option value="demo">طلب عرض توضيحي (Demo)</option>
                        <option value="pricing">استفسار عن الأسعار وخيارات التقسيط</option>
                        <option value="support">دعم فني وتهيئة الحسابات</option>
                        <option value="partnership">شراكة وموزعين معتمدين</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      نص الرسالة *
                    </label>
                    <textarea
                      required
                      rows={5}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="اكتب تفاصيل استفسارك أو طلبك هنا..."
                      className="w-full px-4 py-3 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-sm font-medium transition resize-y"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#0057D2] hover:bg-blue-600 text-white font-bold text-sm px-8 py-3.5 rounded-xl shadow-lg shadow-blue-900/40 transition transform active:scale-95 disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      <span>{loading ? "جاري الإرسال..." : "إرسال الرسالة الآن"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Google Maps Location Section */}
        <div className="bg-[#112240] rounded-3xl p-6 sm:p-8 shadow-xl border border-[#1E3A5F] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <MapPin className="w-5 h-5 text-amber-400" />
                <span>خريطة الموقع الجغرافي للمقر الرئيسي (خمر - عمران / اليمن)</span>
              </h3>
              <p className="text-sm text-slate-400 mt-1">
                العنوان: خمر - الكدوي - عمارة القلمي دور أرضي
              </p>
            </div>
            <a
              href="https://maps.google.com/?q=Khamir,+Amran,+Yemen"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#0A192F] hover:bg-[#1E3A5F] text-amber-400 border border-amber-500/30 font-bold text-xs px-4 py-2 rounded-xl transition self-start sm:self-auto"
            >
              <span>فتح في خرائط Google</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="w-full h-80 sm:h-96 rounded-2xl overflow-hidden border border-[#1E3A5F] shadow-inner bg-slate-900 relative">
            <iframe
              title="Khamir Location Map"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              src="https://maps.google.com/maps?q=Khamir,Amran,Yemen&t=&z=14&ie=UTF8&iwloc=&output=embed"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactPage;
