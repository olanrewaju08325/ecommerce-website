import { Link } from 'react-router';
import { ArrowRight, Laptop, Watch, Home as HomeIcon, Dumbbell, ShoppingBag, Lightbulb, BookOpen, Zap, Truck, ShieldCheck, RefreshCw, Headphones, Star, Mail, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { RecentlyViewed } from '../components/RecentlyViewed';
import { Product } from '../data/products';
import { fetchProducts, subscribeNewsletter } from '../../lib/api';
import { useEffect, useState, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useSiteSettings, useCategories } from '../context/SiteSettingsContext';
import { setMetaTags } from '../../lib/seo';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { usePWAInstall } from '../hooks/usePWAInstall';

gsap.registerPlugin(ScrollTrigger);

export function Home() {
  const settings = useSiteSettings();
  const categoriesDb = useCategories();
  const { isInstallable, promptInstall } = usePWAInstall();
  
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [showPWAPopup, setShowPWAPopup] = useState(false);

  const heroTextRef = useRef<HTMLHeadingElement>(null);
  const heroSectionRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMetaTags({
      title: 'Home of Premium Quality',
      description: 'Discover the best gadgets, wearables, and home electronics in Nigeria at Lima Essential.',
    });

    // PWA Popup logic: first visit modal after 3 seconds
    const hasSeenPopup = localStorage.getItem('lima_pwa_popup_seen');
    let pwaTimer: NodeJS.Timeout;
    if (!hasSeenPopup) {
      pwaTimer = setTimeout(() => {
        setShowPWAPopup(true);
      }, 3000);
    }

    // Fetch products
    fetchProducts()
      .then(({ data }) => {
        setFeaturedProducts(data.slice(0, 8));
      })
      .catch((e) => console.error("Error fetching", e))
      .finally(() => setLoading(false));

    // GSAP Hero Animations
    if (heroTextRef.current) {
       gsap.fromTo(heroTextRef.current, 
         { y: 50, opacity: 0 },
         { y: 0, opacity: 1, duration: 1, ease: 'power4.out', delay: 0.5 }
       );
    }

    // Stats Counter
    if (statsRef.current) {
      const counters = statsRef.current.querySelectorAll('.stat-num');
      counters.forEach((counter) => {
        const target = parseFloat(counter.getAttribute('data-target') || '0');
        gsap.to(counter, {
          innerHTML: target,
          duration: 2,
          snap: { innerHTML: 1 },
          scrollTrigger: {
            trigger: statsRef.current,
            start: 'top 90%',
          }
        });
      });
    }

    return () => {
      ScrollTrigger.getAll().forEach(t => t.kill());
    };
  }, []);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail) return;
    setNewsletterLoading(true);
    try {
      await subscribeNewsletter(newsletterEmail);
      toast.success("Welcome to the inner circle!");
      setNewsletterEmail('');
    } catch {
      toast.error("Failed to join. Please retry.");
    } finally {
      setNewsletterLoading(false);
    }
  };

  const closePWAPopup = () => {
    localStorage.setItem('lima_pwa_popup_seen', 'true');
    setShowPWAPopup(false);
  };

  const features = [
    { name: 'Fast Delivery', desc: 'Lagos-wide within 24 hours', icon: Truck, color: 'text-blue-500' },
    { name: 'Quality Guard', desc: '100% authentic curated items', icon: ShieldCheck, color: 'text-green-500' },
    { name: 'Easy Returns', desc: 'Seamless 7-day return policy', icon: RefreshCw, color: 'text-amber-500' },
    { name: 'Expert Support', desc: 'Live specialists available 24/7', icon: Headphones, color: 'text-primary' },
  ];

  const testimonials = [
    { name: 'Tunde O.', body: 'The logistics speed is simply unparalleled in Lagos. My gadget arrived pristine within hours.', rate: 5 },
    { name: 'Amaka R.', body: 'Exquisite curation. You can tell every product is hand-picked for quality and durability.', rate: 5 },
    { name: 'Ibrahim K.', body: 'Best customer experience. They actually care about your satisfaction post-purchase.', rate: 4 },
  ];

  return (
    <div className="min-h-screen pb-10 bg-white selection:bg-primary selection:text-white">
      {/* PWA Install Popup */}
      <AnimatePresence>
        {showPWAPopup && isInstallable && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-8 left-8 right-8 md:left-auto md:right-12 md:bottom-12 md:w-96 z-[200] bg-white dark:bg-gray-900 rounded-[40px] shadow-[0_32px_80px_rgba(0,0,0,0.15)] border border-gray-100 dark:border-gray-800 p-8 overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl group-hover:bg-primary/10 transition-all duration-700"></div>
            <button 
              onClick={closePWAPopup}
              className="absolute top-6 right-6 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>
            <div className="flex items-center gap-5 mb-6">
              <div className="w-16 h-16 bg-primary rounded-3xl flex items-center justify-center text-white font-black text-2xl shadow-xl shadow-primary/30 rotate-3 group-hover:rotate-0 transition-transform duration-500">L</div>
              <div>
                <h4 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tighter">Install Lima</h4>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Enhanced Mobile Experience</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mb-8">
              Access premium essentials faster, track orders in real-time, and get exclusive early access on our official app.
            </p>
            <div className="flex gap-4">
              <button 
                onClick={() => { promptInstall(); closePWAPopup(); }}
                className="flex-1 py-4 bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all shadow-lg active:scale-95"
              >
                Install Now
              </button>
              <button 
                onClick={closePWAPopup}
                className="flex-1 py-4 border border-gray-100 dark:border-gray-800 rounded-2xl font-black uppercase text-[10px] tracking-widest text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                Maybe Later
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Section */}
      <section ref={heroSectionRef} className="relative h-[90vh] flex items-center overflow-hidden bg-gray-950">
        {settings.hero_image_url ? (
          <img 
            src={settings.hero_image_url} 
            alt="Hero Background" 
            className="absolute inset-0 w-full h-full object-cover opacity-60 scale-105 animate-pulse-slow"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-gray-900 via-primary/30 to-gray-950"></div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/20 to-transparent"></div>
        <div className="absolute inset-0 bg-gradient-to-r from-gray-950/40 to-transparent"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
          <div className="max-w-3xl">
            <motion.div 
               initial={{ opacity: 0, x: -20 }}
               animate={{ opacity: 1, x: 0 }}
               transition={{ duration: 0.8, delay: 0.3 }}
               className="inline-flex items-center space-x-3 bg-white/10 backdrop-blur-md px-5 py-2.5 rounded-full mb-8 border border-white/10 shadow-2xl"
            >
              <span className="w-2 h-2 bg-accent rounded-full animate-pulse"></span>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white">Platform v2.0 Operational</span>
            </motion.div>
            
            <h1 ref={heroTextRef} className="text-6xl lg:text-8xl font-black mb-8 leading-[0.9] text-white uppercase tracking-tighter">
              {settings.banner_headline}
            </h1>
            
            <motion.p 
               initial={{ opacity: 0, y: 20 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ duration: 0.8, delay: 0.7 }}
               className="text-xl text-white/70 mb-12 leading-relaxed max-w-xl font-medium tracking-wide"
            >
              {settings.banner_subtext}
            </motion.p>
            
            <motion.div 
               initial={{ opacity: 0, y: 30 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ duration: 0.8, delay: 1 }}
               className="flex flex-col sm:flex-row gap-6"
            >
              <Link
                to="/shop"
                className="inline-flex items-center justify-center px-10 py-6 bg-white text-gray-950 rounded-[28px] font-black uppercase text-xs tracking-[0.3em] transition-all hover:bg-primary hover:text-white shadow-[0_20px_50px_rgba(255,255,255,0.1)] group active:scale-95"
              >
                Enter Storefront
                <ArrowRight className="ml-3 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <a
                href="#featured"
                className="inline-flex items-center justify-center px-10 py-6 bg-white/5 backdrop-blur-md hover:bg-white/10 text-white rounded-[28px] font-black uppercase text-xs tracking-[0.3em] transition-all border border-white/10 shadow-inner"
              >
                View Manifest
              </a>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="py-32 bg-gray-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
           <div className="grid md:grid-cols-4 gap-8">
              {features.map((f) => {
                 const Icon = f.icon;
                 return (
                   <div key={f.name} className="bg-white p-10 rounded-[48px] border border-gray-100 shadow-sm hover:shadow-2xl transition-all duration-700 hover:-translate-y-4 group">
                      <div className={`w-20 h-20 rounded-[28px] bg-gray-50 flex items-center justify-center ${f.color} mb-8 shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-transform duration-500`}>
                         <Icon className="w-10 h-10" />
                      </div>
                      <h4 className="text-xl font-black text-gray-900 uppercase tracking-tighter mb-3">{f.name}</h4>
                      <p className="text-sm font-bold text-gray-400 uppercase tracking-widest leading-relaxed">{f.desc}</p>
                   </div>
                 );
              })}
           </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-32 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-end mb-20 gap-8">
            <div>
              <div className="text-[10px] font-black uppercase text-primary tracking-[0.4em] mb-4">Classifications</div>
              <h2 className="text-5xl font-black text-gray-900 uppercase tracking-tighter leading-none">Shop by Division</h2>
            </div>
            <Link to="/categories" className="text-xs font-black uppercase tracking-[0.3em] text-gray-400 hover:text-primary transition-colors flex items-center gap-3 group">
               View All Modules <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-6">
            {(categoriesDb.length > 0 ? categoriesDb : [
               { name: 'Electronics', icon: Laptop },
               { name: 'Wearables', icon: Watch },
               { name: 'Home', icon: HomeIcon },
               { name: 'Sports', icon: Dumbbell },
               { name: 'Shopping', icon: ShoppingBag },
               { name: 'Office', icon: Lightbulb },
               { name: 'Stationery', icon: BookOpen }
            ]).map((category: any) => {
              const Icon = category.icon && typeof category.icon === 'string' ? Laptop : (category.icon || ShoppingBag);
              return (
                <Link
                  key={category.name}
                  to={`/shop?category=${encodeURIComponent(category.name)}`}
                  className="bg-white rounded-[40px] p-8 text-center hover:shadow-2xl transition-all border border-gray-50 group hover:-translate-y-2"
                >
                  <div className={`w-14 h-14 bg-gray-50 text-gray-400 rounded-3xl flex items-center justify-center mx-auto mb-6 group-hover:bg-primary/5 group-hover:text-primary transition-all duration-500`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-[10px] font-black text-gray-600 uppercase tracking-widest truncate">{category.name}</h3>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section id="featured" className="py-32 bg-gray-950 text-white rounded-[80px] mx-4 md:mx-12 overflow-hidden shadow-2xl relative">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-accent/10 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/2"></div>
        
        <div className="max-w-7xl mx-auto px-8 sm:px-12 relative z-10">
          <div className="flex flex-col md:flex-row items-center justify-between mb-20 gap-8">
            <div className="text-center md:text-left">
              <div className="text-[10px] font-black uppercase text-accent tracking-[0.4em] mb-4">Elite Selection</div>
              <h2 className="text-5xl lg:text-7xl font-black uppercase tracking-tighter leading-none mb-4">High-Tier SKU's</h2>
              <p className="text-gray-500 uppercase text-[10px] font-bold tracking-[0.2em]">Validated curated inventory</p>
            </div>
            <Link to="/shop" className="px-10 py-5 border border-white/10 rounded-full text-[10px] font-black uppercase tracking-[0.3em] hover:bg-white hover:text-gray-900 transition-all active:scale-95">Browse Archive</Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="animate-pulse bg-white/5 h-96 rounded-[48px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {featuredProducts.length > 0 ? featuredProducts.slice(0, 4).map((product) => (
                <div key={product.id} className="dark">
                   <ProductCard product={product} />
                </div>
              )) : <div className="col-span-full py-10 text-center text-gray-500 font-black uppercase tracking-widest italic opacity-20">Null Set Archive</div>}
            </div>
          )}
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-32">
         <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-20">
               <div className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-4">Social Validation</div>
               <h2 className="text-5xl font-black text-gray-900 uppercase tracking-tighter mb-4">Network Feedback</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-10">
               {testimonials.map((t, i) => (
                  <div key={i} className="p-12 rounded-[56px] border border-gray-100 bg-white hover:border-primary/20 transition-all group">
                     <div className="flex gap-1 mb-8">
                        {[...Array(5)].map((_, j) => (
                           <Star key={j} className={`w-4 h-4 ${j < t.rate ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`} />
                        ))}
                     </div>
                     <p className="text-lg font-medium text-gray-700 leading-relaxed italic mb-10 group-hover:text-gray-900 transition-colors">
                        "{t.body}"
                     </p>
                     <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center font-black text-primary text-sm shadow-inner group-hover:bg-primary group-hover:text-white transition-all duration-500">{t.name.charAt(0)}</div>
                        <div>
                           <div className="text-sm font-black text-gray-900 uppercase tracking-tight">{t.name}</div>
                           <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Verified Collector</div>
                        </div>
                     </div>
                  </div>
               ))}
            </div>
         </div>
      </section>

      {/* Redesigned Newsletter */}
      <section className="py-20 px-4 md:px-12">
         <div className="max-w-7xl mx-auto bg-gray-950 rounded-[70px] p-16 md:p-32 overflow-hidden relative shadow-[0_40px_100px_rgba(0,0,0,0.2)]">
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/20 rounded-full -translate-y-1/2 translate-x-1/2 blur-[100px]"></div>
            <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-accent/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-[80px]"></div>
            
            <div className="relative z-10 grid lg:grid-cols-2 items-center gap-20">
               <div>
                  <div className="w-20 h-20 bg-white/5 border border-white/10 rounded-3xl flex items-center justify-center text-white mb-8 shadow-2xl">
                     <Mail className="w-10 h-10" />
                  </div>
                  <h2 className="text-5xl lg:text-7xl font-black text-white uppercase tracking-tighter leading-[0.9] mb-8">
                     Join the <span className="text-primary">Inner Circle</span>
                  </h2>
                  <p className="text-xl text-white/50 font-medium leading-relaxed max-w-sm uppercase tracking-wide">
                     Curated updates, limited releases, and exclusive network insights.
                  </p>
               </div>
               
               <div className="w-full">
                  <form onSubmit={handleNewsletter} className="group relative">
                     <input 
                        type="email"
                        required
                        value={newsletterEmail}
                        onChange={(e) => setNewsletterEmail(e.target.value)}
                        placeholder="AUTHENTICATE EMAIL ADDRESS..."
                        className="w-full h-24 bg-white/5 border-2 border-white/10 rounded-[40px] px-12 text-white font-black uppercase tracking-widest focus:outline-none focus:border-primary focus:bg-white/10 transition-all placeholder:text-white/20"
                     />
                     <button 
                        disabled={newsletterLoading}
                        className="absolute right-3 top-3 h-[72px] px-12 bg-white text-gray-950 rounded-[32px] font-black uppercase text-xs tracking-[0.4em] hover:bg-primary hover:text-white transition-all shadow-2xl disabled:opacity-50 active:scale-95"
                     >
                        {newsletterLoading ? 'Validating...' : 'Join Now'}
                     </button>
                  </form>
                  <p className="mt-8 text-[9px] font-black text-white/20 uppercase tracking-[0.4em] text-center lg:text-left ml-4">Authorized subscribers only • Confidential link delivery</p>
               </div>
            </div>
         </div>
      </section>

      <RecentlyViewed />
    </div>
  );
}
