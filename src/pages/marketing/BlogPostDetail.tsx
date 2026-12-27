import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import Markdown from 'react-markdown';
import { useLanguage } from '../../context/LanguageContext';
import { blogData, BlogArticle } from '../../data/blogData';
import statData from '../../data/statdata.json';
import { 
  Calendar, 
  User, 
  ArrowLeft, 
  RefreshCw, 
  Clock, 
  Tag, 
  Share2, 
  Check, 
  History, 
  ChevronRight,
  BookOpen,
  ArrowRight,
  Sparkles,
  Flame
} from 'lucide-react';

const DEFAULT_FALLBACK_IMAGE = "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?q=80&w=1200&auto=format&fit=crop";

export const BlogPostDetail = () => {
  const { id } = useParams();
  const { lang } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [restoredNotification, setRestoredNotification] = useState<string | null>(null);

  useEffect(() => {
    if (!showHistoryModal || typeof document === 'undefined') return;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHistoryModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      document.documentElement.style.overflow = '';
    };
  }, [showHistoryModal]);

  const article = blogData.articles.find((a: BlogArticle) => a.id === Number(id));

  // Related articles (excluding current)
  const relatedArticles = blogData.articles
    .filter((a: BlogArticle) => a.id !== Number(id))
    .slice(0, 3);

  // Versions for this article
  const articleHistory = statData.history.filter(h => h.articleId === Number(id));

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // fallback
    }
  };

  const handleRestoreVersion = (version: string, timestamp: string) => {
    setShowHistoryModal(false);
    setRestoredNotification(
      lang === 'ar' 
        ? `تمت استعادة نسخة المقال (${version}) المؤرخة في ${timestamp} بنجاح!` 
        : `Article version (${version}) from ${timestamp} restored successfully!`
    );
    setTimeout(() => setRestoredNotification(null), 4000);
  };

  if (!article) {
    return (
      <div className="bg-[#0A192F] text-slate-100 min-h-screen w-full overflow-x-hidden py-16 px-4 flex flex-col items-center justify-center font-sans" dir="rtl">
        <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-2xl flex items-center justify-center mb-4 border border-red-500/20">
          <BookOpen className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-black text-white mb-3">
          المقال غير موجود
        </h1>
        <p className="text-slate-400 mb-6 text-sm">
          المقال الذي تبحث عنه قد يكون تم نقله أو تعديل رابطه.
        </p>
        <Link 
          to="/blog" 
          className="inline-flex items-center gap-2 bg-[#0057D2] text-white px-6 py-3 rounded-xl hover:bg-blue-600 font-bold text-sm transition"
        >
          <ArrowRight className="w-4 h-4 ml-1" />
          <span>العودة لجميع المقالات</span>
        </Link>
      </div>
    );
  }

  const articleImage = article.imageUrl || DEFAULT_FALLBACK_IMAGE;

  return (
    <div className="bg-[#0A192F] text-slate-100 min-h-screen w-full overflow-x-hidden py-10 px-4 sm:px-6 lg:px-8 font-sans selection:bg-amber-500 selection:text-slate-900" dir="rtl">
      {/* Toast notification for restore */}
      {restoredNotification && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-[#112240] text-white px-6 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-amber-500/50 text-sm animate-bounce">
          <RefreshCw className="w-4 h-4 text-amber-400" />
          <span>{restoredNotification}</span>
        </div>
      )}

      <div className="max-w-4xl mx-auto">
        {/* Navigation & Controls Bar */}
        <div className="flex justify-between items-center mb-8 bg-[#112240] p-4 rounded-2xl shadow-md border border-[#1E3A5F]">
          <Link 
            to="/blog" 
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-200 hover:text-amber-400 transition"
          >
            <ArrowRight className="w-4 h-4 ml-1" />
            <span>العودة للمدونة والمعرفة</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyLink()}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl border border-[#1E3A5F] text-slate-300 hover:text-white bg-[#0A192F] transition cursor-pointer"
              title="مشاركة الرابط"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">تم النسخ!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>مشاركة</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition cursor-pointer"
              title="سجل النسخ والاستعادة"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إصدارات المقال</span>
            </button>
          </div>
        </div>

        {/* Main Article Container */}
        <article className="bg-[#112240] rounded-3xl shadow-xl border border-[#1E3A5F] overflow-hidden mb-12">
          {/* Article Header Image Banner */}
          <div className="w-full h-72 sm:h-96 relative overflow-hidden bg-slate-900">
            <img
              src={articleImage}
              alt={article.title}
              onError={(e) => {
                (e.target as HTMLImageElement).src = DEFAULT_FALLBACK_IMAGE;
              }}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#112240] via-transparent to-transparent opacity-80 pointer-events-none" />
            <div className="absolute bottom-6 right-6 left-6 text-white flex items-center justify-between flex-wrap gap-2">
              <span className="bg-amber-500 text-slate-950 font-black text-xs px-3.5 py-1.5 rounded-xl uppercase tracking-wider shadow-md">
                {article.category}
              </span>
              {article.readTime && (
                <span className="flex items-center gap-1 text-xs bg-slate-950/90 px-3.5 py-1.5 rounded-xl border border-white/10 font-bold text-slate-200">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>{article.readTime.includes("قراءة") ? article.readTime : `قراءة في ${article.readTime}`}</span>
                </span>
              )}
            </div>
          </div>

          <div className="p-6 sm:p-12">
            {/* Metadata Bar */}
            <div className="flex items-center gap-4 mb-6 text-xs text-slate-400 border-b border-[#1E3A5F] pb-4 flex-wrap">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-400" />
                <span>{article.date}</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <User className="w-4 h-4 text-amber-400" />
                <span>{article.author}</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white mb-6 leading-tight">
              {article.title}
            </h1>

            <div className="text-slate-300 font-medium mb-8 p-6 rounded-2xl bg-[#0D1C34] border border-[#1E3A5F] leading-relaxed text-sm sm:text-base">
              {article.excerpt}
            </div>

            {/* Markdown Content */}
            <div className="markdown-body space-y-6 text-slate-300 leading-relaxed text-sm sm:text-base">
              <Markdown
                components={{
                  h2: ({ ...props }) => (
                    <h2 className="text-xl sm:text-2xl font-black text-white border-b-2 border-amber-500/40 pb-3 mt-8 mb-4 flex items-center gap-2" {...props} />
                  ),
                  h3: ({ ...props }) => (
                    <h3 className="text-lg sm:text-xl font-bold text-amber-400 mt-6 mb-3" {...props} />
                  ),
                  p: ({ ...props }) => (
                    <p className="text-slate-300 leading-relaxed my-3" {...props} />
                  ),
                  ul: ({ ...props }) => (
                    <ul className="list-disc list-inside space-y-2 mb-6 bg-[#0D1C34] p-5 rounded-2xl border border-[#1E3A5F]" {...props} />
                  ),
                  ol: ({ ...props }) => (
                    <ol className="list-decimal list-inside space-y-2 mb-6 bg-[#0D1C34] p-5 rounded-2xl border border-[#1E3A5F]" {...props} />
                  ),
                  li: ({ ...props }) => (
                    <li className="text-slate-300 leading-relaxed" {...props} />
                  ),
                  strong: ({ ...props }) => (
                    <strong className="text-amber-400 font-bold" {...props} />
                  ),
                  blockquote: ({ ...props }) => (
                    <blockquote className="border-r-4 border-amber-500 pr-5 py-3 my-6 bg-amber-500/10 rounded-l-2xl text-slate-200 italic" {...props} />
                  ),
                  pre: ({ ...props }) => (
                    <pre className="bg-[#0A192F] text-emerald-400 p-5 rounded-2xl overflow-x-auto text-xs my-6 font-mono border border-[#1E3A5F]" {...props} />
                  ),
                  code: ({ ...props }) => (
                    <code className="bg-amber-500/15 text-amber-300 font-bold px-2 py-0.5 rounded font-mono text-xs border border-amber-500/30" {...props} />
                  ),
                }}
              >
                {article.content}
              </Markdown>
            </div>

            {/* Tags */}
            {article.tags && article.tags.length > 0 && (
              <div className="mt-10 pt-6 border-t border-[#1E3A5F] flex items-center gap-2 flex-wrap">
                <Tag className="w-4 h-4 text-amber-400 ml-1" />
                <span className="text-xs font-bold text-slate-400 ml-2">
                  الكلمات المفتاحية:
                </span>
                {article.tags.map(tag => (
                  <span 
                    key={tag} 
                    className="bg-amber-500/10 text-amber-300 border border-amber-500/20 px-3 py-1 rounded-xl text-xs font-semibold"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Author / Executive Card Footer */}
            <div className="mt-10 p-6 bg-[#0D1C34] rounded-2xl border border-[#1E3A5F] flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-500 text-slate-950 font-black flex items-center justify-center text-lg shadow-md">
                  M
                </div>
                <div>
                  <h4 className="font-bold text-white text-base">{article.author}</h4>
                  <p className="text-xs text-slate-400">
                    منظومة MeDo ERP السحابية • ميدو تك للحلول البرمجية
                  </p>
                </div>
              </div>
              <a
                href="/marketing/signup"
                className="bg-[#0057D2] hover:bg-blue-600 text-white text-xs font-bold px-6 py-3 rounded-xl transition shadow-lg shadow-blue-900/40"
              >
                تجربة النظام 14 يوماً مجاناً
              </a>
            </div>
          </div>
        </article>

        {/* Related Articles Section */}
        {relatedArticles.length > 0 && (
          <section className="mb-16">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <span>مقالات ذات صلة قد تهمك</span>
              </h3>
              <Link 
                to="/blog" 
                className="text-xs sm:text-sm font-bold text-amber-400 hover:underline flex items-center gap-1"
              >
                <span>عرض المزيد</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedArticles.map((rel: BlogArticle) => (
                <div 
                  key={rel.id} 
                  className="bg-[#112240] rounded-2xl border border-[#1E3A5F] shadow-md hover:border-amber-500/40 transition flex flex-col justify-between overflow-hidden group"
                >
                  <div className="h-36 w-full overflow-hidden bg-slate-900 relative">
                    <img 
                      src={rel.imageUrl || DEFAULT_FALLBACK_IMAGE} 
                      alt={rel.title} 
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = DEFAULT_FALLBACK_IMAGE;
                      }}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500" 
                    />
                    <div className="absolute top-2 right-2 bg-slate-950/90 text-amber-400 text-[10px] font-bold px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                      {rel.category}
                    </div>
                  </div>
                  <div className="p-4 flex flex-col justify-between flex-grow">
                    <div>
                      <Link to={`/blog/${rel.id}`}>
                        <h4 className="font-bold text-white text-sm leading-snug hover:text-amber-400 transition line-clamp-2 mb-2">
                          {rel.title}
                        </h4>
                      </Link>
                      <p className="text-xs text-slate-400 line-clamp-2 mb-3">
                        {rel.excerpt}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#1E3A5F] text-[11px] text-slate-400">
                      <span>{rel.date}</span>
                      <Link 
                        to={`/blog/${rel.id}`} 
                        className="font-bold text-amber-400 hover:text-white flex items-center gap-1"
                      >
                        <span>قراءة</span>
                        <ArrowLeft className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Revision History & Restore Modal */}
      {showHistoryModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowHistoryModal(false);
          }}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl border border-[#1E3A5F] animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-[#1E3A5F] mb-4">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-lg text-white">
                  سجل إصدارات المقال
                </h3>
              </div>
              <button 
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="text-slate-400 hover:text-white text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              يمكنك الاطلاع على تاريخ مراجعات هذا المقال أو استعادته للمزامنة.
            </p>

            <div className="space-y-3 mb-6 max-h-60 overflow-y-auto">
              {articleHistory.length > 0 ? (
                articleHistory.map((hist, idx) => (
                  <div 
                    key={idx} 
                    className="p-3.5 bg-[#0D1C34] rounded-xl border border-[#1E3A5F] flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">
                        النسخة {hist.version}
                      </div>
                      <div className="text-slate-400 text-[11px] flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3 text-amber-400" /> {hist.timestamp}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(hist.version, hist.timestamp)}
                      className="px-3 py-1.5 bg-[#0057D2] text-white rounded-lg hover:bg-blue-600 font-bold transition cursor-pointer"
                    >
                      استعادة
                    </button>
                  </div>
                ))
              ) : (
                <div className="p-4 bg-[#0D1C34] text-center rounded-xl text-xs text-slate-400 border border-[#1E3A5F]">
                  النسخة الحالية هي النسخة المعتمدة الموثقة في المنظومة.
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-300 hover:bg-[#1E3A5F] rounded-lg transition cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BlogPostDetail;
