import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import {
  Clock,
  Zap,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  RefreshCcw,
} from 'lucide-react';
import {
  fetchPreorderProducts,
  fetchMyPreorderClaims,
  claimPreorderSlot,
  cancelPreorderClaim,
  type PreorderClaimRecord,
} from '../../lib/api';
import { Product } from '../data/products';
import { useAuth } from '../context/AuthContext';
import { formatNaira, formatOrderCode } from '../../lib/utils';
import { safeImageSrc } from '../../lib/security';
import { setMetaTags } from '../../lib/seo';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';
import { PreOrderCheckoutModal } from '../components/PreOrderCheckoutModal';

function formatCountdown(targetIso?: string | null, nowMs = Date.now()) {
  if (!targetIso) return null;
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) return null;
  const diff = targetMs - nowMs;
  if (diff <= 0) return null;

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((diff % 1000) / 100);

  if (days > 0) {
    return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
  }
  if (totalSec < 60) {
    return `00:${String(secs).padStart(2, '0')}.${tenths}s`;
  }
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatHoldTimer(expiresIso: string, nowMs: number) {
  const diff = Math.max(0, new Date(expiresIso).getTime() - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatReleaseDate(dateStr?: string | null) {
  if (!dateStr) return 'Release date announced soon';
  const dt = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-NG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTapTimeWithMs(iso?: string | null) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  const ms = String(dt.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function PreOrders() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [myClaims, setMyClaims] = useState<PreorderClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const claimLockRef = useRef<string | null>(null);

  const [activeClaimModal, setActiveClaimModal] = useState<{
    claim: PreorderClaimRecord;
    product: Product;
  } | null>(null);

  const loadPreorderData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [prods, claims] = await Promise.all([
        fetchPreorderProducts(),
        user ? fetchMyPreorderClaims(user.id) : Promise.resolve([]),
      ]);
      setProducts(prods || []);
      setMyClaims(claims || []);
    } catch (err) {
      console.error('Failed to load pre-orders:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    setMetaTags({
      title: 'Early Access Pre-Orders',
      description:
        'Reserve limited early-release products before they open to everyone. Fastest tap locks the spot.',
    });
    loadPreorderData();
  }, [user?.id]);

  // Smooth 100ms tick when any drop is under 60s away, otherwise 1s tick
  useEffect(() => {
    const hasImminentDrop = products.some((p) => {
      if (!p.preorder_starts_at) return false;
      const diff = new Date(p.preorder_starts_at).getTime() - nowMs;
      return diff > 0 && diff <= 65000;
    });
    const interval = setInterval(() => setNowMs(Date.now()), hasImminentDrop ? 100 : 1000);
    return () => clearInterval(interval);
  }, [products, nowMs > 0]);

  // Realtime product stock sync
  useEffect(() => {
    const channel = supabase
      .channel('preorder-products-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        loadPreorderData(true);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const activeReservedHolds = myClaims.filter(
    (c) => c.status === 'reserved' && new Date(c.expires_at).getTime() > nowMs
  );

  const submittedClaims = myClaims.filter(
    (c) => c.status === 'payment_submitted' || c.status === 'confirmed'
  );

  const handleTapPreOrder = async (product: Product) => {
    if (!user) return;
    if (claimLockRef.current) return; // Single-flight double-tap guard

    const qty = Math.max(1, quantities[product.id] ?? 1);
    claimLockRef.current = product.id;
    setClaimingId(product.id);

    try {
      const claim = await claimPreorderSlot(product.id, qty);
      toast.success(`Spot #${claim.claim_rank} locked! Complete checkout within 30 minutes.`);
      await loadPreorderData(true);
      setActiveClaimModal({ claim, product });
    } catch (err: any) {
      toast.error(err?.message || 'Could not reserve this pre-order spot.');
      await loadPreorderData(true);
    } finally {
      claimLockRef.current = null;
      setClaimingId(null);
    }
  };

  const handleReleaseHold = async (claimId: string) => {
    try {
      await cancelPreorderClaim(claimId);
      toast.success('Reserved spot released.');
      await loadPreorderData(true);
    } catch (err: any) {
      toast.error(err?.message || 'Could not release hold.');
    }
  };

  const openModalForClaim = (claim: PreorderClaimRecord) => {
    const matchedProduct =
      products.find((p) => p.id === claim.product_id) ||
      ({
        id: claim.product_id,
        name: claim.product?.name || 'Pre-Order Item',
        image_url: claim.product?.image_url || '/lima-logo.jpg',
        preorder_release_date: claim.product?.preorder_release_date || null,
        price: claim.unit_price,
        description: '',
        category: '',
        rating: 5,
        review_count: 0,
        inStock: true,
        tags: [],
      } as Product);

    setActiveClaimModal({ claim, product: matchedProduct });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20">
      {/* Hero Banner */}
      <section className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
              Early Access · Fastest Tap Wins
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              Pre-Order Limited Releases
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Reserve special upcoming items before they go on general sale. When the timer reaches zero, tap fast to lock your spot—our server records exact millisecond taps so simultaneous clicks never oversell.
            </p>

            {/* Clear 3-step guide for non-technical buyers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                <div className="text-xs font-bold text-amber-300 mb-1">1. Check Release &amp; Drop Time</div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  See when the item ships and wait for the countdown to open.
                </p>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                <div className="text-xs font-bold text-amber-300 mb-1">2. Tap Fast to Lock Your Spot</div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  First tap reaches the server in milliseconds and reserves your unit instantly.
                </p>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                <div className="text-xs font-bold text-amber-300 mb-1">3. Finish Payment in 30 Mins</div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Enter your address and upload transfer proof before the hold timer ends.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-10">
        {/* Active Reserved Holds needing Checkout */}
        {activeReservedHolds.length > 0 && (
          <section className="rounded-3xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                  Your Active Pre-Order Hold{activeReservedHolds.length > 1 ? 's' : ''}
                </h2>
                <p className="text-xs text-amber-900/90 dark:text-amber-200 mt-0.5">
                  Finish delivery and transfer details before the timer reaches 00:00 so you don&apos;t lose your spot.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeReservedHolds.map((claim) => (
                <div
                  key={claim.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={safeImageSrc(claim.product?.image_url, '/lima-logo.jpg')}
                      alt={claim.product?.name || 'Reserved pre-order'}
                      className="w-14 h-14 rounded-xl object-cover bg-slate-100 border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {claim.product?.name || 'Pre-Order Item'}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                        Spot #{claim.claim_rank} · {claim.quantity} unit{claim.quantity > 1 ? 's' : ''} · {formatNaira(claim.unit_price * claim.quantity)}
                      </div>
                      <div className="text-xs font-bold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
                        {formatHoldTimer(claim.expires_at, nowMs)} remaining · Tapped {formatTapTimeWithMs(claim.claimed_at)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReleaseHold(claim.id)}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Release
                    </button>
                    <button
                      type="button"
                      onClick={() => openModalForClaim(claim)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 whitespace-nowrap"
                    >
                      Complete Payment
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Guest Sign-In Reminder */}
        {!user && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Sign in before the countdown finishes
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Logging in ahead of time lets you lock your pre-order in a single tap with no delay.
                </p>
              </div>
            </div>
            <Link
              to="/login?redirect=/pre-orders"
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 whitespace-nowrap shrink-0"
            >
              Sign In to Join
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Pre-Order Drops Grid */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Available &amp; Upcoming Drops
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                {products.length} pre-order item{products.length === 1 ? '' : 's'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadPreorderData()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Slots
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-96 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 sm:p-14 text-center space-y-3">
              <Calendar className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                No pre-order drops open right now
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Check back soon for new early-access releases, or explore items already ready to deliver today.
              </p>
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 mt-2"
              >
                Browse Ready Stock
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => {
                const slotsLeft = Math.max(0, Number(product.stock_quantity ?? 0));
                const maxPerUser = Math.max(1, Number(product.preorder_max_per_user ?? 1));
                const dropCountdown = formatCountdown(product.preorder_starts_at, nowMs);
                const isUpcoming = dropCountdown !== null;
                const isSoldOut = slotsLeft <= 0;

                const myUsedUnits = myClaims
                  .filter(
                    (c) =>
                      c.product_id === product.id &&
                      (c.status === 'payment_submitted' ||
                        c.status === 'confirmed' ||
                        (c.status === 'reserved' && new Date(c.expires_at).getTime() > nowMs))
                  )
                  .reduce((sum, c) => sum + Number(c.quantity || 1), 0);

                const remainingAllowance = Math.max(0, maxPerUser - myUsedUnits);
                const reachedCap = Boolean(user) && remainingAllowance <= 0;
                const maxSelectable = Math.max(1, Math.min(slotsLeft || 1, remainingAllowance || 1));
                const qty = Math.min(quantities[product.id] ?? 1, maxSelectable);
                const activePrice =
                  product.sale_price && product.sale_price < product.price
                    ? product.sale_price
                    : product.price;
                const isClaiming = claimingId === product.id;

                return (
                  <article
                    key={product.id}
                    className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col shadow-sm"
                  >
                    <Link
                      to={`/product/${product.id}`}
                      className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden block"
                    >
                      <img
                        src={safeImageSrc(product.image_url, '/lima-logo.jpg')}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                      />
                      {isSoldOut && (
                        <div className="absolute inset-0 bg-slate-950/65 flex items-center justify-center p-4">
                          <span className="bg-white text-slate-950 text-xs font-black px-4 py-2 rounded-full uppercase tracking-wider">
                            All Slots Claimed
                          </span>
                        </div>
                      )}
                    </Link>

                    <div className="p-5 flex-1 flex flex-col gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold uppercase tracking-wider">
                            {product.category}
                          </span>
                          <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                            {isSoldOut ? '0 slots left' : `${slotsLeft} slot${slotsLeft === 1 ? '' : 's'} left`}
                          </span>
                        </div>

                        <Link
                          to={`/product/${product.id}`}
                          className="block font-bold text-lg text-slate-900 dark:text-white leading-snug hover:text-primary dark:hover:text-blue-400"
                        >
                          {product.name}
                        </Link>

                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      </div>

                      <div className="flex items-baseline gap-2.5 tabular-nums">
                        <span className="text-2xl font-black text-slate-900 dark:text-white">
                          {formatNaira(activePrice)}
                        </span>
                        {product.sale_price && product.sale_price < product.price && (
                          <span className="text-xs line-through text-slate-400">
                            {formatNaira(product.price)}
                          </span>
                        )}
                      </div>

                      {/* Release & Fairness Details (clean unboxed text) */}
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <div className="flex items-center justify-between gap-2">
                          <span>Ready / Release Date</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {formatReleaseDate(product.preorder_release_date)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>Buyer Limit</span>
                          <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                            Max {maxPerUser} per customer
                          </span>
                        </div>
                      </div>

                      {/* Action Area */}
                      <div className="mt-auto pt-2 space-y-2.5">
                        {isUpcoming ? (
                          <div className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                            <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Pre-Order Opens In
                            </span>
                            <span className="block text-base font-black text-primary dark:text-blue-400 tabular-nums">
                              {dropCountdown}
                            </span>
                          </div>
                        ) : !user ? (
                          <Link
                            to="/login?redirect=/pre-orders"
                            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center gap-2 hover:bg-primary/90"
                          >
                            Sign In to Pre-Order
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          </Link>
                        ) : reachedCap ? (
                          <div className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 text-center">
                            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            You reached the limit ({maxPerUser}) for this item
                          </div>
                        ) : isSoldOut ? (
                          <button
                            type="button"
                            disabled
                            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-sm font-bold cursor-not-allowed"
                          >
                            Sold Out
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            {maxSelectable > 1 && (
                              <div className="flex items-center rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 shrink-0">
                                <button
                                  type="button"
                                  aria-label="Decrease pre-order quantity"
                                  onClick={() =>
                                    setQuantities((prev) => ({
                                      ...prev,
                                      [product.id]: Math.max(1, qty - 1),
                                    }))
                                  }
                                  className="w-9 h-12 flex items-center justify-center text-slate-700 dark:text-white"
                                >
                                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <span className="w-7 text-center text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Increase pre-order quantity"
                                  onClick={() =>
                                    setQuantities((prev) => ({
                                      ...prev,
                                      [product.id]: Math.min(maxSelectable, qty + 1),
                                    }))
                                  }
                                  className="w-9 h-12 flex items-center justify-center text-slate-700 dark:text-white"
                                >
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}

                            <button
                              type="button"
                              disabled={isClaiming || claimingId !== null}
                              onClick={() => handleTapPreOrder(product)}
                              className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                            >
                              <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                              {isClaiming ? 'Locking Spot...' : 'Tap to Pre-Order'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* User's Submitted Pre-Orders */}
        {submittedClaims.length > 0 && (
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Your Confirmed &amp; Submitted Pre-Orders
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {submittedClaims.map((claim) => (
                <div
                  key={claim.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {claim.product?.name || 'Pre-Order Product'}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      Spot #{claim.claim_rank} · Tapped at {formatTapTimeWithMs(claim.claimed_at)} ·{' '}
                      {claim.quantity} unit{claim.quantity > 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {claim.status === 'confirmed' ? 'Payment Confirmed' : 'Payment Submitted'}
                    </span>
                    <Link
                      to={`/track-order?id=${encodeURIComponent(formatOrderCode(claim.order, claim.order_id))}`}
                      className="text-xs font-bold text-primary dark:text-blue-400 hover:underline whitespace-nowrap tabular-nums"
                    >
                      Track {formatOrderCode(claim.order, claim.order_id)}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Fairness note */}
        <div className="rounded-2xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Fair Fastest-Tap Protection:</strong> All countdown openings and tap timestamps are checked against our secure server clock down to the millisecond. Simultaneous taps on the final slot never oversell—only the fastest tap wins, and unpaid spots automatically reopen after 30 minutes.
          </p>
        </div>
      </div>

      <PreOrderCheckoutModal
        isOpen={Boolean(activeClaimModal)}
        onClose={() => setActiveClaimModal(null)}
        claim={activeClaimModal?.claim || null}
        product={activeClaimModal?.product || null}
        onCompleted={() => {
          loadPreorderData(true);
        }}
        onCancelled={() => {
          loadPreorderData(true);
        }}
      />
    </div>
  );
}
