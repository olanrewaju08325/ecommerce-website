import { useState } from 'react';
import { Link } from 'react-router';
import { Star, ShoppingCart, Heart, Zap, Check } from 'lucide-react';
import { Product } from '../data/products';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { toast } from 'sonner';
import { formatNaira } from '../../lib/utils';
import { motion } from 'motion/react';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart();
  const { isWishlisted, addToWishlist, removeFromWishlist } = useWishlist();
  const [isAdded, setIsAdded] = useState(false);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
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

  return (
    <motion.div 
      variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
      whileHover={{ y: -6, transition: { duration: 0.2, ease: 'easeOut' } }}
      className="group bg-white dark:bg-gray-900 rounded-3xl p-4 transition-all hover:shadow-[0_20px_50px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_20px_50px_rgba(0,0,0,0.3)] block border border-gray-100 dark:border-gray-800 relative"
    >
      <div className="relative aspect-square mb-4 overflow-hidden rounded-2xl bg-gray-50 dark:bg-gray-800">
        <Link to={`/product/${product.id}`}>
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-in-out"
          />
        </Link>
        
        {/* Badges */}
        <div className="absolute top-4 left-4 flex flex-col gap-2 z-10">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleWishlistToggle}
            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
            className="p-2.5 rounded-2xl bg-white/90 dark:bg-gray-800/90 backdrop-blur-md shadow-sm hover:bg-white dark:hover:bg-gray-700 transition-colors"
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-red-500 text-red-500' : 'text-gray-600 dark:text-gray-400'}`} />
          </motion.button>
          
          {isNew && (
            <span className="bg-primary text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-lg shadow-primary/20">New</span>
          )}
          {isSale && (
            <span className="bg-rose-500 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-lg shadow-rose-500/20">Sale</span>
          )}
          {isBestSeller && (
            <span className="bg-amber-500 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-lg shadow-amber-500/20">Hot</span>
          )}
        </div>

        <div className="absolute top-4 right-4 bg-white/90 dark:bg-gray-800/90 backdrop-blur-md px-3 py-1.5 rounded-2xl text-[10px] font-black flex items-center space-x-1.5 shadow-sm text-gray-900 dark:text-white">
          <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
          <span>{product.rating}</span>
        </div>

        {isOutOfStock && (
          <div className="absolute inset-0 bg-white/60 dark:bg-gray-950/60 backdrop-blur-[2px] flex items-center justify-center p-4">
            <span className="bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-[10px] font-black px-5 py-2.5 rounded-full shadow-2xl uppercase tracking-widest">Sold Out</span>
          </div>
        )}
      </div>

      <Link to={`/product/${product.id}`}>
        <div className="mb-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] flex items-center justify-between">
          <span>{product.category}</span>
          {product.is_flash_sale && <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
        </div>
        <h3 className="text-gray-900 dark:text-white font-black mb-3 line-clamp-1 group-hover:text-primary transition-colors text-lg tracking-tight">
          {product.name}
        </h3>
        
        <div className="flex items-center justify-between mt-auto">
          <div className="flex flex-col">
            {product.sale_price ? (
              <>
                <div className="text-xl font-black text-rose-600 tracking-tight">{formatNaira(product.sale_price)}</div>
                <div className="text-xs text-gray-400 dark:text-gray-600 line-through font-bold">{formatNaira(product.price)}</div>
              </>
            ) : (
              <div className="text-xl font-black text-gray-900 dark:text-white tracking-tight">{formatNaira(product.price)}</div>
            )}
            {product.stock_quantity !== undefined && product.stock_quantity > 0 && product.stock_quantity <= 5 && (
              <span className="text-[10px] font-black text-rose-500 mt-1 uppercase tracking-tighter">Only {product.stock_quantity} left</span>
            )}
          </div>
          <motion.button
            whileHover={{ scale: 1.1, rotate: isAdded ? 0 : 5 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            aria-label={isAdded ? "Product added" : "Add to cart"}
            className={`w-12 h-12 rounded-[20px] flex items-center justify-center transition-all disabled:opacity-50 shadow-lg ${isAdded ? 'bg-green-500 text-white shadow-green-500/20' : 'bg-primary text-white hover:bg-primary/90 shadow-primary/20'}`}
          >
            {isAdded ? (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
                <Check className="w-5.5 h-5.5" />
              </motion.div>
            ) : <ShoppingCart className="w-5.5 h-5.5" />}
          </motion.button>
        </div>
      </Link>
    </motion.div>
  );
}

// Rebuild trigger for useState import