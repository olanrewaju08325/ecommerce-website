import { Link, Outlet, useLocation } from 'react-router';
import { ShoppingBag, Heart, Settings, LogOut, Coins, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import { Navigate } from 'react-router';
import { safeImageSrc } from '../../lib/security';

export function Account() {
  const { user, signOut } = useAuth();
  const { profile } = useProfile();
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
    <div className="bg-white min-h-screen py-8 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row gap-12 lg:gap-16">
          {/* Sidebar */}
          <div className="w-full lg:w-72 shrink-0">
            <div className="sticky top-28 bg-gray-50 rounded-[40px] border border-gray-100 p-8">
              <div className="flex flex-col items-center text-center pb-8 border-b border-gray-200">
                <div className="relative mb-4 group">
                  <div className="w-20 h-20 bg-primary text-primary-foreground flex items-center justify-center rounded-[28px] font-black text-3xl shadow-xl shadow-primary/20 transition-transform group-hover:scale-105 overflow-hidden">
                    {profile?.avatar_url ? (
                      <img src={safeImageSrc(profile.avatar_url)} alt={profile.full_name || 'Member avatar'} className="w-full h-full object-cover" />
                    ) : (
                      user.email?.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-green-500 border-4 border-gray-50 rounded-full shadow-sm"></div>
                </div>
                <div>
                   <h2 className="text-xl font-black text-gray-900 leading-none mb-1">
                      {profile?.full_name || user.user_metadata?.full_name || 'LIMA Member'}
                   </h2>
                   <p className="text-xs text-gray-600 font-bold truncate max-w-[200px]">{user.email}</p>
                </div>
              </div>
              
              {/* Points Quick Card */}
              <div className="mt-8 mb-8 p-4 bg-white rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
                 <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                       <Coins className="w-5 h-5" />
                    </div>
                    <div className="text-left leading-none">
                       <div className="text-[9px] font-black text-gray-600 uppercase tracking-widest">Points</div>
                       <div className="text-sm font-black text-gray-900">{profile?.loyalty_points || 0}</div>
                    </div>
                 </div>
                 <Link to="/account/settings" className="text-[10px] font-bold text-primary hover:underline">Details</Link>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname.includes(item.path);
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      className={`flex items-center space-x-4 px-4 py-3.5 rounded-2xl transition-all font-bold text-sm ${
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20'
                          : 'text-gray-700 hover:bg-white hover:text-primary border border-transparent hover:border-gray-200'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="pt-8 mt-8 border-t border-gray-200">
                <button
                  onClick={signOut}
                  className="w-full flex items-center space-x-4 px-4 py-3.5 text-rose-500 hover:bg-rose-50 rounded-2xl transition-all font-black text-sm uppercase tracking-widest"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1">
             <div className="bg-white min-h-[600px] animate-in fade-in duration-500">
                <Outlet />
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
