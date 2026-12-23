import { Link, Outlet, useLocation, Navigate } from 'react-router';
import { ShoppingBag, Heart, Settings, LogOut, Coins } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { safeImageSrc } from '../../lib/security';

export function Account() {
  const { user, signOut } = useAuth();
  const { profile } = useProfile();
  const settings = useSiteSettings();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login?returnTo=/account" />;
  }

  const navItems = [
    { name: 'Order History', path: '/account/orders', icon: ShoppingBag },
    { name: 'My Wishlist', path: '/account/wishlist', icon: Heart },
    { name: 'Account Profile', path: '/account/settings', icon: Settings },
  ];

  return (
    <div className="bg-gray-50 dark:bg-gray-950 min-h-screen py-6 sm:py-10 lg:py-16 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-12 items-start">
          {/* Sidebar — sticky ONLY on lg+ so it never overlaps content on phones/tablets */}
          <aside className="w-full lg:w-72 shrink-0 min-w-0">
            <div className="lg:sticky lg:top-28 bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6 lg:p-7 shadow-sm">
              <div className="flex lg:flex-col items-center lg:text-center gap-4 lg:gap-0 pb-5 lg:pb-6 border-b border-gray-200 dark:border-gray-800">
                <div className="relative lg:mb-4 shrink-0">
                  <div className="w-16 h-16 lg:w-20 lg:h-20 bg-primary text-primary-foreground flex items-center justify-center rounded-2xl lg:rounded-[28px] font-black text-2xl lg:text-3xl shadow-md overflow-hidden">
                    {profile?.avatar_url ? (
                      <img
                        src={safeImageSrc(profile.avatar_url)}
                        alt={profile.full_name || 'Member avatar'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      user.email?.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 lg:w-6 lg:h-6 bg-emerald-500 border-4 border-white dark:border-gray-900 rounded-full" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 lg:flex-none lg:w-full">
                  <h2 className="text-lg lg:text-xl font-black text-gray-900 dark:text-white leading-tight mb-1 truncate">
                    {profile?.full_name || user.user_metadata?.full_name || 'LIMA Member'}
                  </h2>
                  <p className="text-xs text-gray-600 dark:text-gray-400 font-semibold truncate">
                    {user.email}
                  </p>
                </div>
              </div>

              {settings.loyalty_enabled === 'true' && (
                <div className="mt-5 mb-5 p-3.5 sm:p-4 bg-gray-50 dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 shrink-0 bg-primary/10 rounded-xl flex items-center justify-center text-primary dark:text-blue-300">
                      <Coins className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="text-left leading-tight">
                      <div className="text-[10px] font-extrabold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                        Points
                      </div>
                      <div className="text-sm font-black text-gray-900 dark:text-white tabular-nums">
                        {profile?.loyalty_points || 0}
                      </div>
                    </div>
                  </div>
                  <Link
                    to="/account/settings"
                    className="text-xs font-bold text-primary dark:text-blue-400 hover:underline shrink-0"
                  >
                    Details
                  </Link>
                </div>
              )}

              <nav aria-label="Account sections" className="mt-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    location.pathname === item.path ||
                    (item.path === '/account/settings' && location.pathname === '/account');
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      className={`flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm min-w-0 ${
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-md'
                          : 'text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.name}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="pt-5 mt-5 border-t border-gray-200 dark:border-gray-800">
                <button
                  type="button"
                  onClick={signOut}
                  className="w-full flex items-center justify-center lg:justify-start gap-3 px-4 py-3 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-2xl transition-all font-extrabold text-xs uppercase tracking-wider"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 w-full min-w-0">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
