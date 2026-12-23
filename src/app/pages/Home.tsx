import { Link } from 'react-router';
import {
  ArrowRight,
  Laptop,
  Watch,
  Home as HomeIcon,
  Dumbbell,
  ShoppingBag,
  Lightbulb,
  BookOpen,
  Truck,
  ShieldCheck,
  RefreshCw,
  Headphones,
  Star,
  Mail,
  Package,
  CreditCard,
  Award,
  Sparkles,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { RecentlyViewed } from '../components/RecentlyViewed';
import { Product } from '../data/products';
import { fetchProducts, fetchApprovedTestimonials, subscribeNewsletter, type ReviewRecord } from '../../lib/api';
import { useEffect, useState, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  useSiteSettings,
  useCategories,
  parseFeaturesJson,
  parseTestimonialsJson,
} from '../context/SiteSettingsContext';
import { setMetaTags } from '../../lib/seo';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { safeImageSrc } from '../../lib/security';

gsap.registerPlugin(ScrollTrigger);

const categoryIconMap: Record<string, any> = {
  Laptop,
  Watch,
  Home: HomeIcon,
  Dumbbell,
  ShoppingBag,
  Lightbulb,
  BookOpen,
  Package,
};

const featureIconMap: Record<string, any> = {
  Truck,
  ShieldCheck,
  RefreshCw,
  Headphones,
  CreditCard,
  Award,
  Sparkles,
  Package,
};

const featureColors = [
  'text-blue-700 bg-blue-50',
  'text-green-700 bg-green-50',
  'text-amber-700 bg-amber-50',
  'text-primary bg-primary/10',
];

export function Home() {
  const settings = useSiteSettings();
  const categoriesDb = useCategories();

  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [featuredTestimonials, setFeaturedTestimonials] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);

  const heroTextRef = useRef<HTMLHeadingElement>(null);
  const heroSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMetaTags({
      title: 'Home of Quality Essentials',
      description:
        settings.banner_subtext ||
        'Discover everyday essentials, gadgets, and home items at Lima Essential Variety Store.',
    });

    const loadFeatured = () => {
      fetchProducts({ limit: 8 })
        .then(({ data }) => {
          setFeaturedProducts(data.slice(0, 8));
        })
        .catch((e) => console.error('Error fetching', e))
        .finally(() => setLoading(false));
    };

    const loadFeaturedTestimonials = () => {
      fetchApprovedTestimonials({ featuredOnly: true, limit: 6 })
        .then((rows) => setFeaturedTestimonials(rows))
        .catch((err) => {
          console.warn('Could not load featured testimonials from reviews table:', err?.message || err);
          setFeaturedTestimonials([]);
        });
    };

    loadFeatured();
    loadFeaturedTestimonials();

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === 'visible') {
        loadFeaturedTestimonials();
      }
    };
    window.addEventListener('focus', loadFeaturedTestimonials);
    document.addEventListener('visibilitychange', handleVisibilityRefresh);

    const productsChannel = supabase
      .channel('home-products-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        loadFeatured();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => {
        loadFeaturedTestimonials();
      })
      .subscribe();

    if (heroTextRef.current) {
      gsap.fromTo(
        heroTextRef.current,
        { y: 36, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.85, ease: 'power3.out', delay: 0.15 }
      );
    }

    return () => {
      window.removeEventListener('focus', loadFeaturedTestimonials);
      document.removeEventListener('visibilitychange', handleVisibilityRefresh);
      supabase.removeChannel(productsChannel);
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, [settings.banner_subtext]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail) return;
    setNewsletterLoading(true);
    try {
      await subscribeNewsletter(newsletterEmail);
      toast.success('You are subscribed to store updates!');
      setNewsletterEmail('');
    } catch {
      toast.error('Failed to join. Please retry.');
    } finally {
      setNewsletterLoading(false);
    }
  };

  const features = parseFeaturesJson(settings.features_json);
  const fallbackTestimonials = parseTestimonialsJson(settings.testimonials_json);
  const testimonials =
    featuredTestimonials.length > 0
      ? featuredTestimonials.map((r) => ({
          name: r.customer_name || 'Verified Customer',
          role: r.product?.name || 'Verified Customer',
          body: r.body,
          rate: Math.min(5, Math.max(1, Number(r.rating || 5))),
        }))
      : fallbackTestimonials;
  const heroImgSrc = safeImageSrc(settings.hero_image_url);

  const displayCategories =
    categoriesDb.length > 0
      ? categoriesDb
      : [
          { name: 'Electronics', icon: Laptop },
          { name: 'Wearables', icon: Watch },
          { name: 'Home', icon: HomeIcon },
          { name: 'Sports', icon: Dumbbell },
          { name: 'Shopping', icon: ShoppingBag },
          { name: 'Office', icon: Lightbulb },
          { name: 'Stationery', icon: BookOpen },
        ];

  return (
    <div className="min-h-screen pb-10 bg-white dark:bg-gray-950 selection:bg-primary selection:text-primary-foreground">
      {/* Hero Section */}
      <section
        ref={heroSectionRef}
        className="relative min-h-[72vh] md:min-h-[84vh] py-16 md:py-24 flex items-center overflow-hidden bg-slate-950"
      >
        {heroImgSrc ? (
          <img
            src={heroImgSrc}
            alt={settings.banner_headline}
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover opacity-50"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-primary/40 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-slate-950/30" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
          <div className="max-w-3xl">
            {settings.hero_badge && (
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="inline-flex items-center space-x-2.5 bg-white/15 backdrop-blur-md px-4 py-2 rounded-full mb-7 border border-white/25"
              >
                <span className="w-2 h-2 bg-amber-400 rounded-full animate-pulse" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  {settings.hero_badge}
                </span>
              </motion.div>
            )}

            <h1
              ref={heroTextRef}
              className="text-4xl sm:text-6xl lg:text-7xl font-black mb-6 leading-[1.02] text-white tracking-tight break-words"
            >
              {settings.banner_headline}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-base sm:text-xl text-slate-100 mb-9 leading-relaxed max-w-2xl font-medium"
            >
              {settings.banner_subtext}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.45 }}
              className="flex flex-col sm:flex-row gap-4"
            >
              <Link
                to="/shop"
                className="inline-flex items-center justify-center px-8 py-4 bg-white text-slate-950 rounded-2xl font-extrabold uppercase text-xs tracking-wider transition-all hover:bg-primary hover:text-primary-foreground shadow-xl group active:scale-95"
              >
                {settings.hero_cta_primary_text || 'Shop Now'}
                <ArrowRight className="ml-2.5 w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
              </Link>
              <a
                href="#featured"
                className="inline-flex items-center justify-center px-8 py-4 bg-white/15 backdrop-blur-md hover:bg-white/25 text-white rounded-2xl font-extrabold uppercase text-xs tracking-wider transition-all border border-white/30"
              >
                {settings.hero_cta_secondary_text || 'Featured Items'}
              </a>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Why Choose Us / Editable Features */}
      {features.length > 0 && (
        <section className="py-14 sm:py-20 lg:py-24 bg-gray-50 dark:bg-gray-900/50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
              {features.map((f, idx) => {
                const Icon = featureIconMap[f.icon] || Truck;
                const colorClass = featureColors[idx % featureColors.length];
                return (
                  <div
                    key={`${f.name}-${idx}`}
                    className="bg-white dark:bg-gray-900 p-6 sm:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm hover:shadow-lg transition-all duration-300"
                  >
                    <div
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-5 ${colorClass}`}
                    >
                      <Icon className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-extrabold text-gray-900 dark:text-white tracking-tight mb-2">
                      {f.name}
                    </h3>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-300 leading-relaxed">
                      {f.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Categories Section */}
      <section className="py-14 sm:py-20 lg:py-24 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 sm:mb-14 gap-4">
            <div>
              <div className="text-xs font-extrabold uppercase text-primary dark:text-blue-400 tracking-widest mb-2">
                {settings.categories_eyebrow || 'Browse Catalog'}
              </div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-gray-900 dark:text-white tracking-tight leading-tight">
                {settings.categories_title || 'Shop by Category'}
              </h2>
            </div>
            <Link
              to="/categories"
              className="text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-200 hover:text-primary dark:hover:text-blue-400 transition-colors flex items-center gap-2 group"
            >
              {settings.categories_cta_text || 'View All Categories'}
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4 sm:gap-5">
            {displayCategories.map((category: any) => {
              const Icon =
                typeof category.icon === 'string'
                  ? categoryIconMap[category.icon] || ShoppingBag
                  : category.icon || ShoppingBag;
              return (
                <Link
                  key={category.name}
                  to={`/shop?category=${encodeURIComponent(category.name)}`}
                  className="bg-white dark:bg-gray-900 rounded-3xl p-5 sm:p-6 text-center hover:shadow-xl transition-all border border-gray-200 dark:border-gray-800 hover:border-primary/40 group hover:-translate-y-1"
                >
                  <div className="w-12 h-12 sm:w-14 sm:h-14 bg-primary/10 text-primary dark:text-blue-300 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="text-xs font-extrabold text-gray-900 dark:text-white tracking-wide truncate">
                    {category.name}
                  </h3>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section
        id="featured"
        className="py-16 sm:py-20 lg:py-24 bg-slate-950 text-white rounded-3xl sm:rounded-[48px] mx-3 sm:mx-6 lg:mx-10 overflow-hidden shadow-2xl relative"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 relative z-10">
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-10 sm:mb-14 gap-6">
            <div>
              <div className="text-xs font-extrabold uppercase text-amber-300 tracking-widest mb-2">
                {settings.featured_eyebrow || 'Popular Picks'}
              </div>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight mb-2 text-white">
                {settings.featured_title || 'Featured Products'}
              </h2>
              <p className="text-slate-200 text-sm sm:text-base font-medium max-w-xl">
                {settings.featured_subtitle || 'Hand-picked essentials ready for quick delivery or pickup.'}
              </p>
            </div>
            <Link
              to="/shop"
              className="px-7 py-3.5 bg-white text-slate-950 rounded-2xl text-xs font-extrabold uppercase tracking-wider hover:bg-primary hover:text-primary-foreground transition-colors shadow-lg shrink-0"
            >
              {settings.featured_cta_text || 'Browse All Products'}
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="animate-pulse bg-white/10 h-96 rounded-3xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredProducts.length > 0 ? (
                featuredProducts.slice(0, 4).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))
              ) : (
                <div className="col-span-full py-12 text-center bg-white/5 rounded-3xl border border-white/15">
                  <p className="text-slate-200 font-bold text-base">
                    New products are being added. Check back soon!
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Testimonials / Customer Feedback (Editable in Admin → Landing Page) */}
      {testimonials.length > 0 && (
        <section className="py-14 sm:py-20 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10 sm:mb-14">
              <div className="text-xs font-extrabold text-primary dark:text-blue-400 uppercase tracking-widest mb-2">
                {settings.testimonials_eyebrow || 'Customer Reviews'}
              </div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-gray-900 dark:text-white tracking-tight">
                {settings.testimonials_title || 'Customer Feedback'}
              </h2>
            </div>
            <div
              className={`grid grid-cols-1 gap-6 sm:gap-8 ${
                testimonials.length === 1
                  ? 'max-w-xl mx-auto'
                  : testimonials.length === 2
                  ? 'md:grid-cols-2 max-w-4xl mx-auto'
                  : 'md:grid-cols-3'
              }`}
            >
              {testimonials.map((t, i) => (
                <div
                  key={`${t.name}-${i}`}
                  className="p-7 sm:p-9 rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-primary/40 shadow-sm hover:shadow-md transition-all flex flex-col"
                >
                  <div className="flex gap-1 mb-5" aria-label={`Rated ${t.rate} out of 5 stars`}>
                    {[...Array(5)].map((_, j) => (
                      <Star
                        key={j}
                        className={`w-4 h-4 ${
                          j < t.rate ? 'text-amber-500 fill-amber-400' : 'text-gray-300 dark:text-gray-600'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <p className="text-base font-medium text-gray-800 dark:text-gray-200 leading-relaxed mb-7 flex-1">
                    &ldquo;{t.body}&rdquo;
                  </p>
                  <div className="flex items-center gap-3.5 mt-auto">
                    <div className="w-11 h-11 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-black text-sm shrink-0">
                      {t.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-gray-900 dark:text-white">{t.name}</div>
                      <div className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                        {t.role || 'Verified Customer'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-10 sm:mt-12 text-center">
              <Link
                to="/testimonials"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-gray-950 text-xs font-extrabold uppercase tracking-wider hover:bg-primary hover:text-primary-foreground dark:hover:bg-primary dark:hover:text-primary-foreground transition-all shadow-md group"
              >
                All Testimonials
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Newsletter */}
      <section className="py-8 sm:py-14 px-3 sm:px-6 lg:px-10">
        <div className="max-w-7xl mx-auto bg-slate-950 rounded-3xl sm:rounded-[48px] p-7 sm:p-12 lg:p-20 overflow-hidden relative shadow-2xl">
          <div className="relative z-10 grid lg:grid-cols-2 items-center gap-8 lg:gap-16">
            <div>
              <div className="w-14 h-14 bg-white/10 border border-white/20 rounded-2xl flex items-center justify-center text-white mb-6">
                <Mail className="w-7 h-7" aria-hidden="true" />
              </div>
              <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight mb-4">
                {settings.newsletter_title || 'Join the'}{' '}
                <span className="text-blue-300">{settings.newsletter_highlight || 'Inner Circle'}</span>
              </h2>
              <p className="text-base sm:text-lg text-slate-200 font-medium leading-relaxed max-w-md">
                {settings.newsletter_subtitle ||
                  'Get seasonal deals, new arrivals, and exclusive store updates.'}
              </p>
            </div>

            <div className="w-full">
              <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  required
                  aria-label="Email address for newsletter"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 min-w-0 h-14 bg-white text-slate-950 rounded-2xl px-5 text-sm sm:text-base font-medium focus:outline-none focus:ring-4 focus:ring-blue-400/50 placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={newsletterLoading}
                  className="h-14 px-8 bg-primary text-primary-foreground rounded-2xl font-extrabold uppercase text-xs tracking-wider hover:bg-primary/90 border border-white/20 transition-all shadow-lg disabled:opacity-50 shrink-0"
                >
                  {newsletterLoading ? 'Joining...' : 'Subscribe'}
                </button>
              </form>
              {settings.newsletter_note && (
                <p className="mt-4 text-xs font-medium text-slate-300 text-center lg:text-left">
                  {settings.newsletter_note}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <RecentlyViewed />
    </div>
  );
}
