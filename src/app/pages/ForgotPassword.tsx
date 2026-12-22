import { useState } from 'react';
import { getAuthErrorMessage, useAuth } from '../context/AuthContext';
import { Mail, ArrowLeft, Send } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';

export function ForgotPassword() {
  const { resetPasswordForEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await resetPasswordForEmail(email);
      setSubmitted(true);
      toast.success('Reset link sent to your email');
    } catch (err: any) {
      toast.error(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-gray-100 p-8">
        <div className="mb-8">
          <Link to="/login" className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-primary transition-colors mb-6">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Login
          </Link>
          <div className="text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Mail className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-3xl font-black text-gray-900 leading-none mb-2">Forgot Password?</h2>
            <p className="text-gray-500 font-medium">No worries, we'll send you reset instructions.</p>
          </div>
        </div>

        {submitted ? (
          <div className="text-center p-6 bg-green-50 rounded-2xl border border-green-100 animate-in fade-in zoom-in">
            <h3 className="text-green-800 font-bold mb-2">Check your inbox</h3>
            <p className="text-green-600 text-sm mb-6">Instructions have been sent to <strong>{email}</strong>.</p>
            <button 
              onClick={() => setSubmitted(false)}
              className="text-primary font-bold text-sm hover:underline"
            >
              Didn't receive it? Try again
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1 ml-1">Email Address</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all text-sm font-semibold outline-none"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <button
              disabled={loading}
              type="submit"
              className="w-full py-4 bg-primary text-primary-foreground hover:bg-primary/90 font-black rounded-2xl transition-all flex justify-center items-center gap-3 disabled:opacity-50 shadow-xl uppercase tracking-widest"
            >
              {loading ? 'Sending Link...' : 'Send Reset Link'}
              {!loading && <Send className="w-4 h-4" />}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
