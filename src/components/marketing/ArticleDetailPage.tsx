import React, { useState, useEffect, useRef } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Share2,
  BookOpen,
} from "lucide-react";
import { MarketingHeader } from "./MarketingHeader";
import { MarketingFooter } from "./MarketingFooter";
import {
  FALLBACK_ARTICLES,
  ArticleItem,
  ArticleCategory,
  normalizeArticleSlug,
  findFallbackArticle,
  getCategoryPlaceholderIcon,
} from "./ResourcesPage";
import { supabase } from "../../lib/supabaseClient";

export const ArticleDetailPage: React.FC = () => {
  const params = useParams<{ slug?: string; "*"?: string }>();
  const location = useLocation();
  const slug =
    params.slug ||
    params["*"]?.split("/").filter(Boolean)[0] ||
    location.pathname
      .replace(/^\/(articles|resources)\//, "")
      .split("/")
      .filter(Boolean)[0] ||
    undefined;
  const resolvedSlug = normalizeArticleSlug(slug);

  const [article, setArticle] = useState<ArticleItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [imageError, setImageError] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    setImageError(false);

    const fetchArticle = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setLoading(true);
      try {
        const slugCandidates = Array.from(
          new Set([slug, resolvedSlug].filter((v): v is string => Boolean(v)))
        );

        const { data, error } = await supabase
          .from("marketing_pages")
          .select("id, slug, title_ar, title, category, category_label_ar, summary_ar, meta_desc_ar, content_ar, content, og_image, image_url, author, published_date, read_time")
          .in("slug", slugCandidates)
          .limit(1)
          .maybeSingle();

        if (!mounted) return;
        const fallbackMatch = findFallbackArticle(slug);

        if (!error && data) {
          const remoteContent = data.content_ar || data.content || "";
          const useFallbackContent =
            fallbackMatch && remoteContent.trim().length < 250
              ? fallbackMatch.content_ar
              : remoteContent;

          setArticle({
            id: data.id || resolvedSlug,
            slug: normalizeArticleSlug(data.slug),
            title_ar: data.title_ar || data.title || fallbackMatch?.title_ar || "",
            category: (data.category || fallbackMatch?.category || "Finance") as ArticleCategory,
            category_label_ar:
              data.category_label_ar || fallbackMatch?.category_label_ar || "المالية والمحاسبة",
            summary_ar: data.summary_ar || data.meta_desc_ar || fallbackMatch?.summary_ar || "",
            content_ar: useFallbackContent || fallbackMatch?.content_ar || "",
            og_image: data.og_image || data.image_url || fallbackMatch?.og_image || "",
            image_url: data.image_url || data.og_image || fallbackMatch?.og_image || "",
            author: data.author || fallbackMatch?.author || "فريق MeDo ERP",
            published_date: data.published_date || fallbackMatch?.published_date || "ديسمبر 2026",
            read_time: data.read_time || fallbackMatch?.read_time || "8 دقائق قراءة",
          });
        } else {
          setArticle(fallbackMatch || FALLBACK_ARTICLES[0]);
        }
      } catch {
        const fallbackMatch = findFallbackArticle(slug);
        setArticle(fallbackMatch || FALLBACK_ARTICLES[0]);
      } finally {
        inFlightRef.current = false;
        if (mounted) setLoading(false);
      }
    };

    if (slug) {
      fetchArticle();
    } else {
      setArticle(FALLBACK_ARTICLES[0]);
      setLoading(false);
    }

    return () => {
      mounted = false;
    };
  }, [slug, resolvedSlug]);

  const currentIndex = FALLBACK_ARTICLES.findIndex(
    (a) => a.slug === resolvedSlug || a.slug === slug
  );
  const prevArticle = currentIndex > 0 ? FALLBACK_ARTICLES[currentIndex - 1] : null;
  const nextArticle =
    currentIndex !== -1 && currentIndex < FALLBACK_ARTICLES.length - 1
      ? FALLBACK_ARTICLES[currentIndex + 1]
      : null;

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";
  const shareTitle = article ? article.title_ar : "مقال من MeDo ERP";

  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(currentUrl).catch(() => undefined);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#0A192F] text-slate-100 flex items-center justify-center font-sans">
        <div className="text-center space-y-3">
          <BookOpen className="w-8 h-8 text-[#C9A227] animate-bounce mx-auto" />
          <p className="text-sm font-bold text-slate-300">جاري تحميل المقال...</p>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen w-full bg-[#0A192F] text-slate-100 flex flex-col font-sans" dir="rtl">
        <MarketingHeader />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="text-center space-y-4 max-w-md bg-[#112240] p-8 rounded-2xl border border-[#1E3A8A]/50">
            <h1 className="text-xl font-black text-white">المقال غير موجود</h1>
            <p className="text-xs text-slate-400">عذراً، لم نتمكن من العثور على المقال المطلوب.</p>
            <Link
              to="/resources"
              className="min-h-[40px] px-5 rounded-lg bg-[#C9A227] text-[#0A192F] font-bold text-xs inline-flex items-center gap-2"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة لمركز المعرفة</span>
            </Link>
          </div>
        </main>
        <MarketingFooter />
      </div>
    );
  }

  const coverUrl = article.og_image || article.image_url || "";
  const showImage = Boolean(coverUrl) && !imageError;
  const PlaceholderIcon = getCategoryPlaceholderIcon(article.category);

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden bg-[#0A192F] text-slate-100 font-sans selection:bg-[#C9A227] selection:text-[#0A192F]"
      dir="rtl"
    >
      <MarketingHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 space-y-8 sm:space-y-10">
        {/* Breadcrumb / Back button */}
        <div>
          <Link
            to="/resources"
            className="min-h-[40px] inline-flex items-center gap-2 text-xs font-bold text-[#C9A227] hover:underline"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة لجميع المقالات والموارد</span>
          </Link>
        </div>

        {/* Article Header with Luxurious Cover Image */}
        <header className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden shadow-xl shadow-black/25">
          {/* Cover Image / CSS Fallback Banner */}
          <div className="relative h-60 sm:h-80 w-full overflow-hidden bg-[#0A192F]">
            {showImage ? (
              <img
                src={coverUrl}
                alt={article.title_ar}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0A192F] via-[#112240] to-[#1E3A8A]/60 flex items-center justify-center relative">
                <div
                  className="absolute inset-0 opacity-20"
                  style={{
                    backgroundImage: "radial-gradient(#C9A227 1px, transparent 1px)",
                    backgroundSize: "20px 20px",
                  }}
                />
                <div className="relative z-10 w-20 h-20 rounded-2xl bg-[#0A192F]/85 border border-[#C9A227]/40 flex items-center justify-center shadow-2xl">
                  <PlaceholderIcon className="w-10 h-10 text-[#C9A227]" />
                </div>
              </div>
            )}

            {/* Contrast Scrim Gradient Overlay */}
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#112240] via-[#0A192F]/50 to-transparent pointer-events-none"
              aria-hidden="true"
            />

            {/* Floating Category Badge over Cover */}
            <div className="absolute bottom-4 right-6 left-6 flex flex-wrap items-center justify-between gap-3 z-10">
              <span className="text-xs font-bold px-3 py-1 rounded-md bg-[#0A192F]/90 text-[#C9A227] border border-[#C9A227]/40">
                {article.category_label_ar}
              </span>

              <div className="flex items-center gap-3 text-xs text-slate-200 bg-[#0A192F]/90 px-3 py-1.5 rounded-md border border-[#1E3A8A]/50">
                <span className="flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>{article.read_time || "8 دقائق قراءة"}</span>
                </span>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>{article.published_date || "ديسمبر 2026"}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-10 space-y-5">
            <h1
              className="text-2xl sm:text-4xl font-black text-white leading-tight"
              style={{ textWrap: "balance" }}
            >
              {article.title_ar}
            </h1>

            {article.summary_ar && (
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {article.summary_ar}
              </p>
            )}

            <div className="pt-4 flex items-center gap-3 text-xs text-slate-300 border-t border-[#1E3A8A]/40">
              <div className="w-9 h-9 rounded-full bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center font-bold text-[#C9A227] shrink-0">
                م
              </div>
              <div>
                <div className="font-bold text-white">{article.author || "فريق MeDo ERP"}</div>
                <div className="text-[11px] text-slate-400">خبير النظم والحلول المحاسبية</div>
              </div>
            </div>
          </div>
        </header>

        {/* Article Body Content */}
        <article className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 sm:p-10 space-y-6 text-slate-200 text-sm sm:text-base leading-relaxed [&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-black [&_h2]:text-[#C9A227] [&_h2]:mt-8 [&_h2]:mb-3 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-white [&_h3]:mt-5 [&_h3]:mb-2 [&_p]:mb-4 [&_ul]:list-disc [&_ul]:pr-5 [&_ul]:space-y-2 [&_li]:text-slate-300 [&_strong]:text-white">
          <div dangerouslySetInnerHTML={{ __html: article.content_ar }} />
        </article>

        {/* Share Section */}
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <Share2 className="w-4 h-4 text-[#C9A227]" />
            <span>مشاركة المقال مع زملائك وفريق العمل:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${shareTitle}\n${currentUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-xs font-bold text-emerald-400 hover:bg-[#1E3A8A]/40 transition-colors inline-flex items-center justify-center whitespace-nowrap"
            >
              واتساب
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(currentUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-xs font-bold text-slate-200 hover:bg-[#1E3A8A]/40 transition-colors inline-flex items-center justify-center whitespace-nowrap"
            >
              منصة X
            </a>
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(currentUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-xs font-bold text-blue-400 hover:bg-[#1E3A8A]/40 transition-colors inline-flex items-center justify-center whitespace-nowrap"
            >
              لينكد إن
            </a>
            <button
              type="button"
              onClick={() => handleCopyLink()}
              className="min-h-[40px] px-4 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black hover:bg-[#b59020] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? "تم النسخ!" : "نسخ الرابط"}
            </button>
          </div>
        </div>

        {/* Previous / Next Navigation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {prevArticle ? (
            <Link
              to={`/articles/${prevArticle.slug}`}
              className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 rounded-xl p-4 flex items-center gap-3 transition-colors group"
            >
              <ArrowRight className="w-5 h-5 text-[#C9A227] shrink-0 group-hover:-translate-x-1 transition-transform" />
              <div className="min-w-0 text-right">
                <div className="text-[11px] text-slate-400">المقال السابق</div>
                <div className="text-xs font-black text-white truncate">{prevArticle.title_ar}</div>
              </div>
            </Link>
          ) : (
            <div />
          )}

          {nextArticle ? (
            <Link
              to={`/articles/${nextArticle.slug}`}
              className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 rounded-xl p-4 flex items-center justify-between gap-3 transition-colors group sm:col-start-2"
            >
              <div className="min-w-0 text-right">
                <div className="text-[11px] text-slate-400">المقال التالي</div>
                <div className="text-xs font-black text-white truncate">{nextArticle.title_ar}</div>
              </div>
              <ArrowLeft className="w-5 h-5 text-[#C9A227] shrink-0 group-hover:translate-x-1 transition-transform" />
            </Link>
          ) : (
            <div />
          )}
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default ArticleDetailPage;
