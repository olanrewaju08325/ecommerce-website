import { Home, ShoppingBag, Heart, User, Search } from 'lucide-react';
import { NavLink } from 'react-router';
import { useCart } from '../context/CartContext';
import { motion, AnimatePresence } from 'motion/react';

export function BottomTabBar() {
  const { cartCount } = useCart();

  const tabs = [
    { icon: Home, label: 'Home', path: '/' },
    { icon: Search, label: 'Shop', path: '/shop' },
    { icon: ShoppingBag, label: 'Cart', path: '/cart', count: cartCount },
    { icon: Heart, label: 'Wishlist', path: '/account/wishlist' },
    { icon: User, label: 'Account', path: '/account/settings' },
  ];

  return (
    <nav aria-label="Mobile quick navigation" className="md:hidden fixed bottom-0 left-0 right-0 z-50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl flex justify-around items-center h-16 px-1 sm:px-2 overflow-hidden">
        {tabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            aria-label={tab.count ? `${tab.label} (${tab.count})` : tab.label}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center w-full h-full transition-colors ${
                isActive ? 'text-primary dark:text-blue-400' : 'text-gray-600 dark:text-gray-300'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="relative">
                  <tab.icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'scale-110' : 'scale-100'}`} aria-hidden="true" />
                  {tab.count !== undefined && tab.count > 0 && (
                    <span className="absolute -top-1.5 -right-2 bg-primary text-primary-foreground text-[10px] font-bold min-w-4 h-4 px-1 flex items-center justify-center rounded-full ring-2 ring-white dark:ring-gray-900">
                      {tab.count > 9 ? '9+' : tab.count}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] mt-1 ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                  {tab.label}
                </span>

                {isActive && (
                  <motion.div
                    layoutId="active-pill"
                    className="absolute bottom-1 w-4 h-0.5 bg-primary dark:bg-blue-400 rounded-full"
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
