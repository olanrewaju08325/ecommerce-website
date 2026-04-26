import { useEffect, useState } from 'react';
import { ProductCard } from './ProductCard';
import { Product } from '../data/products';
import { Clock, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

export function RecentlyViewed() {
  const [recent, setRecent] = useState<Product[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem('lima_recently_viewed');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setRecent(parsed.slice(0, 10));
      } catch (e) {
        console.error("Error parsing recently viewed", e);
      }
    }
  }, []);

  const clearHistory = () => {
    localStorage.removeItem('lima_recently_viewed');
    setRecent([]);
    toast.success('Browsing history cleared');
  };

  const scroll = (direction: 'left' | 'right') => {
    const container = document.getElementById('recent-carousel');
    if (container) {
      const scrollAmount = direction === 'left' ? -300 : 300;
      container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  if (recent.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-gray-100/60">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-gray-950 text-white rounded-2xl flex items-center justify-center shadow-xl shadow-gray-200">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-3xl font-black text-gray-900 tracking-tight leading-none mb-1">Pick Up Where You Left Off</h2>
            <p className="text-sm font-medium text-gray-400">Continue browsing your recently viewed items</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={clearHistory}
            className="flex items-center gap-2 px-4 py-2 text-xs font-black text-gray-400 hover:text-rose-500 transition-colors uppercase tracking-widest border border-transparent hover:border-rose-100 rounded-xl"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear History
          </button>
          <div className="h-4 w-px bg-gray-200 mx-2 hidden sm:block"></div>
          <div className="flex gap-2">
            <button 
              onClick={() => scroll('left')}
              className="p-3 bg-white border border-gray-100 rounded-xl hover:bg-gray-50 hover:border-gray-200 transition-all text-gray-400 hover:text-gray-900 shadow-sm"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button 
              onClick={() => scroll('right')}
              className="p-3 bg-white border border-gray-100 rounded-xl hover:bg-gray-50 hover:border-gray-200 transition-all text-gray-400 hover:text-gray-900 shadow-sm"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div 
        id="recent-carousel"
        className="flex gap-6 overflow-x-auto pb-10 hide-scrollbar snap-x snap-mandatory scroll-smooth"
      >
        <AnimatePresence mode="popLayout">
          {recent.map((product) => (
            <motion.div 
              key={product.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="snap-start shrink-0 w-[240px] sm:w-[280px]"
            >
              <ProductCard product={product} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}
