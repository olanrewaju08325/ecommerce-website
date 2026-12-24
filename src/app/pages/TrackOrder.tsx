import { useState, useEffect, useCallback } from 'react';
import { Search, Package, Truck, CheckCircle, Clock, AlertCircle, MapPin, Copy } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { trackOrder, normalizeOrderRef } from '../../lib/api';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { setMetaTags } from '../../lib/seo';
import { formatOrderCode } from '../../lib/utils';

function safeOrderDate(value?: string | null): string {
  if (!value) return 'Recently placed';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Recently placed';
  return format(d, 'MMMM d, yyyy');
}

export function TrackOrder() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [orderId, setOrderId] = useState(initialId);
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runLookup = useCallback(async (rawRef: string) => {
    const trimmed = rawRef.trim();
    if (!trimmed) return;

    const normalized = normalizeOrderRef(trimmed);
    const isLiCode = /^LI[0-9]{4}$/i.test(normalized);
    if (!isLiCode && normalized.length < 8) {
      setStatus(null);
      setError('Please enter your Tracking Number (e.g. LI4829).');
      return;
    }

    setLoading(true);
    setError('');
    setStatus(null);

    try {
      const data = await trackOrder(trimmed);
      if (data) {
        setStatus(data);
      } else {
        setError(
          'Order not found. Double-check your Tracking Number (e.g. LI4829) from your confirmation screen or Order History.'
        );
      }
    } catch {
      setError('Unable to check order status right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setMetaTags({
      title: 'Track Your Order',
      description: 'Enter your Lima Essential order number to check live delivery status.',
    });
  }, []);

  // Automatically look up ?id=... when opened from Checkout or Order History
  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId) {
      setOrderId(paramId);
      runLookup(paramId);
    }
  }, [searchParams, runLookup]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = orderId.trim();
    if (!trimmed) return;
    setSearchParams({ id: trimmed }, { replace: true });
    await runLookup(trimmed);
  };

  const steps = [
    { label: 'Pending', desc: 'Order received', icon: Clock },
    { label: 'Processing', desc: 'Preparing items', icon: Package },
    { label: 'Shipped', desc: 'Out for delivery', icon: Truck },
    { label: 'Delivered', desc: 'Completed', icon: CheckCircle },
  ];

  const statusText = String(status?.status || '').toLowerCase();
  const isCancelled = statusText === 'cancelled';
  const currentStepIndex =
    status && !isCancelled
      ? Math.max(
          0,
          steps.findIndex((s) => s.label.toLowerCase() === statusText)
        )
      : -1;

  const trackingCode = status ? formatOrderCode(status) : '';

  return (
    <div className="min-h-[80vh] bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center px-4 py-10 sm:py-16 overflow-x-clip">
      <div className="w-full max-w-2xl bg-white dark:bg-gray-900 rounded-3xl sm:rounded-[36px] shadow-xl overflow-hidden border border-gray-200 dark:border-gray-800">
        {/* Top Banner */}
        <div className="bg-primary px-5 py-7 sm:p-9 text-primary-foreground text-center">
          <Package className="w-11 h-11 sm:w-12 sm:h-12 mx-auto mb-3 opacity-95" aria-hidden="true" />
          <h1 className="text-2xl sm:text-3xl font-black mb-1.5 tracking-tight">
            Track Your Package
          </h1>
          <p className="text-sm text-primary-foreground/90 font-medium max-w-md mx-auto">
            Enter your Lima Essential Order &amp; Tracking Number (e.g. LI4829) for live delivery updates.
          </p>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-8 lg:p-10">
          <form onSubmit={handleTrack} className="flex flex-col sm:flex-row gap-3 mb-7 sm:mb-9">
            <div className="relative flex-1 min-w-0">
              <label htmlFor="track-order-input" className="sr-only">
                Tracking Number
              </label>
              <input
                id="track-order-input"
                type="text"
                placeholder="e.g. LI4829"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full min-w-0 pl-11 pr-4 py-3.5 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-2xl focus:bg-white dark:focus:bg-gray-950 focus:ring-2 focus:ring-primary/30 transition-all outline-none text-sm font-semibold"
              />
              <Search
                className="w-5 h-5 text-gray-500 dark:text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-7 py-3.5 bg-primary text-primary-foreground rounded-2xl text-sm font-extrabold hover:bg-primary/90 transition-all disabled:opacity-50 shadow-md shrink-0"
            >
              {loading ? 'Searching...' : 'Track Now'}
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="p-4 sm:p-5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-2xl flex items-start gap-3 text-rose-800 dark:text-rose-200"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-semibold text-sm leading-relaxed">{error}</p>
            </div>
          )}

          {status && (
            <div className="space-y-8">
              {/* Summary Header */}
              <div className="flex flex-col items-center text-center pb-6 border-b border-gray-200 dark:border-gray-800 space-y-2">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-xs font-extrabold text-gray-800 dark:text-gray-200 tabular-nums">
                  <span>Tracking {trackingCode}</span>
                  <button
                    type="button"
                    aria-label="Copy tracking number"
                    onClick={() =>
                      navigator.clipboard
                        ?.writeText(trackingCode)
                        .then(() => toast.success(`Copied ${trackingCode}`))
                    }
                    className="p-0.5 hover:text-primary"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <span className="text-[11px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 pt-1">
                  Current Status
                </span>
                <div
                  className={`text-3xl sm:text-4xl font-black uppercase break-words ${
                    isCancelled ? 'text-rose-600 dark:text-rose-400' : 'text-gray-900 dark:text-white'
                  }`}
                >
                  {status.status}
                </div>
                <div className="text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-300">
                  Placed on {safeOrderDate(status.created_at)}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {status.shipping_location && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 text-xs font-bold">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {status.shipping_location}
                    </span>
                  )}
                  {status.payment_status && (
                    <span
                      className={`px-3 py-1 rounded-full border text-xs font-bold ${
                        status.payment_status === 'confirmed'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                          : 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      }`}
                    >
                      Payment:{' '}
                      {status.payment_status === 'confirmed' ? 'Confirmed' : 'Pending Verification'}
                    </span>
                  )}
                </div>
              </div>

              {/* Timeline */}
              {isCancelled ? (
                <div className="p-5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-center text-rose-800 dark:text-rose-200 font-medium text-sm">
                  This order has been cancelled. If you believe this is a mistake, please contact our support team.
                </div>
              ) : (
                <div className="relative">
                  {/* Horizontal progress line (tablet/desktop) */}
                  <div className="absolute top-6 left-8 right-8 h-1 bg-gray-200 dark:bg-gray-700 hidden sm:block rounded-full" />
                  <div
                    className="absolute top-6 left-8 h-1 bg-primary hidden sm:block transition-all duration-700 rounded-full"
                    style={{
                      width: `calc((100% - 4rem) * ${currentStepIndex / (steps.length - 1)})`,
                    }}
                  />

                  {/* Vertical progress line (mobile) */}
                  <div className="absolute top-6 bottom-6 left-6 w-0.5 bg-gray-200 dark:bg-gray-700 sm:hidden" />

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-5 sm:gap-4 relative z-10">
                    {steps.map((step, i) => {
                      const Icon = step.icon;
                      const isCompleted = i <= currentStepIndex;
                      const isCurrent = i === currentStepIndex;

                      return (
                        <div
                          key={step.label}
                          className="flex sm:flex-col items-center gap-4 sm:gap-2.5 min-w-0"
                        >
                          <div
                            className={`w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center transition-all shadow-md ${
                              isCompleted
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-gray-600'
                            } ${isCurrent ? 'ring-4 ring-primary/20' : ''}`}
                          >
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <div className="text-left sm:text-center min-w-0">
                            <div
                              className={`text-xs font-black uppercase tracking-tight ${
                                isCompleted
                                  ? 'text-gray-900 dark:text-white'
                                  : 'text-gray-500 dark:text-gray-400'
                              }`}
                            >
                              {step.label}
                            </div>
                            <div className="text-[11px] font-medium text-gray-600 dark:text-gray-400">
                              {step.desc}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-gray-100 dark:border-gray-800 text-center text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">
                Need help with this delivery?{' '}
                <Link to="/contact" className="text-primary dark:text-blue-400 font-bold hover:underline">
                  Contact Support
                </Link>
              </div>
            </div>
          )}

          {!status && !error && !loading && (
            <p className="text-center text-xs sm:text-sm text-gray-600 dark:text-gray-400 font-medium">
              Tip: Your Order Number and Tracking Number are the same code (starts with <strong>LI</strong>, e.g. LI4829). Copy it from your confirmation screen, WhatsApp message, or{' '}
              <Link to="/account/orders" className="text-primary dark:text-blue-400 font-bold hover:underline">
                Order History
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
