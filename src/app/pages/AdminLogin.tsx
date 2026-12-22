import { useState } from 'react';
import { Lock, ArrowRight, AlertTriangle, LogOut } from 'lucide-react';
import { Link, Navigate } from 'react-router';
import { getAuthErrorMessage, useAuth } from '../context/AuthContext';
import { toast } from 'sonner';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { safeImageSrc } from '../../lib/security';

export function AdminLogin() {
  const settings = useSiteSettings();
  const logoSrc = safeImageSrc(settings.logo_url, '/lima-logo.jpg');
  const { user, isAdmin, signInWithGoogle, signInWithEmail, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const adminEmailConfigured = Boolean((import.meta.env.VITE_ADMIN_EMAIL || '').trim());

  // If already logged in AND is admin, take them right to portal
  if (user && isAdmin) {
    return <Navigate to="/lima-admin-portal-2024/dashboard" replace />;
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      // Success is handled by the redirect at the top of the component
    } catch (err: any) {
      toast.error(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle(`${window.location.origin}/lima-admin-portal-2024`);
    } catch (err: any) {
      toast.error(getAuthErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex flex-col items-center gap-2 mb-4">
            {logoSrc ? (
              <img src={logoSrc} alt={settings.logo_text} className="w-16 h-16 rounded-2xl object-contain bg-white border border-gray-200 p-1 shadow-sm" />
            ) : (
              <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center text-primary-foreground font-black text-xl">
                {settings.logo_text.charAt(0)}
              </div>
            )}
            <span className="font-extrabold text-gray-900">{settings.logo_text}</span>
          </Link>
          <div className="inline-flex items-center space-x-2 bg-red-100 text-red-800 px-3 py-1 rounded-full text-xs font-bold mb-4 uppercase tracking-wider">
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>Restricted Access</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900">Admin Portal</h2>
          <p className="text-gray-600 mt-1">Authorized personnel only</p>
        </div>

        {!adminEmailConfigured && (
          <div role="alert" className="mb-5 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
            <span>
              <strong>Admin email not configured.</strong> Set <code className="font-mono font-bold">VITE_ADMIN_EMAIL</code> in your hosting environment variables and redeploy to allow admin access.
            </span>
          </div>
        )}

        {user && !isAdmin && (
          <div role="alert" className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs space-y-2.5">
            <p>
              Signed in as <strong>{user.email}</strong>, which is not authorized for admin access.
            </p>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                toast.success('Signed out. You can now sign in with your admin account.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white font-bold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out &amp; Switch Account
            </button>
          </div>
        )}

        <button 
          onClick={handleGoogleSignIn}
          className="w-full mb-6 flex items-center justify-center bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium py-3 rounded-xl transition-colors shadow-sm"
        >
          <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          Admin Login with Google
        </button>

        <form onSubmit={handleAuth} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-sm font-semibold text-gray-800 mb-1">Admin Email</label>
            <input id="admin-email" required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-4 py-3 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm" placeholder="admin@lima.store" />
          </div>
          <div>
            <label htmlFor="admin-password" className="block text-sm font-semibold text-gray-800 mb-1">Password</label>
            <input id="admin-password" required type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full px-4 py-3 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm" placeholder="Enter your password" />
          </div>
          <button disabled={loading} type="submit" className="w-full flex items-center justify-center bg-primary text-primary-foreground font-bold py-3 rounded-xl hover:bg-primary/90 transition-colors mt-2 disabled:opacity-50 shadow-sm">
            {loading ? 'Verifying...' : 'Access Portal'}
            <ArrowRight className="ml-2 w-4 h-4" aria-hidden="true" />
          </button>
        </form>

      </div>
    </div>
  );
}
