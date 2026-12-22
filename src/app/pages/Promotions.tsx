import { useState, useEffect, useRef, useCallback } from 'react';
import { Zap, Clock, TrendingUp, ShoppingBag, ArrowRight, Sparkles } from 'lucide-react';
import { fetchProducts } from '../../lib/api';
import { ProductCard } from '../components/ProductCard';
import { Link } from 'react-router';
import gsap from 'gsap';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { supabase } from '../../lib/supabase';

export function Promotions() {
  const settings = useSiteSettings();
  const [promoProducts, setPromoProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [flashTargetDate, setFlashTargetDate] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const timerRef = useRef<HTMLDivElement>(null);

  const isSeasonalEnabled = settings.promo_enabled === 'true';

  const loadPromoProducts = useCallback(() => {
    fetchProducts({ limit: 48 })
      .then((res) => {
        // Include active flash sale products AND any product with a discounted sale_price < price
        const deals = res.data.filter((p: any) => {
          const hasValidDiscount = p.sale_price != null && Number(p.sale_price) < Number(p.price);
          const isActiveFlash =
            p.is_flash_sale &&
            (!p.flash_sale_ends_at || new Date(p.flash_sale_ends_at).getTime() > Date.now());
          return isActiveFlash || hasValidDiscount;
        });

        setPromoProducts(deals);

        const expiries = deals
          .filter((p: any) => p.is_flash_sale && p.flash_sale_ends_at)
          .map((p: any) => new Date(p.flash_sale_ends_at).getTime())
          .filter((ms: number) => ms > Date.now());

        setFlashTargetDate(expiries.length > 0 ? new Date(Math.min(...expiries)) : null);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadPromoProducts();

    const channel = supabase
      .channel('promotions-products-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        loadPromoProducts();
      })
      .subscribe();

    if (timerRef.current) {
      gsap.to(timerRef.current.querySelectorAll('.timer-digit'), {
        scale: 1.06,
        duration: 0.6,
        yoyo: true,
        repeat: -1,
        ease: 'power1.inOut',
        stagger: 0.1,
      });
    }

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadPromoProducts]);

  const targetDate =
    isSeasonalEnabled && settings.promo_ends_at
      ? new Date(settings.promo_ends_at)
      : flashTargetDate;

  const hasValidTarget =
    targetDate && !Number.isNaN(targetDate.getTime()) && targetDate.getTime() > Date.now();

  useEffect(() => {
    if (!targetDate || Number.isNaN(targetDate.getTime())) return;

    const calculateTime = () => {
      const diff = targetDate.getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((diff % (1000 * 60)) / 1000),
      });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  const badgeText = isSeasonalEnabled ? settings.promo_badge || 'Seasonal Offer' : 'Limited Time Offers';
  const titleLine = isSeasonalEnabled ? settings.promo_title || 'SEASONAL' : 'LIMA FLASH';
  const highlightLine = isSeasonalEnabled ? settings.promo_highlight || 'SALE' : 'DEALS';
  const subtitleText = isSeasonalEnabled
    ? settings.promo_subtitle || 'Special seasonal discounts on your favorite everyday essentials.'
    : 'Time-limited price drops on selected products. Prices reset when the countdown ends!';

  return (
    <div className="min-h-screen pb-20">
      {/* Hero Header */}
      <section className={`bg-gradient-to-br ${isSeasonalEnabled ? 'from-primary to-gray-950' : 'from-rose-600 to-rose-800'} text-white relative overflow-hidden`}>
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-64 h-64 bg-white rounded-full -translate-x-1/2 -translate-y-1/2 mix-blend-overlay animate-pulse"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent rounded-full translate-x-1/3 translate-y-1/3 mix-blend-overlay"></div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-24 relative z-10">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-10">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center space-x-2 bg-white/20 backdrop-blur-md px-4 py-2 rounded-full mb-6 border border-white/20">
                {isSeasonalEnabled ? (
                  <Sparkles className="w-4 h-4 text-amber-300" />
                ) : (
                  <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
                )}
                <span className="text-xs sm:text-sm font-bold uppercase tracking-widest">{badgeText}</span>
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-7xl font-black mb-6 leading-[0.95] uppercase">
                {titleLine} <br />
                <span className="text-amber-300 italic">{highlightLine}</span>
              </h1>
              <p className="text-base sm:text-xl text-white/85 max-w-xl mx-auto lg:mx-0 font-medium">
                {subtitleText}
              </p>
            </div>

            {hasValidTarget && (
              <div className="bg-white/10 backdrop-blur-xl p-4 sm:p-8 rounded-3xl sm:rounded-[40px] border border-white/20 shadow-2xl w-full max-w-md lg:w-auto" ref={timerRef}>
                <div className="text-center mb-4 sm:mb-5">
                  <div className="flex items-center justify-center space-x-2 text-amber-300 font-bold uppercase tracking-widest text-xs">
                    <Clock className="w-4 h-4" />
                    <span>Offer Ends In</span>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-1.5 sm:gap-4 flex-wrap">
                  {timeLeft.days > 0 && (
                    <>
                      <div className="text-center">
                        <div className="timer-digit w-12 sm:w-20 h-14 sm:h-24 bg-white/10 rounded-xl sm:rounded-3xl flex items-center justify-center text-xl sm:text-4xl font-black border border-white/20">
                          {String(timeLeft.days).padStart(2, '0')}
                        </div>
                        <span className="text-[10px] font-bold uppercase mt-1.5 block opacity-80">Days</span>
                      </div>
                      <div className="text-xl sm:text-4xl font-black opacity-40 mb-5">:</div>
                    </>
                  )}
                  <div className="text-center">
                    <div className="timer-digit w-12 sm:w-20 h-14 sm:h-24 bg-white/10 rounded-xl sm:rounded-3xl flex items-center justify-center text-xl sm:text-4xl font-black border border-white/20">
                      {String(timeLeft.hours).padStart(2, '0')}
                    </div>
                    <span className="text-[10px] font-bold uppercase mt-1.5 block opacity-80">Hours</span>
                  </div>
                  <div className="text-xl sm:text-4xl font-black opacity-40 mb-5">:</div>
                  <div className="text-center">
                    <div className="timer-digit w-12 sm:w-20 h-14 sm:h-24 bg-white/10 rounded-xl sm:rounded-3xl flex items-center justify-center text-xl sm:text-4xl font-black border border-white/20">
                      {String(timeLeft.minutes).padStart(2, '0')}
                    </div>
                    <span className="text-[10px] font-bold uppercase mt-1.5 block opacity-80">Mins</span>
                  </div>
                  <div className="text-xl sm:text-4xl font-black opacity-40 mb-5">:</div>
                  <div className="text-center">
                    <div className="timer-digit w-12 sm:w-20 h-14 sm:h-24 bg-white/10 rounded-xl sm:rounded-3xl flex items-center justify-center text-xl sm:text-4xl font-black border border-white/20">
                      {String(timeLeft.seconds).padStart(2, '0')}
                    </div>
                    <span className="text-[10px] font-bold uppercase mt-1.5 block opacity-80">Secs</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
            <div className="flex items-center space-x-3">
              <TrendingUp className="w-5 h-5 text-primary" />
              <div className="text-sm font-bold text-gray-900 leading-none">
                Special Prices <br />
                <span className="text-[10px] text-gray-400 font-medium">Edited live from admin</span>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <ShoppingBag className="w-5 h-5 text-primary" />
              <div className="text-sm font-bold text-gray-900 leading-none">
                Live Stock <br />
                <span className="text-[10px] text-gray-400 font-medium">Updates in real time</span>
              </div>
            </div>
            <div className="hidden md:flex items-center space-x-3">
              <Zap className="w-5 h-5 text-primary" />
              <div className="text-sm font-bold text-gray-900 leading-none">
                Fast Order <br />
                <span className="text-[10px] text-gray-400 font-medium">WhatsApp + Manual Pay</span>
              </div>
            </div>
            <div className="hidden md:flex items-center space-x-3">
              <Clock className="w-5 h-5 text-primary" />
              <div className="text-sm font-bold text-gray-900 leading-none">
                Seasonal Offers <br />
                <span className="text-[10px] text-gray-400 font-medium">New Year & more</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product List */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="animate-pulse bg-gray-100 h-80 rounded-[32px]" />
            ))}
          </div>
        ) : promoProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {promoProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-gray-50 rounded-[40px] border-2 border-dashed border-gray-100">
            <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
              <Clock className="w-10 h-10 text-gray-300" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">No Active Deals Right Now</h3>
            <p className="text-gray-500 font-medium mb-8">Check back soon for our next seasonal offer or flash deal!</p>
            <Link to="/shop" className="inline-flex items-center px-8 py-4 bg-primary text-primary-foreground rounded-2xl font-bold hover:bg-primary/90 transition-all">
              Continue Shopping
              <ArrowRight className="ml-2 w-5 h-5" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
