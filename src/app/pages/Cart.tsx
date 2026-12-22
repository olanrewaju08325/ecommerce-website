import { Link, useNavigate } from 'react-router';
import { Minus, Plus, Trash2, ArrowRight, ShoppingCart, Zap } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';
import { formatNaira } from '../../lib/utils';
import { CheckoutModal } from '../components/CheckoutModal';
import { toast } from 'sonner';
import { fetchProducts } from '../../lib/api';

export function Cart() {
  const { 
    cart,
    addToCart,
    removeFromCart, 
    updateQuantity, 
    cartTotal, 
    discountCode, 
    discountAmount, 
    discountLabel, 
    applyDiscount, 
    removeDiscount, 
    discountedTotal,
    clearCart
  } = useCart();
  
  const { user } = useAuth();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [recommendations, setRecommendations] = useState<any[]>([]);

  useEffect(() => {
    if (cart.length > 0) {
      // Fetch products from the same category as the first cart item
      const category = (cart[0] as any).category;
      fetchProducts({ category, limit: 4 })
        .then(res => {
          // Filter out items already in cart
          const cartIds = cart.map(i => i.id);
          setRecommendations(res.data.filter((p: any) => !cartIds.includes(p.id)).slice(0, 4));
        })
        .catch(console.error);
    }
  }, []);

  if (cart.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShoppingCart className="w-10 h-10 text-gray-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Your cart is empty</h2>
          <p className="text-gray-600 mb-8 max-w-md mx-auto">
            Looks like you haven't added any products to your cart yet.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center justify-center px-8 py-4 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-medium transition-colors"
          >
            Start Shopping
            <ArrowRight className="ml-2 w-5 h-5" />
          </Link>
        </div>
      </div>
    );
  }

  const handleApplyDiscount = async () => {
    if (!inputCode.trim()) return;
    const success = await applyDiscount(inputCode);
    if (!success) {
      toast.error('Code not found or expired');
    }
  };

  const handleProceedToCheckout = () => {
    if (!user) {
      navigate('/login?returnTo=/cart');
    } else {
      setCheckoutOpen(true);
    }
  };

  return (
    <div className="bg-gray-50 dark:bg-gray-950 min-h-screen py-8 sm:py-12 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white mb-6 sm:mb-8">Shopping Cart</h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden min-w-0">
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {cart.map((item) => (
                <div key={item.id} className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-6 min-w-0">
                  {/* Image */}
                  <div className="w-full sm:w-32 h-32 bg-gray-50 rounded-xl overflow-hidden shrink-0 border border-gray-100">
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex justify-between items-start gap-2 min-w-0">
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-accent uppercase tracking-wider mb-1 block">
                          {item.category}
                        </span>
                        <Link to={`/product/${item.id}`} className="font-semibold text-gray-900 dark:text-white hover:text-primary dark:hover:text-blue-400 transition-colors line-clamp-2 mb-2">
                          {item.name}
                        </Link>
                        <div className="text-lg font-bold text-gray-900">
                          {formatNaira(item.price)}
                        </div>
                      </div>
                      
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors sm:hidden self-end mt-2"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-4">
                      {/* Quantity Controls */}
                      <div className="flex items-center space-x-3 bg-gray-50 rounded-lg p-1 border border-gray-200">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="w-8 h-8 rounded-md bg-white hover:bg-gray-100 hover:border-primary/20 border border-transparent flex items-center justify-center transition-colors shadow-sm"
                        >
                          <Minus className="w-3.5 h-3.5 text-gray-600" />
                        </button>
                        <span className="w-8 text-center font-semibold text-gray-900 text-sm">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="w-8 h-8 rounded-md bg-white hover:bg-gray-100 hover:border-primary/20 border border-transparent flex items-center justify-center transition-colors shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5 text-gray-600" />
                        </button>
                      </div>

                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="hidden sm:flex items-center text-sm font-medium text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 mr-1.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Order Summary — sticky ONLY on lg+ so it never overlaps cart items on phones */}
          <div className="lg:col-span-4 min-w-0">
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-5 sm:p-6 lg:sticky lg:top-28">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Order Summary</h2>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between text-gray-600 dark:text-gray-300">
                  <span>Subtotal</span>
                  <span className="font-medium text-gray-900 dark:text-white">{formatNaira(cartTotal)}</span>
                </div>
                
                {discountAmount > 0 ? (
                  <div className="flex justify-between text-green-700 dark:text-green-400">
                    <span>Discount</span>
                    <span className="font-medium">-{formatNaira(discountAmount)}</span>
                  </div>
                ) : null}

                <div className="flex justify-between text-gray-600 dark:text-gray-300 pb-4 border-b border-gray-100 dark:border-gray-800">
                  <span>Delivery</span>
                  <span className="font-medium text-gray-900 dark:text-white text-xs sm:text-sm">Calculated at checkout</span>
                </div>

                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-900 dark:text-white font-bold text-lg">Total</span>
                  <span className="text-2xl font-bold text-primary dark:text-blue-400">{formatNaira(discountedTotal)}</span>
                </div>
              </div>

              {/* Discount Section */}
              <div className="mb-6 border-t border-gray-100 dark:border-gray-800 pt-6">
                <label htmlFor="cart-discount-input" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">Discount Code</label>
                <div className="flex gap-2">
                  <input
                    id="cart-discount-input"
                    type="text"
                    value={inputCode}
                    onChange={(e) => setInputCode(e.target.value)}
                    placeholder="Enter code"
                    className="flex-1 min-w-0 px-3 py-2.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleApplyDiscount}
                    className="px-4 py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors shrink-0"
                  >
                    Apply
                  </button>
                </div>
                {discountLabel && (
                  <div className="mt-3 flex items-center justify-between bg-green-50 text-green-700 text-xs px-3 py-2 rounded-md font-medium">
                    <span>{discountLabel}</span>
                    {discountCode && (
                      <button onClick={removeDiscount} className="hover:text-green-900">
                        ✕
                      </button>
                    )}
                  </div>
                )}
              </div>

              <button
                onClick={handleProceedToCheckout}
                className="w-full flex items-center justify-center py-4 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-medium transition-colors"
              >
                Proceed to Checkout
                <ArrowRight className="ml-2 w-5 h-5" />
              </button>

              <div className="mt-4 text-center">
                <Link
                  to="/shop"
                  className="text-sm font-medium text-gray-500 hover:text-primary transition-colors"
                >
                  or Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <CheckoutModal
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        cartItems={cart}
        total={cartTotal}
        discountCode={discountCode}
        discountAmount={discountAmount}
        clearCart={clearCart}
      />

      {/* You May Also Like */}
      {recommendations.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="mb-6">
            <h2 className="text-2xl font-black text-gray-900">You May Also Like</h2>
            <p className="text-sm text-gray-400 font-medium mt-1">Based on items in your cart</p>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
            {recommendations.map((product) => (
              <div key={product.id} className="bg-white rounded-2xl border border-gray-100 p-4 min-w-[160px] max-w-[160px] snap-start shrink-0 hover:border-primary/20 hover:shadow-lg transition-all group">
                <Link to={`/product/${product.id}`}>
                  <div className="w-full h-28 rounded-xl bg-gray-50 overflow-hidden mb-3">
                    <img src={product.image_url} alt={product.name} loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  </div>
                  <h4 className="text-xs font-bold text-gray-900 line-clamp-2 mb-2 leading-tight">{product.name}</h4>
                  <div className="flex items-center gap-1 mb-3">
                    {product.is_flash_sale && product.sale_price ? (
                      <>
                        <span className="text-sm font-black text-primary">{formatNaira(product.sale_price)}</span>
                        <span className="text-[10px] text-gray-400 line-through">{formatNaira(product.price)}</span>
                      </>
                    ) : (
                      <span className="text-sm font-black text-primary">{formatNaira(product.price)}</span>
                    )}
                  </div>
                </Link>
                <button
                  onClick={() => { addToCart(product, 1); toast.success(`${product.name} added!`); }}
                  className="w-full bg-primary text-primary-foreground text-xs font-bold py-2 rounded-lg hover:bg-primary/90 transition-colors"
                >
                  Add to Cart
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
