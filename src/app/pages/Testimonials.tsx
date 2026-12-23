import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Star, MessageSquareQuote, CheckCircle2, Send, ShoppingBag } from 'lucide-react';
import { motion } from 'motion/react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { fetchApprovedTestimonials, submitReview, type ReviewRecord } from '../../lib/api';
import { useSiteSettings, parseTestimonialsJson } from '../context/SiteSettingsContext';
import { useAuth } from '../context/AuthContext';
import { setMetaTags } from '../../lib/seo';
import { supabase } from '../../lib/supabase';

function safeDateLabel(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return format(d, 'MMM dd, yyyy');
}

export function Testimonials() {
  const settings = useSiteSettings();
  const { user } = useAuth();

  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [starFilter, setStarFilter] = useState<number | 'all'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const loadTestimonials = async () => {
    try {
      setLoadError(null);
      const data = await fetchApprovedTestimonials();
      setReviews(data);
    } catch (err: any) {
      setLoadError(err?.message || 'Could not load customer testimonials right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setMetaTags({
      title: 'Customer Testimonials',
      description: 'Read verified and approved customer reviews for Lima Essential Variety Store.',
    });

    loadTestimonials();

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === 'visible') {
        loadTestimonials();
      }
    };
    window.addEventListener('focus', loadTestimonials);
    document.addEventListener('visibilitychange', handleVisibilityRefresh);

    const channel = supabase
      .channel('public-testimonials-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => {
        loadTestimonials();
      })
      .subscribe();

    return () => {
      window.removeEventListener('focus', loadTestimonials);
      document.removeEventListener('visibilitychange', handleVisibilityRefresh);
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (user && !displayName) {
      setDisplayName(user.user_metadata?.full_name || user.email?.split('@')[0] || '');
    }
  }, [user, displayName]);

  const fallbackItems = useMemo(() => parseTestimonialsJson(settings.testimonials_json), [settings.testimonials_json]);

  const normalizedItems = useMemo(() => {
    if (reviews.length > 0) {
      return reviews.map((r) => ({
        id: r.id,
        name: r.customer_name || 'Verified Customer',
        subtitle: r.product?.name || 'Store Review',
        productId: r.product?.id || null,
        rating: Math.min(5, Math.max(1, Number(r.rating || 5))),
        body: r.body,
        date: safeDateLabel(r.created_at),
        isFeatured: r.show_on_home,
      }));
    }
    return fallbackItems.map((t, idx) => ({
      id: `default-${idx}`,
      name: t.name,
      subtitle: t.role || 'Verified Customer',
      productId: null as string | null,
      rating: t.rate,
      body: t.body,
      date: '',
      isFeatured: true,
    }));
  }, [reviews, fallbackItems]);

  const filteredItems = useMemo(() => {
    if (starFilter === 'all') return normalizedItems;
    return normalizedItems.filter((item) => item.rating === starFilter);
  }, [normalizedItems, starFilter]);

  const averageRating = useMemo(() => {
    if (normalizedItems.length === 0) return '0.0';
    const total = normalizedItems.reduce((sum, item) => sum + item.rating, 0);
    return (total / normalizedItems.length).toFixed(1);
  }, [normalizedItems]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('Please sign in to submit a testimonial.');
      return;
    }
    if (body.trim().length < 8) {
      toast.error('Please write at least a short sentence about your experience.');
      return;
    }

    setSubmitting(true);
    try {
      await submitReview({
        product_id: null,
        customer_id: user.id,
        customer_name: displayName.trim() || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Customer',
        rating,
        body: body.trim(),
      });
      setBody('');
      setRating(5);
      setSubmittedNotice(true);
      setFormOpen(false);
      toast.success('Thank you! Your testimonial has been sent for review.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not submit your testimonial. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 py-10 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back link */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-300 hover:text-primary dark:hover:text-blue-400 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Home
        </Link>

        {/* Header */}
        <div className="bg-white dark:bg-gray-900 rounded-3xl sm:rounded-[40px] border border-gray-200 dark:border-gray-800 p-6 sm:p-10 lg:p-12 shadow-sm mb-8 sm:mb-12">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-primary dark:text-blue-400 mb-3">
                <MessageSquareQuote className="w-4 h-4" aria-hidden="true" />
                {settings.testimonials_eyebrow || 'Customer Reviews'}
              </div>
              <h1 className="text-3xl sm:text-5xl font-black text-gray-900 dark:text-white tracking-tight mb-3">
                All Customer Testimonials
              </h1>
              <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 font-medium leading-relaxed">
                Every review shown here has been reviewed and approved by our team so shoppers can trust the feedback they read.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl px-6 py-4 text-center">
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <span className="text-3xl font-black text-gray-900 dark:text-white">{averageRating}</span>
                  <Star className="w-6 h-6 text-amber-500 fill-amber-400" aria-hidden="true" />
                </div>
                <div className="text-xs font-bold text-gray-600 dark:text-gray-300">
                  {normalizedItems.length} {normalizedItems.length === 1 ? 'Review' : 'Reviews'}
                </div>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedNotice(false);
                    setFormOpen((prev) => !prev);
                  }}
                  className="px-6 py-4 bg-primary text-primary-foreground rounded-2xl text-xs font-extrabold uppercase tracking-wider hover:bg-primary/90 shadow-lg transition-all whitespace-nowrap"
                >
                  {formOpen ? 'Close Form' : 'Share Your Experience'}
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center px-6 py-4 bg-primary text-primary-foreground rounded-2xl text-xs font-extrabold uppercase tracking-wider hover:bg-primary/90 shadow-lg transition-all whitespace-nowrap"
                >
                  Sign In to Review
                </Link>
              )}
            </div>
          </div>

          {submittedNotice && (
            <div
              role="status"
              className="mt-6 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 flex items-start gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm font-medium">
                <strong>Thank you for your feedback!</strong> Your review is now waiting for approval by our team before it appears publicly.
              </div>
            </div>
          )}

          {formOpen && user && (
            <form
              onSubmit={handleSubmit}
              className="mt-8 pt-8 border-t border-gray-200 dark:border-gray-800 space-y-5 max-w-2xl"
            >
              <h2 className="text-lg font-black text-gray-900 dark:text-white">
                Write a Store Testimonial
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="testimonial-name"
                    className="block text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2"
                  >
                    Display Name
                  </label>
                  <input
                    id="testimonial-name"
                    type="text"
                    required
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Chidinma A."
                    className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                  />
                </div>

                <div>
                  <span className="block text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">
                    Your Rating
                  </span>
                  <div className="flex items-center gap-2 py-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} out of 5 stars`}
                        onClick={() => setRating(star)}
                        className="p-1 hover:scale-110 transition-transform"
                      >
                        <Star
                          className={`w-7 h-7 ${
                            star <= rating
                              ? 'text-amber-500 fill-amber-400'
                              : 'text-gray-300 dark:text-gray-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="testimonial-body"
                  className="block text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2"
                >
                  Your Feedback
                </label>
                <textarea
                  id="testimonial-body"
                  rows={4}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share how your order, delivery, or support experience went..."
                  className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-gray-500 dark:placeholder:text-gray-400"
                />
                <p className="mt-1.5 text-xs text-gray-600 dark:text-gray-400">
                  Reviews are checked by our team before publishing to this page.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-primary text-primary-foreground rounded-xl text-xs font-extrabold uppercase tracking-wider hover:bg-primary/90 disabled:opacity-50 shadow-md"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'Submitting...' : 'Submit for Approval'}
              </button>
            </form>
          )}
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2 mb-8" role="group" aria-label="Filter testimonials by star rating">
          {(['all', 5, 4, 3, 2, 1] as const).map((option) => {
            const active = starFilter === option;
            return (
              <button
                key={String(option)}
                type="button"
                onClick={() => setStarFilter(option)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border transition-all ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 border-gray-300 dark:border-gray-700 hover:border-primary/50'
                }`}
              >
                {option === 'all' ? (
                  'All Ratings'
                ) : (
                  <>
                    <span>{option}</span>
                    <Star className={`w-3.5 h-3.5 ${active ? 'fill-current' : 'text-amber-500 fill-amber-400'}`} aria-hidden="true" />
                  </>
                )}
              </button>
            );
          })}
        </div>

        {loadError && (
          <div
            role="alert"
            className="mb-8 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100 text-sm font-medium flex flex-wrap items-center justify-between gap-3"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadTestimonials}
              className="px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        )}

        {/* Testimonials grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-56 rounded-3xl bg-gray-200 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white dark:bg-gray-900 rounded-3xl border-2 border-dashed border-gray-300 dark:border-gray-700 p-12 text-center">
            <Star className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-black text-gray-900 dark:text-white mb-2">
              No testimonials match this filter
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              Try viewing all ratings or browse our latest products.
            </p>
            {starFilter !== 'all' ? (
              <button
                type="button"
                onClick={() => setStarFilter('all')}
                className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-extrabold uppercase tracking-wider hover:bg-primary/90"
              >
                Show All Ratings
              </button>
            ) : (
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-extrabold uppercase tracking-wider hover:bg-primary/90"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                Browse Shop
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.25) }}
                className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 shadow-sm hover:shadow-md transition-all flex flex-col"
              >
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex gap-1" aria-label={`Rated ${item.rating} out of 5 stars`}>
                    {[...Array(5)].map((_, j) => (
                      <Star
                        key={j}
                        className={`w-4 h-4 ${
                          j < item.rating
                            ? 'text-amber-500 fill-amber-400'
                            : 'text-gray-300 dark:text-gray-600'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  {item.date && (
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                      {item.date}
                    </span>
                  )}
                </div>

                <p className="text-sm sm:text-base font-medium text-gray-800 dark:text-gray-200 leading-relaxed mb-6 flex-1 break-words">
                  &ldquo;{item.body}&rdquo;
                </p>

                <div className="flex items-center gap-3 pt-4 border-t border-gray-100 dark:border-gray-800 mt-auto">
                  <div className="w-11 h-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-black text-sm shrink-0">
                    {item.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                      {item.name}
                    </div>
                    {item.productId ? (
                      <Link
                        to={`/product/${item.productId}`}
                        className="text-xs font-semibold text-primary dark:text-blue-400 hover:underline block truncate"
                      >
                        {item.subtitle}
                      </Link>
                    ) : (
                      <div className="text-xs font-semibold text-gray-600 dark:text-gray-400 truncate">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
