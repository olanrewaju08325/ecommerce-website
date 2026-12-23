import {
  ShoppingBag,
  Package,
  MessageSquare,
  Star,
  Plus,
  Truck,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Users,
  Wallet,
  ExternalLink,
  Clock,
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Link } from 'react-router';
import { formatNaira } from '../../../lib/utils';
import { Product } from '../../data/products';
import { ReviewRecord, type RefundRequestRecord } from '../../../lib/api';
import { AdminView, adminCardClass, getOrderStatusBadge, safeFormatDate } from './adminShared';

interface AdminOverviewPanelProps {
  products: Product[];
  orders: any[];
  messages: any[];
  subscribers: any[];
  customers: any[];
  reviews: ReviewRecord[];
  refundRequests?: RefundRequestRecord[];
  revenueData: Array<{ date: string; amount: number }>;
  adminLogs: any[];
  onNavigate: (view: AdminView) => void;
}

export function AdminOverviewPanel({
  products,
  orders,
  messages,
  subscribers,
  customers,
  reviews,
  refundRequests = [],
  revenueData,
  adminLogs,
  onNavigate,
}: AdminOverviewPanelProps) {
  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const totalSales = activeOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const avgOrderValue = activeOrders.length > 0 ? totalSales / activeOrders.length : 0;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const unconfirmedPaymentsCount = orders.filter(
    (o) => o.status !== 'cancelled' && o.payment_status !== 'confirmed'
  ).length;
  const unreadMessagesCount = messages.filter((m) => !m.is_read).length;
  const pendingReviewsCount = reviews.filter((r) => (r.status || 'pending') === 'pending').length;
  const pendingRefundsCount = refundRequests.filter(
    (r) => r.status === 'pending' || r.status === 'under_review'
  ).length;

  const healthyStock = products.filter((p) => (p.stock_quantity ?? 0) > 5).length;
  const lowStock = products.filter((p) => (p.stock_quantity ?? 0) > 0 && (p.stock_quantity ?? 0) <= 5).length;
  const outOfStock = products.filter((p) => (p.stock_quantity ?? 0) <= 0).length;
  const totalProductsSafe = Math.max(products.length, 1);

  const attentionItems = [
    pendingOrdersCount > 0 && {
      label: `${pendingOrdersCount} pending order${pendingOrdersCount === 1 ? '' : 's'} to prepare`,
      view: 'orders' as AdminView,
      tone: 'amber',
    },
    pendingRefundsCount > 0 && {
      label: `${pendingRefundsCount} return/refund request${pendingRefundsCount === 1 ? '' : 's'} to review`,
      view: 'refunds' as AdminView,
      tone: 'rose',
    },
    unconfirmedPaymentsCount > 0 && {
      label: `${unconfirmedPaymentsCount} payment${unconfirmedPaymentsCount === 1 ? '' : 's'} awaiting confirmation`,
      view: 'orders' as AdminView,
      tone: 'blue',
    },
    unreadMessagesCount > 0 && {
      label: `${unreadMessagesCount} unread customer message${unreadMessagesCount === 1 ? '' : 's'}`,
      view: 'messages' as AdminView,
      tone: 'rose',
    },
    pendingReviewsCount > 0 && {
      label: `${pendingReviewsCount} customer review${pendingReviewsCount === 1 ? '' : 's'} waiting for approval`,
      view: 'reviews' as AdminView,
      tone: 'blue',
    },
    lowStock + outOfStock > 0 && {
      label: `${lowStock + outOfStock} product${lowStock + outOfStock === 1 ? '' : 's'} low or out of stock`,
      view: 'manage-products' as AdminView,
      tone: 'amber',
    },
  ].filter(Boolean) as Array<{ label: string; view: AdminView; tone: 'amber' | 'rose' | 'blue' }>;

  const statCards = [
    {
      label: 'Total Store Sales',
      value: formatNaira(totalSales),
      note: `${activeOrders.length} active order${activeOrders.length === 1 ? '' : 's'} · Avg ${formatNaira(avgOrderValue)}`,
      icon: Wallet,
      view: 'orders' as AdminView,
    },
    {
      label: 'Orders to Handle',
      value: String(pendingOrdersCount),
      note: pendingOrdersCount > 0 ? 'Tap to check & confirm orders' : 'All orders up to date',
      icon: ShoppingBag,
      view: 'orders' as AdminView,
      highlight: pendingOrdersCount > 0,
    },
    {
      label: 'Products in Store',
      value: String(products.length),
      note: `${outOfStock} out of stock · ${lowStock} low`,
      icon: Package,
      view: 'manage-products' as AdminView,
    },
    {
      label: 'Customer Community',
      value: String(customers.length),
      note: `${subscribers.length} newsletter subscriber${subscribers.length === 1 ? '' : 's'}`,
      icon: Users,
      view: 'customers' as AdminView,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Store Overview
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            See today&apos;s sales, manage customer orders, and update products in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('add-product')}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Product
          </button>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            View Orders
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shipping-payment')}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Truck className="w-4 h-4" aria-hidden="true" />
            Delivery &amp; Bank
          </button>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            Open Store
          </Link>
        </div>
      </div>

      {/* Attention Checklist */}
      {attentionItems.length > 0 && (
        <div className={`${adminCardClass} p-4 sm:p-5`}>
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Tasks Needing Attention
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {attentionItems.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  item.tone === 'rose'
                    ? 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                    : item.tone === 'amber'
                    ? 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                    : 'bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800'
                }`}
              >
                <span>{item.label}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.view)}
              className={`${adminCardClass} p-5 text-left hover:border-primary/40 transition-colors flex flex-col justify-between gap-4`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {card.label}
                </span>
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    card.highlight
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
                  {card.value}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-medium">
                  {card.note}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sales Chart & Stock Health */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`lg:col-span-2 ${adminCardClass} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Sales Trend
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Order totals from your latest 15 completed or active orders
              </p>
            </div>
          </div>

          <div className="h-[260px] sm:h-[300px] w-full">
            {revenueData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-6">
                <Wallet className="w-8 h-8 text-slate-400 mb-2" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No sales data yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Sales figures will appear here as soon as customers place orders.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData}>
                  <defs>
                    <linearGradient id="limaSalesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    width={64}
                  />
                  <Tooltip
                    formatter={(val: any) => [formatNaira(Number(val || 0)), 'Order Total']}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      background: '#ffffff',
                      color: '#0f172a',
                      fontSize: '13px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#limaSalesGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Inventory Summary */}
        <div className={`${adminCardClass} p-5 sm:p-6 flex flex-col justify-between gap-6`}>
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Stock Summary
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Quick check of how many products need restocking
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  <span>Well Stocked (&gt;5 left)</span>
                  <span className="tabular-nums text-emerald-700 dark:text-emerald-400">{healthyStock}</span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full"
                    style={{ width: `${Math.round((healthyStock / totalProductsSafe) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  <span>Running Low (1–5 left)</span>
                  <span className="tabular-nums text-amber-700 dark:text-amber-400">{lowStock}</span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{ width: `${Math.round((lowStock / totalProductsSafe) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  <span>Out of Stock (0 left)</span>
                  <span className="tabular-nums text-rose-700 dark:text-rose-400">{outOfStock}</span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-600 rounded-full"
                    style={{ width: `${Math.round((outOfStock / totalProductsSafe) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('manage-products')}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <span>Manage Products &amp; Stock</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Recent Orders & Messages */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className={`${adminCardClass} p-5 sm:p-6`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Latest Orders
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-primary dark:text-blue-400 hover:underline min-h-[36px] px-2"
            >
              View All Orders &rarr;
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No orders placed yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {orders.slice(0, 5).map((ord) => {
                const badge = getOrderStatusBadge(ord.status);
                return (
                  <div key={ord.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white tabular-nums">
                          #{String(ord.id || '').slice(0, 8).toUpperCase()}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                          {ord.customer_name || 'Customer'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {safeFormatDate(ord.created_at, 'MMM dd, h:mm a')} &middot; {ord.shipping_location || 'Berger'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatNaira(ord.total_amount)}
                      </div>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}>
                        {badge.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={`${adminCardClass} p-5 sm:p-6`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Unread Messages
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="text-xs font-semibold text-primary dark:text-blue-400 hover:underline min-h-[36px] px-2"
            >
              Open Inbox &rarr;
            </button>
          </div>

          {unreadMessagesCount === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                All caught up!
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No unread customer messages right now.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {messages
                .filter((m) => !m.is_read)
                .slice(0, 5)
                .map((msg) => (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => onNavigate('messages')}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-2 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-primary/10 text-primary dark:text-blue-300 font-bold text-sm flex items-center justify-center shrink-0">
                        {String(msg.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {msg.name}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                          {msg.email || msg.phone || msg.message}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-blue-400 shrink-0">
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      Read
                    </span>
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Reviews & Team Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className={`${adminCardClass} p-5 sm:p-6`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" aria-hidden="true" />
              Customer Reviews
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reviews')}
              className="text-xs font-semibold text-primary dark:text-blue-400 hover:underline min-h-[36px] px-2"
            >
              Manage Reviews &rarr;
            </button>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            You have <strong className="tabular-nums text-slate-900 dark:text-white">{pendingReviewsCount}</strong> pending review{pendingReviewsCount === 1 ? '' : 's'} waiting for approval before appearing on the storefront.
          </p>
        </div>

        <div className={`${adminCardClass} p-5 sm:p-6`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" aria-hidden="true" />
              Recent Admin Activity
            </h2>
          </div>
          {adminLogs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Actions taken by you or your team (confirming payments, updating orders, saving settings) will show here.
            </p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {adminLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {log.action}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {safeFormatDate(log.created_at, 'MMM dd, HH:mm', '')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
