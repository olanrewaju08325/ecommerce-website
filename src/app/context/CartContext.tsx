import { createContext, useContext, useState, useEffect, ReactNode, useMemo } from 'react';
import { Product } from '../data/products';
import { validateDiscountCode as validateCodeApi } from '../../lib/api';
import { toast } from 'sonner';

export interface CartItem extends Product {
  quantity: number;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  cartTotal: number;
  cartCount: number;
  discountCode: string | null;
  discountAmount: number;
  discountLabel: string;
  applyDiscount: (code: string) => Promise<boolean>;
  removeDiscount: () => void;
  discountedTotal: number;
}

export const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('lima-cart');
      return (saved && saved !== 'undefined') ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [discountRecord, setDiscountRecord] = useState<any>(null);

  useEffect(() => {
    localStorage.setItem('lima-cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (product: Product, quantity: number = 1) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      const currentQty = existing ? existing.quantity : 0;
      const newQty = currentQty + quantity;

      // Stock check
      if (product.stock_quantity !== undefined && newQty > product.stock_quantity) {
        toast.error(`Only ${product.stock_quantity} units available in stock`);
        return prev;
      }

      if (existing) {
        return prev.map(item =>
          item.id === product.id ? { ...item, quantity: newQty } : item
        );
      }
      return [...prev, { ...product, quantity }];
    });
  };

  const removeFromCart = (productId: string) => setCart(prev => prev.filter(item => item.id !== productId));

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    
    setCart(prev => {
      const item = prev.find(i => i.id === productId);
      if (item && item.stock_quantity !== undefined && quantity > item.stock_quantity) {
        toast.error(`Only ${item.stock_quantity} units available`);
        return prev;
      }
      return prev.map(i => i.id === productId ? { ...i, quantity } : i);
    });
  };

  const clearCart = () => setCart([]);

  const subtotal = useMemo(() => cart.reduce((sum, item) => {
    const price = item.sale_price || item.price;
    return sum + price * item.quantity;
  }, 0), [cart]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const discountAmount = useMemo(() => {
    if (!discountRecord) return 0;
    if (subtotal < Number(discountRecord.min_order || 0)) return 0;
    if (discountRecord.type === 'percentage') {
      return subtotal * (discountRecord.value / 100);
    }
    return discountRecord.value;
  }, [subtotal, discountRecord]);

  const discountLabel = useMemo(() => {
    if (!discountRecord) return '';
    return `Discount applied (${discountRecord.code})`;
  }, [discountRecord]);

  const applyDiscount = async (code: string) => {
    try {
      const validation = await validateCodeApi(code);
      if (validation) {
        setDiscountRecord(validation);
        return true;
      }
    } catch {
      // API error
    }
    return false;
  };

  const removeDiscount = () => {
    setDiscountRecord(null);
  };

  const discountedTotal = subtotal - discountAmount;

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartTotal: subtotal,
        cartCount,
        discountCode: discountRecord?.code || null,
        discountAmount,
        discountLabel,
        applyDiscount,
        removeDiscount,
        discountedTotal
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}
