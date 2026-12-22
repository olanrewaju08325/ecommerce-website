import { useState, useEffect, useCallback } from 'react';
import { Zap, X, Clock, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router';
import { fetchProducts } from '../../lib/api';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { supabase } from '../../lib/supabase';

export function FlashSaleBanner() {
  const navigate = useNavigate();
  const settings = useSiteSettings();
  const [hasFlashSale, setHasFlashSale] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => Boolean(sessionStorage.getItem('lima_flash_banner_dismissed'))
  );
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [flashTargetDate, setFlashTargetDate] = useState<Date | null>(null);

  const isSeasonalEnabled = settings.promo_enabled === 'true';

  const checkFlashSales = useCallback(() => {
    fetchProducts({ isFlashSale: true, limit: 12 })
      .then((res) => {
        const activeFlash = res.data.filter(
          (p: any) => !p.flash_sale_ends_at || new Date(p.flash_sale_ends_at).getTime() > Date.now()
        );
        setHasFlashSale(activeFlash.length > 0);
        const expiries = activeFlash
          .filter((p: any) => p.flash_sale_ends_at)
          .map((p: any) => new Date(p.flash_sale_ends_at).getTime());
        setFlashTargetDate(expiries.length > 0 ? new Date(Math.min(...expiries)) : null);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    checkFlashSales();
    const channel = supabase
      .channel('banner-products-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        checkFlashSales();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [checkFlashSales]);

  const targetDate = isSeasonalEnabled && settings.promo_ends_at
    ? new Date(settings.promo_ends_at)
    : flashTargetDate;

  const isVisible = !dismissed && (isSeasonalEnabled || hasFlashSale);

  useEffect(() => {
    if (!targetDate || !isVisible || Number.isNaN(targetDate.getTime())) return;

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
  }, [targetDate, isVisible]);

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    sessionStorage.setItem('lima_flash_banner_dismissed', 'true');
  };

  if (!isVisible) return null;

  const hasTimer =
    targetDate &&
    !Number.isNaN(targetDate.getTime()) &&
    targetDate.getTime() > Date.now();

  const timerText =
    timeLeft.days > 0
      ? `${timeLeft.days}d ${String(timeLeft.hours).padStart(2, '0')}:${String(timeLeft.minutes).padStart(2, '0')}:${String(timeLeft.seconds).padStart(2, '0')}`
      : `${String(timeLeft.hours).padStart(2, '0')}:${String(timeLeft.minutes).padStart(2, '0')}:${String(timeLeft.seconds).padStart(2, '0')}`;

  return (
    <div
      onClick={() => navigate('/promotions')}
      className={`${isSeasonalEnabled ? 'bg-primary hover:bg-primary/95' : 'bg-rose-600 hover:bg-rose-700'} text-white py-2 px-3 sm:px-4 cursor-pointer transition-colors relative z-30 shadow-sm overflow-hidden group`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-5 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            {isSeasonalEnabled ? (
              <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
            ) : (
              <Zap className="w-4 h-4 text-amber-300 fill-amber-300" aria-hidden="true" />
            )}
            <span className="bg-white/20 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter">
              {isSeasonalEnabled ? (settings.promo_badge || 'Seasonal Sale') : 'Flash Sale Live'}
            </span>
          </div>

          <span className="hidden md:inline text-xs sm:text-sm font-bold truncate opacity-95">
            {isSeasonalEnabled ? settings.promo_banner_text : 'Deals ending soon'}
          </span>

          {hasTimer && (
            <div className="flex items-center gap-1 tabular-nums bg-black/25 px-2 py-0.5 sm:py-1 rounded-lg text-xs font-bold shrink-0">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{timerText}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            className={`inline-flex items-center bg-white ${isSeasonalEnabled ? 'text-primary' : 'text-rose-700'} px-2.5 sm:px-4 py-1 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider hover:bg-amber-100 transition-colors whitespace-nowrap`}
          >
            Shop
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss announcement"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
