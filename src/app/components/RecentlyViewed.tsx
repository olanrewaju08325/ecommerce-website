import { useEffect, useState } from 'react';
import { ProductCard } from './ProductCard';
import { Product } from '../data/products';
import { fetchProductsByIds } from '../../lib/api';
import { Clock, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

export function RecentlyViewed() {
  const [recent, setRecent] = useState<Product[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem('lima_recently_viewed');
    if (!saved) return;
    let parsed: Product[] = [];
    try {
      parsed = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.length === 0) return;
    } catch {
      localStorage.removeItem('lima_recently_viewed');
      return;
    }

    const ids = parsed.slice(0, 10).map((p) => p.id).filter(Boolean);
    if (ids.length === 0) return;

    // Verify cached products still exist in database so deleted products disappear cleanly
    fetchProductsByIds(ids)
      .then((liveProducts) => {
        const liveMap = new Map(liveProducts.map((p) => [p.id, p]));
        const synced = ids.map((id) => liveMap.get(id)).filter((p): p is Product => Boolean(p));
        setRecent(synced);
        if (synced.length > 0) {
          localStorage.setItem('lima_recently_viewed', JSON.stringify(synced));
        } else {
          localStorage.removeItem('lima_recently_viewed');
        }
      })
      .catch(() => {
        setRecent(parsed.slice(0, 10));
      });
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
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 border-t border-gray-200 dark:border-gray-800">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-gray-900 dark:bg-gray-800 text-white rounded-2xl flex items-center justify-center shadow-lg">
            <Clock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight leading-none mb-1">Recently Viewed</h2>
            <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Continue browsing your recently viewed items</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={clearHistory}
            aria-label="Clear recently viewed history"
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-gray-700 dark:text-gray-200 hover:text-rose-700 transition-colors uppercase tracking-wider border border-gray-200 dark:border-gray-700 hover:border-rose-300 rounded-xl"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear History
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => scroll('left')}
              aria-label="Scroll recently viewed left"
              className="p-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-all text-gray-700 dark:text-gray-200 shadow-sm"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scroll('right')}
              aria-label="Scroll recently viewed right"
              className="p-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-all text-gray-700 dark:text-gray-200 shadow-sm"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div
        id="recent-carousel"
        className="flex gap-6 overflow-x-auto pb-8 hide-scrollbar snap-x snap-mandatory scroll-smooth"
      >
        <AnimatePresence mode="popLayout">
          {recent.map((product) => (
            <motion.div
              key={product.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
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
