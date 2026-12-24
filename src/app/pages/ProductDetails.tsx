import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router';
import { Star, ShoppingCart, ArrowLeft, Minus, Plus, Heart, AlertTriangle, Layers, Clock, Zap, Calendar } from 'lucide-react';
import {
  fetchProduct,
  fetchProducts,
  submitReview,
  fetchReviews,
  claimPreorderSlot,
  type PreorderClaimRecord,
} from '../../lib/api';
import { Product } from '../data/products';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import { ProductCard } from '../components/ProductCard';
import { RecentlyViewed } from '../components/RecentlyViewed';
import { PreOrderCheckoutModal } from '../components/PreOrderCheckoutModal';
import { toast } from 'sonner';
import { formatNaira } from '../../lib/utils';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { setMetaTags } from '../../lib/seo';
import { safeImageSrc } from '../../lib/security';

export function ProductDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<any | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [reviewBody, setReviewBody] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [activeImage, setActiveImage] = useState<string>('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claimingPreorder, setClaimingPreorder] = useState(false);
  const [activeClaim, setActiveClaim] = useState<PreorderClaimRecord | null>(null);
  const claimLockRef = useRef(false);
  
  const { addToCart } = useCart();
  const { isWishlisted, addToWishlist, removeFromWishlist } = useWishlist();
  const { user } = useAuth();
  
  const imgRef = useRef<HTMLImageElement>(null);

  // 3D Tilt calculations
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const mouseXSpring = useSpring(x, { stiffness: 300, damping: 30 });
  const mouseYSpring = useSpring(y, { stiffness: 300, damping: 30 });
  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ['10deg', '-10deg']);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ['-10deg', '10deg']);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const xPct = mouseX / width - 0.5;
    const yPct = mouseY / height - 0.5;
    x.set(xPct);
    y.set(yPct);
  };
  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    
    Promise.all([
      fetchProduct(id).catch(() => null),
      fetchReviews(id).catch(() => [])
    ]).then(([p, r]) => {
      setProduct(p);
      setReviews(r);
      if (p) {
        setActiveImage(p.image_url);
        // Add to recently viewed
        let recent: any[] = [];
        try {
          const saved = localStorage.getItem('lima_recently_viewed');
          recent = saved ? JSON.parse(saved) : [];
        } catch {
          recent = [];
        }
        recent = [p, ...recent.filter((item: any) => item.id !== p.id)].slice(0, 10);
        localStorage.setItem('lima_recently_viewed', JSON.stringify(recent));

        setMetaTags({
          title: p.name,
          description: p.description?.slice(0, 160) || `Buy ${p.name} online at Lima Essential.`,
          image: p.image_url,
          type: 'product'
        });

        fetchProducts({ category: p.category }).then(res => {
          setRelatedProducts(res.data.filter(item => item.id !== id).slice(0, 4));
        });
      }
    }).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!product?.is_preorder || !product?.preorder_starts_at) return;
    const target = new Date(product.preorder_starts_at).getTime();
    if (Number.isNaN(target) || target <= Date.now()) return;
    const tick = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (target <= now) clearInterval(tick);
    }, target - Date.now() < 65000 ? 100 : 1000);
    return () => clearInterval(tick);
  }, [product?.id, product?.is_preorder, product?.preorder_starts_at]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-gray-500 font-medium">Loading details...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Product Not Found</h2>
          <Link to="/shop" className="text-primary hover:text-primary/80 font-medium flex items-center justify-center">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  const isOutOfStock = product.stock_quantity !== undefined ? product.stock_quantity <= 0 : !product.inStock;
  const isPreorder = Boolean(product.is_preorder);
  const preorderStartsMs = product.preorder_starts_at ? new Date(product.preorder_starts_at).getTime() : 0;
  const preorderWaitMs = isPreorder && preorderStartsMs > nowMs ? preorderStartsMs - nowMs : 0;
  const isPreorderUpcoming = preorderWaitMs > 0;
  const preorderMaxPerUser = Math.max(1, Number(product.preorder_max_per_user ?? 1));

  const formatWait = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    if (d > 0) return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
    if (totalSec < 60) return `00:${String(s).padStart(2, '0')}.${tenths}s`;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleTapPreorder = async () => {
    if (!user) {
      navigate(`/login?redirect=/product/${product.id}`);
      return;
    }
    if (claimLockRef.current) return;
    claimLockRef.current = true;
    setClaimingPreorder(true);
    try {
      const claim = await claimPreorderSlot(product.id, Math.min(quantity, preorderMaxPerUser));
      setActiveClaim(claim);
      toast.success(`Spot #${claim.claim_rank} locked! Complete checkout within 30 minutes.`);
      const refreshed = await fetchProduct(product.id).catch(() => null);
      if (refreshed) setProduct(refreshed);
    } catch (err: any) {
      toast.error(err?.message || 'Could not lock pre-order spot.');
      const refreshed = await fetchProduct(product.id).catch(() => null);
      if (refreshed) setProduct(refreshed);
    } finally {
      claimLockRef.current = false;
      setClaimingPreorder(false);
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    if (isPreorder) {
      handleTapPreorder();
      return;
    }
    if (isOutOfStock) {
      toast.error('This product is currently out of stock');
      return;
    }
    
    addToCart(product, quantity);
    toast.success(`${quantity} ${product.name} added to cart!`);
    
    // Add to cart animated feedback
    const imgEl = imgRef.current;
    const cartIcon = document.getElementById('navbar-cart-icon');
    if (imgEl && cartIcon) {
       // Simple GSAP fly can be added here or the CSS one below
       // ...Existing CSS transition logic preserved...
      const imgRect = imgEl.getBoundingClientRect();
      const cartRect = cartIcon.getBoundingClientRect();
      const clone = imgEl.cloneNode(true) as HTMLImageElement;
      clone.style.position = 'fixed';
      clone.style.top = `${imgRect.top}px`;
      clone.style.left = `${imgRect.left}px`;
      clone.style.width = `${imgRect.width}px`;
      clone.style.height = `${imgRect.height}px`;
      clone.style.zIndex = '9999';
      clone.style.transition = 'all 0.6s cubic-bezier(0.25, 1, 0.5, 1)';
      clone.style.borderRadius = '50%';
      document.body.appendChild(clone);
      setTimeout(() => {
        clone.style.top = `${cartRect.top + 10}px`;
        clone.style.left = `${cartRect.left + 10}px`;
        clone.style.width = '10px';
        clone.style.height = '10px';
        clone.style.opacity = '0';
      }, 50);
      setTimeout(() => document.body.removeChild(clone), 650);
    }
  };

  const handleWishlistToggle = () => {
    if (isWishlisted(product.id)) {
      removeFromWishlist(product.id);
    } else {
      addToWishlist(product);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('You must be logged in to leave a review');
      return;
    }
    if (!reviewBody.trim()) return;

    try {
      await submitReview({
        product_id: product.id,
        customer_id: user.id,
        customer_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Customer',
        rating: reviewRating,
        body: reviewBody.trim(),
      });
      toast.success('Thank you! Your review was submitted and is awaiting approval.');
      setReviewBody('');
      setReviewRating(5);
      const updated = await fetchReviews(product.id);
      setReviews(updated);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit review');
    }
  };

  const handleCompare = () => {
    let comparison: any[] = [];
    try {
      const saved = localStorage.getItem('lima_comparison');
      comparison = saved ? JSON.parse(saved) : [];
    } catch {
      comparison = [];
    }
    if (comparison.find((i: any) => i.id === product.id)) {
      toast.info('Product already in comparison list');
      navigate('/compare');
      return;
    }
    if (comparison.length >= 4) {
      toast.error('You can only compare up to 4 products at a time');
      return;
    }
    comparison.push(product);
    localStorage.setItem('lima_comparison', JSON.stringify(comparison));
    toast.success('Added to comparison list!');
    navigate('/compare');
  };

  const wishlisted = isWishlisted(product.id);
  
  // Combine primary image and additional images
  const gallery = [
    { url: product.image_url, is_primary: true },
    ...(product.product_images || [])
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 transition-colors duration-300">
      {/* Breadcrumb */}
      <div className="bg-gray-50/50 dark:bg-gray-900/50 border-b border-gray-200/60 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link to="/shop" className="inline-flex items-center text-sm font-black text-gray-500 dark:text-gray-400 hover:text-primary transition-colors uppercase tracking-widest">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Shop Collections
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-16">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16">
          {/* Gallery Column */}
          <div className="space-y-6">
            <motion.div 
              className="bg-gray-50 dark:bg-gray-900 rounded-3xl sm:rounded-[40px] aspect-square flex items-center justify-center p-5 sm:p-8 lg:p-12 relative overflow-hidden group border border-gray-100 dark:border-gray-800 shadow-inner"
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              style={{ perspective: 1000 }}
            >
              <motion.img
                ref={imgRef}
                src={safeImageSrc(activeImage, '/lima-logo.jpg')}
                alt={product.name}
                style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
                className="w-full h-full object-contain drop-shadow-2xl hover:scale-105 transition-transform duration-500"
              />
              
              {product.is_flash_sale && (
                <div className="absolute top-8 left-8 bg-rose-600 text-white px-6 py-2 rounded-full text-xs font-black uppercase tracking-[0.2em] shadow-xl animate-pulse z-10">
                  Flash Sale
                </div>
              )}
            </motion.div>
            
            {gallery.length > 1 && (
              <div className="grid grid-cols-5 gap-4">
                {gallery.map((img, i) => (
                  <button 
                    key={i} 
                    onClick={() => setActiveImage(img.url)}
                    className={`aspect-square rounded-[24px] overflow-hidden border-2 transition-all p-1.5 bg-gray-50 dark:bg-gray-800 ${activeImage === img.url ? 'border-primary ring-4 ring-primary/10' : 'border-transparent hover:border-gray-200 dark:hover:border-gray-700'}`}
                  >
                    <img src={img.url} className="w-full h-full object-cover rounded-2xl" alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info Column */}
          <div className="flex flex-col justify-center">
            <div className="mb-4">
              <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em] bg-primary/5 px-4 py-2 rounded-full border border-primary/10">
                {product.category}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-gray-900 dark:text-white mb-4 leading-tight tracking-tight">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
              <div className="flex bg-amber-50 dark:bg-amber-900/10 px-3 py-1.5 rounded-xl border border-amber-100 dark:border-amber-900/20">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${i < Math.floor(product.rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-200 dark:text-gray-800'}`}
                  />
                ))}
              </div>
              <span className="text-sm font-black text-gray-900 dark:text-white">{product.rating}</span>
              <span className="text-xs font-bold text-gray-400 dark:text-gray-600 uppercase tracking-widest">{product.review_count} Verified Stories</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3 sm:gap-4 mb-8 sm:mb-10">
              {product.sale_price ? (
                <>
                  <span className="text-3xl sm:text-5xl font-black text-rose-600 tracking-tighter">{formatNaira(product.sale_price)}</span>
                  <span className="text-lg sm:text-2xl text-gray-400 dark:text-gray-600 line-through font-bold tracking-tight">{formatNaira(product.price)}</span>
                </>
              ) : (
                <span className="text-3xl sm:text-5xl font-black text-gray-900 dark:text-white tracking-tighter">{formatNaira(product.price)}</span>
              )}
            </div>

            {/* Inventory / Pre-Order Status */}
            {isPreorder ? (
              <div className="mb-8 p-5 bg-amber-50 dark:bg-amber-950/30 rounded-3xl border border-amber-300 dark:border-amber-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                    <Clock className="w-4 h-4 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                    Early Access Pre-Order
                  </span>
                  <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                    {isOutOfStock ? 'All slots claimed' : `${product.stock_quantity ?? 0} slots remaining`}
                  </span>
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                    Releases:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {product.preorder_release_date
                        ? new Date(`${String(product.preorder_release_date).slice(0, 10)}T00:00:00`).toLocaleDateString('en-NG', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : 'Announced soon'}
                    </strong>
                  </span>
                  <span className="tabular-nums">
                    Limit: <strong className="text-slate-900 dark:text-white">{preorderMaxPerUser} per buyer</strong>
                  </span>
                </div>
                {isPreorderUpcoming && (
                  <p className="text-xs font-bold text-primary dark:text-blue-400 tabular-nums pt-1">
                    Drop opens in {formatWait(preorderWaitMs)}
                  </p>
                )}
              </div>
            ) : (
              <div className="mb-10 p-5 bg-gray-50 dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 inline-block">
                {isOutOfStock ? (
                  <div className="flex items-center text-rose-700 dark:text-rose-400 font-extrabold text-xs uppercase tracking-wider">
                    <div className="w-2.5 h-2.5 bg-rose-600 rounded-full mr-3" aria-hidden="true" />
                    Currently Out of Stock
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center text-green-700 dark:text-green-400 font-extrabold text-xs uppercase tracking-wider">
                      <div className="w-2.5 h-2.5 bg-green-600 rounded-full mr-3" aria-hidden="true" />
                      Available In Store
                    </div>
                    {product.stock_quantity !== undefined && product.stock_quantity <= 5 && (
                      <div className="inline-flex items-center bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border border-amber-400 dark:border-amber-700 px-3 py-1.5 rounded-xl text-xs font-extrabold">
                        <AlertTriangle className="w-4 h-4 mr-2 shrink-0" aria-hidden="true" />
                        Low Stock Alert: Only {product.stock_quantity} left
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="mb-10 text-gray-700 dark:text-gray-300 font-medium leading-relaxed max-w-xl">
              {product.description}
            </div>

            {/* Actions */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-2xl p-1.5 border border-gray-200 dark:border-gray-700">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="w-11 h-11 flex items-center justify-center hover:bg-white dark:hover:bg-gray-900 rounded-xl transition-all font-bold"
                  >
                    <Minus className="w-4 h-4 text-gray-900 dark:text-white" aria-hidden="true" />
                  </motion.button>
                  <div aria-live="polite" className="w-11 text-center font-black text-gray-900 dark:text-white text-lg">
                    {quantity}
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    aria-label="Increase quantity"
                    onClick={() =>
                      setQuantity(
                        isPreorder ? Math.min(preorderMaxPerUser, quantity + 1) : quantity + 1
                      )
                    }
                    className="w-11 h-11 flex items-center justify-center hover:bg-white dark:hover:bg-gray-900 rounded-xl transition-all font-bold"
                  >
                    <Plus className="w-4 h-4 text-gray-900 dark:text-white" aria-hidden="true" />
                  </motion.button>
                </div>

                {isPreorder ? (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleTapPreorder}
                    disabled={isOutOfStock || isPreorderUpcoming || claimingPreorder}
                    className="flex-1 min-w-0 sm:min-w-[200px] h-14 sm:h-16 bg-primary text-primary-foreground hover:bg-primary/90 rounded-2xl font-black text-base shadow-xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 px-5 whitespace-nowrap"
                  >
                    <Zap className="w-5 h-5" aria-hidden="true" />
                    {claimingPreorder
                      ? 'Locking Spot...'
                      : isOutOfStock
                      ? 'Sold Out'
                      : isPreorderUpcoming
                      ? `Opens in ${formatWait(preorderWaitMs)}`
                      : user
                      ? 'Tap to Pre-Order'
                      : 'Sign In to Pre-Order'}
                  </motion.button>
                ) : (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleAddToCart}
                    disabled={isOutOfStock}
                    className="flex-1 min-w-0 sm:min-w-[200px] h-14 sm:h-16 bg-primary text-primary-foreground hover:bg-primary/90 rounded-2xl font-black text-base shadow-xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 px-5"
                  >
                    <ShoppingCart className="w-5 h-5" aria-hidden="true" />
                    {isOutOfStock ? 'Sold Out' : 'Add to Cart'}
                  </motion.button>
                )}

                <div className="flex gap-3">
                    <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleCompare}
                    aria-label="Compare product"
                    title="Compare"
                    className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-2xl transition-colors border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 shadow-sm"
                    >
                    <Layers className="w-5 h-5" aria-hidden="true" />
                    </motion.button>

                    <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleWishlistToggle}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                    className={`w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-2xl border-2 transition-all shadow-sm ${wishlisted ? 'bg-rose-50 dark:bg-rose-900/20 border-rose-300 dark:border-rose-700 text-rose-600' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-gray-300'}`}
                    >
                    <Heart className={`w-5 h-5 ${wishlisted ? 'fill-current' : ''}`} aria-hidden="true" />
                    </motion.button>
                </div>
              </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-3 gap-4 pt-10 border-t border-gray-200 dark:border-gray-800 mt-10">
              <div className="text-center">
                <div className="text-gray-800 dark:text-gray-200 text-xs font-extrabold uppercase tracking-wider">Fast Delivery</div>
                <div className="text-xs text-gray-600 dark:text-gray-400 font-medium mt-1">Berger &amp; Beyond</div>
              </div>
              <div className="text-center border-x border-gray-200 dark:border-gray-800">
                <div className="text-gray-800 dark:text-gray-200 text-xs font-extrabold uppercase tracking-wider">Authentic</div>
                <div className="text-xs text-gray-600 dark:text-gray-400 font-medium mt-1">Quality Checked</div>
              </div>
              <div className="text-center">
                <div className="text-gray-800 dark:text-gray-200 text-xs font-extrabold uppercase tracking-wider">Support</div>
                <div className="text-xs text-gray-600 dark:text-gray-400 font-medium mt-1">WhatsApp Help</div>
              </div>
            </div>
          </div>
        </div>

        {/* Similar Suggestions */}
        {relatedProducts.length > 0 && (
          <div className="mt-32">
            <div className="flex items-end justify-between mb-12">
              <div className="space-y-4">
                <h2 className="text-4xl font-black text-gray-900 dark:text-white tracking-tighter leading-none">You May Also Like</h2>
                <div className="h-1.5 w-24 bg-primary rounded-full"></div>
              </div>
              <Link to="/shop" className="text-xs font-black text-primary hover:underline uppercase tracking-widest">Full Collection →</Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {relatedProducts.map((relatedProduct) => (
                <ProductCard key={relatedProduct.id} product={relatedProduct} />
              ))}
            </div>
          </div>
        )}

        <RecentlyViewed />

        {/* Reviews Section */}
        <div className="mt-16 sm:mt-24 lg:mt-32 bg-gray-50/50 dark:bg-gray-900/30 rounded-3xl sm:rounded-[48px] lg:rounded-[60px] p-5 sm:p-8 lg:p-20 border border-gray-100 dark:border-gray-800">
          <div className="grid lg:grid-cols-3 gap-16 lg:gap-24">
            <div className="lg:col-span-1">
              <h3 className="text-4xl font-black text-gray-900 dark:text-white mb-8 tracking-tighter">Customer Stories</h3>
              <div className="space-y-8">
                <div className="bg-white dark:bg-gray-900 p-8 rounded-[40px] shadow-sm border border-gray-100 dark:border-gray-800">
                   <div className="text-6xl font-black text-primary mb-3 tracking-tighter">{product.rating}</div>
                   <div className="flex mb-4">
                     {[...Array(5)].map((_, i) => (
                       <Star key={i} className={`w-6 h-6 ${i < Math.floor(product.rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-100 dark:text-gray-800'}`} />
                     ))}
                   </div>
                   <p className="text-sm text-gray-500 dark:text-gray-400 font-medium leading-relaxed">Based on {product.review_count} verified purchases from Nigerian shoppers.</p>
                </div>
                {user && (
                   <div className="bg-white dark:bg-gray-900 p-8 rounded-[40px] shadow-sm border-2 border-primary/10">
                    <h4 className="font-black text-gray-900 dark:text-white mb-6 text-center uppercase tracking-widest text-xs">Write Your Story</h4>
                    <form onSubmit={handleReviewSubmit} className="space-y-6">
                      <div className="flex justify-center space-x-3">
                        {[1, 2, 3, 4, 5].map(r => (
                          <button key={r} type="button" onClick={() => setReviewRating(r)} className="hover:scale-110 transition-transform">
                            <Star className={`w-8 h-8 ${r <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-gray-200 dark:text-gray-800'}`} />
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={4}
                        aria-label="Write your review"
                        className="w-full px-5 py-4 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white rounded-3xl border border-gray-200 dark:border-gray-700 focus:bg-white dark:focus:bg-gray-950 focus:ring-2 focus:ring-primary/30 transition-all text-sm font-medium placeholder:text-gray-500 dark:placeholder:text-gray-400"
                        placeholder="Tell others what you love about this item..."
                        value={reviewBody}
                        onChange={e => setReviewBody(e.target.value)}
                      />
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        className="w-full py-4 bg-primary text-primary-foreground rounded-2xl hover:bg-primary/90 font-black transition-all shadow-lg"
                      >
                        Submit Review
                      </motion.button>
                      <p className="text-xs text-gray-600 dark:text-gray-400 text-center font-medium">
                        Reviews are checked by our team before appearing publicly.
                      </p>
                    </form>
                   </div>
                )}
              </div>
            </div>
            
            <div className="lg:col-span-2">
              <div className="space-y-8">
                {reviews.length > 0 ? reviews.map(rev => (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    key={rev.id} 
                    className="bg-white dark:bg-gray-900 p-5 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[40px] shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row gap-5 sm:gap-8"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-primary/5 dark:bg-primary/10 flex items-center justify-center shrink-0 border border-primary/10">
                      <span className="text-primary font-black text-xl">{(rev.customer_name || 'C').charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="space-y-3 min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-black text-gray-900 dark:text-white text-lg">{rev.customer_name || 'Customer'}</span>
                        <div className="flex bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-full" aria-label={`Rated ${rev.rating} out of 5 stars`}>
                           {[...Array(5)].map((_, i) => (
                             <Star key={i} className={`w-3 h-3 ${i < rev.rating ? 'fill-amber-400 text-amber-500' : 'text-gray-300 dark:text-gray-600'}`} aria-hidden="true" />
                           ))}
                        </div>
                        {rev.status === 'pending' && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-[11px] font-bold">
                            Pending approval (only visible to you)
                          </span>
                        )}
                      </div>
                      <p className="text-gray-700 dark:text-gray-300 font-medium text-sm leading-relaxed break-words">{rev.body}</p>
                      <div className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider pt-1">
                        {rev.status === 'pending' ? 'Submitted for Review' : 'Approved Review'}
                      </div>
                    </div>
                  </motion.div>
                )) : (
                  <div className="bg-white dark:bg-gray-900 p-8 sm:p-14 lg:p-20 rounded-3xl sm:rounded-[48px] text-center border-2 border-dashed border-gray-200 dark:border-gray-700">
                    <Star className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-6" />
                    <p className="text-gray-500 dark:text-gray-400 font-black italic uppercase tracking-widest text-sm">Be the first to tell your story.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <PreOrderCheckoutModal
        isOpen={Boolean(activeClaim)}
        onClose={() => setActiveClaim(null)}
        claim={activeClaim}
        product={product}
        onCompleted={() => {
          fetchProduct(product.id).then((p) => p && setProduct(p)).catch(() => {});
        }}
        onCancelled={() => {
          fetchProduct(product.id).then((p) => p && setProduct(p)).catch(() => {});
        }}
      />
    </div>
  );
}
