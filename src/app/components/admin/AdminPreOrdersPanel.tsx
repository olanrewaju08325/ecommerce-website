import { useState, useMemo } from 'react';
import {
  Clock,
  RefreshCcw,
  Plus,
  Calendar,
  Zap,
  Users,
  ShoppingBag,
  Edit,
  Trash2,
} from 'lucide-react';
import { Product } from '../../data/products';
import { type PreorderClaimRecord } from '../../../lib/api';
import { formatNaira, formatOrderCode } from '../../../lib/utils';
import { safeImageSrc } from '../../../lib/security';
import { AdminView, adminCardClass } from './adminShared';

interface AdminPreOrdersPanelProps {
  products: Product[];
  claims: PreorderClaimRecord[];
  onRefresh: () => void;
  onReleaseExpired: () => Promise<void>;
  onAddPreorderProduct: () => void;
  onEditProduct: (product: Product) => void;
  onNavigate: (view: AdminView) => void;
}

function formatTapTimestamp(iso?: string | null) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const datePart = dt.toLocaleDateString('en-NG', { month: 'short', day: 'numeric' });
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  const ms = String(dt.getMilliseconds()).padStart(3, '0');
  return `${datePart} · ${hh}:${mm}:${ss}.${ms}`;
}

function formatReleaseDate(dateStr?: string | null) {
  if (!dateStr) return 'Not set';
  const dt = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-NG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getClaimStatusLabel(status: PreorderClaimRecord['status']) {
  switch (status) {
    case 'reserved':
      return {
        label: 'Awaiting Payment',
        className:
          'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700',
      };
    case 'payment_submitted':
      return {
        label: 'Receipt / Info Sent',
        className:
          'bg-blue-50 text-blue-900 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
      };
    case 'confirmed':
      return {
        label: 'Confirmed',
        className:
          'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
      };
    case 'expired':
      return {
        label: 'Expired',
        className:
          'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        className:
          'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800',
      };
    default:
      return {
        label: String(status),
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

export function AdminPreOrdersPanel({
  products,
  claims,
  onRefresh,
  onReleaseExpired,
  onAddPreorderProduct,
  onEditProduct,
  onNavigate,
}: AdminPreOrdersPanelProps) {
  const [selectedProductId, setSelectedProductId] = useState<string>('all');
  const [releasing, setReleasing] = useState(false);

  const preorderProducts = useMemo(
    () => products.filter((p) => Boolean(p.is_preorder)),
    [products]
  );

  const filteredClaims = useMemo(() => {
    const list =
      selectedProductId === 'all'
        ? claims
        : claims.filter((c) => c.product_id === selectedProductId);
    return [...list].sort(
      (a, b) => new Date(a.claimed_at).getTime() - new Date(b.claimed_at).getTime()
    );
  }, [claims, selectedProductId]);

  const activeHoldCount = claims.filter((c) => c.status === 'reserved').length;
  const awaitingConfirmCount = claims.filter((c) => c.status === 'payment_submitted').length;
  const confirmedCount = claims.filter((c) => c.status === 'confirmed').length;

  const handleReleaseClick = async () => {
    setReleasing(true);
    try {
      await onReleaseExpired();
    } finally {
      setReleasing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Pre-Orders &amp; Fastest-Tap Drops
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Publish early-release items, see who tapped fastest down to milliseconds, and release expired holds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={releasing}
            onClick={handleReleaseClick}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            {releasing ? 'Checking Holds...' : 'Release Expired Holds'}
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={onAddPreorderProduct}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 shadow-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Pre-Order Item
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`${adminCardClass} p-4`}>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Active Pre-Order Items</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {preorderProducts.length}
          </div>
        </div>
        <div className={`${adminCardClass} p-4`}>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">30-Min Holds Open</span>
          <div className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
            {activeHoldCount}
          </div>
        </div>
        <div className={`${adminCardClass} p-4`}>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Payments Submitted</span>
          <div className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {awaitingConfirmCount}
          </div>
        </div>
        <div className={`${adminCardClass} p-4`}>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Confirmed Winners</span>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {confirmedCount}
          </div>
        </div>
      </div>

      {/* Active Pre-Order Products */}
      <div className={`${adminCardClass} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
            Pre-Order Products ({preorderProducts.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Turn Pre-Order on or off anytime when adding or editing any product.
          </p>
        </div>

        {preorderProducts.length === 0 ? (
          <div className="py-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No pre-order products set up yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Create a product and switch on &ldquo;Pre-Order / Early Release Item&rdquo; to set its release date and fastest-tap drop time.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {preorderProducts.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={safeImageSrc(p.image_url, '/lima-logo.jpg')}
                    alt={p.name}
                    className="w-14 h-14 rounded-xl object-cover bg-white border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {p.name}
                    </h3>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums mt-0.5">
                      {formatNaira(p.sale_price ?? p.price)} · {p.stock_quantity ?? 0} slots left
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                      <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                      Release: {formatReleaseDate(p.preorder_release_date)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                    Max {p.preorder_max_per_user ?? 1}/buyer
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedProductId(p.id)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100"
                    >
                      Filter Taps
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditProduct(p)}
                      className="px-2.5 py-1 rounded-lg bg-primary text-primary-foreground font-semibold inline-flex items-center gap-1 hover:bg-primary/90"
                    >
                      <Edit className="w-3 h-3" aria-hidden="true" />
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fastest-Tap Leaderboard */}
      <div className={`${adminCardClass} p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-600" aria-hidden="true" />
              Fastest-Tap Winners Queue ({filteredClaims.length})
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Ordered strictly from fastest tap to slowest down to exact server milliseconds.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter pre-order claims by product"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-900 dark:text-white"
            >
              <option value="all">All Pre-Order Products</option>
              {preorderProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              Verify Payments in Orders
            </button>
          </div>
        </div>

        {filteredClaims.length === 0 ? (
          <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <Users className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No pre-order taps recorded yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              When shoppers tap to claim a pre-order spot, their rank and exact millisecond timestamp will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredClaims.map((claim) => {
              const badge = getClaimStatusLabel(claim.status);
              return (
                <div
                  key={claim.id}
                  className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-black text-xs flex items-center justify-center shrink-0 tabular-nums">
                      #{claim.claim_rank}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {claim.product?.name || 'Pre-Order Product'}
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-2 tabular-nums">
                          {claim.quantity} unit{claim.quantity > 1 ? 's' : ''} ·{' '}
                          {formatNaira(claim.unit_price * claim.quantity)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span>Tapped: <strong>{formatTapTimestamp(claim.claimed_at)}</strong></span>
                        <span>
                          Buyer: {claim.order?.customer_name || 'Pending checkout'}
                          {claim.order?.customer_phone ? ` (${claim.order.customer_phone})` : ''}
                        </span>
                        <span>
                          Order {formatOrderCode(claim.order, claim.order_id)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
