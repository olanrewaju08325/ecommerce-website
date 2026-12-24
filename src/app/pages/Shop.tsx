import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { Filter, SlidersHorizontal, Search } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useCategories } from '../context/SiteSettingsContext';
import { fetchProducts } from '../../lib/api';
import { motion } from 'motion/react';
import { setMetaTags } from '../../lib/seo';
import { ProductSkeleton } from '../components/ShimmerSkeleton';
import { supabase } from '../../lib/supabase';

export function Shop() {
  const categories = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();
  
  // URL-driven state
  const selectedCategory = searchParams.get('category') || 'All';
  const searchQuery = searchParams.get('search') || '';
  const sortOrder = searchParams.get('sort') || 'Featured';
  const page = parseInt(searchParams.get('page') || '1');
  const maxPrice = parseInt(searchParams.get('maxPrice') || '500000');
  const releaseType = (searchParams.get('type') as 'all' | 'standard' | 'preorder') || 'all';
  
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  
  const limit = 12;

  const updateFilters = (updates: Record<string, string | null>) => {
    const newParams = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === 'All' || value === '') {
        newParams.delete(key);
      } else {
        newParams.set(key, value);
      }
    });
    // Reset to page 1 for any filter change
    if (!updates.page) newParams.delete('page');
    setSearchParams(newParams);
  };

  const loadProducts = async (pageNum: number, isNewSearch: boolean) => {
    if (pageNum === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const { data, count } = await fetchProducts({
        category: selectedCategory,
        search: searchQuery,
        sort: sortOrder,
        page: pageNum,
        limit: limit,
        maxPrice: maxPrice,
        isPreorder: releaseType === 'preorder' ? true : releaseType === 'standard' ? false : undefined,
      });

      if (isNewSearch) {
        setProducts(data);
      } else {
        setProducts(prev => [...prev, ...data]);
      }
      setTotalCount(count);
    } catch (e) {
      console.error("Error fetching", e);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadProducts(page, page === 1);
    setMetaTags({
      title: selectedCategory === 'All' ? 'Shop All Collections' : `Browse ${selectedCategory}`,
      description: `Explore our collection of ${selectedCategory} products. Best prices and quality guaranteed at Lima Essential.`,
    });

    const channel = supabase
      .channel('shop-products-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        loadProducts(1, true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedCategory, searchQuery, sortOrder, page, maxPrice, releaseType]);

  const handleLoadMore = () => {
    updateFilters({ page: (page + 1).toString() });
  };

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.1
      }
    }
  };

  const itemVariant = {
    hidden: { opacity: 0, y: 30, scale: 0.95 },
    show: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: { 
        type: 'spring', 
        stiffness: 100, 
        damping: 15 
      } 
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 flex flex-col md:flex-row gap-8">
      {/* Sidebar Filters */}
      <div className="w-full md:w-64 shrink-0 space-y-8">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Filter className="w-5 h-5 mr-2" />
            Filters
          </h3>

          <div className="mb-6 relative">
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => updateFilters({ search: e.target.value })}
              className="w-full pl-9 pr-3 py-2 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
            />
            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
          </div>
          
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-4"
        >
            <h4 className="font-bold text-[10px] text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mb-4">Categories</h4>
            <div className="flex flex-col space-y-3">
              <label className="flex items-center space-x-3 cursor-pointer group">
                <input
                  type="radio"
                  name="category"
                  value="All"
                  checked={selectedCategory === 'All'}
                  onChange={(e) => updateFilters({ category: e.target.value })}
                  className="w-4 h-4 text-primary bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-700 focus:ring-primary focus:ring-2"
                />
                <span className={`text-sm font-bold tracking-tight transition-colors ${selectedCategory === 'All' ? 'text-primary' : 'text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white'}`}>
                  All Collections
                </span>
              </label>
              {categories.map((category, idx) => (
                <motion.label 
                  key={category.name} 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + (idx * 0.05) }}
                  className="flex items-center space-x-3 cursor-pointer group"
                >
                  <input
                    type="radio"
                    name="category"
                    value={category.name}
                    checked={selectedCategory === category.name}
                    onChange={(e) => updateFilters({ category: e.target.value })}
                    className="w-4 h-4 text-primary bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-700 focus:ring-primary focus:ring-2"
                  />
                  <span className={`text-sm font-bold tracking-tight transition-colors ${selectedCategory === category.name ? 'text-primary' : 'text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white'}`}>
                    {category.name}
                  </span>
                </motion.label>
              ))}
            </div>
        </motion.div>
        </div>

        <div>
          <h4 className="font-medium text-gray-900 mb-4 flex items-center">
            <SlidersHorizontal className="w-5 h-5 mr-2" />
            Price Range
          </h4>
          <input
            type="range"
            min="0"
            max="500000"
            step="5000"
            value={maxPrice}
            onChange={(e) => updateFilters({ maxPrice: e.target.value })}
            className="w-full h-2 bg-gray-200 dark:bg-gray-800 rounded-lg appearance-none cursor-pointer accent-primary"
          />
          <div className="flex justify-between text-sm text-gray-500 mt-2">
            <span>₦0</span>
            <span>₦{maxPrice.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 p-1">
              {[
                { id: 'all', label: 'All Items' },
                { id: 'standard', label: 'Ready Stock' },
                { id: 'preorder', label: 'Pre-Orders' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => updateFilters({ type: tab.id === 'all' ? null : tab.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    releaseType === tab.id
                      ? 'bg-white dark:bg-gray-800 text-primary dark:text-blue-400 shadow-sm'
                      : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <p className="text-gray-600 dark:text-gray-300 text-sm">
              Showing <span className="font-semibold text-gray-900 dark:text-white">{products.length}</span> of <span className="font-bold">{totalCount}</span> results
            </p>
          </div>
          <select 
            value={sortOrder}
            aria-label="Sort products"
            onChange={(e) => updateFilters({ sort: e.target.value })}
            className="border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 rounded-xl px-4 py-2 text-sm font-medium text-gray-800 dark:text-gray-200 focus:ring-2 focus:ring-primary/20 cursor-pointer outline-none"
          >
            <option>Featured</option>
            <option>Price: Low to High</option>
            <option>Price: High to Low</option>
            <option>Customer Rating</option>
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            <ProductSkeleton />
            <ProductSkeleton />
            <ProductSkeleton />
            <ProductSkeleton />
            <ProductSkeleton />
            <ProductSkeleton />
          </div>
        ) : products.length > 0 ? (
          <>
            <motion.div 
              variants={container}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-8"
            >
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </motion.div>
            
            {products.length < totalCount && (
              <div className="mt-12 text-center">
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-8 py-3 bg-white border border-gray-200 text-gray-900 font-medium rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  {loadingMore ? 'Loading...' : 'Load More Products'}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-20 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
            <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-1">No products found</h3>
            <p className="text-gray-500">Try adjusting your filters to find what you're looking for.</p>
            <button 
              onClick={() => updateFilters({ category: 'All', search: '', sort: 'Featured', maxPrice: '500000' })}
              className="mt-6 text-primary font-medium hover:underline"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
