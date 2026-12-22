import { useState } from 'react';
import { getAuthErrorMessage, useAuth } from '../context/AuthContext';
import { Mail, Lock, ArrowRight, Users } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { safeImageSrc } from '../../lib/security';

export function Login() {
  const settings = useSiteSettings();
  const logoSrc = safeImageSrc(settings.logo_url, '/lima-logo.jpg');
  const { signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const [isFlipped, setIsFlipped] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const returnPath = searchParams.get('returnTo') || '/account/settings';

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isFlipped) {
        const result = await signUpWithEmail(email, password, { full_name: fullName });
        if (result.needsEmailConfirmation) {
          toast.success('Account created! Check your email (and spam folder) for the confirmation link.');
        } else {
          toast.success('Account created and signed in!');
          navigate(returnPath);
        }
      } else {
        await signInWithEmail(email, password);
        toast.success('Successfully logged in');
        navigate(returnPath);
      }
    } catch (err: any) {
      toast.error(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const safeReturn = returnPath.startsWith('/') ? returnPath : '/account/settings';
      await signInWithGoogle(`${window.location.origin}${safeReturn}`);
    } catch (err: any) {
      toast.error(getAuthErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md py-6">
        <div className="relative w-full">
          {/* Front: Login */}
          <div
            className={`w-full bg-white rounded-3xl shadow-xl border border-gray-100 p-6 sm:p-8 transition-all duration-300 ${isFlipped ? 'hidden' : 'block'}`}
          >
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
                {settings.brand_motto && <span className="text-xs text-gray-600 font-medium">{settings.brand_motto}</span>}
              </Link>
              <h2 className="text-2xl font-bold text-gray-900">Welcome Back</h2>
              <p className="text-gray-600 mt-1">Sign in to your account</p>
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
              Continue with Google
            </button>

            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">Or continue with</span>
              </div>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-gray-400" />
                  </div>
                  <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full pl-10 pr-3 py-2.5 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm" placeholder="you@example.com" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input required type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full pl-10 pr-3 py-2.5 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm" placeholder="Enter your password" />
                </div>
                <div className="flex justify-end mt-1.5">
                  <Link to="/forgot-password" title="Recover Access" className="text-xs font-semibold text-gray-600 hover:text-primary transition-colors">
                    Forgot Password?
                  </Link>
                </div>
              </div>
              <button disabled={loading} type="submit" className="w-full mt-2 flex items-center justify-center bg-primary text-primary-foreground font-bold py-3 rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm">
                {loading ? 'Processing...' : 'Sign In'}
                {!loading && <ArrowRight className="ml-2 w-4 h-4" aria-hidden="true" />}
              </button>
            </form>

            <div className="mt-6 text-center text-sm text-gray-600">
              Don't have an account?{' '}
              <button onClick={() => setIsFlipped(true)} className="text-primary font-medium hover:underline">
                Sign up
              </button>
            </div>
          </div>

          {/* Back: Register */}
          <div
            className={`w-full bg-white rounded-3xl shadow-xl border border-gray-100 p-6 sm:p-8 transition-all duration-300 ${isFlipped ? 'block' : 'hidden'}`}
          >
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
                {settings.brand_motto && <span className="text-xs text-gray-600 font-medium">{settings.brand_motto}</span>}
              </Link>
              <h2 className="text-2xl font-bold text-gray-900">Create Account</h2>
              <p className="text-gray-600 mt-1">Join us today</p>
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
              Sign up with Google
            </button>

            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">Or continue with</span>
              </div>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Users className="h-5 w-5 text-gray-400" />
                  </div>
                  <input required type="text" value={fullName} onChange={e => setFullName(e.target.value)} className="w-full pl-10 pr-3 py-2.5 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm" placeholder="John Doe" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-gray-400" />
                  </div>
                  <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full pl-10 pr-3 py-2.5 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm" placeholder="you@example.com" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input required type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={6} className="w-full pl-10 pr-3 py-2.5 bg-white text-gray-900 placeholder:text-gray-500 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm" placeholder="Create a password (min 6 chars)" />
                </div>
              </div>
              <button disabled={loading} type="submit" className="w-full mt-2 flex items-center justify-center bg-primary text-primary-foreground font-bold py-3 rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm">
                {loading ? 'Processing...' : 'Create Account'}
                {!loading && <ArrowRight className="ml-2 w-4 h-4" aria-hidden="true" />}
              </button>
            </form>

            <div className="mt-6 text-center text-sm text-gray-600">
              Already have an account?{' '}
              <button onClick={() => setIsFlipped(false)} className="text-gray-900 font-medium hover:underline">
                Sign in
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
