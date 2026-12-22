import { useState } from 'react';
import { Search, Package, Truck, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { Link } from 'react-router';
import { trackOrder } from '../../lib/api';
import { format } from 'date-fns';

export function TrackOrder() {
  const [orderId, setOrderId] = useState('');
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId.trim()) return;
    
    setLoading(true);
    setError('');
    setStatus(null);
    
    try {
      const data = await trackOrder(orderId.trim());
      if (data) {
        setStatus(data);
      } else {
        setError('Order ID not found. Please check and try again.');
      }
    } catch (err) {
      setError('An error occurred. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { label: 'Pending', icon: Clock, color: 'text-amber-500' },
    { label: 'Processing', icon: Package, color: 'text-blue-500' },
    { label: 'Shipped', icon: Truck, color: 'text-indigo-500' },
    { label: 'Delivered', icon: CheckCircle, color: 'text-green-500' }
  ];

  const isCancelled = status?.status?.toLowerCase() === 'cancelled';
  const currentStepIndex = status && !isCancelled
    ? Math.max(0, steps.findIndex(s => s.label.toLowerCase() === status.status.toLowerCase()))
    : -1;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4 py-20">
      <div className="w-full max-w-2xl bg-white rounded-[40px] shadow-2xl overflow-hidden border border-gray-100">
        <div className="bg-primary p-8 text-primary-foreground text-center">
          <Package className="w-12 h-12 mx-auto mb-4 opacity-90" />
          <h1 className="text-3xl font-black mb-2">Track Your Package</h1>
          <p className="text-primary-foreground/90 font-medium">Enter your Order ID to see real-time updates</p>
        </div>

        <div className="p-8 lg:p-12">
          <form onSubmit={handleTrack} className="flex flex-col sm:flex-row gap-4 mb-12">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Order ID (e.g. 550e8400-e29b...)"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all outline-none font-medium"
              />
              <Search className="w-5 h-5 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-4 bg-primary text-primary-foreground rounded-2xl font-bold hover:bg-primary/90 transition-all disabled:opacity-50 shadow-lg"
            >
              {loading ? 'Searching...' : 'Track Now'}
            </button>
          </form>

          {error && (
            <div className="p-6 bg-rose-50 border border-rose-100 rounded-3xl flex items-center gap-4 text-rose-600 animate-in fade-in slide-in-from-bottom-2">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <p className="font-bold text-sm tracking-tight">{error}</p>
            </div>
          )}

          {status && (
            <div className="space-y-12 animate-in fade-in zoom-in duration-300">
              <div className="flex flex-col items-center text-center pb-8 border-b border-gray-100">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">Current Status</span>
                <div className={`text-4xl font-black uppercase ${isCancelled ? 'text-rose-600' : 'text-gray-900'}`}>{status.status}</div>
                <div className="text-sm font-semibold text-gray-500 mt-2">Placed on {format(new Date(status.created_at), 'MMMM d, yyyy')}</div>
              </div>

              {isCancelled ? (
                <div className="p-6 bg-rose-50 border border-rose-100 rounded-3xl text-center text-rose-700 font-medium text-sm">
                  This order has been cancelled. If you believe this is a mistake, please contact support.
                </div>
              ) : (
                <div className="relative">
                  {/* Progress Bar Background */}
                  <div className="absolute top-6 left-0 right-0 h-1 bg-gray-100 hidden sm:block"></div>
                  {/* Progress Bar Active */}
                  <div 
                    className="absolute top-6 left-0 h-1 bg-primary hidden sm:block transition-all duration-1000"
                    style={{ width: `${(currentStepIndex / (steps.length - 1)) * 100}%` }}
                  ></div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-8 relative z-10">
                    {steps.map((step, i) => {
                      const Icon = step.icon;
                      const isCompleted = i <= currentStepIndex;
                      const isCurrent = i === currentStepIndex;
                      
                      return (
                        <div key={step.label} className="flex sm:flex-col items-center gap-4 group">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 shadow-lg ${isCompleted ? 'bg-primary text-primary-foreground scale-110' : 'bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-gray-600'}`}>
                            <Icon className={`w-6 h-6 ${isCurrent ? 'animate-pulse' : ''}`} />
                          </div>
                          <div className="text-left sm:text-center">
                            <div className={`text-xs font-black uppercase tracking-tight ${isCompleted ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                              {step.label}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-8 text-center text-xs font-medium text-gray-400">
                Need help? <Link to="/contact" className="text-primary hover:underline">Contact our support center</Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
