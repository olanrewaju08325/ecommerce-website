import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Star, ShoppingCart, Heart, Zap, Check, AlertTriangle, Clock } from 'lucide-react';
import { Product } from '../data/products';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { toast } from 'sonner';
import { formatNaira } from '../../lib/utils';
import { motion } from 'motion/react';
import { safeImageSrc } from '../../lib/security';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isWishlisted, addToWishlist, removeFromWishlist } = useWishlist();
  const [isAdded, setIsAdded] = useState(false);
  const isPreorder = Boolean(product.is_preorder);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isPreorder) {
      navigate('/pre-orders');
      return;
    }
    if (product.stock_quantity !== undefined && product.stock_quantity <= 0) {
      toast.error('Out of stock');
      return;
    }
    addToCart(product);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
    toast.success('Added to cart');
  };

  const handleWishlistToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isWishlisted(product.id)) {
      removeFromWishlist(product.id);
    } else {
      addToWishlist(product);
    }
  };

  const wishlisted = isWishlisted(product.id);
  const isOutOfStock = product.stock_quantity !== undefined ? product.stock_quantity <= 0 : !product.inStock;
  
  // Logic for badges
  const isNew = product.tags?.includes('New') || (product.created_at && (new Date().getTime() - new Date(product.created_at).getTime()) < 7 * 24 * 60 * 60 * 1000);
  const isSale = product.is_flash_sale || product.sale_price !== undefined;
  const isBestSeller = product.tags?.includes('Best Seller');

  const isLowStock = product.stock_quantity !== undefined && product.stock_quantity > 0 && product.stock_quantity <= 5;
  const imageSrc = safeImageSrc(product.image_url, '/lima-logo.jpg');

  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
      whileHover={{ y: -6, transition: { duration: 0.2, ease: 'easeOut' } }}
      className="group bg-white dark:bg-gray-900 rounded-3xl p-4 transition-all hover:shadow-[0_20px_50px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_20px_50px_rgba(0,0,0,0.3)] block border border-gray-200 dark:border-gray-800 relative h-full flex flex-col"
    >
      <div className="relative aspect-square mb-4 overflow-hidden rounded-2xl bg-gray-100 dark:bg-gray-800">
        <Link to={`/product/${product.id}`} className="block w-full h-full">
          <img
            src={imageSrc}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-in-out"
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-2 z-10">
          <motion.button
            type="button"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={handleWishlistToggle}
            aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            className="p-2.5 rounded-2xl bg-white/95 dark:bg-gray-900/95 backdrop-blur-md shadow-sm border border-gray-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800 transition-colors"
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-red-600 text-red-600' : 'text-gray-700 dark:text-gray-200'}`} aria-hidden="true" />
          </motion.button>

          {isNew && (
            <span className="bg-primary text-primary-foreground text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-md">New</span>
          )}
          {isSale && (
            <span className="bg-rose-700 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-md">Sale</span>
          )}
          {isBestSeller && (
            <span className="bg-amber-700 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-md">Hot</span>
          )}
        </div>

        <div className="absolute top-3 right-3 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md px-2.5 py-1.5 rounded-2xl text-xs font-extrabold flex items-center space-x-1 shadow-sm border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
          <span>{product.rating}</span>
        </div>

        {isLowStock && (
          <div className="absolute bottom-3 left-3 right-3 z-10">
            <span className="inline-flex items-center gap-1.5 bg-amber-100 dark:bg-amber-950/95 text-amber-900 dark:text-amber-200 border border-amber-400 dark:border-amber-700 text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow-sm">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Low Stock: {product.stock_quantity} left
            </span>
          </div>
        )}

        {isOutOfStock && (
          <div className="absolute inset-0 bg-white/75 dark:bg-gray-950/75 backdrop-blur-[2px] flex items-center justify-center p-4">
            <span className="bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-black px-5 py-2.5 rounded-full shadow-2xl uppercase tracking-widest">Sold Out</span>
          </div>
        )}
      </div>

      <Link to={isPreorder ? `/product/${product.id}` : `/product/${product.id}`} className="flex flex-col flex-1">
        <div className="mb-1.5 text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider flex items-center justify-between gap-2">
          <span className="truncate">{product.category}</span>
          {isPreorder ? (
            <span className="text-amber-700 dark:text-amber-400 font-extrabold whitespace-nowrap">Pre-Order</span>
          ) : (
            product.is_flash_sale && <Zap className="w-3.5 h-3.5 text-amber-600 fill-amber-500 shrink-0" aria-label="Flash sale" />
          )}
        </div>
        <h3 className="text-gray-900 dark:text-white font-extrabold mb-3 line-clamp-2 group-hover:text-primary dark:group-hover:text-blue-400 transition-colors text-base sm:text-lg tracking-tight leading-snug">
          {product.name}
        </h3>

        <div className="flex items-center justify-between gap-2 mt-auto pt-1">
          <div className="flex flex-col min-w-0">
            {product.sale_price ? (
              <>
                <div className="text-lg sm:text-xl font-black text-rose-700 dark:text-rose-400 tracking-tight tabular-nums">{formatNaira(product.sale_price)}</div>
                <div className="text-xs text-gray-600 dark:text-gray-400 line-through font-semibold tabular-nums">{formatNaira(product.price)}</div>
              </>
            ) : (
              <div className="text-lg sm:text-xl font-black text-gray-900 dark:text-white tracking-tight tabular-nums">{formatNaira(product.price)}</div>
            )}
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={handleAddToCart}
            disabled={!isPreorder && isOutOfStock}
            aria-label={
              isPreorder
                ? `Open pre-order drop for ${product.name}`
                : isOutOfStock
                ? `${product.name} is sold out`
                : isAdded
                ? `${product.name} added to cart`
                : `Add ${product.name} to cart`
            }
            className={`w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md ${
              isAdded
                ? 'bg-green-700 text-white'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
            }`}
          >
            {isPreorder ? (
              <Clock className="w-5 h-5" aria-hidden="true" />
            ) : isAdded ? (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
                <Check className="w-5 h-5" aria-hidden="true" />
              </motion.div>
            ) : (
              <ShoppingCart className="w-5 h-5" aria-hidden="true" />
            )}
          </motion.button>
        </div>
      </Link>
    </motion.div>
  );
}

// Rebuild trigger for useState import