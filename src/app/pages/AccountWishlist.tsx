import { Link } from 'react-router';
import { Heart, ShoppingBag } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import { ProductCard } from '../components/ProductCard';

export function AccountWishlist() {
  const { wishlist } = useWishlist();

  return (
    <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6 lg:p-8 min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
            My Wishlist
          </h2>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
            {wishlist.length} saved {wishlist.length === 1 ? 'item' : 'items'}
          </p>
        </div>
      </div>

      {wishlist.length === 0 ? (
        <div className="text-center py-14 sm:py-20 px-4 bg-gray-50 dark:bg-gray-800/50 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-700">
          <div className="w-16 h-16 bg-white dark:bg-gray-900 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-sm">
            <Heart className="w-8 h-8 text-gray-400 dark:text-gray-500" aria-hidden="true" />
          </div>
          <h3 className="text-lg font-black text-gray-900 dark:text-white mb-2">
            Your wishlist is empty
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-300 font-medium mb-6 max-w-sm mx-auto">
            Tap the heart icon on any product to save it here for later.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-primary/90 shadow-md"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            Browse Shop
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
          {wishlist.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
