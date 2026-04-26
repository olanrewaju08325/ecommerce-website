import { useState } from 'react';
import { Lock, ArrowRight } from 'lucide-react';
import { Link, useNavigate, Navigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

export function AdminLogin() {
  const { user, isAdmin, signInWithGoogle, signInWithEmail } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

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
      toast.error(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle(`${window.location.origin}/lima-admin-portal-2024`);
    } catch (err: any) {
      toast.error(err.message || 'Google Auth failed');
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8">
        <div className="text-center mb-8">
          <Link to="/">
            <div className="flex justify-center items-center gap-2 mb-4">
              <div className="w-9 h-9 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center text-white font-bold">L</div>
              <span className="font-semibold text-gray-900 hidden sm:block">Lima Essential</span>
            </div>
          </Link>
          <div className="inline-flex items-center space-x-2 bg-red-100 text-red-600 px-3 py-1 rounded-full text-xs font-bold mb-4 uppercase tracking-wider">
            <Lock className="w-3 h-3" />
            <span>Restricted Access</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900">Admin Portal</h2>
          <p className="text-gray-500 mt-2">Authorized personnel only</p>
        </div>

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
            <label className="block text-sm font-medium text-gray-700 mb-1">Admin Email</label>
            <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-primary focus:border-primary text-sm" placeholder="admin@lima.store" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input required type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-primary focus:border-primary text-sm" placeholder="••••••••" />
          </div>
          <button disabled={loading} type="submit" className="w-full flex items-center justify-center bg-gray-900 text-white font-medium py-3 rounded-xl hover:bg-gray-800 transition-colors mt-2 disabled:opacity-50">
            {loading ? 'Verifying...' : 'Access Portal'}
            <ArrowRight className="ml-2 w-4 h-4" />
          </button>
        </form>

      </div>
    </div>
  );
}
