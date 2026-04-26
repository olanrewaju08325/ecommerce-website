import { useState, useEffect } from 'react';
import { Zap, X, Clock } from 'lucide-react';
import { useNavigate } from 'react-router';
import { fetchProducts } from '../../lib/api';

export function FlashSaleBanner() {
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState(false);
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0 });
  const [targetDate, setTargetDate] = useState<Date | null>(null);

  useEffect(() => {
    // Check if dismissed in this session
    const isDismissed = sessionStorage.getItem('lima_flash_banner_dismissed');
    if (isDismissed) return;

    // Check for active flash sales
    fetchProducts({ isFlashSale: true, limit: 1 })
      .then(res => {
        if (res.data.length > 0) {
          setIsVisible(true);
          const expiries = res.data
            .filter((p: any) => p.flash_sale_ends_at)
            .map((p: any) => new Date(p.flash_sale_ends_at).getTime());
          
          if (expiries.length > 0) {
            setTargetDate(new Date(Math.min(...expiries)));
          }
        }
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!targetDate || !isVisible) return;

    const calculateTime = () => {
      const now = new Date().getTime();
      const diff = targetDate.getTime() - now;

      if (diff <= 0) {
        setIsVisible(false);
        return;
      }

      setTimeLeft({
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((diff % (1000 * 60)) / 1000)
      });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [targetDate, isVisible]);

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsVisible(false);
    sessionStorage.setItem('lima_flash_banner_dismissed', 'true');
  };

  if (!isVisible) return null;

  return (
    <div 
      onClick={() => navigate('/promotions')}
      className="bg-rose-600 text-white py-2.5 px-4 cursor-pointer hover:bg-rose-700 transition-colors sticky top-0 z-[60] shadow-lg overflow-hidden group"
    >
      <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3 sm:gap-6">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-300 fill-amber-300 animate-pulse" />
            <span className="bg-white/20 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter">Flash Sale Live</span>
          </div>
          
          <div className="hidden sm:flex items-center gap-2 text-sm font-bold">
            <span className="opacity-80">Deals ending in</span>
            <div className="flex items-center gap-1 tabular-nums bg-black/20 px-3 py-1 rounded-lg">
              <Clock className="w-3.5 h-3.5" />
              <span>{String(timeLeft.hours).padStart(2, '0')}:{String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}</span>
            </div>
          </div>
          
          <span className="sm:hidden text-xs font-bold">
            Ends in {String(timeLeft.hours).padStart(2, '0')}:{String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <button className="hidden md:block bg-white text-rose-600 px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider hover:bg-amber-100 transition-colors">
            Shop Now
          </button>
          <button 
            onClick={handleDismiss}
            className="p-1 hover:bg-white/20 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
