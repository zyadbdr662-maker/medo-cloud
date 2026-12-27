import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Building2, 
  Target, 
  Compass, 
  Lightbulb, 
  ShieldCheck, 
  Award, 
  Handshake, 
  Phone, 
  Mail, 
  MessageSquare, 
  MapPin, 
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Zap,
  Globe
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const AboutPage = () => {
  const { lang } = useLanguage();

  const values = [
    {
      icon: <Lightbulb className="w-8 h-8 text-amber-400" />,
      title: lang === 'ar' ? 'الابتكار التقني' : 'Innovation',
      desc: lang === 'ar' ? 'نتبنى أحدث معايير الحوسبة السحابية والذكاء المالي لتقديم حلول أعمال استباقية تفهم الواقع المالي المعقد.' : 'Adopting cutting-edge cloud & AI technologies to deliver proactive solutions.'
    },
    {
      icon: <ShieldCheck className="w-8 h-8 text-emerald-400" />,
      title: lang === 'ar' ? 'الأمان والنزاهة المصرفية' : 'Integrity & Security',
      desc: lang === 'ar' ? 'نلتزم بأعلى معايير التشفير (AES-256) والدقة المحاسبية لحماية بيانات عملائنا في بيئة معزولة تماماً.' : 'Committed to utmost transparency, financial precision, and bank-grade security.'
    },
    {
      icon: <Award className="w-8 h-8 text-blue-400" />,
      title: lang === 'ar' ? 'الجودة بمعايير SAP' : 'Enterprise Quality',
      desc: lang === 'ar' ? 'نقدم حلولاً هندسية فائقة الدقة تلبي وتفوق تطلعات كبرى الشركات والمؤسسات التجارية في المنطقة.' : 'Delivering high-precision engineering products that exceed client expectations.'
    },
    {
      icon: <Handshake className="w-8 h-8 text-purple-400" />,
      title: lang === 'ar' ? 'الشراكة والنجاح المشترك' : 'Sustainable Partnerships',
      desc: lang === 'ar' ? 'نبني علاقات طويلة الأمد مع شركائنا وعملائنا قائمة على الثقة، الدعم الفني المستمر، والنمو المتبادل.' : 'Building sustainable long-term relationships founded on trust and mutual success.'
    }
  ];

  return (
    <div className="bg-[#0A192F] text-slate-100 min-h-screen w-full overflow-x-hidden py-10 px-4 sm:px-6 lg:px-8 font-sans selection:bg-amber-500 selection:text-slate-900" dir="rtl">
      <div className="max-w-6xl mx-auto space-y-10">
        
        {/* Top Breadcrumb & Return to Home */}
        <div className="flex items-center justify-between flex-wrap gap-4 bg-[#112240] p-4 rounded-2xl border border-[#1E3A5F]">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-300">
            <a href="/" className="hover:text-amber-400 transition-colors">الرئيسية</a>
            <span className="text-slate-600">/</span>
            <span className="text-amber-400">عن المنظومة وميدو تك</span>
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

        {/* Header Hero Banner */}
        <div className="bg-gradient-to-br from-[#112240] via-[#0D1C34] to-[#1E3A5F] rounded-3xl p-8 sm:p-14 text-white relative overflow-hidden border border-amber-500/30 shadow-2xl">
          <div className="absolute top-0 right-0 w-80 h-80 rounded-full pointer-events-none bg-[radial-gradient(circle,rgba(245,158,11,0.14)_0%,transparent_70%)]" />
          
          <div className="relative z-10 max-w-4xl">
            <div className="inline-flex items-center gap-2 bg-amber-500/15 border border-amber-500/30 text-amber-400 px-4 py-1.5 rounded-full text-xs font-black tracking-wide mb-6">
              <Building2 className="w-4 h-4 text-amber-400" />
              <span>ميدو تك للحلول البرمجية السحابية • MeDo Tech</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white mb-6 leading-tight">
              منظومة MeDo ERP للحلول الإدارية والمالية
            </h1>

            <p className="text-base sm:text-lg lg:text-xl text-slate-300 leading-relaxed font-medium">
              ميدو تك للحلول البرمجية هي شركة تقنية رائدة في تطوير أنظمة ERP السحابية والهجينة، مصممة لإدارة وتخطيط الموارد وفق المعايير المحاسبية الدولية IFRS/GAAP، مع حلول جذرية لمعالجة فوارق العملة اليمنية وتوفير أمان بمستوى بنكي.
            </p>
          </div>
        </div>

        {/* Vision and Mission Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Vision */}
          <div className="bg-[#112240] rounded-3xl p-8 sm:p-10 shadow-xl border border-[#1E3A5F] hover:border-amber-500/40 transition duration-300">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-6">
              <Compass className="w-7 h-7" />
            </div>
            <div className="flex items-center gap-2 mb-4">
              <span className="text-2xl">🇾🇪</span>
              <h2 className="text-2xl font-black text-white">
                رؤيتنا (Our Vision)
              </h2>
            </div>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed font-medium">
              أن نكون المنصة السحابية المحاسبية والإدارية الأولى في اليمن والمنطقة، من خلال تمكين كافة المؤسسات التجارية والخدمية من تحقيق التحول الرقمي الشامل بأعلى كفاءة وأمان وبأقل تكلفة تشغيلية.
            </p>
          </div>

          {/* Mission */}
          <div className="bg-[#112240] rounded-3xl p-8 sm:p-10 shadow-xl border border-[#1E3A5F] hover:border-blue-500/40 transition duration-300">
            <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-6">
              <Target className="w-7 h-7" />
            </div>
            <div className="flex items-center gap-2 mb-4">
              <span className="text-2xl">🎯</span>
              <h2 className="text-2xl font-black text-white">
                رسالتنا (Our Mission)
              </h2>
            </div>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed font-medium">
              تمكين الشركات من اتخاذ قرارات مالية حاسمة ودقيقة عبر منظومة محاسبية ذكية تدعم التدفقات النقدية اللحظية، وتلائم تعقيدات السوق اليمني، مع توفير أمان بمستوى بنكي ودعم فني متميز ومستمر.
            </p>
          </div>
        </div>

        {/* Values Section */}
        <div className="bg-[#112240] rounded-3xl p-8 sm:p-12 shadow-xl border border-[#1E3A5F]">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-2 text-2xl mb-2">
              <Sparkles className="w-6 h-6 text-amber-400" />
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                قيمنا الجوهرية (Our Core Values)
              </h2>
            </div>
            <p className="text-sm sm:text-base text-slate-400">
              المبادئ الهندسية والأخلاقية التي تحكم كل سطر برمجي وميزة نطورها في MeDo ERP.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v, i) => (
              <div 
                key={i} 
                className="bg-[#0D1C34] p-6 rounded-2xl border border-[#1E3A5F] hover:border-amber-500/40 transition group"
              >
                <div className="mb-4">{v.icon}</div>
                <h3 className="text-lg font-bold text-white mb-2 group-hover:text-amber-400 transition-colors">
                  {v.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed font-medium">
                  {v.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Official Direct Contact Strip */}
        <div className="bg-[#112240] rounded-3xl p-8 shadow-xl border border-[#1E3A5F]">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <div className="text-xs font-bold text-slate-400 mb-1">
                📞 للتواصل والاستفسارات المباشرة مع الإدارة:
              </div>
              <div className="flex flex-wrap items-center gap-6 text-white">
                <a 
                  href="tel:+0967773586047" 
                  dir="ltr"
                  className="text-lg font-black hover:text-amber-400 transition flex items-center gap-2"
                >
                  <Phone className="w-5 h-5 text-amber-400" />
                  <span>+0967 773 586 047</span>
                </a>
                <span className="text-slate-600 hidden sm:inline">|</span>
                <a 
                  href="mailto:bdr.zyad@yandex.com" 
                  className="text-lg font-bold hover:text-amber-400 transition flex items-center gap-2"
                >
                  <Mail className="w-5 h-5 text-amber-400" />
                  <span>bdr.zyad@yandex.com</span>
                </a>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-2">
                <MapPin className="w-4 h-4 text-amber-400" />
                <span>خمر - الكدوي - عمارة القلمي دور أرضي، الجمهورية اليمنية</span>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <a
                href="https://wa.me/967773586047?text=مرحباً،%20أرغب%20في%20التواصل%20مع%20إدارة%20MeDo%20ERP"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md transition active:scale-95"
              >
                <MessageSquare className="w-4 h-4" />
                <span>واتساب مباشر</span>
              </a>
              <a
                href="/contact"
                className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 bg-[#0057D2] hover:bg-blue-600 text-white font-bold text-sm px-6 py-3 rounded-xl shadow-md transition active:scale-95"
              >
                <span>صفحة التواصل</span>
              </a>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default AboutPage;
