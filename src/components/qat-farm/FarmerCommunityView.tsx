import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import { WindowModal } from '../ui/WindowModal';

export interface FarmerCommunityViewProps {
  activeSlug: string;
  onBack?: () => void;
}

interface CommunityContentRow {
  id: string;
  content_type: string;
  title: string;
  description?: string | null;
  thumbnail_url?: string | null;
  media_url?: string | null;
  media_embed_code?: string | null;
  category?: string | null;
  source_name?: string | null;
  duration_minutes?: number | null;
  episode_number?: number | null;
  series_name?: string | null;
  publish_date?: string | null;
}

interface FarmerPostRow {
  id: string;
  author_name: string;
  author_email?: string | null;
  content: string;
  post_type: string;
  likes_count?: number;
  comments_count?: number;
  created_at: string;
}

interface FarmerMessageRow {
  id: string;
  post_id: string;
  from_name: string;
  from_email?: string | null;
  message: string;
  created_at: string;
}

const isSafeUrl = (url?: string | null): boolean => {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
};

export const FarmerCommunityView: React.FC<FarmerCommunityViewProps> = ({
  activeSlug,
  onBack,
}) => {
  const { currentUser } = useAuth();
  const userName = currentUser?.name || 'مزارع';
  const userEmail = (currentUser?.email || '').trim().toLowerCase();

  const [activeTab, setActiveTab] = useState<'serials' | 'news' | 'feed'>('serials');
  const [serials, setSerials] = useState<CommunityContentRow[]>([]);
  const [news, setNews] = useState<CommunityContentRow[]>([]);
  const [posts, setPosts] = useState<FarmerPostRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Filters
  const [serialCategory, setSerialCategory] = useState<string>('الكل');
  const [newsCategory, setNewsCategory] = useState<string>('الكل');
  const [postFilter, setPostFilter] = useState<string>('الكل');

  // Modals
  const [watchTarget, setWatchTarget] = useState<CommunityContentRow | null>(null);
  const [readTarget, setReadTarget] = useState<CommunityContentRow | null>(null);

  // New post
  const [newPostContent, setNewPostContent] = useState<string>('');
  const [newPostType, setNewPostType] = useState<string>('text');
  const [publishing, setPublishing] = useState<boolean>(false);

  // Comments modal
  const [commentPost, setCommentPost] = useState<FarmerPostRow | null>(null);
  const [comments, setComments] = useState<FarmerMessageRow[]>([]);
  const [newComment, setNewComment] = useState<string>('');
  const [loadingComments, setLoadingComments] = useState<boolean>(false);
  const [pendingDeletePostId, setPendingDeletePostId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    setLoading(true);
    try {
      const [serialsRes, newsRes, postsRes] = await Promise.all([
        supabase
          .from('community_content')
          .select('*')
          .eq('content_type', 'serial')
          .eq('is_published', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('community_content')
          .select('*')
          .in('content_type', ['news', 'article'])
          .eq('is_published', true)
          .order('publish_date', { ascending: false }),
        cleanSlug
          ? supabase
              .from('farmer_posts')
              .select('*')
              .eq('tenant_slug', cleanSlug)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (!serialsRes.error) setSerials((serialsRes.data || []) as CommunityContentRow[]);
      if (!newsRes.error) setNews((newsRes.data || []) as CommunityContentRow[]);
      if (!postsRes.error) setPosts((postsRes.data || []) as FarmerPostRow[]);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'تعذر تحميل محتوى المجتمع' });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const serialCategories = useMemo(
    () => ['الكل', ...Array.from(new Set(serials.map((s) => s.category || 'عام').filter(Boolean)))],
    [serials]
  );

  const newsCategories = useMemo(
    () => ['الكل', ...Array.from(new Set(news.map((n) => n.category || 'عام').filter(Boolean)))],
    [news]
  );

  const filteredSerials = useMemo(
    () =>
      serialCategory === 'الكل'
        ? serials
        : serials.filter((s) => (s.category || 'عام') === serialCategory),
    [serials, serialCategory]
  );

  const filteredNews = useMemo(
    () =>
      newsCategory === 'الكل'
        ? news
        : news.filter((n) => (n.category || 'عام') === newsCategory),
    [news, newsCategory]
  );

  const filteredPosts = useMemo(() => {
    if (postFilter === 'الكل') return posts;
    const map: Record<string, string> = {
      عروض: 'offer',
      أسئلة: 'question',
      أخبار: 'news_share',
    };
    const key = map[postFilter] || postFilter;
    return posts.filter((p) => p.post_type === key);
  }, [posts, postFilter]);

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostContent.trim()) return;
    setPublishing(true);
    setMessage(null);
    try {
      const { error } = await supabase.from('farmer_posts').insert([
        {
          tenant_slug: activeSlug.trim().toLowerCase(),
          author_name: userName,
          author_email: userEmail || null,
          content: newPostContent.trim(),
          post_type: newPostType,
          likes_count: 0,
          comments_count: 0,
        },
      ]);
      if (error) {
        setMessage({ type: 'error', text: `تعذر النشر: ${error.message}` });
        return;
      }
      setNewPostContent('');
      setMessage({ type: 'success', text: '✅ تم نشر المشاركة بنجاح' });
      await loadAll();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ أثناء النشر' });
    } finally {
      setPublishing(false);
    }
  };

  const handleLikePost = async (post: FarmerPostRow) => {
    const nextLikes = (Number(post.likes_count) || 0) + 1;
    try {
      const { error } = await supabase
        .from('farmer_posts')
        .update({ likes_count: nextLikes })
        .eq('id', post.id)
        .eq('tenant_slug', activeSlug.trim().toLowerCase());
      if (!error) {
        setPosts((prev) =>
          prev.map((p) => (p.id === post.id ? { ...p, likes_count: nextLikes } : p))
        );
      }
    } catch {
      // ignore like error
    }
  };

  const handleDeletePost = async (id: string) => {
    try {
      const { error } = await supabase
        .from('farmer_posts')
        .delete()
        .eq('id', id)
        .eq('tenant_slug', activeSlug.trim().toLowerCase());
      if (error) {
        setMessage({ type: 'error', text: `تعذر حذف المنشور: ${error.message}` });
        return;
      }
      setPendingDeletePostId(null);
      setPosts((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع' });
    }
  };

  const openComments = async (post: FarmerPostRow) => {
    setCommentPost(post);
    setNewComment('');
    setLoadingComments(true);
    try {
      const { data, error } = await supabase
        .from('farmer_messages')
        .select('*')
        .eq('tenant_slug', activeSlug.trim().toLowerCase())
        .eq('post_id', post.id)
        .order('created_at', { ascending: true });
      if (!error) setComments((data || []) as FarmerMessageRow[]);
      else setComments([]);
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentPost || !newComment.trim()) return;
    try {
      const { error } = await supabase.from('farmer_messages').insert([
        {
          tenant_slug: activeSlug.trim().toLowerCase(),
          post_id: commentPost.id,
          from_name: userName,
          from_email: userEmail || null,
          message: newComment.trim(),
          message_type: 'comment',
          is_read: false,
        },
      ]);
      if (error) {
        setMessage({ type: 'error', text: `تعذر إضافة التعليق: ${error.message}` });
        return;
      }
      const nextCount = (Number(commentPost.comments_count) || 0) + 1;
      await supabase
        .from('farmer_posts')
        .update({ comments_count: nextCount })
        .eq('id', commentPost.id)
        .eq('tenant_slug', activeSlug.trim().toLowerCase());
      setPosts((prev) =>
        prev.map((p) => (p.id === commentPost.id ? { ...p, comments_count: nextCount } : p))
      );
      setNewComment('');
      await openComments(commentPost);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع' });
    }
  };

  return (
    <div
      className="p-4 sm:p-6 pb-20 max-w-7xl mx-auto space-y-5 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      {/* Header */}
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-[#C9A227]">💬 مجتمع المزارعين</h2>
          <p className="text-xs text-slate-300 mt-1">
            مسلسلات توعوية وأخبار زراعية وتبادل خبرات وعروض بين المزارعين
          </p>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-200 text-xs font-bold cursor-pointer"
          >
            رجوع
          </button>
        )}
      </div>

      {message && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border ${
            message.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* 3 Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'serials', label: '🎬 مسلسلات' },
          { key: 'news', label: '📰 أخبار' },
          { key: 'feed', label: '💬 تواصل' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key as 'serials' | 'news' | 'feed')}
            className={`px-4 py-2 rounded-xl text-xs font-black border cursor-pointer ${
              activeTab === t.key
                ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                : 'bg-[#112240] text-slate-300 border-[#1E3A5F]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Serials Tab */}
      {activeTab === 'serials' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {serialCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSerialCategory(cat)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                  serialCategory === cat
                    ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                    : 'bg-[#112240] text-slate-300 border-[#1E3A5F]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          {loading ? (
            <div className="text-center py-10 text-slate-400 text-xs">⏳ جاري التحميل...</div>
          ) : filteredSerials.length === 0 ? (
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-xl p-8 text-center text-xs text-slate-400">
              لا توجد حلقات منشورة حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSerials.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#112240] border border-[#1E3A5F] rounded-2xl overflow-hidden flex flex-col justify-between shadow-lg"
                >
                  <div>
                    {isSafeUrl(item.thumbnail_url) ? (
                      <img
                        src={item.thumbnail_url!}
                        alt={item.title}
                        className="w-full h-40 object-cover bg-[#0A192F]"
                      />
                    ) : (
                      <div className="w-full h-40 bg-[#0A192F] flex items-center justify-center text-4xl">
                        🎬
                      </div>
                    )}
                    <div className="p-4 space-y-1.5">
                      <div className="text-[11px] font-bold text-[#C9A227]">
                        {item.series_name || 'مسلسل زراعي'}
                        {item.episode_number ? ` • حلقة ${item.episode_number}` : ''}
                      </div>
                      <h3 className="text-sm font-black text-white">{item.title}</h3>
                      <div className="text-[11px] text-slate-400">
                        {item.duration_minutes ? `${item.duration_minutes} دقيقة` : ''}
                        {item.category ? ` • ${item.category}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="p-4 pt-0">
                    <button
                      type="button"
                      onClick={() => setWatchTarget(item)}
                      className="w-full py-2 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-xs cursor-pointer"
                    >
                      مشاهدة
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* News Tab */}
      {activeTab === 'news' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {newsCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setNewsCategory(cat)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                  newsCategory === cat
                    ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                    : 'bg-[#112240] text-slate-300 border-[#1E3A5F]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          {loading ? (
            <div className="text-center py-10 text-slate-400 text-xs">⏳ جاري التحميل...</div>
          ) : filteredNews.length === 0 ? (
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-xl p-8 text-center text-xs text-slate-400">
              لا توجد أخبار منشورة حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredNews.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="text-[#C9A227] font-bold">{item.category || 'أخبار'}</span>
                      <span className="font-mono">{item.publish_date || ''}</span>
                    </div>
                    <h3 className="text-sm font-black text-white">{item.title}</h3>
                    <p className="text-xs text-slate-300 line-clamp-3">
                      {item.description || ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReadTarget(item)}
                    className="self-start px-4 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 text-xs font-bold cursor-pointer"
                  >
                    قراءة المزيد
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Community Feed Tab */}
      {activeTab === 'feed' && (
        <div className="space-y-4">
          <form
            onSubmit={handlePublishPost}
            className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4 space-y-3"
          >
            <textarea
              rows={3}
              value={newPostContent}
              onChange={(e) => setNewPostContent(e.target.value)}
              placeholder="شارك خبرتك أو عرضك أو سؤالك مع المزارعين..."
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 text-xs text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={newPostType}
                onChange={(e) => setNewPostType(e.target.value)}
                className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="text">منشور عام</option>
                <option value="offer">عرض</option>
                <option value="question">سؤال</option>
              </select>
              <button
                type="submit"
                disabled={publishing}
                className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-xs cursor-pointer disabled:opacity-50"
              >
                {publishing ? 'جاري النشر...' : 'نشر'}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            {['الكل', 'عروض', 'أسئلة', 'أخبار'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPostFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                  postFilter === f
                    ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                    : 'bg-[#112240] text-slate-300 border-[#1E3A5F]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {filteredPosts.length === 0 ? (
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-xl p-8 text-center text-xs text-slate-400">
              لا توجد مشاركات مطابقة بعد.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((post) => {
                const isOwn =
                  Boolean(userEmail) &&
                  String(post.author_email || '').trim().toLowerCase() === userEmail;
                return (
                  <div
                    key={post.id}
                    className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-black text-[#C9A227]">{post.author_name}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {String(post.created_at || '').slice(0, 10)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-100 whitespace-pre-line">
                      {post.content}
                    </p>
                    <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-[#1E3A5F]/60">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleLikePost(post)}
                          className="px-3 py-1 rounded-lg bg-[#0A192F] border border-rose-500/40 text-rose-300 text-xs font-bold cursor-pointer"
                        >
                          ❤️ {post.likes_count || 0}
                        </button>
                        <button
                          type="button"
                          onClick={() => void openComments(post)}
                          className="px-3 py-1 rounded-lg bg-[#0A192F] border border-sky-500/40 text-sky-300 text-xs font-bold cursor-pointer"
                        >
                          تعليق ({post.comments_count || 0})
                        </button>
                      </div>
                      {isOwn && (
                        <div className="flex items-center gap-1.5">
                          {pendingDeletePostId === post.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleDeletePost(post.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                              >
                                تأكيد
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeletePostId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeletePostId(post.id)}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold cursor-pointer"
                            >
                              حذف
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Watch Serial Modal */}
      <WindowModal
        isOpen={Boolean(watchTarget)}
        onClose={() => setWatchTarget(null)}
        title={`🎬 ${watchTarget?.title || ''}`}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-3">
          {isSafeUrl(watchTarget?.media_embed_code || watchTarget?.media_url) ? (
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
              <iframe
                src={watchTarget?.media_embed_code || watchTarget?.media_url || ''}
                title={watchTarget?.title || 'فيديو'}
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-[#0A192F] text-center text-xs text-slate-400">
              لا يتوفر رابط مشاهدة مباشر لهذه الحلقة.
            </div>
          )}
          {watchTarget?.description && (
            <p className="text-xs text-slate-300 leading-relaxed">{watchTarget.description}</p>
          )}
        </div>
      </WindowModal>

      {/* Read News Modal */}
      <WindowModal
        isOpen={Boolean(readTarget)}
        onClose={() => setReadTarget(null)}
        title={`📰 ${readTarget?.title || ''}`}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3 text-xs leading-relaxed text-slate-200">
          <div className="text-[11px] text-[#C9A227] font-bold">
            {readTarget?.source_name || ''} {readTarget?.publish_date ? `• ${readTarget.publish_date}` : ''}
          </div>
          <p className="whitespace-pre-line">{readTarget?.description || 'لا توجد تفاصيل إضافية.'}</p>
        </div>
      </WindowModal>

      {/* Comments Modal */}
      <WindowModal
        isOpen={Boolean(commentPost)}
        onClose={() => setCommentPost(null)}
        title={`💬 تعليقات منشور ${commentPost?.author_name || ''}`}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 text-slate-200">
            {commentPost?.content}
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {loadingComments ? (
              <div className="text-center py-4 text-slate-400">⏳ جاري تحميل التعليقات...</div>
            ) : comments.length === 0 ? (
              <div className="text-center py-4 text-slate-400">لا توجد تعليقات بعد.</div>
            ) : (
              comments.map((c) => (
                <div
                  key={c.id}
                  className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg p-2.5 space-y-1"
                >
                  <div className="flex justify-between text-[11px]">
                    <span className="font-bold text-[#C9A227]">{c.from_name}</span>
                    <span className="font-mono text-slate-400">
                      {String(c.created_at || '').slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-slate-200">{c.message}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleAddComment} className="flex gap-2">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="اكتب تعليقاً..."
              className="flex-1 bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] font-black cursor-pointer"
            >
              إرسال
            </button>
          </form>
        </div>
      </WindowModal>
    </div>
  );
};

export default FarmerCommunityView;
