import { Link, useLocation, useNavigate } from 'react-router';
import { ShoppingCart, Menu, X, Search, Heart, User as UserIcon, Zap } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import { useState, useEffect, useRef } from 'react';
import { fetchProducts } from '../../lib/api';
import { formatNaira } from '../../lib/utils';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { PWAInstallButton } from './PWAInstallButton';
import { safeImageSrc } from '../../lib/security';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Avatar, AvatarFallback } from './ui/avatar';

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const settings = useSiteSettings();
  const { cartCount } = useCart();
  const { wishlist } = useWishlist();
  const { user, signOut } = useAuth();
  const { profile } = useProfile();
  
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  const isActive = (path: string) => location.pathname === path;

  const navLinks = [
    { path: '/', label: 'Home' },
    { path: '/shop', label: 'Shop' },
    { path: '/pre-orders', label: 'Pre-Orders' },
    { path: '/promotions', label: 'Flash Sales' },
    { path: '/track-order', label: 'Track Order' },
    { path: '/categories', label: 'Categories' },
    { path: '/contact', label: 'Contact' },
  ];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const inDesktop = searchContainerRef.current?.contains(target);
      const inMobile = mobileSearchRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.length >= 2) {
        try {
          const { data } = await fetchProducts({ search: searchQuery, limit: 5 });
          setSuggestions(data);
          setShowSuggestions(true);
        } catch (e) {
          console.error(e);
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchQuery)}`);
      setSearchQuery('');
      setShowSuggestions(false);
    }
  };

  const selectSuggestion = (id: string) => {
    navigate(`/product/${id}`);
    setSearchQuery('');
    setShowSuggestions(false);
  };

  const logoSrc = safeImageSrc(settings.logo_url, '/lima-logo.jpg');

  return (
    <>
      <nav className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 md:h-20 gap-2">
            {/* Logo */}
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 min-w-0 flex-1 md:flex-initial lg:shrink-0"
              aria-label={`${settings.logo_text} home`}
            >
              {logoSrc ? (
                <img src={logoSrc} alt={settings.logo_text} className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl object-contain bg-white border border-gray-200 p-0.5 shadow-sm shrink-0" />
              ) : (
                <div className="w-9 h-9 sm:w-10 sm:h-10 bg-primary rounded-xl flex items-center justify-center text-primary-foreground font-black shrink-0">
                  {settings.logo_text.charAt(0)}
                </div>
              )}
              <span className="font-extrabold text-gray-900 dark:text-white tracking-tight text-sm lg:text-base sm:max-w-[180px] truncate">
                {settings.logo_text}
              </span>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center space-x-5 shrink-0">
              {navLinks.map(link => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`transition-colors text-sm font-semibold whitespace-nowrap ${
                    isActive(link.path)
                      ? 'text-primary dark:text-blue-400'
                      : 'text-gray-700 dark:text-gray-200 hover:text-primary dark:hover:text-blue-400'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* Desktop Search Bar */}
            <div ref={searchContainerRef} className="hidden md:flex flex-1 max-w-sm mx-6 relative">
              <form onSubmit={handleSearch} className="relative w-full" role="search">
                <input
                  type="text"
                  aria-label="Search products"
                  placeholder="Search products..."
                  value={searchQuery}
                  onFocus={() => searchQuery.length >= 2 && setShowSuggestions(true)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-full border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:bg-white dark:focus:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all text-sm"
                />
                <Search className="w-4 h-4 text-gray-500 dark:text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              </form>

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="p-2 border-b border-gray-100 dark:border-gray-800 text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400 tracking-wider px-4">
                    Suggestions
                  </div>
                  <div className="max-h-[60vh] overflow-y-auto">
                    {suggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectSuggestion(p.id)}
                        className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left group"
                      >
                        <img src={p.image_url} alt="" loading="lazy" decoding="async" className="w-10 h-10 rounded-lg object-cover bg-gray-100 dark:bg-gray-800 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate group-hover:text-primary dark:group-hover:text-blue-400 transition-colors">
                            {p.name}
                          </h4>
                          <div className="flex items-center gap-2 text-[11px] text-gray-600 dark:text-gray-400 font-medium">
                            <span>{p.category}</span>
                            <span>•</span>
                            <span className="text-primary dark:text-blue-400 font-bold tabular-nums">{formatNaira(p.price)}</span>
                          </div>
                        </div>
                        {p.is_flash_sale && <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" aria-hidden="true" />}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSearch}
                    className="w-full p-3 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-primary dark:text-blue-400 hover:bg-primary/10 transition-colors border-t border-gray-200 dark:border-gray-800"
                  >
                    View all results for "{searchQuery}"
                  </button>
                </div>
              )}
            </div>

            {/* Right Section */}
            <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
              {/* PWA Install Button (hidden on phone top bar to avoid crowding; available inside mobile menu) */}
              <PWAInstallButton variant="navbar" />

              {/* Wishlist */}
              <Link
                to="/account/wishlist"
                aria-label={`Wishlist (${wishlist.length} items)`}
                className="relative p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors hidden sm:block"
              >
                <Heart className="w-5 h-5 text-gray-800 dark:text-gray-200" aria-hidden="true" />
                {wishlist.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                    {wishlist.length}
                  </span>
                )}
              </Link>

              {/* Cart */}
              <Link
                to="/cart"
                aria-label={`Shopping cart (${cartCount} items)`}
                className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <ShoppingCart id="navbar-cart-icon" className="w-5 h-5 text-gray-800 dark:text-gray-200" aria-hidden="true" />
                {cartCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 bg-accent text-accent-foreground text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>

              {/* Auth Profile */}
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger aria-label="Account menu" className="px-1 sm:px-1.5 py-1 outline-none rounded-xl shrink-0">
                    <div className="flex items-center gap-2 group cursor-pointer hover:opacity-85 transition-all">
                      <Avatar className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl border-2 border-primary/20 shadow-sm">
                        <AvatarFallback className="bg-primary/10 text-primary dark:text-blue-400 font-black text-sm uppercase">
                          {user.email?.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="hidden lg:block text-left leading-none">
                        <div className="text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest mb-0.5">Account</div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-gray-900 dark:text-white">{user.user_metadata?.full_name?.split(' ')[0] || 'Member'}</span>
                          {settings.loyalty_enabled === 'true' && profile && profile.loyalty_points > 0 && (
                            <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-lg text-[10px] font-black border border-amber-300">
                              {profile.loyalty_points}pts
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800">
                    <DropdownMenuItem onClick={() => navigate('/account/orders')} className="cursor-pointer font-medium">
                      My Orders
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/account/wishlist')} className="cursor-pointer font-medium">
                      Wishlist
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/account/settings')} className="cursor-pointer font-medium">
                      Settings
                    </DropdownMenuItem>
                    <div className="h-px bg-gray-100 dark:bg-gray-800 my-1" />
                    <DropdownMenuItem onClick={() => { signOut(); navigate('/'); }} className="cursor-pointer text-red-700 dark:text-red-400 font-bold">
                      Sign Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Link
                  to="/login"
                  className="hidden sm:flex items-center space-x-1.5 px-4 py-2 text-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 rounded-full transition-colors shadow-sm"
                >
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                  <span>Login</span>
                </Link>
              )}

              {/* Mobile / Tablet Menu Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="lg:hidden min-w-[40px] min-h-[40px] shrink-0 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                {mobileMenuOpen ? (
                  <X className="w-6 h-6 text-gray-800 dark:text-gray-200" aria-hidden="true" />
                ) : (
                  <Menu className="w-6 h-6 text-gray-800 dark:text-gray-200" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Menu */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-gray-200 dark:border-gray-800 py-4 pb-6 max-h-[calc(100vh-4rem)] overflow-y-auto">
              <div className="flex flex-col space-y-1.5">
                {navLinks.map(link => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`px-4 py-3 min-h-[44px] flex items-center rounded-xl transition-colors font-semibold ${
                      isActive(link.path)
                        ? 'bg-primary/10 text-primary dark:text-blue-400'
                        : 'text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  to="/account/wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-4 py-3 min-h-[44px] rounded-xl transition-colors font-semibold flex items-center justify-between ${
                    isActive('/account/wishlist')
                      ? 'bg-primary/10 text-primary dark:text-blue-400'
                      : 'text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  <span>My Wishlist</span>
                  {wishlist.length > 0 && (
                    <span className="bg-rose-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                      {wishlist.length}
                    </span>
                  )}
                </Link>
                {!user && (
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-4 py-3 min-h-[44px] flex items-center rounded-xl text-primary dark:text-blue-400 font-bold hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  >
                    Login / Register
                  </Link>
                )}
                <div className="pt-2">
                  <PWAInstallButton variant="menu" onAction={() => setMobileMenuOpen(false)} />
                </div>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Mobile Search Strip (scrolls cleanly with page to save sticky viewport height) */}
      <div
        ref={mobileSearchRef}
        className="md:hidden bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-3 py-2.5 relative z-40"
      >
        <form onSubmit={handleSearch} className="relative w-full" role="search">
          <input
            type="text"
            aria-label="Search products"
            placeholder="Search products..."
            value={searchQuery}
            onFocus={() => searchQuery.length >= 2 && setShowSuggestions(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:bg-white dark:focus:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors text-sm"
          />
          <Search className="w-4 h-4 text-gray-500 dark:text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
        </form>

        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute top-full left-3 right-3 mt-1 bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 overflow-hidden z-[100]">
            {suggestions.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectSuggestion(p.id)}
                className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-800 border-b border-gray-100 dark:border-gray-800 last:border-0 text-left"
              >
                <img src={p.image_url} alt="" loading="lazy" decoding="async" className="w-9 h-9 rounded-lg object-cover bg-gray-100 dark:bg-gray-800 shrink-0" />
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-semibold text-gray-900 dark:text-white truncate">{p.name}</h4>
                  <p className="text-[11px] text-primary dark:text-blue-400 font-bold tabular-nums">{formatNaira(p.price)}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
