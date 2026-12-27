import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  Calendar,
  User,
  ArrowRight,
  ArrowLeft,
  Clock,
  Search,
  Sparkles,
  BookOpen,
  Tag,
  Share2,
  ChevronLeft,
  Flame,
  Layers,
  ArrowUpRight
} from 'lucide-react';
import { blogData, BlogArticle } from '../../data/blogData';

// Fallback high-fidelity placeholder image for business/financial ERP articles
const DEFAULT_FALLBACK_IMAGE = "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?q=80&w=1200&auto=format&fit=crop";

export const BlogPage = () => {
  const { lang } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Sorted by date descending (latest first, preserving ID priority for same dates)
  const sortedArticles = useMemo(() => {
    return [...blogData.articles].sort((a, b) => {
      const timeDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (timeDiff !== 0) return timeDiff;
      return a.id - b.id;
    });
  }, []);

  // Filtered by category and search query
  const filteredArticles = useMemo(() => {
    return sortedArticles.filter((article: BlogArticle) => {
      const matchesCategory = 
        selectedCategory === 'الكل' || article.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch = 
        !q || 
        article.title.toLowerCase().includes(q) || 
        article.excerpt.toLowerCase().includes(q) || 
        article.content.toLowerCase().includes(q) || 
        (article.tags && article.tags.some(t => t.toLowerCase().includes(q)));
      
      return matchesCategory && matchesSearch;
    });
  }, [sortedArticles, selectedCategory, searchQuery]);

  // Featured article (Article 7 or first featured by default when not searching)
  const featuredArticle = useMemo(() => {
    if (searchQuery || selectedCategory !== 'الكل') return null;
    return sortedArticles.find(a => a.featured) || sortedArticles[0];
  }, [sortedArticles, searchQuery, selectedCategory]);

  // Articles for the grid
  const gridArticles = useMemo(() => {
    if (!featuredArticle) return filteredArticles;
    return filteredArticles.filter(a => a.id !== featuredArticle.id);
  }, [filteredArticles, featuredArticle]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      'الكل': blogData.articles.length
    };
    blogData.categories.forEach(cat => {
      counts[cat] = blogData.articles.filter(a => a.category === cat).length;
    });
    return counts;
  }, []);

  // Format estimated reading time helper
  const getReadTimeText = (article: BlogArticle) => {
    if (article.readTime) {
      return article.readTime.includes("قراءة") ? article.readTime : `قراءة في ${article.readTime}`;
    }
    // Calculate approximate read time based on word count (avg 180 words per minute)
    const wordCount = (article.content || article.excerpt || "").split(/\s+/).length;
    const minutes = Math.max(3, Math.ceil(wordCount / 180));
    return `قراءة في ${minutes} دقائق`;
  };

  return (
    <div className="bg-[#0A192F] text-slate-100 min-h-screen w-full overflow-x-hidden py-12 px-4 sm:px-6 lg:px-8 font-sans selection:bg-amber-500 selection:text-slate-900" dir="rtl">
      
      {/* Top Breadcrumb & Return to Home */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4 bg-[#112240] p-4 rounded-2xl border border-[#1E3A5F]">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-300">
            <a href="/" className="hover:text-amber-400 transition-colors">الرئيسية</a>
            <span className="text-slate-600">/</span>
            <span className="text-amber-400">المدونة المعرفية وحلول الأعمال</span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/marketing/signup"
              className="px-4 py-2 bg-[#0057D2] hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
            >
              <span>تجربة النظام مجاناً</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            <span>مركز المعرفة والذكاء المالي • MeDo Tech</span>
          </div>
          
          <h1 className="text-3xl sm:text-5xl font-black text-white mb-4 tracking-tight leading-tight">
            مدونة MeDo ERP وحلول المحاسبة السحابية
          </h1>
          
          <p className="text-base sm:text-lg text-slate-300 leading-relaxed font-medium">
            رؤى وتطبيقات متخصصة في أنظمة تخطيط الموارد، فوارق العملة اليمنية، معايير المحاسبة الدولية (IFRS)، وأدوات الذكاء المالي لتعزيز السيولة والأرباح.
          </p>
        </div>

        {/* Search & Filter Controls */}
        <div className="mb-12 max-w-4xl mx-auto space-y-6">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-5 h-5 text-slate-400 absolute top-1/2 -translate-y-1/2 right-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن مقال أو موضوع (مثال: فوارق العملة، تدفقات نقدية، ذكاء اصطناعي، IFRS)..."
              className="w-full pr-12 pl-4 py-4 bg-[#112240] rounded-2xl border border-[#1E3A5F] text-sm text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-lg transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 -translate-y-1/2 left-4 text-xs font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-xl transition"
              >
                مسح
              </button>
            )}
          </div>

          {/* Categories Pills */}
          <div className="flex justify-center gap-2.5 flex-wrap">
            {['الكل', ...blogData.categories].map(cat => {
              const count = categoryCounts[cat] || 0;
              const isSelected = selectedCategory === cat;
              return (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/20'
                      : 'bg-[#112240] text-slate-300 border border-[#1E3A5F] hover:border-amber-500/40 hover:text-white'
                  }`}
                >
                  <span>{cat}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-md font-mono ${
                    isSelected ? 'bg-slate-950/20 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Featured Hero Article */}
        {featuredArticle && (
          <div className="mb-14 bg-gradient-to-br from-[#112240] via-[#0D1C34] to-[#1E3A5F] text-white rounded-3xl border border-amber-500/30 shadow-2xl overflow-hidden grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-8 sm:p-12 z-10 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4 flex-wrap">
                  <span className="bg-amber-500 text-slate-950 font-black text-xs px-3.5 py-1 rounded-full uppercase tracking-wider flex items-center gap-1 shadow-sm">
                    <Flame className="w-3.5 h-3.5 fill-current" />
                    <span>مقال مميز</span>
                  </span>
                  <span className="bg-blue-500/20 text-blue-300 border border-blue-400/30 text-xs px-3 py-1 rounded-full font-bold">
                    {featuredArticle.category}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-amber-300 font-bold bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{getReadTimeText(featuredArticle)}</span>
                  </span>
                </div>

                <Link to={`/blog/${featuredArticle.id}`}>
                  <h2 className="text-2xl sm:text-4xl font-extrabold text-white hover:text-amber-400 transition duration-200 mb-4 leading-snug">
                    {featuredArticle.title}
                  </h2>
                </Link>

                <p className="text-slate-300 text-sm sm:text-base mb-6 leading-relaxed line-clamp-3 font-medium">
                  {featuredArticle.excerpt}
                </p>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-4 pt-6 border-t border-[#1E3A5F]">
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-400" />
                    <span>{featuredArticle.date}</span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-amber-400" />
                    <span>{featuredArticle.author}</span>
                  </span>
                </div>

                <Link
                  to={`/blog/${featuredArticle.id}`}
                  className="inline-flex items-center gap-2 bg-[#0057D2] hover:bg-blue-600 text-white px-6 py-3 rounded-xl font-bold text-xs sm:text-sm transition duration-200 shadow-lg shadow-blue-900/40 active:scale-95"
                >
                  <span>قراءة المقال بالكامل</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 h-64 lg:h-full relative overflow-hidden min-h-[320px] bg-slate-900">
              <img
                src={featuredArticle.imageUrl || DEFAULT_FALLBACK_IMAGE}
                alt={featuredArticle.title}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = DEFAULT_FALLBACK_IMAGE;
                }}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transform hover:scale-105 transition duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#112240] lg:bg-gradient-to-r lg:from-[#112240] to-transparent opacity-60 pointer-events-none" />
            </div>
          </div>
        )}

        {/* Empty Search State */}
        {filteredArticles.length === 0 && (
          <div className="bg-[#112240] rounded-3xl p-12 text-center max-w-md mx-auto border border-[#1E3A5F] shadow-xl my-8">
            <BookOpen className="w-12 h-12 text-slate-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-white mb-2">
              لم يتم العثور على مقالات مطابقة
            </h3>
            <p className="text-xs text-slate-400 mb-6">
              جرب البحث بكلمات أخرى أو اختر تصنيفاً مختلفاً.
            </p>
            <button
              type="button"
              onClick={() => { setSelectedCategory('الكل'); setSearchQuery(''); }}
              className="px-5 py-2.5 rounded-xl bg-[#0057D2] text-white text-xs font-bold hover:bg-blue-600 transition"
            >
              عرض جميع المقالات
            </button>
          </div>
        )}

        {/* Articles Grid */}
        {gridArticles.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {gridArticles.map((post: BlogArticle) => {
              const readTimeLabel = getReadTimeText(post);
              const articleImage = post.imageUrl || DEFAULT_FALLBACK_IMAGE;

              return (
                <article
                  key={post.id}
                  className="bg-[#112240] rounded-3xl shadow-lg hover:shadow-2xl hover:shadow-blue-950/60 transition-all duration-300 border border-[#1E3A5F] flex flex-col justify-between overflow-hidden group hover:-translate-y-1.5 hover:border-amber-500/50"
                >
                  {/* Thumbnail Image with Fallback & Overlays */}
                  <div className="h-52 w-full overflow-hidden relative bg-slate-900">
                    <img
                      src={articleImage}
                      alt={post.title}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = DEFAULT_FALLBACK_IMAGE;
                      }}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    
                    {/* Top Category Badge */}
                    <div className="absolute top-3 right-3 bg-slate-950/85 backdrop-blur-md text-amber-400 text-[11px] font-bold px-3 py-1 rounded-xl uppercase border border-amber-500/30 shadow-md">
                      {post.category}
                    </div>

                    {/* Reading Time Badge */}
                    <div className="absolute bottom-3 left-3 bg-slate-950/85 backdrop-blur-md text-slate-200 text-[11px] font-bold px-3 py-1 rounded-xl flex items-center gap-1.5 border border-white/10 shadow-md">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span>{readTimeLabel}</span>
                    </div>
                  </div>

                  <div className="p-6 sm:p-7 flex-grow flex flex-col justify-between space-y-4">
                    <div>
                      {/* Title */}
                      <Link to={`/blog/${post.id}`}>
                        <h2 className="text-lg sm:text-xl font-bold text-white mb-3 leading-snug group-hover:text-amber-400 transition-colors line-clamp-2">
                          {post.title}
                        </h2>
                      </Link>

                      {/* Meta: Date & Author */}
                      <div className="flex items-center text-xs text-slate-400 mb-3 space-x-2">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-amber-400" />
                          <span>{post.date}</span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-amber-400" />
                          <span>{post.author}</span>
                        </span>
                      </div>

                      {/* Excerpt */}
                      <p className="text-slate-300 text-sm leading-relaxed line-clamp-3 font-normal mb-4">
                        {post.excerpt}
                      </p>

                      {/* Tags */}
                      {post.tags && post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {post.tags.slice(0, 3).map(tag => (
                            <span
                              key={tag}
                              className="bg-amber-500/10 text-amber-300 text-[11px] px-2.5 py-0.5 rounded-lg font-semibold border border-amber-500/20"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-4 border-t border-[#1E3A5F] flex items-center justify-between mt-auto">
                      <Link
                        to={`/blog/${post.id}`}
                        className="inline-flex items-center gap-1.5 text-amber-400 font-bold text-xs sm:text-sm group-hover:text-white transition-colors"
                      >
                        <span>اقرأ المقال كاملاً</span>
                        <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                      </Link>
                      
                      <span className="text-[11px] text-slate-500 font-mono">
                        #{post.id}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default BlogPage;
