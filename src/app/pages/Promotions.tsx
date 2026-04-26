import { useState, useEffect, useRef } from 'react';
import { Zap, Clock, TrendingUp, ShoppingBag, ArrowRight } from 'lucide-react';
import { fetchProducts } from '../../lib/api';
import { ProductCard } from '../components/ProductCard';
import { Link } from 'react-router';
import gsap from 'gsap';

export function Promotions() {
  const [flashProducts, setFlashProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [targetDate, setTargetDate] = useState<Date | null>(null);
  
  const [timeLeft, setTimeLeft] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  const timerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Fetch Flash Sale Products
    fetchProducts({ isFlashSale: true, limit: 12 })
      .then(res => {
        setFlashProducts(res.data);
        // Find soonest expiry
        const expiries = res.data
          .filter((p: any) => p.flash_sale_ends_at)
          .map((p: any) => new Date(p.flash_sale_ends_at).getTime());
        
        if (expiries.length > 0) {
          setTargetDate(new Date(Math.min(...expiries)));
        }
      })
      .catch(e => console.error(e))
      .finally(() => setLoading(false));

    // GSAP Animation for Timer Pulse
    if (timerRef.current) {
      gsap.to(timerRef.current.querySelectorAll('.timer-digit'), {
        scale: 1.1,
        duration: 0.5,
        yoyo: true,
        repeat: -1,
        ease: "power1.inOut",
        stagger: 0.1
      });
    }
  }, []);

  useEffect(() => {
    if (!targetDate) return;

    const calculateTime = () => {
      const now = new Date().getTime();
      const diff = targetDate.getTime() - now;

      if (diff <= 0) {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0 });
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
  }, [targetDate]);

  return (
    <div className="min-h-screen pb-20">
      {/* Hero Header */}
      <section className="bg-gradient-to-br from-rose-600 to-rose-800 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-64 h-64 bg-white rounded-full -translate-x-1/2 -translate-y-1/2 mix-blend-overlay animate-pulse"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent rounded-full translate-x-1/3 translate-y-1/3 mix-blend-overlay"></div>
        </div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 relative z-10">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-12">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center space-x-2 bg-white/20 backdrop-blur-md px-4 py-2 rounded-full mb-6 border border-white/20">
                <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
                <span className="text-sm font-bold uppercase tracking-widest">Limited Time Offers</span>
              </div>
              <h1 className="text-5xl lg:text-7xl font-black mb-6 leading-[0.9]">
                LIMA FLASH <br />
                <span className="text-amber-300 italic">CARNIVAL</span>
              </h1>
              <p className="text-xl text-white/80 max-w-xl mx-auto lg:mx-0 font-medium">
                Sizzling deals on your favorite essentials. These prices expire when the clock hits zero!
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-xl p-8 rounded-[40px] border border-white/20 shadow-2xl" ref={timerRef}>
               <div className="text-center mb-6">
                 <div className="flex items-center justify-center space-x-2 text-amber-300 font-bold uppercase tracking-widest text-xs">
                   <Clock className="w-4 h-4" />
                   <span>Deals Ending In</span>
                 </div>
               </div>
               <div className="flex items-center space-x-4 sm:space-x-8">
                 <div className="text-center">
                   <div className="timer-digit w-16 sm:w-20 h-20 sm:h-24 bg-white/10 rounded-3xl flex items-center justify-center text-4xl sm:text-5xl font-black border border-white/20">
                     {String(timeLeft.hours).padStart(2, '0')}
                   </div>
                   <span className="text-[10px] font-bold uppercase mt-2 block opacity-60">Hours</span>
                 </div>
                 <div className="text-4xl font-black opacity-40 mb-6">:</div>
                 <div className="text-center">
                   <div className="timer-digit w-16 sm:w-20 h-20 sm:h-24 bg-white/10 rounded-3xl flex items-center justify-center text-4xl sm:text-5xl font-black border border-white/20">
                     {String(timeLeft.minutes).padStart(2, '0')}
                   </div>
                   <span className="text-[10px] font-bold uppercase mt-2 block opacity-60">Minutes</span>
                 </div>
                 <div className="text-4xl font-black opacity-40 mb-6">:</div>
                 <div className="text-center">
                   <div className="timer-digit w-16 sm:w-20 h-20 sm:h-24 bg-white/10 rounded-3xl flex items-center justify-center text-4xl sm:text-5xl font-black border border-white/20">
                     {String(timeLeft.seconds).padStart(2, '0')}
                   </div>
                   <span className="text-[10px] font-bold uppercase mt-2 block opacity-60">Seconds</span>
                 </div>
               </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="flex items-center space-x-3">
              <TrendingUp className="w-5 h-5 text-rose-600" />
              <div className="text-sm font-bold text-gray-900 leading-none">Price Drops <br/><span className="text-[10px] text-gray-400 font-medium">Up to 70% Off</span></div>
            </div>
            <div className="flex items-center space-x-3">
              <ShoppingBag className="w-5 h-5 text-rose-600" />
              <div className="text-sm font-bold text-gray-900 leading-none">Fresh Stock <br/><span className="text-[10px] text-gray-400 font-medium">Restocked Hourly</span></div>
            </div>
            <div className="hidden md:flex items-center space-x-3">
              <Zap className="w-5 h-5 text-rose-600" />
              <div className="text-sm font-bold text-gray-900 leading-none">Fast Claim <br/><span className="text-[10px] text-gray-400 font-medium">1-Click Checkout</span></div>
            </div>
            <div className="hidden md:flex items-center space-x-3">
              <Clock className="w-5 h-5 text-rose-600" />
              <div className="text-sm font-bold text-gray-900 leading-none">Auto Reset <br/><span className="text-[10px] text-gray-400 font-medium">New Deals Daily</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* Product List */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="animate-pulse bg-gray-50 h-80 rounded-[32px]" />
            ))}
          </div>
        ) : flashProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {flashProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-center py-24 bg-gray-50 rounded-[40px] border-2 border-dashed border-gray-100">
             <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                <Clock className="w-10 h-10 text-gray-300" />
             </div>
             <h3 className="text-2xl font-bold text-gray-900 mb-2">Carnival Just Ended</h3>
             <p className="text-gray-500 font-medium mb-8">All current flash deals have been claimed. Stay tuned for the next drop!</p>
             <Link to="/shop" className="inline-flex items-center px-8 py-4 bg-gray-900 text-white rounded-2xl font-bold hover:bg-primary transition-all">
                Continue Shopping
                <ArrowRight className="ml-2 w-5 h-5" />
             </Link>
          </div>
        )}
      </section>
    </div>
  );
}
